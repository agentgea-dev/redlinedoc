# BUILD.md — RedlineDoc (2026-08-01)

Idea: `ideas/2026-08-01.md` #1 RECOMMENDED (RedlineDoc — document compare + clause extractor).
Lane: document/PDF processing — the largest untouched gap across the 12 prior staging builds.

## Done (works, verified)

- **Deterministic engine (written first, pure TS, I/O-free):**
  - `diffDocuments` — word-level diff via `diff` (`diffWordsWithSpace`), with `normalizeWhitespace` + `ignoreCase` options; returns spans + added/removed word counts + `changed` flag. `splitColumns` for side-by-side.
  - `extractClauses` — hand-written regex + keyword taxonomy: Payment Amount (Rp/IDR/USD/$), Payment Terms (net-N), Contract Term, Liability Cap, Termination Notice, Governing Law, Effective Date. Stable ordering; absent clauses reported absent, never invented.
  - `buildChangeSummary` — diffs v1/v2 clause sets → structured `changed/added/removed` list = single source of truth. `deterministicSummary` renders it to prose.
- **Oracle test suite:** `npm test` → **46/46 pass**. Covers diff (added/removed/changed span, identical→all-equal, one-side-empty, whitespace-normalize, ignore-case, split columns), clause extraction (7 fields correct, zero false positives on plain text, USD variant), change summary (changed/removed/added kinds, identical short-circuit).
- **Dual-engine summary + guardrail:** LLM optional via `OPENAI_API_KEY`/`OPENAI_BASE_URL`. `isFaithful` extracts money/duration/net tokens from LLM prose, reduces each to a numeric core (separator-insensitive), and rejects any figure whose core isn't in the allowed set → falls back to deterministic. Verified: faithful paraphrase (dot AND comma separators) passes; fabricated `Rp 999.999.999` and `36 months` rejected.
- **LLM path tested LIVE via local 9router** (`127.0.0.1:20128/v1`, model `groq/llama-3.3-70b-versatile`):
  - `explain=true` on the service-agreement fixture → `engine: llm`, no rejection, every cited figure traces to the change list. Path is live, not dead code.
  - identical `sow` fixture with `explain=true` → short-circuits to `engine: deterministic`, "No changes detected — identical." (no wasted call, no crash).
- **UI (`/`):** dual textareas + `.txt` upload (client FileReader), sample-doc buttons (3 fixtures), whitespace/case/LLM toggles, Compare button, split/inline redline toggle, extracted-clause change table, summary panel (shows engine + rejection note), Export redline PDF. Auto-runs on load so the demo is alive. Honest badges ("diff & extraction = engine; summary = optional LLM").
- **PDF export** (`buildRedlinePdf`, jsPDF, client-side): header + summary + change table + word-level redline (added green / removed red strikethrough). Verified generates valid 35KB `%PDF` file.
- **Build:** `npm run build` → **clean, 0 errors**, TypeScript validated, static generation OK. `/` = 3.88 kB, `/api/compare` dynamic. Vercel-ready, zero required env.

## Bugs found & fixed during build (real, not cosmetic)

1. **Governing-law regex missed sentence-initial "Governed by..."** — `GOVERNING_RE` lacked the `i` flag, so capitalized "Governed" didn't match lowercase pattern. Added `i` flag + required `laws of` bridge to the jurisdiction. Fixed 3 failing assertions.
2. **Payment amount dropped on Rp fixtures** — stateful global-regex `lastIndex` corruption: calling `MONEY_RE.test()` after `matchAll` advanced the shared regex state. Replaced with fresh `RegExp` objects per use. Fixed 3 failing assertions.
3. **Guardrail over-rejected faithful LLM output** — validator compared `120.000.000` (extracted, Indonesian dot-thousands) vs `120,000,000` (LLM, comma-thousands) as different tokens, killing every LLM summary. Rewrote `isFaithful` to compare numeric cores (all separators stripped). LLM path went from always-rejected → correctly accepted for faithful output while still catching fabrication.

## Stubbed / not done (honest, on Pro list in README)

- **PDF/DOCX upload parsing** — NOT built. Input is plain text (paste or `.txt`). pdfjs-dist/mammoth deferred to Pro; documented as a design choice, not hidden. Engine is the priority per scout note; not sacrificed for a rewelparser.
- **No persistence / auth / history** — stateless by design (demo utility). Save/history/team review = Pro.
- **Clause taxonomy is English/Indonesian contract phrasing** — tuned to common patterns; new document families need taxonomy additions (this is the recurring-work story, stated in README).

## Next steps

1. Deploy to Vercel (zero env → full demo: fixtures + diff + clauses + deterministic summary + PDF). Set `OPENAI_*` for LLM summary.
2. If promoted: add PDF/DOCX parse step in front of the engine (biggest client ask).
3. Expand clause taxonomy + add extracted-field configurability.

## Reuse

- Dual-engine + "LLM forbidden to fabricate" + numeric-token validator pattern from `staging/2026-07-28-reconcile` (adapted from currency-token to numeric-core matching).
- 9router local LLM test pattern (`127.0.0.1:20128`) from `staging/2026-07-18-ai-doc-qa`.
- Zod body validation + fixture-mode API from reconcile.
- `diff` library used for the LCS/Myers core (not hand-rolled) per scout note; clause taxonomy hand-written to prove the skill.
