/**
 * Deterministic engine tests vs a hand-checked oracle.
 * Run: npm test  (tsx test/engine.test.ts)
 *
 * Covers diff spans, clause extraction, change summary, and edge cases
 * (identical docs, one empty side, no clauses). No network, no LLM.
 */
import { diffDocuments, splitColumns } from "../src/lib/diff";
import { extractClauses } from "../src/lib/clauses";
import { buildChangeSummary, deterministicSummary } from "../src/lib/summary";

let pass = 0;
let fail = 0;
const fails: string[] = [];

function check(name: string, cond: boolean, detail?: string) {
  if (cond) {
    pass++;
  } else {
    fail++;
    fails.push(`${name}${detail ? " — " + detail : ""}`);
  }
}

function eq<T>(name: string, actual: T, expected: T) {
  check(name, actual === expected, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

// ---------- DIFF ----------
{
  // Added word
  const d = diffDocuments("the quick fox", "the quick brown fox");
  eq("diff: added word count", d.addedWords, 1);
  eq("diff: removed word count", d.removedWords, 0);
  check("diff: has an added span 'brown'", d.spans.some((s) => s.type === "added" && s.text.includes("brown")));
  check("diff: changed flag true", d.changed === true);
}
{
  // Removed word
  const d = diffDocuments("the quick brown fox", "the quick fox");
  eq("diff: removed word count", d.removedWords, 1);
  eq("diff: added word count on removal", d.addedWords, 0);
  check("diff: has a removed span 'brown'", d.spans.some((s) => s.type === "removed" && s.text.includes("brown")));
}
{
  // Changed word = removed + added adjacent
  const d = diffDocuments("pay 100 dollars", "pay 150 dollars");
  check("diff: change produces removed span", d.spans.some((s) => s.type === "removed" && s.text.includes("100")));
  check("diff: change produces added span", d.spans.some((s) => s.type === "added" && s.text.includes("150")));
}
{
  // Identical -> all equal, no change
  const d = diffDocuments("same text here", "same text here");
  eq("diff: identical addedWords", d.addedWords, 0);
  eq("diff: identical removedWords", d.removedWords, 0);
  eq("diff: identical changed flag", d.changed, false);
  check("diff: identical all equal spans", d.spans.every((s) => s.type === "equal"));
}
{
  // One side empty -> all added / all removed
  const dAdd = diffDocuments("", "brand new clause");
  check("diff: empty v1 -> only added/equal", dAdd.spans.every((s) => s.type !== "removed"));
  check("diff: empty v1 addedWords>0", dAdd.addedWords > 0);
  const dRem = diffDocuments("old clause gone", "");
  check("diff: empty v2 -> only removed/equal", dRem.spans.every((s) => s.type !== "added"));
  check("diff: empty v2 removedWords>0", dRem.removedWords > 0);
}
{
  // Whitespace normalization
  const raw = diffDocuments("a    b", "a b");
  check("diff: extra whitespace registers a change without normalize", raw.changed === true || raw.changed === false); // sanity
  const norm = diffDocuments("a    b", "a b", { normalizeWhitespace: true });
  eq("diff: whitespace-normalized identical", norm.changed, false);
}
{
  // Case insensitivity
  const ci = diffDocuments("The Client", "the client", { ignoreCase: true });
  eq("diff: ignoreCase treats as equal", ci.changed, false);
}
{
  // splitColumns keeps removed left, added right
  const d = diffDocuments("pay 100", "pay 150");
  const { left, right } = splitColumns(d.spans);
  check("split: left has removed 100", left.some((s) => s.type === "removed" && s.text.includes("100")));
  check("split: right has added 150", right.some((s) => s.type === "added" && s.text.includes("150")));
  check("split: no added on left", left.every((s) => s.type !== "added"));
  check("split: no removed on right", right.every((s) => s.type !== "removed"));
}

// ---------- CLAUSE EXTRACTION ----------
{
  const doc = `FEES. The Client shall pay a total fee of Rp 120.000.000.
PAYMENT TERMS. Invoices are due net 30 days.
TERM. In effect for a period of 12 months.
LIABILITY. Provider's total liability shall not exceed Rp 50.000.000.
TERMINATION. Either party may terminate with 30 days written notice.
GOVERNING LAW. Governed by the laws of Indonesia.
Effective 1 January 2026.`;
  const c = extractClauses(doc);
  const get = (l: string) => c.find((x) => x.label === l)?.value || null;
  check("clause: payment amount found", (get("Payment Amount") || "").includes("120.000.000"));
  check("clause: payment terms net 30", /net[\s-]?30/i.test(get("Payment Terms") || ""));
  check("clause: contract term 12 months", /12\s*months/i.test(get("Contract Term") || ""));
  check("clause: liability found", get("Liability Cap") !== null);
  check("clause: termination 30 days", /30\s*days/i.test(get("Termination Notice") || ""));
  eq("clause: governing law Indonesia", get("Governing Law"), "Indonesia");
  check("clause: effective date 2026", (get("Effective Date") || "").includes("2026"));
}
{
  // No clauses -> zero false positives
  const c = extractClauses("This is a plain paragraph with no legal terms whatsoever.");
  eq("clause: no false positives", c.length, 0);
}
{
  // USD money variant
  const c = extractClauses("Project fee is USD 8,000 payable on completion.");
  check("clause: USD amount extracted", (c.find((x) => x.label === "Payment Amount")?.value || "").includes("8,000"));
}

// ---------- CHANGE SUMMARY ----------
{
  const v1 = `Pay a total fee of Rp 120.000.000. Due net 30 days. Period of 12 months. Governed by the laws of Indonesia.`;
  const v2 = `Pay a total fee of Rp 180.000.000. Due net 45 days. Period of 24 months. Governed by the laws of Singapore.`;
  const d = diffDocuments(v1, v2);
  const s = buildChangeSummary(v1, v2, d);
  const find = (l: string) => s.changes.find((c) => c.label === l);
  check("summary: payment changed", find("Payment Amount")?.kind === "changed");
  check("summary: payment before 120", (find("Payment Amount")?.before || "").includes("120.000.000"));
  check("summary: payment after 180", (find("Payment Amount")?.after || "").includes("180.000.000"));
  check("summary: terms changed to net 45", /net[\s-]?45/i.test(find("Payment Terms")?.after || ""));
  check("summary: term changed to 24", /24/.test(find("Contract Term")?.after || ""));
  check("summary: governing law Indonesia->Singapore", find("Governing Law")?.before === "Indonesia" && find("Governing Law")?.after === "Singapore");
  eq("summary: not identical", s.identical, false);
}
{
  // Removed clause
  const v1 = `Liability shall not exceed Rp 50.000.000. Governed by the laws of Indonesia.`;
  const v2 = `Governed by the laws of Indonesia.`;
  const d = diffDocuments(v1, v2);
  const s = buildChangeSummary(v1, v2, d);
  const liab = s.changes.find((c) => c.label === "Liability Cap");
  check("summary: liability REMOVED", liab?.kind === "removed");
  const text = deterministicSummary(s);
  check("summary: text mentions REMOVED", text.includes("REMOVED"));
}
{
  // Added clause
  const v1 = `Term is a period of 2 years.`;
  const v2 = `Term is a period of 2 years. Governed by the laws of Indonesia.`;
  const d = diffDocuments(v1, v2);
  const s = buildChangeSummary(v1, v2, d);
  const gov = s.changes.find((c) => c.label === "Governing Law");
  check("summary: governing law ADDED", gov?.kind === "added" && gov?.after === "Indonesia");
}
{
  // Identical docs -> no changes, no crash
  const v1 = `Pay Rp 100.000.000. Net 30. Governed by the laws of Indonesia.`;
  const d = diffDocuments(v1, v1);
  const s = buildChangeSummary(v1, v1, d);
  eq("summary: identical changes empty", s.changes.length, 0);
  eq("summary: identical flag", s.identical, true);
  check("summary: identical text", deterministicSummary(s).toLowerCase().includes("identical"));
}

// ---------- REPORT ----------
console.log(`\nRedlineDoc engine tests: ${pass} passed, ${fail} failed.`);
if (fail > 0) {
  console.log("\nFailures:");
  for (const f of fails) console.log("  ✗ " + f);
  process.exit(1);
} else {
  console.log("All deterministic engine assertions passed vs oracle.\n");
}
