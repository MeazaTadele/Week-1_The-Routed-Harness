// Decision records (traces). One JSON object per line (JSONL) in a file per task.
// Brief: "Every decision is written as one JSONL record: the engine's inputs and
// output, the policy rule that fired, the stay and switch estimates, the actual
// usage, and the task's outcome."
//
// How the parts fit together:
// - a "decision" record is written BEFORE the call it decides (it holds the
//   engine's inputs and answer, the rule that fired and the stay/switch estimate);
// - a "usage" record is written AFTER that call, with the tokens the provider
//   reported, and the same call number, so the two can be joined;
// - the task's outcome is only known at the very end, so it goes in one "task_end"
//   record (a decision cannot know the outcome when it is written);
// - "plugin_loaded" proves the plugin ran (needed for the Harbor run), and
//   "compaction" marks a cache reset.
// This file only builds and writes records. It decides nothing.

import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { EngineInput, EngineSuggestion, Step } from "./engine.ts";
import type { SwitchEstimate } from "./switch-cost.ts";

export type ReportedUsage = {
  inputTokens: number; // uncached input
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
};

export type DecisionRecord = {
  kind: "decision";
  task: string;
  call: number; // 1 for the first model call of the task
  time: string; // ISO time
  engine: string;
  engineInput: EngineInput;
  engineOutput: EngineSuggestion;
  previous: Step | null; // null on the first call
  chosen: Step & { provider: string; model: string };
  rule: string; // the policy rule that fired
  estimate: SwitchEstimate | null; // stay and switch estimate (whenever the step changes or a step down is checked)
};

export type UsageRecord = {
  kind: "usage";
  task: string;
  call: number; // joins with the decision record of the same call
  time: string;
  provider: string;
  model: string;
  usage: ReportedUsage; // exactly what the provider reported
  latencyMs: number | null;
  error: string | null; // the provider's error message, if the call failed
};

export type CompactionRecord = { kind: "compaction"; task: string; time: string; reason: string };

export type PluginLoadedRecord = {
  kind: "plugin_loaded";
  task: string;
  time: string;
  piVersion: string;
  policyVersion: string;
  engine: string;
  routing: "on" | "off";
};

export type TaskEndRecord = {
  kind: "task_end";
  task: string;
  time: string;
  outcome: "passed" | "failed" | "unknown"; // filled in from the test result when known
};

export type TraceRecord = DecisionRecord | UsageRecord | CompactionRecord | PluginLoadedRecord | TaskEndRecord;

// Writes records to one file. The file is created (with its folder) on first write.
export class TraceWriter {
  readonly path: string;
  constructor(path: string) {
    this.path = path;
  }

  write(record: TraceRecord): void {
    mkdirSync(dirname(this.path), { recursive: true });
    appendFileSync(this.path, JSON.stringify(record) + "\n");
  }
}

// Reads a trace file back (for /route, the receipt and the result scripts).
export function parseTrace(text: string): TraceRecord[] {
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line, i) => {
      try {
        return JSON.parse(line) as TraceRecord;
      } catch {
        throw new Error(`trace: line ${i + 1} is not valid JSON`);
      }
    });
}
