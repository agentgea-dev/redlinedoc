"use client";

import { useState, useEffect, useCallback } from "react";
import type { DiffSpan, DiffResult, SplitColumns } from "@/lib/diff";
import type { Clause } from "@/lib/clauses";
import type { ChangeSummary } from "@/lib/summary";
import { FIXTURES } from "@/lib/fixtures";

interface CompareResponse {
  diff: DiffResult;
  columns: SplitColumns;
  clausesV1: Clause[];
  clausesV2: Clause[];
  change: ChangeSummary;
  summary: { engine: "deterministic" | "llm"; text: string; llmRejected?: boolean };
  llmAvailable: boolean;
  truncated: boolean;
}

type ViewMode = "split" | "inline";

export default function Home() {
  const [v1, setV1] = useState(FIXTURES[0].v1);
  const [v2, setV2] = useState(FIXTURES[0].v2);
  const [normalizeWhitespace, setNormalize] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [explain, setExplain] = useState(true);
  const [view, setView] = useState<ViewMode>("split");
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fixtureId, setFixtureId] = useState(FIXTURES[0].id);

  const compare = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "custom",
          v1,
          v2,
          normalizeWhitespace,
          ignoreCase,
          explain,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || "compare failed");
      setResult(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [v1, v2, normalizeWhitespace, ignoreCase, explain]);

  // Auto-run once on first load so the demo is alive.
  useEffect(() => {
    compare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function loadFixture(id: string) {
    const fx = FIXTURES.find((f) => f.id === id);
    if (!fx) return;
    setFixtureId(id);
    setV1(fx.v1);
    setV2(fx.v2);
  }

  function onUpload(side: "v1" | "v2", file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      if (side === "v1") setV1(text);
      else setV2(text);
    };
    reader.readAsText(file);
  }

  async function exportPdf() {
    if (!result) return;
    const { buildRedlinePdf } = await import("@/lib/pdf");
    const doc = buildRedlinePdf({
      title: `${FIXTURES.find((f) => f.id === fixtureId)?.name || "Custom comparison"}`,
      summaryText: result.summary.text,
      summaryEngine: result.summary.engine,
      change: result.change,
      spans: result.diff.spans,
      clausesV1: result.clausesV1,
      clausesV2: result.clausesV2,
    });
    doc.save("redline-report.pdf");
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">RedlineDoc</h1>
        <p className="text-sm text-slate-600">
          Deterministic document compare + clause extractor. Paste two versions of a
          contract, SOW, NDA, or policy — get a word-level redline, extracted key
          clauses, and a plain-language change summary. Export a redline PDF.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded bg-slate-200 px-2 py-0.5">diff &amp; extraction = deterministic engine</span>
          <span className="rounded bg-slate-200 px-2 py-0.5">summary prose = optional LLM (never fabricates)</span>
          {result && (
            <span
              className={`rounded px-2 py-0.5 ${
                result.llmAvailable ? "bg-green-200 text-green-900" : "bg-amber-200 text-amber-900"
              }`}
            >
              {result.llmAvailable ? "LLM available" : "LLM off — deterministic summary"}
            </span>
          )}
        </div>
      </header>

      {/* Fixtures + controls */}
      <section className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Sample docs:</span>
        {FIXTURES.map((f) => (
          <button
            key={f.id}
            onClick={() => loadFixture(f.id)}
            className={`rounded border px-3 py-1 text-sm ${
              fixtureId === f.id ? "border-slate-800 bg-slate-800 text-white" : "border-slate-300 bg-white"
            }`}
          >
            {f.name}
          </button>
        ))}
      </section>

      {/* Input textareas */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(["v1", "v2"] as const).map((side) => (
          <div key={side} className="flex flex-col">
            <div className="mb-1 flex items-center justify-between">
              <label className="text-sm font-semibold">
                {side === "v1" ? "Version 1 (original)" : "Version 2 (revised)"}
              </label>
              <label className="cursor-pointer text-xs text-slate-500 hover:text-slate-800">
                upload .txt
                <input
                  type="file"
                  accept=".txt,text/plain"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && onUpload(side, e.target.files[0])}
                />
              </label>
            </div>
            <textarea
              value={side === "v1" ? v1 : v2}
              onChange={(e) => (side === "v1" ? setV1(e.target.value) : setV2(e.target.value))}
              rows={12}
              className="w-full resize-y rounded border border-slate-300 p-2 font-mono text-xs"
            />
          </div>
        ))}
      </section>

      {/* Options */}
      <section className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={normalizeWhitespace} onChange={(e) => setNormalize(e.target.checked)} />
          normalize whitespace
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} />
          ignore case
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={explain} onChange={(e) => setExplain(e.target.checked)} />
          LLM summary (if key set)
        </label>
        <button
          onClick={compare}
          disabled={loading}
          className="rounded bg-slate-800 px-4 py-1.5 text-white disabled:opacity-50"
        >
          {loading ? "Comparing…" : "Compare"}
        </button>
        {result && (
          <button onClick={exportPdf} className="rounded border border-slate-800 px-4 py-1.5">
            Export redline PDF
          </button>
        )}
      </section>

      {error && (
        <p className="mt-4 rounded bg-red-100 p-3 text-sm text-red-800">Error: {error}</p>
      )}

      {result && (
        <>
          {result.truncated && (
            <p className="mt-4 rounded bg-amber-100 p-2 text-xs text-amber-900">
              Input was very large and has been truncated for diffing.
            </p>
          )}

          {/* Summary */}
          <section className="mt-6 rounded border border-slate-300 bg-white p-4">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="font-semibold">Change summary</h2>
              <span className="text-xs text-slate-500">
                engine: {result.summary.engine}
                {result.summary.llmRejected && " (LLM output rejected as unfaithful → deterministic)"}
              </span>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800">{result.summary.text}</pre>
          </section>

          {/* Clause table */}
          <section className="mt-6 rounded border border-slate-300 bg-white p-4">
            <h2 className="mb-2 font-semibold">Extracted clauses</h2>
            {result.change.changes.length === 0 ? (
              <p className="text-sm text-slate-500">No clause-level changes detected.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-slate-500">
                    <th className="py-1 pr-2">Clause</th>
                    <th className="py-1 pr-2">Version 1</th>
                    <th className="py-1 pr-2">Version 2</th>
                    <th className="py-1">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {result.change.changes.map((c) => (
                    <tr key={c.label} className="border-b last:border-0">
                      <td className="py-1 pr-2 font-medium">{c.label}</td>
                      <td className="py-1 pr-2">{c.before ?? <span className="text-slate-400">—</span>}</td>
                      <td className="py-1 pr-2">{c.after ?? <span className="text-slate-400">—</span>}</td>
                      <td className="py-1">
                        <span
                          className={`rounded px-2 py-0.5 text-xs ${
                            c.kind === "changed"
                              ? "bg-amber-200 text-amber-900"
                              : c.kind === "removed"
                              ? "bg-red-200 text-red-900"
                              : "bg-green-200 text-green-900"
                          }`}
                        >
                          {c.kind}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* Diff view */}
          <section className="mt-6 rounded border border-slate-300 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-semibold">
                Redline{" "}
                <span className="text-xs font-normal text-slate-500">
                  (+{result.diff.addedWords} / −{result.diff.removedWords} words)
                </span>
              </h2>
              <div className="flex gap-1 text-xs">
                <button
                  onClick={() => setView("split")}
                  className={`rounded px-2 py-1 ${view === "split" ? "bg-slate-800 text-white" : "bg-slate-100"}`}
                >
                  Split
                </button>
                <button
                  onClick={() => setView("inline")}
                  className={`rounded px-2 py-1 ${view === "inline" ? "bg-slate-800 text-white" : "bg-slate-100"}`}
                >
                  Inline
                </button>
              </div>
            </div>
            {view === "inline" ? (
              <DiffInline spans={result.diff.spans} />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <DiffColumn title="Version 1" spans={result.columns.left} />
                <DiffColumn title="Version 2" spans={result.columns.right} />
              </div>
            )}
          </section>
        </>
      )}

      <footer className="mt-10 text-xs text-slate-400">
        Deterministic engine (word-level diff + regex clause taxonomy). Optional LLM only
        paraphrases already-computed changes and is validated against fabricating figures.
        Stateless by design — no data leaves the browser except for the optional summary call.
      </footer>
    </main>
  );
}

function DiffInline({ spans }: { spans: DiffSpan[] }) {
  return (
    <p className="whitespace-pre-wrap font-mono text-xs leading-relaxed">
      {spans.map((s, i) => (
        <span
          key={i}
          className={s.type === "added" ? "span-added" : s.type === "removed" ? "span-removed" : ""}
        >
          {s.text}
        </span>
      ))}
    </p>
  );
}

function DiffColumn({ title, spans }: { title: string; spans: DiffSpan[] }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-slate-500">{title}</p>
      <p className="whitespace-pre-wrap rounded bg-slate-50 p-2 font-mono text-xs leading-relaxed">
        {spans.map((s, i) => (
          <span
            key={i}
            className={s.type === "added" ? "span-added" : s.type === "removed" ? "span-removed" : ""}
          >
            {s.text}
          </span>
        ))}
      </p>
    </div>
  );
}
