// Switch-cost calculator: before changing model, estimate what the NEXT call
// costs if we STAY on the current model and if we SWITCH to another one.
// Brief: "from the current prefix size, whether the cache is still warm (time
// since the last call against the provider's cache lifetime) and the
// provider's prices, including the premium for writing a new cache."
//
// It only estimates. It does not decide. The policy decides (later step).

// Prices in US dollars per 1 million tokens, as on a provider's price sheet.
export type ModelPrices = {
  input: number; // normal (uncached) input
  cacheRead: number; // input read from the prompt cache (cheap)
  cacheWrite: number; // input written into the cache (the "premium"; equals input if the provider has no premium)
  output: number;
  cacheLifetimeSeconds: number; // how long the provider keeps an unused cache
};

export type CallShape = {
  prefixTokens: number; // tokens already sent before (the conversation so far)
  newTokens: number; // tokens added since the last call (e.g. a tool result)
  outputTokens: number; // expected answer length (same guess for both models)
};

export type CacheState = {
  secondsSinceCacheLastUsed: number; // time since this model's cache was last used (a call or a refresh)
  cacheResetSinceLastCall: boolean; // true after a compaction: the start of the prompt changed
};

export type SwitchEstimate = {
  stayUsd: number;
  switchUsd: number;
  stayCacheWarm: boolean;
  extraCostOfSwitchingUsd: number; // switchUsd - stayUsd (negative = switching is cheaper even now)
  savingPerLaterCallUsd: number; // how much each later call is cheaper on the new model
  breakEvenCalls: number | null; // later calls needed to win back the extra cost (null = never)
};

const PER_TOKEN = 1 / 1_000_000;

// Is the current model's cache still usable for the next call?
export function cacheIsWarm(prices: ModelPrices, cache: CacheState): boolean {
  return !cache.cacheResetSinceLastCall && cache.secondsSinceCacheLastUsed < prices.cacheLifetimeSeconds;
}

// Cost of one call. Warm: the old prefix is read from the cache, the new part
// is written to it. Cold: everything is written to the cache again.
export function callCostUsd(prices: ModelPrices, shape: CallShape, warm: boolean): number {
  const inputUsd = warm
    ? shape.prefixTokens * prices.cacheRead + shape.newTokens * prices.cacheWrite
    : (shape.prefixTokens + shape.newTokens) * prices.cacheWrite;
  return (inputUsd + shape.outputTokens * prices.output) * PER_TOKEN;
}

export function estimateSwitch(
  current: ModelPrices,
  target: ModelPrices,
  shape: CallShape,
  currentCache: CacheState,
): SwitchEstimate {
  const stayCacheWarm = cacheIsWarm(current, currentCache);
  const stayUsd = callCostUsd(current, shape, stayCacheWarm);
  // The target model has no cache of this conversation, so the first call is cold.
  // (Simplification: if the target was used earlier in the task, part of its old
  // cache might still be warm. Not counted; see DESIGN.md.)
  const switchUsd = callCostUsd(target, shape, false);

  // After the switch, both models would be warm on later calls. Compare them.
  // (Simplification: assumes later calls look like this one; real prefixes grow.)
  const laterStay = callCostUsd(current, shape, true);
  const laterSwitch = callCostUsd(target, shape, true);
  const savingPerLaterCallUsd = laterStay - laterSwitch;

  const extraCostOfSwitchingUsd = switchUsd - stayUsd;
  let breakEvenCalls: number | null;
  if (extraCostOfSwitchingUsd <= 0) breakEvenCalls = 0; // switching already pays on this call
  else if (savingPerLaterCallUsd <= 0) breakEvenCalls = null; // never pays back
  else breakEvenCalls = Math.ceil(extraCostOfSwitchingUsd / savingPerLaterCallUsd);

  return { stayUsd, switchUsd, stayCacheWarm, extraCostOfSwitchingUsd, savingPerLaterCallUsd, breakEvenCalls };
}

// An effort change on the SAME model (no model switch). Same prices before and
// after. Pi sends the conversation unchanged (observations/2026-12-08-switch-test.md),
// but whether the provider keeps its cache is up to the provider:
//   keepsCache true  -> the next call is as warm as staying would be
//   keepsCache false -> the next call is cold
//   keepsCache null  -> unknown: counted as cold (the cautious choice; PROPOSED)
// The output length is guessed the same for both efforts, so there is no
// saving per later call (simplification: lower effort usually writes fewer
// thinking tokens; see KNOWN_GAPS.md).
export function estimateEffortChange(
  prices: ModelPrices,
  shape: CallShape,
  cache: CacheState,
  keepsCache: boolean | null,
): SwitchEstimate {
  const stayCacheWarm = cacheIsWarm(prices, cache);
  const stayUsd = callCostUsd(prices, shape, stayCacheWarm);
  const switchUsd = callCostUsd(prices, shape, stayCacheWarm && keepsCache === true);
  const extraCostOfSwitchingUsd = switchUsd - stayUsd;
  const breakEvenCalls = extraCostOfSwitchingUsd <= 0 ? 0 : null;
  return { stayUsd, switchUsd, stayCacheWarm, extraCostOfSwitchingUsd, savingPerLaterCallUsd: 0, breakEvenCalls };
}
