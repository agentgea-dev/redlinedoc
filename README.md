# RedlineDoc — Document Compare + Clause Extractor

Paste two versions of a contract (or SOW / NDA / policy / MoU) and get, instantly:

1. a **word-level redline** (added = green, removed = red strikethrough), side-by-side or inline
2. an **extracted-clause table** (payment, terms, contract term, liability, termination, governing law, effective date) with before/after and change type
3. a **plain-language change summary** — deterministic by default, optionally polished by an LLM that is **not allowed to invent figures**
4. a downloadable **redline PDF report**

> Built to demonstrate document-automation / contract-review engineering for freelance clients.
> Tech: **Next.js 14 (App Router) · TypeScript · Tailwind · `diff` · jsPDF · Zod**. Runs client-first, zero required env — Vercel-deployable as-is. *[Live demo link placeholder]*

---

## Who it's for

Upwork / freelance clients who post:

- "compare two contract versions" / "PDF redline / track-changes tool"
- "extract clauses/fields from our agreements"
- "document parsing & automation" / "legal document review tool"

Buyers: boutique legal/ops teams, procurement, agencies managing many client contracts, compliance consultants — anyone comparing document revisions by hand. Typical engagement **$300–$2k fixed**, frequently with ongoing work (add document types, extract new fields, integrate to a DMS).

## The wow-factor: the engine is real, not a wrapper

The value is **not** a chatbot and **not** a fetch-to-chart dashboard. It's a genuinely testable, deterministic document-processing engine:

- **`diffDocuments`** — word-level diff (Myers/LCS via the `diff` library), with optional whitespace-normalization and case-insensitive toggles. Pure function, same input → same output.
- **`extractClauses`** — a hand-written **regex + keyword taxonomy** (not an LLM, not a niche lib) that pulls payment amounts (Rp / IDR / USD / $), net-terms, contract term, liability cap, termination notice, governing law, and effective date. If a clause isn't there, it's honestly reported absent — never fabricated.
- **`buildChangeSummary`** — diffs the two clause sets into a structured `changed / added / removed` list. **This is the single source of truth.**

All three are covered by an oracle test suite (`npm test`, 46 assertions incl. edge cases).

## The LLM layer is optional and cannot lie

By default the summary is a deterministic template built straight from the change list. If you set an OpenAI-compatible key, the LLM **paraphrases that same list** into a risk-aware plain-language note. It is handed the already-computed changes and is **forbidden from introducing any clause or figure that isn't in the list**. Its output is validated: any money/duration token whose numeric core isn't in the allowed set causes an automatic fallback to the deterministic summary (separator style — `120.000.000` vs `120,000,000` — is reconciled so faithful paraphrases aren't wrongly rejected).

This "engine computes the facts, LLM only narrates" pattern is verified live against a local endpoint (see `BUILD.md`).

## Run it

```bash
npm install
npm run dev      # http://localhost:3000  — demo is alive on load (fixtures pre-loaded)
npm run build    # clean production build (Vercel-ready)
npm test         # deterministic engine vs oracle (46 assertions)
```

### Optional LLM summary

Copy `.env.example` → `.env` and set:

```bash
OPENAI_API_KEY=...
OPENAI_BASE_URL=https://api.openai.com/v1   # or any OpenAI-compatible endpoint (Ollama, vLLM, LiteLLM, 9router)
OPENAI_CHAT_MODEL=gpt-4o-mini
```

Without a key the app is fully functional — the LLM path is an upgrade, never a dead button.

## 20-second demo script

1. Open the deployed URL — the **Service Agreement (v1 → v2)** fixture is already loaded and compared.
2. See the side-by-side redline: payment, term, notice period, governing law all highlighted.
3. Read the clause table: `Payment Amount: Rp 120.000.000 → Rp 180.000.000`, `Contract Term: 12 → 24 months`, `Liability Cap: REMOVED`, `Governing Law: Indonesia → Singapore`.
4. Read the plain-language summary (LLM if a key is set, deterministic otherwise).
5. Click **Export redline PDF** → a report downloads.
6. Try the **NDA** or **Statement of Work** samples (the SOW pair is intentionally identical → "no changes detected", shown honestly).

## Architecture

```
paste / upload .txt (client)
        │
        ▼
 /api/compare  ──►  diffDocuments ──► word-level spans (+/- counts)
                    extractClauses ─► clauses(v1), clauses(v2)
                    buildChangeSummary ─► structured change list  ◄── source of truth
                    summarizeWithLLM (optional) ─► paraphrase, validated
        │
        ▼
 UI: redline (split/inline) · clause table · summary · Export PDF (jsPDF, client-side)
```

## Suggested price

- **Fixed build (this tool, customised to a client's document types):** $300 – $2,000.
- **Ongoing / hourly:** add document types, new extracted fields, DMS/Drive/SharePoint integration, batch folder compare, risk-clause highlighting.

## Honest limitations (by design for a 1-day scope)

- **Stateless / no DB / no auth** — a deliberate choice for a demo utility. Saved versions, history, and team review are "Pro" scope.
- **Input is plain text** (paste or `.txt` upload). Full PDF/DOCX parsing (pdfjs-dist / mammoth) is **not** included — it's on the Pro list. For a real deployment you'd add a parse step in front of the engine.
- **Clause extraction is a regex + keyword taxonomy**, not AI. It's deterministic and testable, but tuned to common English/Indonesian contract phrasing — new document families need taxonomy additions (exactly the recurring work these clients pay for).
- **The LLM summary is optional and only paraphrases** the deterministic change list. It never sources diffs or clauses.

## Pro / roadmap (the recurring-work story)

- Upload full **PDF / DOCX** (pdfjs-dist, mammoth) instead of paste
- Save versions + comparison history, team review/approval
- Batch-compare a folder of documents
- More document types (lease, employment, procurement) & extracted fields (party names, signatories)
- Risk-clause highlighting + auto-generated review memo
- Google Drive / SharePoint / DMS integration
