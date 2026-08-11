import { diffWordsWithSpace } from "diff";

/**
 * Deterministic word-level document diff.
 *
 * Pure function: same input -> same output, no I/O, no randomness.
 * Built on the `diff` library's Myers/LCS `diffWordsWithSpace`, then
 * normalised into a stable span shape the UI and PDF export both consume.
 */

export type SpanType = "equal" | "added" | "removed";

export interface DiffSpan {
  type: SpanType;
  text: string;
}

export interface DiffOptions {
  /** Collapse runs of whitespace to a single space before diffing. */
  normalizeWhitespace?: boolean;
  /** Case-insensitive comparison (original casing preserved in output text). */
  ignoreCase?: boolean;
}

export interface DiffResult {
  spans: DiffSpan[];
  addedWords: number;
  removedWords: number;
  changed: boolean;
}

function countWords(text: string): number {
  const t = text.trim();
  if (!t) return 0;
  return t.split(/\s+/).length;
}

/**
 * Compute a word-level diff between two document versions.
 *
 * - Added text  -> span.type === "added"   (present in v2, not v1)
 * - Removed text-> span.type === "removed" (present in v1, not v2)
 * - A "changed" word appears as a removed span immediately followed by an
 *   added span (old text struck, new text inserted) — the standard redline
 *   representation.
 */
export function diffDocuments(
  v1: string,
  v2: string,
  opts: DiffOptions = {}
): DiffResult {
  const a = opts.normalizeWhitespace ? v1.replace(/\s+/g, " ").trim() : v1;
  const b = opts.normalizeWhitespace ? v2.replace(/\s+/g, " ").trim() : v2;

  const parts = diffWordsWithSpace(a, b, { ignoreCase: !!opts.ignoreCase });

  const spans: DiffSpan[] = [];
  let addedWords = 0;
  let removedWords = 0;

  for (const p of parts) {
    if (p.added) {
      spans.push({ type: "added", text: p.value });
      addedWords += countWords(p.value);
    } else if (p.removed) {
      spans.push({ type: "removed", text: p.value });
      removedWords += countWords(p.value);
    } else {
      spans.push({ type: "equal", text: p.value });
    }
  }

  return {
    spans,
    addedWords,
    removedWords,
    changed: addedWords > 0 || removedWords > 0,
  };
}

/** Split diff spans into two aligned columns for side-by-side rendering. */
export interface SplitColumns {
  left: DiffSpan[]; // v1 side: equal + removed
  right: DiffSpan[]; // v2 side: equal + added
}

export function splitColumns(spans: DiffSpan[]): SplitColumns {
  const left: DiffSpan[] = [];
  const right: DiffSpan[] = [];
  for (const s of spans) {
    if (s.type === "equal") {
      left.push(s);
      right.push(s);
    } else if (s.type === "removed") {
      left.push(s);
    } else {
      right.push(s);
    }
  }
  return { left, right };
}
