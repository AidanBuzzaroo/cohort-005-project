import { MAX_NOTE_LENGTH } from "~/lib/notes";

export type SavedNote = { body: string; updatedAt: string };

export type NoteDraftStatus =
  | { kind: "error"; message: string }
  | { kind: "too-long" }
  | { kind: "unsaved" }
  | { kind: "saved"; updatedAt: string }
  | { kind: "blank" };

/** A save the server refused, and the text that was in the box when it did. */
export type FailedSave = { body: string; error: string };

export type NoteDraftInput = {
  draft: string;
  saved: SavedNote | null;
  failed?: FailedSave;
};

export type NoteDraft = {
  status: NoteDraftStatus;
  canSave: boolean;
  length: number;
  maxLength: number;
};

export function describeDraft({
  draft,
  saved,
  failed,
}: NoteDraftInput): NoteDraft {
  const body = draft.trim();
  const length = body.length;
  const tooLong = length > MAX_NOTE_LENGTH;
  const changed = body !== saved?.body;
  // Once the Student edits the text, the server's error is about other text.
  const error = failed?.body === draft ? failed.error : undefined;

  return {
    status: statusOf({ length, tooLong, changed, saved, error }),
    canSave: length > 0 && !tooLong && changed,
    length,
    maxLength: MAX_NOTE_LENGTH,
  };
}

function statusOf({
  length,
  tooLong,
  changed,
  saved,
  error,
}: {
  length: number;
  tooLong: boolean;
  changed: boolean;
  saved: SavedNote | null;
  error?: string;
}): NoteDraftStatus {
  if (tooLong) return { kind: "too-long" };
  if (error) return { kind: "error", message: error };
  if (changed && length > 0) return { kind: "unsaved" };
  if (saved && !changed) return { kind: "saved", updatedAt: saved.updatedAt };
  return { kind: "blank" };
}
