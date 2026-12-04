import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "~/db/schema";
import { LessonProgressStatus } from "~/db/schema";
import { markdown } from "~/lib/text";
import { createLessonViewer, flattenCourseLessons } from "../lesson.server";
import {
  addComment,
  addLesson,
  addModule,
  addWatchEvent,
  setup,
} from "./fixtures";

let world: ReturnType<typeof setup>;
let viewer: ReturnType<typeof createLessonViewer>;

beforeEach(() => {
  world = setup();
  viewer = createLessonViewer(world.db);
});

describe("getCourseWithDetails", () => {
  it("returns the course with its instructor, category and ordered lessons", () => {
    const { db, course } = world;
    const later = addModule(db, course.id, { title: "Advanced", position: 2 });
    addLesson(db, later.id, { title: "Deep", position: 1 });

    const details = viewer.getCourseWithDetails(course.id);

    expect(details?.instructorName).toBe("Test Instructor");
    expect(details?.categoryName).toBe("Programming");
    expect(details?.modules.map((m) => m.title)).toEqual([
      "Basics",
      "Advanced",
    ]);
    expect(details?.modules[0].lessons.map((l) => l.title)).toEqual([
      "First",
      "Second",
    ]);
    expect(details?.modules[1].lessons.map((l) => l.title)).toEqual(["Deep"]);
  });

  it("returns null for an unknown course", () => {
    expect(viewer.getCourseWithDetails(999)).toBeNull();
  });

  it("returns a course with no modules with an empty module list", () => {
    world.db.delete(schema.lessons).run();
    world.db.delete(schema.modules).run();
    expect(viewer.getCourseWithDetails(world.course.id)?.modules).toEqual([]);
  });
});

describe("single-row reads", () => {
  it("finds a lesson, module, user and comment by id", () => {
    const { db, first, mod, user } = world;
    const comment = addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Hi",
    });

    expect(viewer.getLessonById(first.id)?.title).toBe("First");
    expect(viewer.getModuleById(mod.id)?.title).toBe("Basics");
    expect(viewer.getUserById(user.id)?.name).toBe("Test User");
    expect(viewer.getCommentById(comment.id)?.body).toBe("Hi");
    expect(viewer.getLessonById(999)).toBeUndefined();
  });
});

describe("lesson progress", () => {
  it("marks a lesson in progress, then complete, and keeps one row", () => {
    const { user, first } = world;

    viewer.markLessonInProgress(user.id, first.id);
    expect(viewer.getLessonProgress(user.id, first.id)?.status).toBe(
      LessonProgressStatus.InProgress
    );

    const done = viewer.markLessonComplete(user.id, first.id);
    expect(done.status).toBe(LessonProgressStatus.Completed);
    expect(done.completedAt).not.toBeNull();
    expect(
      viewer.getLessonProgressForCourse(user.id, world.course.id)
    ).toHaveLength(1);
  });

  it("completes a lesson the Student never opened", () => {
    const { user, first } = world;
    expect(viewer.markLessonComplete(user.id, first.id).status).toBe(
      LessonProgressStatus.Completed
    );
  });

  it("moves a not-started lesson to in progress when it is opened", () => {
    const { db, user, first } = world;
    // Another feature can create a not-started row; this module never does.
    db.insert(schema.lessonProgress)
      .values({
        userId: user.id,
        lessonId: first.id,
        status: LessonProgressStatus.NotStarted,
      })
      .run();

    expect(viewer.markLessonInProgress(user.id, first.id).status).toBe(
      LessonProgressStatus.InProgress
    );
  });

  it("leaves a completed lesson completed when it is opened again", () => {
    const { user, first } = world;
    viewer.markLessonComplete(user.id, first.id);
    expect(viewer.markLessonInProgress(user.id, first.id).status).toBe(
      LessonProgressStatus.Completed
    );
  });

  it("returns only this course's progress, for this Student", () => {
    const { db, user, instructor, first, second } = world;
    const elsewhere = db
      .insert(schema.courses)
      .values({
        title: "Other",
        slug: "other",
        description: "",
        salesCopy: markdown(""),
        instructorId: instructor.id,
        categoryId: world.category.id,
        status: schema.CourseStatus.Published,
      })
      .returning()
      .get();
    const outside = addLesson(
      db,
      addModule(db, elsewhere.id, { title: "M", position: 1 }).id,
      { title: "Out", position: 1 }
    );
    viewer.markLessonComplete(user.id, first.id);
    viewer.markLessonInProgress(user.id, second.id);
    viewer.markLessonComplete(user.id, outside.id);
    viewer.markLessonComplete(instructor.id, first.id);

    const rows = viewer.getLessonProgressForCourse(user.id, world.course.id);

    expect(rows.map((r) => r.lessonId).sort()).toEqual(
      [first.id, second.id].sort()
    );
  });

  it("returns no progress for a course without modules or lessons, even with progress elsewhere", () => {
    const { db, user, first, instructor } = world;
    viewer.markLessonComplete(user.id, first.id);
    const bare = (slug: string) =>
      db
        .insert(schema.courses)
        .values({
          title: slug,
          slug,
          description: "",
          salesCopy: markdown(""),
          instructorId: instructor.id,
          categoryId: world.category.id,
          status: schema.CourseStatus.Published,
        })
        .returning()
        .get();
    const noModules = bare("no-modules");
    const noLessons = bare("no-lessons");
    addModule(db, noLessons.id, { title: "Empty", position: 1 });

    expect(viewer.getLessonProgressForCourse(user.id, noModules.id)).toEqual(
      []
    );
    expect(viewer.getLessonProgressForCourse(user.id, noLessons.id)).toEqual(
      []
    );
  });
});

describe("video position", () => {
  it("resumes from the latest event and reports the furthest point reached", () => {
    const { db, user, first } = world;
    addWatchEvent(db, {
      userId: user.id,
      lessonId: first.id,
      positionSeconds: 90,
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    addWatchEvent(db, {
      userId: user.id,
      lessonId: first.id,
      positionSeconds: 30,
      createdAt: "2026-01-02T00:00:00.000Z",
    });

    expect(viewer.getLastWatchPosition(user.id, first.id)).toBe(30);
    expect(viewer.calculateWatchProgress(user.id, first.id, 120)).toBe(75);
    expect(viewer.calculateWatchProgress(user.id, first.id, 60)).toBe(100);
  });

  it("starts at zero with no events or no duration", () => {
    const { user, first } = world;
    expect(viewer.getLastWatchPosition(user.id, first.id)).toBe(0);
    expect(viewer.calculateWatchProgress(user.id, first.id, 120)).toBe(0);
    expect(viewer.calculateWatchProgress(user.id, first.id, 0)).toBe(0);
  });
});

describe("flattenCourseLessons", () => {
  it("lists every lesson in order with its module", () => {
    const course = viewer.getCourseWithDetails(world.course.id);
    expect(course && flattenCourseLessons(course)).toEqual([
      {
        id: world.first.id,
        title: "First",
        moduleId: world.mod.id,
        moduleTitle: "Basics",
      },
      {
        id: world.second.id,
        title: "Second",
        moduleId: world.mod.id,
        moduleTitle: "Basics",
      },
    ]);
  });
});
