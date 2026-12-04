import { describe, expect, it } from "vitest";
import { describeNoteDraft } from "../index";
import { MAX_NOTE_LENGTH } from "~/lib/notes";

const saved = {
  body: "Result types beat throws",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

describe("describeNoteDraft", () => {
  it("cannot save an empty box when there is no note yet", () => {
    const draft = describeNoteDraft({ draft: "", saved: null });
    expect(draft).toEqual({
      status: { kind: "blank" },
      canSave: false,
      length: 0,
      maxLength: MAX_NOTE_LENGTH,
    });
  });

  it("treats whitespace as empty", () => {
    const draft = describeNoteDraft({ draft: "   \n ", saved: null });
    expect(draft.canSave).toBe(false);
    expect(draft.length).toBe(0);
    expect(draft.status).toEqual({ kind: "blank" });
  });

  it("offers to save new text as unsaved changes", () => {
    const draft = describeNoteDraft({ draft: "My first note", saved: null });
    expect(draft.canSave).toBe(true);
    expect(draft.length).toBe(13);
    expect(draft.status).toEqual({ kind: "unsaved" });
  });

  it("shows the saved note as saved, with nothing to save", () => {
    const draft = describeNoteDraft({ draft: saved.body, saved });
    expect(draft.canSave).toBe(false);
    expect(draft.status).toEqual({ kind: "saved", updatedAt: saved.updatedAt });
  });

  it("ignores surrounding whitespace when comparing with the saved note", () => {
    const draft = describeNoteDraft({ draft: `  ${saved.body}\n`, saved });
    expect(draft.canSave).toBe(false);
    expect(draft.status.kind).toBe("saved");
  });

  it("marks an edited note as unsaved", () => {
    const draft = describeNoteDraft({ draft: `${saved.body}!`, saved });
    expect(draft.canSave).toBe(true);
    expect(draft.status).toEqual({ kind: "unsaved" });
  });

  it("does not offer to save an emptied note", () => {
    const draft = describeNoteDraft({ draft: "", saved });
    expect(draft.canSave).toBe(false);
    expect(draft.status).toEqual({ kind: "blank" });
  });

  it("accepts a note exactly at the limit", () => {
    const draft = describeNoteDraft({
      draft: "a".repeat(MAX_NOTE_LENGTH),
      saved: null,
    });
    expect(draft.canSave).toBe(true);
    expect(draft.status).toEqual({ kind: "unsaved" });
  });

  it("refuses a note one character over the limit", () => {
    const draft = describeNoteDraft({
      draft: "a".repeat(MAX_NOTE_LENGTH + 1),
      saved: null,
    });
    expect(draft.canSave).toBe(false);
    expect(draft.length).toBe(MAX_NOTE_LENGTH + 1);
    expect(draft.status).toEqual({ kind: "too-long" });
  });

  it("shows the server's error for the text it refused", () => {
    const draft = describeNoteDraft({
      draft: "Something",
      saved: null,
      failed: { body: "Something", error: "Could not save" },
    });
    expect(draft.status).toEqual({ kind: "error", message: "Could not save" });
    expect(draft.canSave).toBe(true);
  });

  it("drops the server's error once the text is edited", () => {
    const draft = describeNoteDraft({
      draft: "Something else",
      saved: null,
      failed: { body: "Something", error: "Could not save" },
    });
    expect(draft.status).toEqual({ kind: "unsaved" });
  });

  it("prefers the length warning over a stale server error", () => {
    const draft = describeNoteDraft({
      draft: "a".repeat(MAX_NOTE_LENGTH + 1),
      saved: null,
      failed: {
        body: "a".repeat(MAX_NOTE_LENGTH + 1),
        error: "Could not save",
      },
    });
    expect(draft.status).toEqual({ kind: "too-long" });
  });
});
