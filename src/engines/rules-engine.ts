// Engine 1: a rules engine. It uses no LLM: only the clue counts.
// It suggests one tier up, one tier down, or staying. It never looks at the
// task text, the files' contents or the policy.

import { readFileSync } from "node:fs";
import { parse } from "yaml";
import type { Engine, EngineInput, EngineSuggestion } from "../engine.ts";

export type RulesEngineConfig = {
  step_up_when_any: { same_error_seen: number; failed_fix_attempts: number; edits_to_one_file: number };
  step_down_when_all: { last_test_run_passed: boolean; calm_calls: number };
};

export function loadRulesEngineConfig(path: string): RulesEngineConfig {
  const c = parse(readFileSync(path, "utf8")) as RulesEngineConfig;
  const up = c?.step_up_when_any;
  const down = c?.step_down_when_all;
  for (const [name, v] of Object.entries({ ...up, calm_calls: down?.calm_calls })) {
    if (!Number.isInteger(v) || (v as number) < 1) throw new Error(`rules engine: '${name}' must be a whole number of at least 1`);
  }
  return c;
}

export function createRulesEngine(config: RulesEngineConfig): Engine {
  return {
    name: "rules",
    suggest({ tiers, currentTier, clues }: EngineInput): EngineSuggestion {
      const rank = tiers.indexOf(currentTier);
      const up = config.step_up_when_any;
      const down = config.step_down_when_all;

      // Step up: any one clue at its limit.
      const reasons: string[] = [];
      if (clues.sameErrorCount >= up.same_error_seen) reasons.push(`the same error was seen ${clues.sameErrorCount} times`);
      if (clues.failedFixAttempts >= up.failed_fix_attempts) reasons.push(`tests still failing after ${clues.failedFixAttempts} fix attempts`);
      if (clues.maxEditsToOneFile >= up.edits_to_one_file) reasons.push(`${clues.mostEditedFile} was edited ${clues.maxEditsToOneFile} times`);
      if (reasons.length > 0) {
        if (rank < tiers.length - 1) return { tier: tiers[rank + 1], effort: null, confidence: 1, reasons };
        return { tier: currentTier, effort: null, confidence: 1, reasons: [...reasons, "already on the highest tier"] };
      }

      // Step down: a passing test run AND enough calm calls.
      const testsOk = !down.last_test_run_passed || clues.lastTestRunPassed === true;
      if (rank > 0 && testsOk && clues.calmCalls >= down.calm_calls) {
        return {
          tier: tiers[rank - 1],
          effort: null,
          confidence: 1,
          reasons: [`tests passed and the last ${clues.calmCalls} calls had no error`],
        };
      }

      return { tier: currentTier, effort: null, confidence: 1, reasons: ["no clue reached its limit"] };
    },
  };
}
