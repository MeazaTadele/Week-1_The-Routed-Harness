import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TraceWriter, parseTrace, type DecisionRecord, type TraceRecord, type UsageRecord } from "../src/trace.ts";
import { makeReceipt, formatReceipt, usageCostUsd } from "../src/receipt.ts";
import { explainLatest } from "../src/route-explain.ts";
import type { ModelPrices } from "../src/switch-cost.ts";

const cheap: ModelPrices = { input: 1, cacheRead: 0.1, cacheWrite: 1, output: 2, cacheLifetimeSeconds: 300 };
const strong: ModelPrices = { input: 10, cacheRead: 1, cacheWrite: 10, output: 20, cacheLifetimeSeconds: 300 };
const prices = (k: string) => (k === "p/cheap" ? cheap : k === "p/strong" ? strong : null);

function usage(call: number, model: string, inputTokens: number, cacheReadTokens: number, outputTokens: number): UsageRecord {
  return { kind: "usage", task: "t1", call, time: "2026-12-09T00:00:00Z", provider: "p", model, usage: { inputTokens, cacheReadTokens, cacheWriteTokens: 0, outputTokens }, latencyMs: 100, error: null };
}

const decision: DecisionRecord = {
  kind: "decision", task: "t1", call: 2, time: "2026-12-09T00:00:00Z", engine: "rules",
  engineInput: { ladder: [{ tier: "cheap", effort: "low" }, { tier: "strong", effort: "low" }], current: { tier: "cheap", effort: "low" }, clues: {} as never },
  engineOutput: { tier: "strong", effort: "low", confidence: 0.8, reasons: ["same error seen 3 times"] },
  previous: { tier: "cheap", effort: "low" },
  chosen: { tier: "strong", effort: "low", provider: "p", model: "strong" },
  rule: "step up: same error repeated",
  estimate: { stayUsd: 0.001, switchUsd: 0.01, stayCacheWarm: true, extraCostOfSwitchingUsd: 0.009, savingPerLaterCallUsd: -0.001, breakEvenCalls: null },
};

test("trace writer writes one JSON line per record and reads them back", () => {
  const path = join(mkdtempSync(join(tmpdir(), "trace-")), "sub", "t1.jsonl");
  const w = new TraceWriter(path);
  w.write(decision);
  w.write(usage(2, "strong", 100, 0, 10));
  const text = readFileSync(path, "utf8");
  assert.equal(text.trim().split("\n").length, 2);
  const back = parseTrace(text);
  assert.equal(back[0].kind, "decision");
  assert.equal(back[1].kind, "usage");
});

test("parseTrace names the bad line", () => {
  assert.throws(() => parseTrace('{"kind":"usage"}\nnot json\n'), /line 2/);
});

test("usage cost uses each token kind's price", () => {
  // 1M input at $1, 1M cache read at $0.1, 1M output at $2
  const cost = usageCostUsd(cheap, { inputTokens: 1e6, cacheReadTokens: 1e6, cacheWriteTokens: 0, outputTokens: 1e6 });
  assert.ok(Math.abs(cost - 3.1) < 1e-12);
});

test("receipt: model mix, cost, cache hit rate and the pinned-to-A estimate", () => {
  const records: TraceRecord[] = [usage(1, "cheap", 1000, 0, 100), usage(2, "cheap", 100, 900, 100), usage(3, "strong", 1000, 0, 100), { ...usage(4, "cheap", 5, 5, 5), task: "other" }];
  const r = makeReceipt("t1", records, prices, strong);
  assert.equal(r.calls, 3);
  assert.deepEqual(r.modelMix, { "p/cheap": 2, "p/strong": 1 });
  assert.equal(r.tokens.inputTokens, 2100);
  assert.equal(r.tokens.cacheReadTokens, 900);
  assert.equal(r.cacheHitRate, 900 / 3000);
  // cheap: (1100*1 + 900*0.1 + 200*2)/1e6 ; strong: (1000*10 + 100*20)/1e6
  assert.ok(Math.abs(r.costUsd - (1590 + 12000) / 1e6) < 1e-12);
  // all tokens re-priced at strong: 2100*10 + 900*1 + 300*20
  assert.ok(Math.abs(r.pinnedToAEstimateUsd - 27900 / 1e6) < 1e-12);
  assert.deepEqual(r.missingPrices, []);
  assert.match(formatReceipt(r), /ESTIMATE/);
});

test("receipt lists models with no price instead of hiding them", () => {
  const r = makeReceipt("t1", [usage(1, "unknown", 10, 0, 1)], prices, strong);
  assert.deepEqual(r.missingPrices, ["p/unknown"]);
  assert.equal(r.costUsd, 0);
  assert.equal(makeReceipt("t1", [], prices, strong).cacheHitRate, null);
});

test("/route explains the latest decision in plain words", () => {
  const text = explainLatest([decision]);
  assert.match(text, /moved from cheap:low to the strong tier/);
  assert.match(text, /Rule: step up: same error repeated/);
  assert.match(text, /never pays back/);
  assert.equal(explainLatest([]), "No routing decisions yet in this task.");
});
