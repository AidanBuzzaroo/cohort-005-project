import {
  describeDraft,
  type NoteDraft,
  type NoteDraftInput,
} from "./lib/draft";

export type {
  FailedSave,
  NoteDraft,
  NoteDraftInput,
  NoteDraftStatus,
  SavedNote,
} from "./lib/draft";

/**
 * What the Lesson page's note form should show for the text in the box:
 * whether Save is enabled, the character count, and one status line.
 * The server trims before it stores, so the draft is compared trimmed.
 * A failed save's error shows only while the box still holds what was sent.
 */
export function describeNoteDraft(input: NoteDraftInput): NoteDraft {
  return describeDraft(input);
}
