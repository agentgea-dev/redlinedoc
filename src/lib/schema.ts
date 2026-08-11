import { z } from "zod";

export const CompareBodySchema = z.object({
  mode: z.enum(["fixture", "custom"]).default("fixture"),
  fixtureId: z.string().optional(),
  v1: z.string().optional(),
  v2: z.string().optional(),
  normalizeWhitespace: z.boolean().default(false),
  ignoreCase: z.boolean().default(false),
  explain: z.boolean().default(false),
});

export type CompareBody = z.infer<typeof CompareBodySchema>;

// Guard rails against pathological inputs.
export const MAX_CHARS = 200_000; // ~40k words; warn beyond this in the UI
