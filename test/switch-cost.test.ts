// Tests for src/switch-cost.ts.
// The prices below are EXAMPLE prices, made up to have the same ratios as the
// brief's worked example (cache read = 0.05 x input, cache write = 1.25 x input,
// cheap model = 1/5 of the frontier price). They are not real provider prices.
import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateSwitch, callCostUsd, cacheIsWarm, type ModelPrices } from "../src/switch-cost.ts";

const frontier: ModelPrices = { input: 5, cacheRead: 0.25, cacheWrite: 6.25, output: 25, cacheLifetimeSeconds: 300 };
const fifthPrice: ModelPrices = { input: 1, cacheRead: 0.05, cacheWrite: 1.25, output: 5, cacheLifetimeSeconds: 300 };

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-12, `${a} is not ${b}`);
const warmCache = { secondsSinceCacheLastUsed: 10, cacheResetSinceLastCall: false };

test("the brief's worked example: 60,000-token warm prefix, switching costs 5x staying", () => {
  // Brief: stay = 60,000 x 0.05 = 3,000 token-equivalents; switch = 60,000 x 1.25 / 5 = 15,000.
  const e = estimateSwitch(frontier, fifthPrice, { prefixTokens: 60_000, newTokens: 0, outputTokens: 0 }, warmCache);
  close(e.stayUsd, 60_000 * 0.25 / 1e6); // $0.015 = 3,000 token-equivalents at $5 per million
  close(e.switchUsd, 60_000 * 1.25 / 1e6); // $0.075 = 15,000 token-equivalents
  close(e.switchUsd / e.stayUsd, 5);
  assert.equal(e.stayCacheWarm, true);
});

test("when the cache is warm, switching pays back only over later calls", () => {
  const e = estimateSwitch(frontier, fifthPrice, { prefixTokens: 60_000, newTokens: 2_000, outputTokens: 500 }, warmCache);
  assert.ok(e.extraCostOfSwitchingUsd > 0);
  assert.ok(e.savingPerLaterCallUsd > 0);
  assert.ok(e.breakEvenCalls !== null && e.breakEvenCalls >= 1);
});

test("after an idle gap longer than the cache lifetime, the cache is cold", () => {
  assert.equal(cacheIsWarm(frontier, { secondsSinceCacheLastUsed: 301, cacheResetSinceLastCall: false }), false);
  assert.equal(cacheIsWarm(frontier, { secondsSinceCacheLastUsed: 299, cacheResetSinceLastCall: false }), true);
});

test("after a compaction the cache is cold, however recent the last call", () => {
  assert.equal(cacheIsWarm(frontier, { secondsSinceCacheLastUsed: 1, cacheResetSinceLastCall: true }), false);
});

test("cold cache: switching to the cheaper model is cheaper on this very call", () => {
  const cold = { secondsSinceCacheLastUsed: 1, cacheResetSinceLastCall: true };
  const e = estimateSwitch(frontier, fifthPrice, { prefixTokens: 60_000, newTokens: 0, outputTokens: 0 }, cold);
  assert.equal(e.stayCacheWarm, false);
  close(e.stayUsd, 60_000 * 6.25 / 1e6); // staying must rewrite the whole cache too
  assert.ok(e.switchUsd < e.stayUsd);
  assert.equal(e.breakEvenCalls, 0);
});

test("switching UP to a dearer model never pays back on price alone", () => {
  const e = estimateSwitch(fifthPrice, frontier, { prefixTokens: 60_000, newTokens: 0, outputTokens: 0 }, warmCache);
  assert.equal(e.breakEvenCalls, null);
});

test("output tokens are priced at each model's own output price", () => {
  const shape = { prefixTokens: 0, newTokens: 0, outputTokens: 1_000_000 };
  close(callCostUsd(frontier, shape, true), 25);
  close(callCostUsd(fifthPrice, shape, true), 5);
});

test("effort change on the same model: warm cache kept only if the provider keeps it", async () => {
  const { estimateEffortChange } = await import("../src/switch-cost.ts");
  const p = { input: 1, cacheRead: 0.05, cacheWrite: 1.25, output: 5, cacheLifetimeSeconds: 300 };
  const shape = { prefixTokens: 60_000, newTokens: 1_000, outputTokens: 500 };
  const warm = { secondsSinceCacheLastUsed: 10, cacheResetSinceLastCall: false };
  assert.equal(estimateEffortChange(p, shape, warm, true).extraCostOfSwitchingUsd, 0);
  assert.ok(estimateEffortChange(p, shape, warm, false).extraCostOfSwitchingUsd > 0);
  // Unknown (null) is counted like "no": cautious.
  assert.equal(estimateEffortChange(p, shape, warm, null).breakEvenCalls, null);
  // Cold anyway (after a compaction): changing effort costs nothing extra.
  assert.equal(estimateEffortChange(p, shape, { ...warm, cacheResetSinceLastCall: true }, null).breakEvenCalls, 0);
});
