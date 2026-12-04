import { beforeEach, describe, expect, it } from "vitest";
import { UserRole } from "~/db/schema";
import { createLessonThread, renderThread } from "../thread.server";
import { addComment, addUser, setup } from "./fixtures";

let world: ReturnType<typeof setup>;
let thread: ReturnType<typeof createLessonThread>;

beforeEach(() => {
  world = setup();
  thread = createLessonThread(world.db);
});

const DELETED = "2026-01-01T00:00:00.000Z";

describe("getLessonThread", () => {
  it("nests replies under their question and flags the course's instructor and admins", () => {
    const { db, first, user, instructor } = world;
    const admin = addUser(db, "Ada", UserRole.Admin);
    const question = addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Why?",
    });
    addComment(db, {
      lessonId: first.id,
      userId: instructor.id,
      body: "Because.",
      parentId: question.id,
    });
    addComment(db, {
      lessonId: first.id,
      userId: admin.id,
      body: "Note",
      parentId: question.id,
    });

    const [top] = thread.getLessonThread(first.id);

    expect(top.body).toBe("Why?");
    expect(top.author).toMatchObject({
      isInstructor: false,
      isPlatformAdmin: false,
    });
    expect(top.replies.map((r) => r.body)).toEqual(["Because.", "Note"]);
    expect(top.replies[0].author.isInstructor).toBe(true);
    expect(top.replies[1].author.isPlatformAdmin).toBe(true);
  });

  it("blanks a deleted question that still has replies, and drops deleted replies", () => {
    const { db, first, user } = world;
    const question = addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Gone",
      deletedAt: DELETED,
    });
    addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Kept",
      parentId: question.id,
    });
    addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Also gone",
      parentId: question.id,
      deletedAt: DELETED,
    });

    const [top] = thread.getLessonThread(first.id);

    expect(top).toMatchObject({ deleted: true, body: "", editedAt: null });
    expect(top.replies.map((r) => r.body)).toEqual(["Kept"]);
  });

  it("drops a deleted question with no replies left", () => {
    const { db, first, user } = world;
    addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Gone",
      deletedAt: DELETED,
    });
    expect(thread.getLessonThread(first.id)).toEqual([]);
  });

  it("returns nothing for a lesson that does not exist", () => {
    expect(thread.getLessonThread(999)).toEqual([]);
  });
});

describe("renderThread", () => {
  it("renders every body to sanitised HTML and leaves deleted bodies empty", async () => {
    const { db, first, user } = world;
    const question = addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "**bold** <script>x</script>",
    });
    addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "_reply_",
      parentId: question.id,
    });
    addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Gone",
      deletedAt: DELETED,
    });
    const other = addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Gone too",
      deletedAt: DELETED,
    });
    addComment(db, {
      lessonId: first.id,
      userId: user.id,
      body: "Hi",
      parentId: other.id,
    });

    const [top, deleted] = await renderThread(thread.getLessonThread(first.id));

    expect(top.bodyHtml).toContain("<strong>bold</strong>");
    expect(top.bodyHtml).not.toContain("<script>");
    expect(top.replies[0].bodyHtml).toContain("<em>reply</em>");
    expect(deleted.bodyHtml).toBe("");
  });
});
