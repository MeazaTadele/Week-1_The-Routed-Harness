// Tests for engine 1 (src/engines/rules-engine.ts), using the real engines/rules-engine.yaml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRulesEngine, loadRulesEngineConfig } from "../src/engines/rules-engine.ts";
import { ClueCollector, type ClueSnapshot } from "../src/signals.ts";

const engine = createRulesEngine(loadRulesEngineConfig("engines/rules-engine.yaml"));
const tiers = ["cheap", "middle", "strong"];
const calm = (over: Partial<ClueSnapshot>): ClueSnapshot => ({ ...new ClueCollector().snapshot(), ...over });

test("no clue: stay", () => {
  assert.equal(engine.suggest({ tiers, currentTier: "cheap", clues: calm({}) }).tier, "cheap");
});

test("same error seen twice: one tier up", () => {
  const s = engine.suggest({ tiers, currentTier: "cheap", clues: calm({ sameErrorCount: 2 }) });
  assert.equal(s.tier, "middle");
  assert.match(s.reasons[0], /same error was seen 2 times/);
});

test("tests still failing after 2 fix attempts: one tier up", () => {
  assert.equal(engine.suggest({ tiers, currentTier: "middle", clues: calm({ failedFixAttempts: 2 }) }).tier, "strong");
});

test("same file edited 3 times: one tier up; 2 times is not enough", () => {
  assert.equal(engine.suggest({ tiers, currentTier: "cheap", clues: calm({ maxEditsToOneFile: 3, mostEditedFile: "a.py" }) }).tier, "middle");
  assert.equal(engine.suggest({ tiers, currentTier: "cheap", clues: calm({ maxEditsToOneFile: 2, mostEditedFile: "a.py" }) }).tier, "cheap");
});

test("already on strong: stays on strong", () => {
  assert.equal(engine.suggest({ tiers, currentTier: "strong", clues: calm({ sameErrorCount: 5 }) }).tier, "strong");
});

test("record-only clues never cause a step up", () => {
  const s = engine.suggest({ tiers, currentTier: "cheap", clues: calm({ failedCommands: 9, callsWithoutEdit: 20 }) });
  assert.equal(s.tier, "cheap");
});

test("step down: needs a passing test AND 3 calm calls", () => {
  assert.equal(engine.suggest({ tiers, currentTier: "strong", clues: calm({ lastTestRunPassed: true, calmCalls: 3 }) }).tier, "middle");
  assert.equal(engine.suggest({ tiers, currentTier: "strong", clues: calm({ lastTestRunPassed: true, calmCalls: 2 }) }).tier, "strong");
  assert.equal(engine.suggest({ tiers, currentTier: "strong", clues: calm({ lastTestRunPassed: false, calmCalls: 5 }) }).tier, "strong");
  assert.equal(engine.suggest({ tiers, currentTier: "strong", clues: calm({ lastTestRunPassed: null, calmCalls: 5 }) }).tier, "strong");
});

test("never suggests below the lowest tier", () => {
  assert.equal(engine.suggest({ tiers, currentTier: "cheap", clues: calm({ lastTestRunPassed: true, calmCalls: 9 }) }).tier, "cheap");
});
