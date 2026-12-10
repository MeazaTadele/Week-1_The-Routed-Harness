// Tests for engine 1 (src/engines/rules-engine.ts), using the real
// engines/rules-engine.yaml and the real ladder from policy.yaml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRulesEngine, loadRulesEngineConfig } from "../src/engines/rules-engine.ts";
import { ClueCollector, type ClueSnapshot } from "../src/signals.ts";
import { loadPolicy, ladder as ladderOf } from "../src/policy.ts";
import type { Step } from "../src/engine.ts";

const engine = createRulesEngine(loadRulesEngineConfig("engines/rules-engine.yaml"));
const ladder = ladderOf(loadPolicy("policy.yaml"));
const calm = (over: Partial<ClueSnapshot>): ClueSnapshot => ({ ...new ClueCollector().snapshot(), ...over });
const at = (tier: string, effort: string): Step => ({ tier, effort });
const suggest = (current: Step, clues: Partial<ClueSnapshot>) => {
  const s = engine.suggest({ ladder, current, clues: calm(clues) });
  return `${s.tier}:${s.effort}`;
};

test("no clue: stay on the same step", () => {
  assert.equal(suggest(at("cheap", "high"), {}), "cheap:high");
});

test("same error seen twice: next step up (cheap:low -> cheap:high, effort first)", () => {
  assert.equal(suggest(at("cheap", "low"), { sameErrorCount: 2 }), "cheap:high");
  const s = engine.suggest({ ladder, current: at("cheap", "low"), clues: calm({ sameErrorCount: 2 }) });
  assert.match(s.reasons[0], /same error was seen 2 times/);
});

test("tests still failing after 2 fix attempts at top effort: next step is the next model", () => {
  assert.equal(suggest(at("cheap", "high"), { failedFixAttempts: 2 }), "middle:low");
});

test("same file edited 3 times: one step up; 2 times is not enough", () => {
  assert.equal(suggest(at("middle", "low"), { maxEditsToOneFile: 3, mostEditedFile: "a.py" }), "middle:high");
  assert.equal(suggest(at("middle", "low"), { maxEditsToOneFile: 2, mostEditedFile: "a.py" }), "middle:low");
});

test("already on the highest step: stays there", () => {
  assert.equal(suggest(at("strong", "high"), { sameErrorCount: 5 }), "strong:high");
});

test("record-only clues never cause a step up", () => {
  assert.equal(suggest(at("cheap", "low"), { failedCommands: 9, callsWithoutEdit: 20 }), "cheap:low");
});

test("step down: needs a passing test AND 3 calm calls; effort comes down first", () => {
  assert.equal(suggest(at("strong", "high"), { lastTestRunPassed: true, calmCalls: 3 }), "strong:medium");
  assert.equal(suggest(at("strong", "medium"), { lastTestRunPassed: true, calmCalls: 3 }), "middle:high");
  assert.equal(suggest(at("strong", "high"), { lastTestRunPassed: true, calmCalls: 2 }), "strong:high");
  assert.equal(suggest(at("strong", "high"), { lastTestRunPassed: false, calmCalls: 5 }), "strong:high");
  assert.equal(suggest(at("strong", "high"), { lastTestRunPassed: null, calmCalls: 5 }), "strong:high");
});

test("never suggests below the lowest step", () => {
  assert.equal(suggest(at("cheap", "low"), { lastTestRunPassed: true, calmCalls: 9 }), "cheap:low");
});
