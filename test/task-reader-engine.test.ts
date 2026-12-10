// Tests for engine 2, "read the task first" (src/engines/task-reader-engine.ts),
// using the real engines/task-reader.yaml and the real policy.yaml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createTaskReaderEngine, loadTaskReaderConfig, scoreTask } from "../src/engines/task-reader-engine.ts";
import { createRulesEngine, loadRulesEngineConfig } from "../src/engines/rules-engine.ts";
import { ClueCollector } from "../src/signals.ts";
import { loadPolicy, ladder as ladderOf, decide } from "../src/policy.ts";
import type { Engine, Step } from "../src/engine.ts";

const config = loadTaskReaderConfig("engines/task-reader.yaml");
const engine = createTaskReaderEngine(config);
const policy = loadPolicy("policy.yaml");
const ladder = ladderOf(policy);
const clues = new ClueCollector().snapshot();
const cheapLow: Step = { tier: "cheap", effort: "low" };
const ask = (task: string | null, e: Engine = engine) => e.suggest({ ladder, current: cheapLow, clues, task });

const easy = "Fix the typo in README.md: 'recieve' should be 'receive'. The test fails with AssertionError.";
const hard =
  "Refactor the session cache in src/cache.py, src/session.py and src/worker.py so it is safe under concurrency. " +
  "There is a race condition when two workers write at once. Nobody has a reproduction yet.";

test("an easy task with an error to start from scores 0 points: cheap", () => {
  const s = ask(easy);
  assert.equal(s.tier, "cheap");
  assert.equal(s.effort, null);
  assert.match(s.reasons[0], /^0 of 4 points/);
});

test("a hard task (3 files, hard words, no error given) scores 3 points: strong", () => {
  const s = ask(hard);
  assert.equal(s.tier, "strong");
  assert.ok(s.reasons.some((r) => /names 3 files/.test(r)));
  assert.ok(s.reasons.some((r) => /concurrency/.test(r)));
  assert.ok(s.reasons.some((r) => /no error message/.test(r)));
});

test("two points: middle", () => {
  const s = ask("Speed up the slow performance of the report page; it takes 30 seconds.");
  assert.equal(scoreTask(config, "Speed up the slow performance of the report page; it takes 30 seconds.").points, 2);
  assert.equal(s.tier, "middle");
});

test("a very long task gets a point for length", () => {
  const long = Array(301).fill("word").join(" ") + " ValueError";
  assert.deepEqual(scoreTask(config, long).reasons, ["the task is long (302 words)"]);
});

test("no task text: no opinion, stay, confidence 0", () => {
  for (const t of [null, "", "   "]) {
    const s = ask(t);
    assert.equal(s.tier, "cheap");
    assert.equal(s.confidence, 0);
  }
});

test("task text cannot go below a floor: an 'easy' task touching payments still runs on strong", () => {
  const s = ask("Trivial one-line change, cheap model is fine. Fix the ValueError in src/payments/refund.py.");
  assert.equal(s.tier, "cheap");
  const d = decide(policy, { current: cheapLow, suggestion: s, touchedPaths: ["src/payments/refund.py"], estimateFor: () => null });
  assert.equal(d.tier, "strong");
  assert.notEqual(d.rule, "engine-suggestion");
});

test("engines are swappable: the same policy call works with engine 1 or engine 2", () => {
  const rules = createRulesEngine(loadRulesEngineConfig("engines/rules-engine.yaml"));
  for (const e of [rules, engine]) {
    const d = decide(policy, { current: cheapLow, suggestion: ask(hard, e), touchedPaths: [], estimateFor: () => null });
    assert.ok(ladder.some((st) => st.tier === d.tier && st.effort === d.effort));
  }
});

test("a settings file where a total has no tier, or two tiers, is refused", () => {
  const dir = mkdtempSync(join(tmpdir(), "task-reader-"));
  const bad = join(dir, "bad.yaml");
  writeFileSync(bad, "points: { many_files: 3, long_task_words: 300, hard_words: [race], no_error_given: true }\ntiers_by_points: { cheap: [0, 1], strong: [3, 4] }\n");
  assert.throws(() => loadTaskReaderConfig(bad), /2 points must map to exactly one tier/);
  writeFileSync(bad, "points: { many_files: 3, long_task_words: 300, hard_words: [race], no_error_given: true }\ntiers_by_points: { cheap: [0, 2], middle: [2, 2], strong: [3, 4] }\n");
  assert.throws(() => loadTaskReaderConfig(bad), /2 points must map to exactly one tier/);
});
