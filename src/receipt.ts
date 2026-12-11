// The receipt at the end of a task. Brief: "the model mix, cost, cache hit rate
// and the estimated cost of staying pinned to configuration A's model, labelled
// as an estimate."
//
// Every number is computed from the usage records in the trace (what the
// provider reported) and the prices in models.yaml. Nothing is typed by hand.

import type { ModelPrices } from "./switch-cost.ts";
import type { EngineCallRecord, ReportedUsage, TraceRecord, UsageRecord } from "./trace.ts";

const PER_TOKEN = 1 / 1_000_000;

export type Receipt = {
  task: string;
  calls: number;
  modelMix: Record<string, number>; // "provider/model" -> number of calls
  tokens: ReportedUsage; // totals
  costUsd: number; // reference cost at list prices (we pay $0 on free tiers)
  cacheHitRate: number | null; // cache reads / all input tokens; null when there was no input
  pinnedToAEstimateUsd: number; // ESTIMATE: the same tokens priced at A's model
  missingPrices: string[]; // models with no price in models.yaml (their calls count as $0)
  engineCalls: number; // calls the AI engine made to its decision model (included in tokens and cost)
  engineCostUsd: number; // their share of costUsd
};

export function usageCostUsd(prices: ModelPrices, u: ReportedUsage): number {
  return (
    (u.inputTokens * prices.input +
      u.cacheReadTokens * prices.cacheRead +
      u.cacheWriteTokens * prices.cacheWrite +
      u.outputTokens * prices.output) *
    PER_TOKEN
  );
}

// pricesOf: "provider/model" -> prices, or null if unknown.
export function makeReceipt(
  task: string,
  records: TraceRecord[],
  pricesOf: (providerModel: string) => ModelPrices | null,
  pricesOfA: ModelPrices,
): Receipt {
  const usage = records.filter((r): r is UsageRecord => r.kind === "usage" && r.task === task);
  const engineCalls = records.filter((r): r is EngineCallRecord => r.kind === "engine_call" && r.task === task);
  const tokens: ReportedUsage = { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 };
  const modelMix: Record<string, number> = {};
  const missing = new Set<string>();
  let costUsd = 0;
  for (const r of usage) {
    const key = `${r.provider}/${r.model}`;
    modelMix[key] = (modelMix[key] ?? 0) + 1;
    tokens.inputTokens += r.usage.inputTokens;
    tokens.cacheReadTokens += r.usage.cacheReadTokens;
    tokens.cacheWriteTokens += r.usage.cacheWriteTokens;
    tokens.outputTokens += r.usage.outputTokens;
    const prices = pricesOf(key);
    if (prices) costUsd += usageCostUsd(prices, r.usage);
    else missing.add(key);
  }
  const agentTokens = { ...tokens }; // the agent's own calls only (A would make no engine calls)
  // The AI engine's own calls are part of what the router costs.
  let engineCostUsd = 0;
  for (const r of engineCalls) {
    const key = `${r.provider}/${r.model}`;
    tokens.inputTokens += r.usage.inputTokens;
    tokens.cacheReadTokens += r.usage.cacheReadTokens;
    tokens.cacheWriteTokens += r.usage.cacheWriteTokens;
    tokens.outputTokens += r.usage.outputTokens;
    const prices = pricesOf(key);
    if (prices) engineCostUsd += usageCostUsd(prices, r.usage);
    else missing.add(key);
  }
  costUsd += engineCostUsd;
  const allInput = tokens.inputTokens + tokens.cacheReadTokens + tokens.cacheWriteTokens;
  return {
    task,
    calls: usage.length,
    modelMix,
    tokens,
    costUsd,
    cacheHitRate: allInput === 0 ? null : tokens.cacheReadTokens / allInput,
    // Simplification (an estimate, and labelled so): A would have made its own
    // calls with its own token counts and cache pattern. We only re-price the
    // tokens this run actually used.
    pinnedToAEstimateUsd: usageCostUsd(pricesOfA, agentTokens),
    missingPrices: [...missing].sort(),
    engineCalls: engineCalls.length,
    engineCostUsd,
  };
}

export function formatReceipt(r: Receipt): string {
  const mix = Object.entries(r.modelMix)
    .map(([m, n]) => `${m}: ${n} call${n === 1 ? "" : "s"}`)
    .join(", ");
  const hit = r.cacheHitRate === null ? "n/a" : `${(r.cacheHitRate * 100).toFixed(1)}%`;
  const lines = [
    `Receipt for task ${r.task}`,
    `  Model mix: ${mix || "no calls"}`,
    `  Cost at list prices: $${r.costUsd.toFixed(4)}`,
    `  Cache hit rate: ${hit}`,
    `  Staying pinned to A's model (ESTIMATE, same tokens re-priced): $${r.pinnedToAEstimateUsd.toFixed(4)}`,
  ];
  if (r.engineCalls) lines.push(`  Of which the AI engine's own decision calls: ${r.engineCalls} call${r.engineCalls === 1 ? "" : "s"}, $${r.engineCostUsd.toFixed(4)}`);
  if (r.missingPrices.length) lines.push(`  No price known for: ${r.missingPrices.join(", ")} (counted as $0)`);
  return lines.join("\n");
}
