// Tests for the policy 0.5 rules (design b): the lead hands down at most once,
// the cost ceiling stops step-ups, and the helper rules. Real policy.yaml.
// Prices are EXAMPLE prices (not real), in the brief's ratios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPolicy, checkPolicy, decide, helperStartStep, helperRestartStep, topStepOfTier, type DecideInput, type Policy } from "../src/policy.ts";
import { estimateSwitch, estimateEffortChange, type ModelPrices, type CacheState } from "../src/switch-cost.ts";
import type { EngineSuggestion, Step } from "../src/engine.ts";

const policy = loadPolicy("policy.yaml");
const prices: Record<string, ModelPrices> = {
  cheap: { input: 1, cacheRead: 0.05, cacheWrite: 1.25, output: 5, cacheLifetimeSeconds: 300 },
  middle: { input: 2.5, cacheRead: 0.125, cacheWrite: 3.125, output: 12.5, cacheLifetimeSeconds: 300 },
  strong: { input: 5, cacheRead: 0.25, cacheWrite: 6.25, output: 25, cacheLifetimeSeconds: 300 },
};
const at = (tier: string, effort: string): Step => ({ tier, effort });
const suggest = (tier: string, effort: string | null = null, confidence = 1): EngineSuggestion => ({ tier, effort, confidence, reasons: [] });
const cold: CacheState = { secondsSinceCacheLastUsed: 10, cacheResetSinceLastCall: true };
const estimator = (current: Step, cache: CacheState) => (target: Step) => {
  const shape = { prefixTokens: 60_000, newTokens: 1_000, outputTokens: 500 };
  return target.tier === current.tier
    ? estimateEffortChange(prices[current.tier], shape, cache, null)
    : estimateSwitch(prices[current.tier], prices[target.tier], shape, cache);
};
const run = (current: Step, s: EngineSuggestion, extra: Partial<DecideInput> = {}, cache = cold) =>
  decide(policy, { current, suggestion: s, touchedPaths: [], estimateFor: estimator(current, cache), ...extra });
const where = (d: { tier: string; effort: string }) => `${d.tier}:${d.effort}`;

test("the lead hands down once at a cold moment; a second hand-down is refused", () => {
  const first = run(at("strong", "medium"), suggest("middle"), { handDownsSoFar: 0 });
  assert.deepEqual([where(first), first.rule], ["middle:high", "step-down:model"]);
  const second = run(at("middle", "low"), suggest("cheap"), { handDownsSoFar: 1 });
  assert.deepEqual([where(second), second.rule], ["middle:low", "no-switch:hand-down-already-used"]);
});

test("after the hand-down, lowering effort on the same model is still allowed (not a hand-down)", () => {
  const d = run(at("middle", "high"), suggest("middle", "low"), { handDownsSoFar: 1 });
  assert.deepEqual([where(d), d.rule], ["middle:low", "step-down:effort"]);
});

test("over the cost ceiling: no step up", () => {
  const d = run(at("middle", "high"), suggest("strong"), { overCostCeiling: true });
  assert.deepEqual([where(d), d.rule], ["middle:high", "no-switch:cost-ceiling-reached"]);
});

test("over the cost ceiling, a floor still raises the tier", () => {
  const d = run(at("middle", "high"), suggest("strong"), { overCostCeiling: true, touchedPaths: ["src/auth/token.py"] });
  assert.deepEqual([where(d), d.rule], ["strong:medium", "floor:sensitive-paths"]);
});

test("a helper at the top of its tier that is told to go higher is stuck (it is restarted, not switched warm)", () => {
  const d = run(at("cheap", "high"), suggest("middle"), { topStep: topStepOfTier(policy, "cheap") });
  assert.deepEqual([where(d), d.rule], ["cheap:high", "helper-stuck"]);
});

test("a helper may still raise its effort inside its tier", () => {
  const d = run(at("cheap", "low"), suggest("cheap", "high"), { topStep: topStepOfTier(policy, "cheap") });
  assert.deepEqual([where(d), d.rule], ["cheap:high", "step-up:effort"]);
});

test("a helper that reads a payments file is raised to the floor, even above its own tier", () => {
  const d = run(at("cheap", "low"), suggest("cheap"), { topStep: topStepOfTier(policy, "cheap"), touchedPaths: ["src/payments/x.py"] });
  assert.deepEqual([where(d), d.rule], ["strong:medium", "floor:sensitive-paths"]);
});

test("a helper starts where the engine suggests; with no opinion, on the lowest tier", () => {
  assert.equal(where(helperStartStep(policy, suggest("middle"), [], false)), "middle:low");
  const none = helperStartStep(policy, suggest("strong", null, 0), [], false);
  assert.deepEqual([where(none), none.rule], ["cheap:low", "helper-start:lowest-tier"]);
});

test("a helper whose spec names a payments file starts on the floor's tier, whatever the engine says", () => {
  const s = helperStartStep(policy, suggest("cheap"), ["src/payments/refund.py"], false);
  assert.deepEqual([where(s), s.rule], ["strong:medium", "helper-start:floor:sensitive-paths"]);
});

test("over the cost ceiling, a new helper starts on the lowest tier (unless a floor says otherwise)", () => {
  assert.equal(where(helperStartStep(policy, suggest("strong"), [], true)), "cheap:low");
  assert.equal(where(helperStartStep(policy, suggest("strong"), ["auth/a.py"], true)), "strong:medium");
});

test("a stuck helper restarts one tier up, at most twice, never above the top tier", () => {
  assert.equal(where(helperRestartStep(policy, "cheap", 0, false)!), "middle:low");
  assert.equal(where(helperRestartStep(policy, "middle", 1, false)!), "strong:medium");
  assert.equal(helperRestartStep(policy, "cheap", 2, false), null);
  assert.equal(helperRestartStep(policy, "strong", 0, false), null);
  assert.equal(helperRestartStep(policy, "cheap", 0, true), null);
});

test("broken lead, helper, ceiling or latency settings are refused", () => {
  const base = loadPolicy("policy.yaml");
  const broken = (change: (p: any) => void) => {
    const p = structuredClone(base) as any;
    change(p);
    return () => checkPolicy(p as Policy);
  };
  assert.throws(broken((p) => (p.lead.max_hand_downs = -1)), /max_hand_downs/);
  assert.throws(broken((p) => (p.helpers.start = "fixed")), /helpers.start/);
  assert.throws(broken((p) => (p.helpers.max_calls = 0)), /max_calls/);
  assert.throws(broken((p) => (p.cost_ceiling_per_task_usd = 0)), /cost_ceiling_per_task_usd/);
  assert.throws(broken((p) => delete p.latency_target_seconds_per_call), /latency_target_seconds_per_call/);
});
