import OpenAI from "openai";
import { ChangeSummary, deterministicSummary, allowedTokens } from "./summary";

/**
 * Optional LLM summary layer.
 *
 * Works with OpenAI cloud or any OpenAI-compatible endpoint (Ollama, vLLM,
 * LiteLLM, 9router) via OPENAI_BASE_URL. When no key is set the app runs fully
 * on the deterministic summary — the LLM path is never a dead button.
 *
 * GUARDRAIL: the LLM is handed the already-computed change list and is
 * FORBIDDEN from inventing clauses or values. Its output is validated: any
 * money-like or duration-like token it produces that we did not give it causes
 * a fallback to the deterministic summary. This is the same "LLM may narrate,
 * never fabricate" pattern proven in the reconcile / wa-lead-qualifier builds.
 */

export const CHAT_MODEL = process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";

export function getChatClient(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({ apiKey, baseURL: process.env.OPENAI_BASE_URL || undefined });
}

export function llmEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

export type SummaryEngine = "deterministic" | "llm";

export interface SummaryResult {
  engine: SummaryEngine;
  text: string;
  /** true when the LLM was tried but its output was rejected as unfaithful. */
  llmRejected?: boolean;
}

/** Extract money / duration / percent tokens from arbitrary prose. */
function riskyTokens(text: string): string[] {
  const out: string[] = [];
  const money = text.match(/(?:Rp\.?|IDR|USD|US\$|\$)\s?\d[\d.,]*/gi) || [];
  const dur = text.match(/\b\d{1,3}\s*(?:days?|months?|years?|hari|bulan|tahun)\b/gi) || [];
  const net = text.match(/\bnet[\s-]?\d{1,3}\b/gi) || [];
  return [...out, ...money, ...dur, ...net].map((t) => t.toLowerCase().replace(/\s+/g, " ").trim());
}

/**
 * Reduce a money/duration token to its numeric core, ignoring separator style
 * (comma vs dot thousands) and currency prefix. "Rp 120.000.000" and
 * "Rp 120,000,000" both -> "120000000"; "net 45" -> "45"; "24 months" -> "24".
 * This lets the validator accept faithful paraphrases that only differ in
 * separator style, while still catching genuinely invented numbers.
 */
function numericCore(tok: string): string {
  const digits = tok.replace(/[^\d]/g, "");
  return digits;
}

/**
 * Validate that the LLM prose only references figures we supplied. A money /
 * duration token is accepted only if its numeric core matches the numeric core
 * of some allowed value (separator-insensitive). Anything else is treated as a
 * fabrication and triggers a fallback to the deterministic summary.
 */
export function isFaithful(text: string, s: ChangeSummary): boolean {
  const allowed = allowedTokens(s);
  const allowedCores = new Set<string>();
  for (const a of allowed) {
    // capture every number embedded in an allowed value
    const nums = a.match(/\d[\d.,]*/g) || [];
    for (const n of nums) allowedCores.add(numericCore(n));
  }
  for (const tok of riskyTokens(text)) {
    const core = numericCore(tok);
    if (!core) continue; // no digits -> not a figure
    if (!allowedCores.has(core)) return false;
  }
  return true;
}

export async function summarizeWithLLM(s: ChangeSummary): Promise<SummaryResult> {
  const client = getChatClient();
  const deterministic = deterministicSummary(s);
  if (!client) return { engine: "deterministic", text: deterministic };

  // Nothing changed -> no need to call the model.
  if (s.identical && s.changes.length === 0) {
    return { engine: "deterministic", text: deterministic };
  }

  const changeList = s.changes
    .map((c) => {
      if (c.kind === "changed") return `${c.label}: ${c.before} -> ${c.after}`;
      if (c.kind === "removed") return `${c.label}: REMOVED (was ${c.before})`;
      return `${c.label}: ADDED (${c.after})`;
    })
    .join("\n");

  try {
    const resp = await client.chat.completions.create({
      model: CHAT_MODEL,
      temperature: 0,
      max_tokens: 220,
      messages: [
        {
          role: "system",
          content:
            "You are a contract-review assistant. You are given a list of clause changes that were ALREADY computed between two document versions. Write a short plain-language summary (max 4 sentences) a non-lawyer can understand, flagging anything that increases the client's risk or cost. STRICT RULES: Only reference the clauses and values in the provided list. Never invent, alter, round, or add any number, amount, duration, or clause. No markdown headers, no preamble.",
        },
        {
          role: "user",
          content: `Clause changes:\n${changeList}\n\nWord counts: ${s.addedWords} added, ${s.removedWords} removed.\nWrite the summary.`,
        },
      ],
    });
    const text = resp.choices[0]?.message?.content?.trim() || "";
    if (!text || !isFaithful(text, s)) {
      return { engine: "deterministic", text: deterministic, llmRejected: true };
    }
    return { engine: "llm", text };
  } catch {
    return { engine: "deterministic", text: deterministic };
  }
}
