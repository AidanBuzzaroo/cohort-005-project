import { db } from "~/db";
import * as course from "./lib/course.server";
import type { Db } from "./lib/db";

export { flattenCourseLessons } from "./lib/course.server";

/**
 * The Lesson page's reads and progress writes, bound to a database: the
 * course around a lesson, the Student's progress through it, and where they
 * left the video. The app uses the functions exported below; tests build
 * their own against a test database.
 */
export function createLessonViewer(database: Db) {
  return {
    getCourseWithDetails: (courseId: number) =>
      course.getCourseWithDetails(database, courseId),
    getLessonById: (lessonId: number) =>
      course.getLessonById(database, lessonId),
    getModuleById: (moduleId: number) =>
      course.getModuleById(database, moduleId),
    getUserById: (userId: number) => course.getUserById(database, userId),
    getCommentById: (commentId: number) =>
      course.getCommentById(database, commentId),
    getLessonProgress: (userId: number, lessonId: number) =>
      course.getLessonProgress(database, userId, lessonId),
    getLessonProgressForCourse: (userId: number, courseId: number) =>
      course.getLessonProgressForCourse(database, userId, courseId),
    markLessonComplete: (userId: number, lessonId: number) =>
      course.markLessonComplete(database, userId, lessonId),
    markLessonInProgress: (userId: number, lessonId: number) =>
      course.markLessonInProgress(database, userId, lessonId),
    getLastWatchPosition: (userId: number, lessonId: number) =>
      course.getLastWatchPosition(database, userId, lessonId),
    calculateWatchProgress: (
      userId: number,
      lessonId: number,
      videoDurationSeconds: number
    ) =>
      course.calculateWatchProgress(database, {
        userId,
        lessonId,
        videoDurationSeconds,
      }),
  };
}

export const {
  calculateWatchProgress,
  getCommentById,
  getCourseWithDetails,
  getLastWatchPosition,
  getLessonById,
  getLessonProgress,
  getLessonProgressForCourse,
  getModuleById,
  getUserById,
  markLessonComplete,
  markLessonInProgress,
} = createLessonViewer(db);
