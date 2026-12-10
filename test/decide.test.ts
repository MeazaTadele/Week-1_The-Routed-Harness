// Tests for the policy's decide() (src/policy.ts) with the real policy.yaml.
// Prices are EXAMPLE prices (not real), in the brief's ratios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPolicy, decide, type DecideInput } from "../src/policy.ts";
import { estimateSwitch, estimateEffortChange, type ModelPrices, type CacheState } from "../src/switch-cost.ts";
import type { EngineSuggestion, Step } from "../src/engine.ts";

const policy = loadPolicy("policy.yaml");
const prices: Record<string, ModelPrices> = {
  cheap: { input: 1, cacheRead: 0.05, cacheWrite: 1.25, output: 5, cacheLifetimeSeconds: 300 },
  middle: { input: 2.5, cacheRead: 0.125, cacheWrite: 3.125, output: 12.5, cacheLifetimeSeconds: 300 },
  strong: { input: 5, cacheRead: 0.25, cacheWrite: 6.25, output: 25, cacheLifetimeSeconds: 300 },
};
const at = (tier: string, effort: string): Step => ({ tier, effort });
const suggest = (tier: string, effort: string | null = null): EngineSuggestion => ({ tier, effort, confidence: 1, reasons: [] });
const warm = { secondsSinceCacheLastUsed: 10, cacheResetSinceLastCall: false };
const cold = { secondsSinceCacheLastUsed: 10, cacheResetSinceLastCall: true };
// Builds the estimator the plugin will use: a model switch, or an effort change
// on the same model (whose cache behaviour is unknown here: null).
const estimator = (current: Step, prefixTokens: number, cache: CacheState) => (target: Step) => {
  const shape = { prefixTokens, newTokens: 1_000, outputTokens: 500 };
  return target.tier === current.tier
    ? estimateEffortChange(prices[current.tier], shape, cache, null)
    : estimateSwitch(prices[current.tier], prices[target.tier], shape, cache);
};
const run = (current: Step, suggestion: EngineSuggestion, extra: Partial<DecideInput> = {}, prefix = 60_000, cache: CacheState = warm) =>
  decide(policy, { current, suggestion, touchedPaths: [], estimateFor: estimator(current, prefix, cache), ...extra });
const where = (d: { tier: string; effort: string }) => `${d.tier}:${d.effort}`;

test("step up raises the effort first: cheap:low + 'wants middle' -> cheap:high", () => {
  const d = run(at("cheap", "low"), suggest("middle"));
  assert.equal(where(d), "cheap:high");
  assert.equal(d.rule, "step-up:effort");
  assert.ok(d.estimate !== null); // priced before it happens
});

test("at top effort, the next step up switches model: cheap:high -> middle:low", () => {
  const d = run(at("cheap", "high"), suggest("middle"));
  assert.deepEqual([where(d), d.rule], ["middle:low", "step-up:model"]);
});

test("one step at a time: cheap:low + 'wants strong:high' -> cheap:high", () => {
  assert.equal(where(run(at("cheap", "low"), suggest("strong", "high"))), "cheap:high");
});

test("engine gives no effort and the same tier: stay, no estimate needed", () => {
  const d = run(at("middle", "high"), suggest("middle"));
  assert.deepEqual([where(d), d.rule, d.estimate], ["middle:high", "stay", null]);
});

test("model step down on a big warm cache does not pay back in 3 calls: stay", () => {
  const d = run(at("strong", "medium"), suggest("middle"), {}, 200_000);
  assert.deepEqual([where(d), d.rule], ["strong:medium", "no-switch:does-not-pay-back"]);
});

test("model step down right after a compaction pays at once: strong:medium -> middle:high", () => {
  const d = run(at("strong", "medium"), suggest("middle"), {}, 200_000, cold);
  assert.deepEqual([where(d), d.rule], ["middle:high", "step-down:model"]);
  assert.equal(d.estimate?.breakEvenCalls, 0);
});

test("effort step down with a warm cache of unknown behaviour: stay (counted as a cache loss)", () => {
  const d = run(at("strong", "high"), suggest("strong", "medium"));
  assert.deepEqual([where(d), d.rule], ["strong:high", "no-switch:does-not-pay-back"]);
});

test("effort step down after a compaction: nothing to lose, so step down", () => {
  const d = run(at("strong", "high"), suggest("strong", "medium"), {}, 60_000, cold);
  assert.deepEqual([where(d), d.rule], ["strong:medium", "step-down:effort"]);
});

test("step down with no prices yet: stay, and say why", () => {
  const d = run(at("strong", "medium"), suggest("middle"), { estimateFor: () => null });
  assert.deepEqual([where(d), d.rule], ["strong:medium", "no-switch:no-prices"]);
});

test("a floor beats a step down that would pay", () => {
  const d = run(at("strong", "medium"), suggest("middle"), { touchedPaths: ["payments/charge.py"] }, 200_000, cold);
  assert.deepEqual([where(d), d.rule], ["strong:medium", "floor:sensitive-paths"]);
});

test("a floor jumps straight to its tier, at that tier's lowest effort: cheap:low -> strong:medium", () => {
  const d = run(at("cheap", "low"), suggest("cheap"), { touchedPaths: ["auth/login.py"] });
  assert.deepEqual([where(d), d.rule], ["strong:medium", "floor:sensitive-paths"]);
  assert.ok(d.estimate !== null); // still priced before the switch
});

test("inside a floor's tier, effort can still rise", () => {
  const d = run(at("strong", "medium"), suggest("strong", "high"), { touchedPaths: ["auth/login.py"] });
  assert.deepEqual([where(d), d.rule], ["strong:high", "step-up:effort"]);
});

test("task text cannot reach the policy: decide() takes no task text at all", () => {
  // The only inputs are the current step, the engine's suggestion, the files
  // touched and the cost estimator. A floor holds whatever the engine says.
  const d = run(at("strong", "medium"), suggest("cheap", "low"), { touchedPaths: ["src/payments/refund.py"] }, 1_000, cold);
  assert.equal(d.tier, "strong");
});
