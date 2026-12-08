// Reads models.yaml: which real model sits in each tier, and its prices.
// A tier that is not chosen yet is null, and has no prices.

import { readFileSync } from "node:fs";
import { parse } from "yaml";
import type { ModelPrices } from "./switch-cost.ts";

export type TierModel = {
  provider: string;
  model: string;
  prices: { input: number; cache_read: number; cache_write: number; output: number };
  cache_lifetime_seconds: number;
};

export type ModelList = { tiers: Record<string, TierModel | null> };

export function loadModels(path: string, tiers: string[]): ModelList {
  const list = parse(readFileSync(path, "utf8")) as ModelList;
  for (const tier of tiers) {
    if (!(tier in (list?.tiers ?? {}))) throw new Error(`models: tier '${tier}' from policy.yaml is missing`);
    const m = list.tiers[tier];
    if (m === null) continue;
    const p = m.prices;
    const numbers = [p?.input, p?.cache_read, p?.cache_write, p?.output, m.cache_lifetime_seconds];
    if (typeof m.provider !== "string" || typeof m.model !== "string" || numbers.some((n) => typeof n !== "number" || n < 0)) {
      throw new Error(`models: tier '${tier}' needs provider, model, four prices and cache_lifetime_seconds`);
    }
  }
  return list;
}

// Prices in the shape the switch-cost calculator uses; null if not chosen yet.
export function pricesFor(list: ModelList, tier: string): ModelPrices | null {
  const m = list.tiers[tier];
  if (!m) return null;
  return {
    input: m.prices.input,
    cacheRead: m.prices.cache_read,
    cacheWrite: m.prices.cache_write,
    output: m.prices.output,
    cacheLifetimeSeconds: m.cache_lifetime_seconds,
  };
}
