import { db } from "~/db";
import type { Db } from "./lib/db";
import * as quiz from "./lib/quiz.server";

/**
 * A lesson's quiz, the Student's best attempt at it, and grading a new one,
 * bound to a database. The app uses the functions exported below; tests build
 * their own against a test database.
 */
export function createLessonQuiz(database: Db) {
  return {
    getQuizByLessonId: (lessonId: number) =>
      quiz.getQuizByLessonId(database, lessonId),
    getLessonQuiz: (quizId: number, lessonId: number) =>
      quiz.getLessonQuiz(database, quizId, lessonId),
    getQuizWithQuestions: (quizId: number) =>
      quiz.getQuizWithQuestions(database, quizId),
    getBestAttempt: (userId: number, quizId: number) =>
      quiz.getBestAttempt(database, userId, quizId),
    computeResult: (
      userId: number,
      quizId: number,
      selectedAnswers: Record<number, number>
    ) => quiz.computeResult(database, { userId, quizId, selectedAnswers }),
  };
}

export const {
  computeResult,
  getBestAttempt,
  getLessonQuiz,
  getQuizByLessonId,
  getQuizWithQuestions,
} = createLessonQuiz(db);
