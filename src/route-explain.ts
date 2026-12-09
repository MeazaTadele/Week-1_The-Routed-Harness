// What the /route command shows: the latest decisions in plain words.
// It only reads decision records; it changes nothing.

import type { DecisionRecord, TraceRecord } from "./trace.ts";

function usd(n: number): string {
  return `$${n.toFixed(4)}`;
}

export function explainDecision(d: DecisionRecord): string {
  const to = `${d.chosen.tier} tier (${d.chosen.provider}/${d.chosen.model}, effort ${d.chosen.effort})`;
  const from = d.previous ? `${d.previous.tier}:${d.previous.effort}` : null;
  const changed = from !== null && (d.previous!.tier !== d.chosen.tier || d.previous!.effort !== d.chosen.effort);
  const head = from === null ? `Call ${d.call}: started on the ${to}.` : changed ? `Call ${d.call}: moved from ${from} to the ${to}.` : `Call ${d.call}: stayed on the ${to}.`;
  const lines = [head, `  Rule: ${d.rule}.`];
  const reasons = d.engineOutput.reasons.join("; ");
  lines.push(
    `  Engine ${d.engine} suggested ${d.engineOutput.tier}${d.engineOutput.effort ? `:${d.engineOutput.effort}` : ""} (confidence ${d.engineOutput.confidence.toFixed(2)})${reasons ? `: ${reasons}` : ""}.`,
  );
  if (d.estimate) {
    const e = d.estimate;
    const pays =
      e.breakEvenCalls === null ? "never pays back" : e.breakEvenCalls === 0 ? "pays on this call" : `pays back after ${e.breakEvenCalls} later calls`;
    lines.push(
      `  Estimate for the next call: stay ${usd(e.stayUsd)} (cache ${e.stayCacheWarm ? "warm" : "cold"}), switch ${usd(e.switchUsd)}; switching ${pays}.`,
    );
  }
  return lines.join("\n");
}

// The last `count` decisions of the task, oldest first.
export function explainLatest(records: TraceRecord[], count = 3): string {
  const decisions = records.filter((r): r is DecisionRecord => r.kind === "decision");
  if (decisions.length === 0) return "No routing decisions yet in this task.";
  return decisions.slice(-count).map(explainDecision).join("\n\n");
}
