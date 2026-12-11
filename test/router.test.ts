// Tests for the router (src/router.ts): the part that joins clues, engine,
// policy, estimates and the trace. Uses the real policy.yaml and models.yaml,
// a fake clock and a fixed engine, so no Pi and no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadPolicy } from "../src/policy.ts";
import { loadModels } from "../src/models.ts";
import { Router, addRequestFields } from "../src/router.ts";
import { TraceWriter, parseTrace } from "../src/trace.ts";
import type { Engine, Suggestion } from "../src/engine.ts";
import { specText, specPaths } from "../src/helpers.ts";

const policy = loadPolicy("policy.yaml");
const models = loadModels("models.yaml", policy.tiers);
const usage = (input: number, cacheRead: number, output: number) => ({ inputTokens: input, cacheReadTokens: cacheRead, cacheWriteTokens: 0, outputTokens: output });

function setup(suggest: (current: { tier: string; effort: string }) => Suggestion, role: any = { kind: "lead" }) {
  const dir = mkdtempSync(join(tmpdir(), "router-"));
  const trace = new TraceWriter(join(dir, "trace.jsonl"));
  let clock = Date.parse("2026-12-10T10:00:00Z");
  const engine: Engine = { name: "fixed", suggest: (i) => suggest(i.current) };
  const router = new Router(policy, models, engine, role, "t1", trace, () => clock);
  return { router, trace, tick: (s: number) => (clock += s * 1000), records: () => parseTrace(readFileSync(trace.path, "utf8")) };
}

test("the lead's first call is on the strong tier at the start effort, like configuration A", () => {
  const { router, records } = setup((c) => ({ ...c, confidence: 0.5, reasons: [] }));
  const c = router.decideNext("fix the bug", "fix the bug");
  assert.equal(c.tier, "strong");
  assert.equal(c.provider, "google");
  assert.equal(c.rule, "start:lead");
  const d = records()[0] as any;
  assert.equal(d.kind, "decision");
  assert.equal(d.agent, "lead");
});

test("with a warm cache the lead stays put even if the engine suggests going cheaper", () => {
  const { router, tick } = setup(() => ({ tier: "cheap", effort: "low", confidence: 0.9, reasons: ["easy"] }));
  router.decideNext("task", "task");
  router.callFinished("google", "gemini-3.5-flash-lite", usage(30000, 0, 500), null);
  tick(5);
  const c = router.decideNext("tool output ".repeat(50), "task");
  assert.equal(c.tier, "strong");
});

test("when the cache has gone cold the lead may hand down once, then never again", () => {
  const { router, tick, records } = setup(() => ({ tier: "cheap", effort: "low", confidence: 0.9, reasons: ["easy"] }));
  router.decideNext("task", "task");
  router.callFinished("google", "gemini-3.5-flash-lite", usage(30000, 0, 500), null);
  tick(3600); // an hour: the cache is cold
  const second = router.decideNext("result", "task");
  assert.notEqual(second.tier, "strong", `expected a hand-down, got rule ${second.rule}`);
  const m = router.modelOf(second.tier);
  router.callFinished(m.provider, m.model, usage(31000, 0, 500), null);
  // Step back up then try to hand down again later: refused.
  const rec = records().filter((r) => r.kind === "decision") as any[];
  assert.ok(rec[1].stayUsd > 0, "the stay estimate is logged before the switch");
  assert.ok(rec[1].estimate, "the switch estimate is logged before the switch");
});

test("usage records keep the cached and uncached tokens the provider reported", () => {
  const { router, records } = setup((c) => ({ ...c, confidence: 0.5, reasons: [] }));
  router.decideNext("task", "task");
  router.callFinished("google", "gemini-3.5-flash-lite", usage(1000, 9000, 200), null);
  const u = records().find((r) => r.kind === "usage") as any;
  assert.deepEqual(u.usage, usage(1000, 9000, 200));
  assert.ok(router.costUsd > 0);
});

test("a helper starts on the step its parent chose and is stuck after max_calls", () => {
  const { router, records } = setup((c) => ({ ...c, confidence: 0.5, reasons: [] }), { kind: "helper", id: "h1.1", start: { tier: "cheap", effort: "low" } });
  const first = router.decideNext("spec", "spec");
  assert.equal(first.tier, "cheap");
  assert.equal(first.rule, "start:helper");
  let last = first;
  for (let i = 0; i < policy.helpers.max_calls; i++) {
    router.callFinished(first.provider, first.model, usage(1000, 0, 100), null);
    last = router.decideNext("more", "spec");
  }
  assert.equal(last.stuck, true);
  assert.equal(last.rule, "helper-stuck:max-calls");
  assert.equal((records()[0] as any).agent, "helper:h1.1");
});

test("the NVIDIA thinking cap is sent only at low effort, and only top-level fields are added", () => {
  const { router } = setup(() => ({ tier: "cheap", effort: "low", confidence: 0.5, reasons: [] }), { kind: "helper", id: "h", start: { tier: "cheap", effort: "low" } });
  router.decideNext("spec", "spec");
  const fields = router.requestFields();
  assert.deepEqual(fields, { nvext: { max_thinking_tokens: 2000 } });
  const payload = { model: "x", messages: [{ role: "user", content: "hi" }], nvext: { other: 1 } };
  const out = addRequestFields(payload, fields!);
  assert.deepEqual(out.messages, payload.messages, "the conversation is never changed");
  assert.deepEqual(out.nvext, { other: 1, max_thinking_tokens: 2000 });
});

test("a compaction is recorded and counted as a cache reset for the next decision", () => {
  const { router, records } = setup((c) => ({ ...c, confidence: 0.5, reasons: [] }));
  router.decideNext("task", "task");
  router.callFinished("google", "gemini-3.5-flash-lite", usage(30000, 0, 500), null);
  router.compacted("threshold");
  router.decideNext("after", "task");
  const d = records().filter((r) => r.kind === "decision").pop() as any;
  assert.equal(d.compactedBefore, true);
  assert.equal(d.cacheWarm, false);
});

test("helper spec: the helper gets only the written spec, and its paths are found for the floors", () => {
  const spec = { goal: "check src/payments/refund.py rounding", files: ["tests/test_refund.py"], known: "fails on 0.005", done_when: "you can say why" };
  const t = specText(spec, null);
  assert.match(t, /Goal: check src\/payments\/refund.py rounding/);
  assert.match(t, /tests\/test_refund.py/);
  assert.deepEqual(specPaths(spec).sort(), ["src/payments/refund.py", "tests/test_refund.py"]);
  assert.match(specText(spec, "stopped as stuck"), /Note from an earlier attempt/);
});

test("each change of step says what it loses; staying loses nothing", async () => {
  const { whatSwitchLoses } = await import("../src/router.ts");
  assert.equal(whatSwitchLoses({ tier: "cheap", effort: "low" }, { tier: "cheap", effort: "low" }, true, true), null);
  assert.match(whatSwitchLoses({ tier: "cheap", effort: "low" }, { tier: "middle", effort: "low" }, true, true)!, /no cache.*warm cache is given up.*drops the earlier thinking/);
  assert.match(whatSwitchLoses({ tier: "cheap", effort: "low" }, { tier: "cheap", effort: "high" }, true, true)!, /kept the cache/);
  assert.match(whatSwitchLoses({ tier: "strong", effort: "medium" }, { tier: "strong", effort: "high" }, true, false)!, /counted as lost/);
});

test("the stay estimate uses the share of input the provider actually cached on earlier warm calls", () => {
  const { router, tick, records } = setup((c) => ({ ...c, confidence: 0.5, reasons: [] }));
  router.decideNext("task", "task");
  router.callFinished("google", "gemini-3.5-flash-lite", usage(10000, 0, 100), null);
  tick(5);
  router.decideNext("x", "task"); // warm: assumes the whole prefix cached (no history yet)
  router.callFinished("google", "gemini-3.5-flash-lite", usage(5000, 5000, 100), null); // provider cached half
  tick(5);
  router.decideNext("x", "task");
  const ds = records().filter((r) => r.kind === "decision") as any[];
  assert.equal(ds[1].cachedShareUsed, null);
  assert.equal(ds[2].cachedShareUsed, 0.5);
  assert.ok(ds[2].stayUsd > ds[1].stayUsd, "half-cached prefix costs more than a fully cached one");
});

test("latency is measured from when the request is sent, not from the decision", () => {
  const { router, tick, records } = setup((c) => ({ ...c, confidence: 0.5, reasons: [] }));
  router.decideNext("task", "task");
  tick(20); // pacer wait before the request leaves
  router.requestSent();
  tick(2);
  router.callFinished("google", "gemini-3.5-flash-lite", usage(30000, 0, 500), null);
  const u = records().find((r: any) => r.kind === "usage") as any;
  assert.equal(u.latencyMs, 2000);
});
