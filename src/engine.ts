// The shared interface every decision engine follows.
// An engine only SUGGESTS. The policy (src/policy.ts) decides.
// Swapping engines means passing a different object with this shape; the
// policy does not change.

import type { ClueSnapshot } from "./signals.ts";

// One step of the ladder: a tier and an effort (Pi thinking level).
export type Step = { tier: string; effort: string };

export type EngineInput = {
  ladder: Step[]; // from policy.yaml, lowest first (cheap:low, cheap:high, middle:low, ...)
  current: Step; // the step the last call used
  clues: ClueSnapshot;
  // The written task: a helper's spec, or the lead's task text. null when not known.
  // Engine 2 reads it; engine 1 ignores it. It can only move the SUGGESTION:
  // floors are applied after the engine, so task text can never go below a floor.
  task?: string | null;
};

export type EngineSuggestion = {
  tier: string; // the tier the engine thinks the next call should use
  effort: string | null; // reasoning effort; null = no opinion (keep it within the same tier)
  confidence: number; // 0 to 1
  reasons: string[]; // plain-language reasons, for the trace and /route
};

export type Engine = {
  name: string;
  suggest(input: EngineInput): EngineSuggestion;
  // Optional: work that must happen before suggest() and may take time, such as
  // asking a hosted decision model (engine 2). The plugin awaits it before each
  // decision; suggest() itself stays quick and has no side effects.
  prepare?(input: EngineInput): Promise<void>;
};
