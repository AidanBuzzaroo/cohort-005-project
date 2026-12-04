import * as schema from "~/db/schema";
import { QuestionType, UserRole } from "~/db/schema";
import { markdown } from "~/lib/text";
import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";

// Courses, lessons, quizzes and comments belong to other features, so the
// fixtures insert them. What this module writes (progress, quiz attempts) is
// arranged through the module itself.

export function setup() {
  const db = createTestDb();
  const base = seedBaseData(db);
  const mod = addModule(db, base.course.id, { title: "Basics", position: 1 });
  const first = addLesson(db, mod.id, { title: "First", position: 1 });
  const second = addLesson(db, mod.id, { title: "Second", position: 2 });
  return { db, ...base, mod, first, second };
}

type Placed = { title: string; position: number };

export function addModule(
  db: TestDb,
  courseId: number,
  { title, position }: Placed
) {
  return db
    .insert(schema.modules)
    .values({ courseId, title, position })
    .returning()
    .get();
}

export function addLesson(
  db: TestDb,
  moduleId: number,
  { title, position }: Placed
) {
  return db
    .insert(schema.lessons)
    .values({ moduleId, title, position })
    .returning()
    .get();
}

export function addUser(db: TestDb, name: string, role = UserRole.Student) {
  return db
    .insert(schema.users)
    .values({ name, email: `${name.toLowerCase()}@example.com`, role })
    .returning()
    .get();
}

/** A quiz with one multiple-choice and one true/false question. */
export function addQuiz(db: TestDb, lessonId: number) {
  const quiz = db
    .insert(schema.quizzes)
    .values({ lessonId, title: "Check", passingScore: 0.7 })
    .returning()
    .get();
  const choice = addQuestion(db, quiz.id, {
    questionType: QuestionType.MultipleChoice,
    position: 1,
  });
  const choiceWrong = addOption(db, choice.id, {
    optionText: "Wrong",
    isCorrect: false,
  });
  const choiceRight = addOption(db, choice.id, {
    optionText: "Right",
    isCorrect: true,
  });
  const truth = addQuestion(db, quiz.id, {
    questionType: QuestionType.TrueFalse,
    position: 2,
  });
  const truthRight = addOption(db, truth.id, {
    optionText: "True",
    isCorrect: true,
  });
  const truthWrong = addOption(db, truth.id, {
    optionText: "False",
    isCorrect: false,
  });
  return {
    quiz,
    choice: { id: choice.id, right: choiceRight.id, wrong: choiceWrong.id },
    truth: { id: truth.id, right: truthRight.id, wrong: truthWrong.id },
  };
}

function addQuestion(
  db: TestDb,
  quizId: number,
  { questionType, position }: { questionType: QuestionType; position: number }
) {
  return db
    .insert(schema.quizQuestions)
    .values({ quizId, questionText: "?", questionType, position })
    .returning()
    .get();
}

function addOption(
  db: TestDb,
  questionId: number,
  { optionText, isCorrect }: { optionText: string; isCorrect: boolean }
) {
  return db
    .insert(schema.quizOptions)
    .values({ questionId, optionText, isCorrect })
    .returning()
    .get();
}

export function addComment(
  db: TestDb,
  values: {
    lessonId: number;
    userId: number;
    body: string;
    parentId?: number;
    deletedAt?: string;
  }
) {
  return db
    .insert(schema.comments)
    .values({ ...values, body: markdown(values.body) })
    .returning()
    .get();
}

export function addWatchEvent(
  db: TestDb,
  event: {
    userId: number;
    lessonId: number;
    positionSeconds: number;
    createdAt: string;
  }
) {
  db.insert(schema.videoWatchEvents)
    .values({ ...event, eventType: "progress" })
    .run();
}
