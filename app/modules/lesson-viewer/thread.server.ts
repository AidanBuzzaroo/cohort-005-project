import { db } from "~/db";
import type { Db } from "./lib/db";
import { getLessonThread as readThread } from "./lib/thread.server";

export { renderThread } from "./lib/thread.server";

/**
 * The lesson's discussion thread, nested, bound to a database. The app uses
 * `getLessonThread`; tests build their own against a test database.
 * `renderThread` turns it into sanitised HTML.
 */
export function createLessonThread(database: Db) {
  return {
    getLessonThread: (lessonId: number) => readThread(database, lessonId),
  };
}

export const { getLessonThread } = createLessonThread(db);
