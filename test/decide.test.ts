// Tests for the policy's decide() (src/policy.ts) with the real policy.yaml.
// Prices are EXAMPLE prices (not real), in the brief's ratios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPolicy, decide } from "../src/policy.ts";
import { estimateSwitch, type ModelPrices, type CacheState } from "../src/switch-cost.ts";
import type { EngineSuggestion } from "../src/engine.ts";

const policy = loadPolicy("policy.yaml");
const prices: Record<string, ModelPrices> = {
  cheap: { input: 1, cacheRead: 0.05, cacheWrite: 1.25, output: 5, cacheLifetimeSeconds: 300 },
  middle: { input: 2.5, cacheRead: 0.125, cacheWrite: 3.125, output: 12.5, cacheLifetimeSeconds: 300 },
  strong: { input: 5, cacheRead: 0.25, cacheWrite: 6.25, output: 25, cacheLifetimeSeconds: 300 },
};
const suggest = (tier: string): EngineSuggestion => ({ tier, effort: null, confidence: 1, reasons: [] });
const estimator = (current: string, prefixTokens: number, cache: CacheState) => (target: string) =>
  estimateSwitch(prices[current], prices[target], { prefixTokens, newTokens: 1_000, outputTokens: 500 }, cache);
const warm = { secondsSinceCacheLastUsed: 10, cacheResetSinceLastCall: false };
const cold = { secondsSinceCacheLastUsed: 10, cacheResetSinceLastCall: true };

test("step up is accepted straight away, and priced before it happens", () => {
  const d = decide(policy, { currentTier: "cheap", suggestion: suggest("middle"), touchedPaths: [], estimateFor: estimator("cheap", 60_000, warm) });
  assert.equal(d.tier, "middle");
  assert.equal(d.rule, "step-up");
  assert.ok(d.estimate !== null);
});

test("at most one tier per switch: cheap -> strong suggestion becomes middle", () => {
  const d = decide(policy, { currentTier: "cheap", suggestion: suggest("strong"), touchedPaths: [], estimateFor: estimator("cheap", 1_000, warm) });
  assert.equal(d.tier, "middle");
});

test("step down on a big warm cache does not pay back in 3 calls: stay", () => {
  const d = decide(policy, { currentTier: "strong", suggestion: suggest("middle"), touchedPaths: [], estimateFor: estimator("strong", 200_000, warm) });
  assert.equal(d.tier, "strong");
  assert.equal(d.rule, "no-switch:does-not-pay-back");
  assert.ok(d.estimate !== null && d.estimate.breakEvenCalls !== null && d.estimate.breakEvenCalls > 3);
});

test("step down right after a compaction (cold cache) pays at once: step down", () => {
  const d = decide(policy, { currentTier: "strong", suggestion: suggest("middle"), touchedPaths: [], estimateFor: estimator("strong", 200_000, cold) });
  assert.equal(d.tier, "middle");
  assert.equal(d.rule, "step-down");
  assert.equal(d.estimate?.breakEvenCalls, 0);
});

test("step down with no prices yet: stay, and say why", () => {
  const d = decide(policy, { currentTier: "strong", suggestion: suggest("middle"), touchedPaths: [], estimateFor: () => null });
  assert.deepEqual([d.tier, d.rule], ["strong", "no-switch:no-prices"]);
});

test("a floor beats a step down that would pay", () => {
  const d = decide(policy, {
    currentTier: "strong", suggestion: suggest("middle"), touchedPaths: ["payments/charge.py"],
    estimateFor: estimator("strong", 200_000, cold),
  });
  assert.deepEqual([d.tier, d.rule], ["strong", "floor:sensitive-paths"]);
});

test("a floor may jump more than one tier: cheap -> strong at once", () => {
  const d = decide(policy, { currentTier: "cheap", suggestion: suggest("cheap"), touchedPaths: ["auth/login.py"], estimateFor: estimator("cheap", 5_000, warm) });
  assert.deepEqual([d.tier, d.rule], ["strong", "floor:sensitive-paths"]);
  assert.ok(d.estimate !== null); // still priced before the switch
});

test("engine says stay: stay, no estimate needed", () => {
  const d = decide(policy, { currentTier: "middle", suggestion: suggest("middle"), touchedPaths: [], estimateFor: estimator("middle", 5_000, warm) });
  assert.deepEqual([d.tier, d.rule, d.estimate], ["middle", "stay", null]);
});
