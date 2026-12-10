// Reads models.yaml: the curated list of models, each with a profile of
// capability and cost, and which model sits in each tier.
// A tier that is not chosen yet is null, and has no prices.

import { readFileSync } from "node:fs";
import { parse } from "yaml";
import type { ModelPrices } from "./switch-cost.ts";

// The thinking (effort) levels as Pi names them, lowest first.
export const PI_THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];

export type ModelProfile = {
  provider: string; // provider id in Pi
  model: string; // model id in Pi
  open_source: boolean; // are the model's weights openly published?
  reasoning_levels: string[]; // the Pi thinking levels this model supports
  context_window: number; // tokens
  prices: { input: number; cache_read: number; cache_write: number; output: number }; // $ per 1M tokens
  cache_lifetime_seconds: number;
  // Does the provider keep its prompt cache when only the effort changes?
  // null = not tested yet (counted as "no" by the cost estimate).
  effort_change_keeps_cache: boolean | null;
  capability: { score: number; source: string }; // a public coding score, and where it comes from
  good_for: string; // plain words, from the provider's own documentation
  // Extra top-level request fields per effort (for providers that ignore Pi's effort setting).
  // The plugin adds them in before_provider_request; it never changes the conversation itself.
  request_fields_by_effort?: Record<string, Record<string, unknown>>;
};

export type ModelList = {
  models: Record<string, ModelProfile>; // the curated list, by a short name
  tiers: Record<string, string | null>; // tier -> short name of a model in the list
};

export function loadModels(path: string, tiers: string[]): ModelList {
  const list = parse(readFileSync(path, "utf8")) as ModelList;
  const models = list?.models ?? {};
  for (const [name, m] of Object.entries(models)) checkProfile(name, m);
  for (const tier of tiers) {
    if (!(tier in (list?.tiers ?? {}))) throw new Error(`models: tier '${tier}' from policy.yaml is missing`);
    const name = list.tiers[tier];
    if (name !== null && !(name in models)) {
      throw new Error(`models: tier '${tier}' names '${name}', which is not in the model list`);
    }
  }
  return { models, tiers: list.tiers };
}

function checkProfile(name: string, m: ModelProfile): void {
  const fail = (what: string) => {
    throw new Error(`models: '${name}' ${what}`);
  };
  if (typeof m?.provider !== "string" || typeof m.model !== "string") fail("needs provider and model");
  if (typeof m.open_source !== "boolean") fail("needs open_source: true or false");
  if (!Array.isArray(m.reasoning_levels) || m.reasoning_levels.length === 0) fail("needs reasoning_levels");
  for (const level of m.reasoning_levels) {
    if (!PI_THINKING_LEVELS.includes(level)) fail(`has unknown reasoning level '${level}'`);
  }
  if (!Number.isInteger(m.context_window) || m.context_window <= 0) fail("needs a context_window");
  const p = m.prices;
  const numbers = [p?.input, p?.cache_read, p?.cache_write, p?.output, m.cache_lifetime_seconds];
  if (numbers.some((n) => typeof n !== "number" || n < 0)) fail("needs four prices and cache_lifetime_seconds");
  if (m.effort_change_keeps_cache !== true && m.effort_change_keeps_cache !== false && m.effort_change_keeps_cache !== null) {
    fail("needs effort_change_keeps_cache: true, false, or null (not tested yet)");
  }
  if (typeof m.capability?.score !== "number" || typeof m.capability.source !== "string" || m.capability.source === "") {
    fail("needs a capability score and the source of that score");
  }
  if (typeof m.good_for !== "string") fail("needs good_for");
  if (m.request_fields_by_effort !== undefined) {
    for (const [effort, fields] of Object.entries(m.request_fields_by_effort)) {
      if (!m.reasoning_levels.includes(effort)) fail(`request_fields_by_effort names effort '${effort}', which is not in reasoning_levels`);
      if (fields === null || typeof fields !== "object" || Array.isArray(fields)) fail(`request_fields_by_effort.${effort} must be a set of fields`);
      for (const k of ["messages", "contents", "system", "systemInstruction", "tools", "model"]) {
        if (k in fields) fail(`request_fields_by_effort.${effort} may not set '${k}' (the plugin never changes the conversation or the model)`);
      }
    }
  }
}

// The profile of the model in a tier; null if the tier is not chosen yet.
export function profileFor(list: ModelList, tier: string): ModelProfile | null {
  const name = list.tiers[tier];
  return name ? list.models[name] : null;
}

// Prices in the shape the switch-cost calculator uses; null if not chosen yet.
export function pricesFor(list: ModelList, tier: string): ModelPrices | null {
  const m = profileFor(list, tier);
  if (!m) return null;
  return {
    input: m.prices.input,
    cacheRead: m.prices.cache_read,
    cacheWrite: m.prices.cache_write,
    output: m.prices.output,
    cacheLifetimeSeconds: m.cache_lifetime_seconds,
  };
}
