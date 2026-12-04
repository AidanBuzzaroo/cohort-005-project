import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "~/db/schema";
import { createLessonQuiz } from "../quiz.server";
import { addQuiz, setup } from "./fixtures";

let world: ReturnType<typeof setup>;
let quizzes: ReturnType<typeof createLessonQuiz>;
let made: ReturnType<typeof addQuiz>;

beforeEach(() => {
  world = setup();
  quizzes = createLessonQuiz(world.db);
  made = addQuiz(world.db, world.first.id);
});

describe("reading a quiz", () => {
  it("finds the lesson's quiz with its questions in order and their options", () => {
    expect(quizzes.getQuizByLessonId(world.first.id)?.id).toBe(made.quiz.id);

    const full = quizzes.getQuizWithQuestions(made.quiz.id);

    expect(full?.questions.map((q) => q.id)).toEqual([
      made.choice.id,
      made.truth.id,
    ]);
    expect(full?.questions[0].options.map((o) => o.id)).toEqual([
      made.choice.wrong,
      made.choice.right,
    ]);
    expect(quizzes.getQuizWithQuestions(999)).toBeNull();
  });

  it("reaches a quiz only through the lesson it belongs to", () => {
    expect(quizzes.getLessonQuiz(made.quiz.id, world.first.id)?.id).toBe(
      made.quiz.id
    );
    expect(
      quizzes.getLessonQuiz(made.quiz.id, world.second.id)
    ).toBeUndefined();
  });
});

describe("computeResult", () => {
  it("grades every answer right as a pass, and records the attempt", () => {
    const result = quizzes.computeResult(world.user.id, made.quiz.id, {
      [made.choice.id]: made.choice.right,
      [made.truth.id]: made.truth.right,
    });

    expect(result).toMatchObject({
      score: 1,
      passed: true,
      grade: "A",
      totalCorrect: 2,
      totalQuestions: 2,
    });
    const answers = world.db.select().from(schema.quizAnswers).all();
    expect(answers.map((a) => a.selectedOptionId).sort()).toEqual(
      [made.choice.right, made.truth.right].sort()
    );
  });

  it("marks wrong and missing answers, and fails the attempt", () => {
    const result = quizzes.computeResult(world.user.id, made.quiz.id, {
      [made.choice.id]: made.choice.wrong,
    });

    expect(result).toMatchObject({
      score: 0,
      passed: false,
      grade: "F",
      totalCorrect: 0,
    });
    expect(result?.questionResults).toEqual([
      {
        questionId: made.choice.id,
        correct: false,
        selectedOptionId: made.choice.wrong,
        correctOptionId: made.choice.right,
      },
      {
        questionId: made.truth.id,
        correct: false,
        selectedOptionId: null,
        correctOptionId: null,
      },
    ]);
    expect(world.db.select().from(schema.quizAnswers).all()).toHaveLength(1);
  });

  it("scores a quiz with no questions as zero", () => {
    const empty = world.db
      .insert(schema.quizzes)
      .values({ lessonId: world.second.id, title: "Empty", passingScore: 0.7 })
      .returning()
      .get();
    expect(quizzes.computeResult(world.user.id, empty.id, {})).toMatchObject({
      score: 0,
      passed: false,
      totalQuestions: 0,
    });
  });

  it("returns null for an unknown quiz", () => {
    expect(quizzes.computeResult(world.user.id, 999, {})).toBeNull();
  });

  it("keeps the best attempt", () => {
    quizzes.computeResult(world.user.id, made.quiz.id, {});
    quizzes.computeResult(world.user.id, made.quiz.id, {
      [made.choice.id]: made.choice.right,
    });
    quizzes.computeResult(world.user.id, made.quiz.id, {});

    expect(quizzes.getBestAttempt(world.user.id, made.quiz.id)?.score).toBe(
      0.5
    );
    expect(
      quizzes.getBestAttempt(world.instructor.id, made.quiz.id)
    ).toBeUndefined();
  });

  it.each([
    [0.9, "A", true],
    [0.8, "B", true],
    [0.7, "C", false],
    [0.6, "D", false],
  ])("grades a score of %s as %s", (score, grade, passed) => {
    const db = world.db;
    const quiz = db
      .insert(schema.quizzes)
      .values({ lessonId: world.second.id, title: "Ten", passingScore: 0.7 })
      .returning()
      .get();
    const answers: Record<number, number> = {};
    for (let i = 0; i < 10; i++) {
      const question = db
        .insert(schema.quizQuestions)
        .values({
          quizId: quiz.id,
          questionText: "?",
          questionType: schema.QuestionType.TrueFalse,
          position: i,
        })
        .returning()
        .get();
      const option = db
        .insert(schema.quizOptions)
        .values({
          questionId: question.id,
          optionText: "T",
          isCorrect: i < score * 10,
        })
        .returning()
        .get();
      answers[question.id] = option.id;
    }

    expect(
      quizzes.computeResult(world.user.id, quiz.id, answers)
    ).toMatchObject({
      grade,
      passed,
    });
  });
});
