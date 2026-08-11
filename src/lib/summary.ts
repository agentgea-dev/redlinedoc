import { extractClauses, Clause, ClauseLabel, ALL_CLAUSE_LABELS } from "./clauses";
import { DiffResult } from "./diff";

/**
 * Deterministic change summary.
 *
 * Compares the clauses extracted from v1 and v2 and produces a structured list
 * of changes. This is the SINGLE SOURCE OF TRUTH for what changed. The optional
 * LLM layer is only allowed to paraphrase this list — it may never introduce a
 * clause or value that is not here.
 */

export type ChangeKind = "added" | "removed" | "changed" | "unchanged";

export interface ClauseChange {
  label: ClauseLabel;
  kind: ChangeKind;
  before: string | null;
  after: string | null;
}

export interface ChangeSummary {
  changes: ClauseChange[]; // only added/removed/changed (unchanged filtered out)
  addedWords: number;
  removedWords: number;
  identical: boolean;
}

function byLabel(clauses: Clause[]): Map<ClauseLabel, string> {
  const m = new Map<ClauseLabel, string>();
  for (const c of clauses) m.set(c.label, c.value);
  return m;
}

/** Build the structured change list from the two clause sets + diff stats. */
export function buildChangeSummary(
  v1: string,
  v2: string,
  diff: DiffResult
): ChangeSummary {
  const a = byLabel(extractClauses(v1));
  const b = byLabel(extractClauses(v2));

  const changes: ClauseChange[] = [];
  for (const label of ALL_CLAUSE_LABELS) {
    const before = a.get(label) ?? null;
    const after = b.get(label) ?? null;
    if (before === null && after === null) continue;
    if (before !== null && after === null) {
      changes.push({ label, kind: "removed", before, after: null });
    } else if (before === null && after !== null) {
      changes.push({ label, kind: "added", before: null, after });
    } else if (before !== after) {
      changes.push({ label, kind: "changed", before, after });
    }
    // equal values are dropped (unchanged)
  }

  return {
    changes,
    addedWords: diff.addedWords,
    removedWords: diff.removedWords,
    identical: !diff.changed,
  };
}

/** Deterministic plain-language summary built ONLY from the change list. */
export function deterministicSummary(s: ChangeSummary): string {
  if (s.identical && s.changes.length === 0) {
    return "No changes detected — the two versions are identical.";
  }
  const lines: string[] = [];
  const n = s.changes.length;
  lines.push(
    `${n} clause change${n === 1 ? "" : "s"} detected (${s.addedWords} words added, ${s.removedWords} removed).`
  );
  for (const c of s.changes) {
    if (c.kind === "changed") {
      lines.push(`• ${c.label}: ${c.before} → ${c.after}`);
    } else if (c.kind === "removed") {
      lines.push(`• ${c.label}: REMOVED (was ${c.before})`);
    } else if (c.kind === "added") {
      lines.push(`• ${c.label}: ADDED (${c.after})`);
    }
  }
  return lines.join("\n");
}

/** The set of tokens the LLM is allowed to reference (labels + values). */
export function allowedTokens(s: ChangeSummary): Set<string> {
  const set = new Set<string>();
  for (const c of s.changes) {
    set.add(c.label.toLowerCase());
    if (c.before) set.add(c.before.toLowerCase());
    if (c.after) set.add(c.after.toLowerCase());
  }
  return set;
}
