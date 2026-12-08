// The shared interface every decision engine follows.
// An engine only SUGGESTS. The policy (src/policy.ts) decides.
// Swapping engines means passing a different object with this shape; the
// policy does not change.

import type { ClueSnapshot } from "./signals.ts";

export type EngineInput = {
  tiers: string[]; // from policy.yaml, lowest first
  currentTier: string;
  clues: ClueSnapshot;
};

export type EngineSuggestion = {
  tier: string; // the tier the engine thinks the next call should use
  effort: string | null; // reasoning effort; null = keep the model's default
  confidence: number; // 0 to 1
  reasons: string[]; // plain-language reasons, for the trace and /route
};

export type Engine = {
  name: string;
  suggest(input: EngineInput): EngineSuggestion;
};
