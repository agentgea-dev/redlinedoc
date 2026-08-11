import { NextRequest, NextResponse } from "next/server";
import { CompareBodySchema, MAX_CHARS } from "@/lib/schema";
import { diffDocuments, splitColumns } from "@/lib/diff";
import { extractClauses } from "@/lib/clauses";
import { buildChangeSummary, deterministicSummary } from "@/lib/summary";
import { summarizeWithLLM, llmEnabled } from "@/lib/llm";
import { getFixture } from "@/lib/fixtures";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body;
  try {
    body = CompareBodySchema.parse(await req.json());
  } catch (e) {
    return NextResponse.json(
      { error: "invalid_body", detail: (e as Error).message },
      { status: 400 }
    );
  }

  let v1: string;
  let v2: string;

  if (body.mode === "fixture") {
    const fx = getFixture(body.fixtureId || "service-agreement");
    if (!fx) {
      return NextResponse.json({ error: "unknown_fixture" }, { status: 404 });
    }
    v1 = fx.v1;
    v2 = fx.v2;
  } else {
    v1 = body.v1 ?? "";
    v2 = body.v2 ?? "";
    if (!v1 && !v2) {
      return NextResponse.json(
        { error: "empty_input", detail: "Provide at least one of v1 / v2." },
        { status: 400 }
      );
    }
  }

  const truncated = v1.length > MAX_CHARS || v2.length > MAX_CHARS;
  v1 = v1.slice(0, MAX_CHARS);
  v2 = v2.slice(0, MAX_CHARS);

  const diff = diffDocuments(v1, v2, {
    normalizeWhitespace: body.normalizeWhitespace,
    ignoreCase: body.ignoreCase,
  });
  const columns = splitColumns(diff.spans);
  const clausesV1 = extractClauses(v1);
  const clausesV2 = extractClauses(v2);
  const change = buildChangeSummary(v1, v2, diff);

  let summary = { engine: "deterministic" as const, text: deterministicSummary(change) } as {
    engine: "deterministic" | "llm";
    text: string;
    llmRejected?: boolean;
  };
  if (body.explain && llmEnabled()) {
    summary = await summarizeWithLLM(change);
  }

  return NextResponse.json({
    diff,
    columns,
    clausesV1,
    clausesV2,
    change,
    summary,
    llmAvailable: llmEnabled(),
    truncated,
  });
}

export function GET() {
  return NextResponse.json({
    ok: true,
    llmAvailable: llmEnabled(),
    hint: "POST { mode: 'fixture', fixtureId: 'service-agreement', explain: true } to compare the seeded contract versions.",
  });
}
