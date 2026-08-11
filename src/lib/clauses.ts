/**
 * Deterministic clause / key-term extractor.
 *
 * Pure function, no I/O. This is a hand-written regex + keyword taxonomy —
 * intentionally NOT an LLM and NOT a niche library. Same document text always
 * yields the same clauses. If a clause is not found it is honestly reported as
 * absent (never invented).
 *
 * Covers the fields a contract/SOW reviewer compares between versions:
 *   payment amount, payment terms (net-N), contract term/duration, liability,
 *   termination notice, governing law, and effective/expiry dates.
 */

export type ClauseLabel =
  | "Payment Amount"
  | "Payment Terms"
  | "Contract Term"
  | "Liability Cap"
  | "Termination Notice"
  | "Governing Law"
  | "Effective Date";

export interface Clause {
  label: ClauseLabel;
  value: string; // normalised value, e.g. "Rp 150.000.000" or "24 months"
  matchedText: string; // the raw snippet the value was pulled from
}

const ORDER: ClauseLabel[] = [
  "Payment Amount",
  "Payment Terms",
  "Contract Term",
  "Liability Cap",
  "Termination Notice",
  "Governing Law",
  "Effective Date",
];

/** Money: Rp / IDR / USD / $ with . or , thousands + optional decimals. */
const MONEY_RE =
  /(?:Rp\.?|IDR|USD|US\$|\$)\s?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?\b/gi;

/** net 30 / net-45 / within 30 days of invoice. */
const NET_TERMS_RE =
  /\b(?:net[\s-]?\d{1,3}|within\s+\d{1,3}\s+days?)\b/gi;

/** term / duration: "for a period of 24 months", "12 (twelve) months", "2 years". */
const TERM_RE =
  /\b(?:period of\s+)?\d{1,3}\s*(?:\([a-z\s-]+\)\s*)?(?:month|months|year|years|bulan|tahun)\b/gi;

/** liability cap phrasing. */
const LIABILITY_RE =
  /\b(?:liability|liabilit[a-z]*|tanggung\s*jawab)[^.\n]{0,80}?(?:(?:Rp\.?|IDR|USD|US\$|\$)\s?\d[\d.,]*|\d{1,3}(?:\.\d+)?\s*(?:x|times|%)|shall not exceed[^.\n]{0,40})/gi;

/** termination notice period. */
const TERMINATION_RE =
  /\b(?:terminat[a-z]+|pengakhiran)[^.\n]{0,80}?(?:\d{1,3}\s*(?:days?|months?|hari|bulan)\s*(?:notice|written notice|pemberitahuan)?)/gi;

/** governing law jurisdiction. Matches "governed by the laws of X" etc. */
const GOVERNING_RE =
  /\b(?:governed by|governing law|governed in accordance with|hukum yang berlaku)\b[^.\n]{0,40}?laws?\s+of\s+(?:the\s+)?(Indonesia|Singapore|England(?:\s+and\s+Wales)?|New York|California|[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?)/gi;

/** effective / start date, ISO-ish or "1 January 2026". */
const DATE_RE =
  /\b(?:effective(?: date)?|commenc[a-z]+|berlaku(?: sejak)?|mulai)[^.\n]{0,40}?(\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]+\s+\d{4})/gi;

function first(re: RegExp, text: string): RegExpMatchArray | null {
  re.lastIndex = 0;
  const m = re.exec(text);
  return m;
}

function clean(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function extractClauses(text: string): Clause[] {
  const out: Clause[] = [];

  // Payment Amount — prefer a money figure on a line that mentions
  // pay/fee/price/harga/biaya/total (avoids grabbing the liability cap first);
  // fall back to the first money match overall. Fresh RegExp objects avoid
  // stateful lastIndex bugs with the global flag.
  const moneyGlobal = new RegExp(MONEY_RE.source, "gi");
  const moneySingle = new RegExp(MONEY_RE.source, "i");
  const money = Array.from(text.matchAll(moneyGlobal)).map((m) => m[0]);
  if (money.length) {
    const payLine = text
      .split(/\n/)
      .find(
        (l) =>
          /(pay|fee|price|amount|harga|biaya|nilai|total)/i.test(l) &&
          moneySingle.test(l)
      );
    let value = money[0];
    let matched = money[0];
    if (payLine) {
      const m = payLine.match(moneySingle);
      if (m) {
        value = m[0];
        matched = clean(payLine).slice(0, 120);
      }
    }
    out.push({ label: "Payment Amount", value: clean(value), matchedText: matched });
  }

  const net = first(NET_TERMS_RE, text);
  if (net) out.push({ label: "Payment Terms", value: clean(net[0]), matchedText: clean(net[0]) });

  const term = first(TERM_RE, text);
  if (term) out.push({ label: "Contract Term", value: clean(term[0]), matchedText: clean(term[0]) });

  const liab = first(LIABILITY_RE, text);
  if (liab) out.push({ label: "Liability Cap", value: clean(liab[0]).slice(0, 100), matchedText: clean(liab[0]).slice(0, 140) });

  const termi = first(TERMINATION_RE, text);
  if (termi) out.push({ label: "Termination Notice", value: clean(termi[0]).slice(0, 100), matchedText: clean(termi[0]).slice(0, 140) });

  const gov = first(GOVERNING_RE, text);
  if (gov) out.push({ label: "Governing Law", value: clean(gov[1] || gov[0]), matchedText: clean(gov[0]) });

  const date = first(DATE_RE, text);
  if (date) out.push({ label: "Effective Date", value: clean(date[1] || date[0]), matchedText: clean(date[0]) });

  // Stable ordering.
  return out.sort((a, b) => ORDER.indexOf(a.label) - ORDER.indexOf(b.label));
}

export const ALL_CLAUSE_LABELS = ORDER;
