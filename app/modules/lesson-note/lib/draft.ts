import { MAX_NOTE_LENGTH } from "~/lib/notes";

export type SavedNote = { body: string; updatedAt: string };

export type NoteDraftStatus =
  | { kind: "error"; message: string }
  | { kind: "too-long" }
  | { kind: "unsaved" }
  | { kind: "saved"; updatedAt: string }
  | { kind: "blank" };

export type NoteDraft = {
  status: NoteDraftStatus;
  canSave: boolean;
  length: number;
  maxLength: number;
};

export function describe({
  draft,
  saved,
  error,
}: {
  draft: string;
  saved: SavedNote | null;
  error?: string;
}): NoteDraft {
  const body = draft.trim();
  const length = body.length;
  const tooLong = length > MAX_NOTE_LENGTH;
  const changed = body !== saved?.body;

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
