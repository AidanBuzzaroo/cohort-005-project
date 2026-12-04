import { describe, type NoteDraft, type SavedNote } from "./lib/draft";

export type { NoteDraft, NoteDraftStatus, SavedNote } from "./lib/draft";

/**
 * What the Lesson page's note form should show for the text in the box:
 * whether Save is enabled, the character count, and one status line.
 * The server trims before it stores, so the draft is compared trimmed.
 */
export function describeNoteDraft(input: {
  draft: string;
  saved: SavedNote | null;
  error?: string;
}): NoteDraft {
  return describe(input);
}
