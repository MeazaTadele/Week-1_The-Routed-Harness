// Engine 2: "read the task first". A rules engine with no LLM.
// It reads the written task (a helper's spec or the lead's task text), adds up
// points from simple rules, and suggests the tier that matches the total.
// It never looks at what happens during the run (engine 1 does that), so it
// keeps suggesting the same tier for the whole task.
// It only suggests: the policy decides, and the floors come after it.

import { readFileSync } from "node:fs";
import { parse } from "yaml";
import type { Engine, EngineInput, EngineSuggestion } from "../engine.ts";

export type TaskReaderConfig = {
  points: { many_files: number; long_task_words: number; hard_words: string[]; no_error_given: boolean };
  tiers_by_points: Record<string, [number, number]>;
};

export function loadTaskReaderConfig(path: string): TaskReaderConfig {
  const c = parse(readFileSync(path, "utf8")) as TaskReaderConfig;
  const p = c?.points;
  if (!p) throw new Error("task reader: needs 'points'");
  for (const name of ["many_files", "long_task_words"] as const) {
    if (!Number.isInteger(p[name]) || p[name] < 1) throw new Error(`task reader: '${name}' must be a whole number of at least 1`);
  }
  if (!Array.isArray(p.hard_words) || p.hard_words.length === 0) throw new Error("task reader: 'hard_words' must be a list");
  if (typeof p.no_error_given !== "boolean") throw new Error("task reader: 'no_error_given' must be true or false");
  const t = c.tiers_by_points;
  if (!t || typeof t !== "object") throw new Error("task reader: needs 'tiers_by_points'");
  // Every total from 0 to 4 must map to exactly one tier.
  for (let n = 0; n <= 4; n++) {
    const hits = Object.entries(t).filter(([, r]) => Array.isArray(r) && n >= r[0] && n <= r[1]);
    if (hits.length !== 1) throw new Error(`task reader: ${n} points must map to exactly one tier`);
  }
  return c;
}

// File paths named in the text, like src/payments/refund.py or test_api.py.
const FILE = /\b[\w./-]*\w\.(py|js|ts|tsx|jsx|go|rs|java|rb|php|c|h|cc|cpp|cs|kt|swift|scala|sql|yaml|yml|json|toml|cfg|ini|md|txt|sh)\b/g;
// Signs that the task gives something concrete to start from.
const ERROR_GIVEN = /(Traceback \(most recent call last\)|\b\w*(Error|Exception)\b|\bFAILED\b|\bassert(ion)?\b|exit code|stack trace|error:)/i;

export type TaskScore = { points: number; reasons: string[] };

export function scoreTask(config: TaskReaderConfig, task: string): TaskScore {
  const p = config.points;
  const reasons: string[] = [];
  const files = new Set(task.match(FILE) ?? []);
  if (files.size >= p.many_files) reasons.push(`the task names ${files.size} files`);
  const words = task.split(/\s+/).filter((w) => w !== "").length;
  if (words > p.long_task_words) reasons.push(`the task is long (${words} words)`);
  const lower = task.toLowerCase();
  const hard = p.hard_words.filter((w) => lower.includes(w.toLowerCase()));
  if (hard.length > 0) reasons.push(`the task mentions ${hard.map((w) => `"${w}"`).join(", ")}`);
  if (p.no_error_given && !ERROR_GIVEN.test(task)) reasons.push("the task gives no error message or failing test to start from");
  return { points: reasons.length, reasons };
}

export function createTaskReaderEngine(config: TaskReaderConfig): Engine {
  return {
    name: "task-reader",
    suggest({ current, task }: EngineInput): EngineSuggestion {
      if (task === undefined || task === null || task.trim() === "") {
        return { tier: current.tier, effort: null, confidence: 0, reasons: ["no task text to read, so no opinion: stay"] };
      }
      const { points, reasons } = scoreTask(config, task);
      const tier = Object.entries(config.tiers_by_points).find(([, r]) => points >= r[0] && points <= r[1])![0];
      return {
        tier,
        effort: null, // no opinion on effort: the policy keeps or picks the tier's step
        confidence: 0.5, // rough rules from the text alone, never checked against the run
        reasons: [`${points} of 4 points`, ...(reasons.length > 0 ? reasons : ["no rule matched"])],
      };
    },
  };
}
