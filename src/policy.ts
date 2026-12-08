// The policy: reads policy.yaml and applies its rules to an engine's suggestion.
// The engine only suggests a tier. This file decides the final tier.
// It never reads the task text, so nothing written in a task can change a rule.

import { readFileSync } from "node:fs";
import { parse } from "yaml";
import type { EngineSuggestion } from "./engine.ts";
import type { SwitchEstimate } from "./switch-cost.ts";
import type { ModelList, ModelProfile } from "./models.ts";

export type Floor = {
  name: string;
  folders: string[];
  min_tier: string;
  starts_when: "read_or_edit";
  lasts: "rest_of_task";
};

export type Policy = {
  version: string;
  tiers: string[]; // lowest first
  start_tier: string;
  switching: {
    max_tiers_per_switch: number;
    step_up: "accept";
    step_down_pays_back_within_calls: number;
  };
  floors: Floor[];
  allowed_models: {
    exclude_providers: string[]; // never use models from these providers
    open_source_only: boolean; // only models whose weights are openly published
    max_input_price: number | null; // $ per 1M input tokens; null = no limit
    max_output_price: number | null; // $ per 1M output tokens; null = no limit
  };
};

// What the policy decided, and which rule made it decide that (for the trace).
export type PolicyDecision = {
  tier: string;
  rule: string;
};

// Read policy.yaml and check it makes sense. Stop with a clear message if not,
// because a broken policy must never be used silently.
export function loadPolicy(path: string): Policy {
  const policy = parse(readFileSync(path, "utf8")) as Policy;
  checkPolicy(policy);
  return policy;
}

export function checkPolicy(policy: Policy): void {
  if (typeof policy.version !== "string" || policy.version === "") {
    throw new Error("policy: 'version' must be a non-empty text, e.g. \"0.1\"");
  }
  if (!Array.isArray(policy.tiers) || policy.tiers.length < 2) {
    throw new Error("policy: 'tiers' must list at least two tiers");
  }
  if (new Set(policy.tiers).size !== policy.tiers.length) {
    throw new Error("policy: a tier is listed twice in 'tiers'");
  }
  if (!policy.tiers.includes(policy.start_tier)) {
    throw new Error(`policy: 'start_tier' must be one of the tiers, not '${policy.start_tier}'`);
  }
  const sw = policy.switching;
  if (!sw || !Number.isInteger(sw.max_tiers_per_switch) || sw.max_tiers_per_switch < 1) {
    throw new Error("policy: 'switching.max_tiers_per_switch' must be a whole number of at least 1");
  }
  if (sw.step_up !== "accept") {
    throw new Error("policy: 'switching.step_up' uses a setting the code does not support");
  }
  if (!Number.isInteger(sw.step_down_pays_back_within_calls) || sw.step_down_pays_back_within_calls < 0) {
    throw new Error("policy: 'switching.step_down_pays_back_within_calls' must be a whole number of 0 or more");
  }
  const am = policy.allowed_models;
  if (!am || !Array.isArray(am.exclude_providers) || typeof am.open_source_only !== "boolean") {
    throw new Error("policy: 'allowed_models' needs exclude_providers (a list) and open_source_only (true or false)");
  }
  for (const key of ["max_input_price", "max_output_price"] as const) {
    if (am[key] !== null && (typeof am[key] !== "number" || am[key] < 0)) {
      throw new Error(`policy: 'allowed_models.${key}' must be a price of 0 or more, or null for no limit`);
    }
  }
  for (const floor of policy.floors ?? []) {
    if (!policy.tiers.includes(floor.min_tier)) {
      throw new Error(`policy: floor '${floor.name}' uses unknown tier '${floor.min_tier}'`);
    }
    if (!Array.isArray(floor.folders) || floor.folders.length === 0) {
      throw new Error(`policy: floor '${floor.name}' lists no folders`);
    }
    if (floor.starts_when !== "read_or_edit" || floor.lasts !== "rest_of_task") {
      throw new Error(`policy: floor '${floor.name}' uses a setting the code does not support`);
    }
  }
}

// Position of a tier in the list: cheap = 0, middle = 1, strong = 2.
export function tierRank(policy: Policy, tier: string): number {
  const rank = policy.tiers.indexOf(tier);
  if (rank === -1) throw new Error(`policy: unknown tier '${tier}'`);
  return rank;
}

// True if one of the folders in the path is named like one of the floor's folders.
// "src/payments/refund.py" matches "payments"; "src/payments_utils.py" does not.
export function pathIsUnder(filePath: string, folders: string[]): boolean {
  const parts = filePath.replaceAll("\\", "/").split("/");
  const folderParts = parts.slice(0, -1); // the last part is the file name
  return folderParts.some((part) => folders.includes(part));
}

// Apply the floors to the engine's suggestion.
// touchedPaths = every file Pi has read or edited so far in this task.
// That list only grows, so once a floor starts it lasts for the rest of the task.
export function applyFloors(
  policy: Policy,
  suggestedTier: string,
  touchedPaths: string[],
): PolicyDecision {
  let decision: PolicyDecision = { tier: suggestedTier, rule: "engine-suggestion" };
  tierRank(policy, suggestedTier); // stops on an unknown tier

  const am = policy.allowed_models;
  if (!am || !Array.isArray(am.exclude_providers) || typeof am.open_source_only !== "boolean") {
    throw new Error("policy: 'allowed_models' needs exclude_providers (a list) and open_source_only (true or false)");
  }
  for (const key of ["max_input_price", "max_output_price"] as const) {
    if (am[key] !== null && (typeof am[key] !== "number" || am[key] < 0)) {
      throw new Error(`policy: 'allowed_models.${key}' must be a price of 0 or more, or null for no limit`);
    }
  }
  for (const floor of policy.floors ?? []) {
    const started = touchedPaths.some((p) => pathIsUnder(p, floor.folders));
    if (started && tierRank(policy, decision.tier) < tierRank(policy, floor.min_tier)) {
      decision = { tier: floor.min_tier, rule: `floor:${floor.name}` };
    }
  }
  return decision;
}

// What the policy needs to decide one call.
export type DecideInput = {
  currentTier: string;
  suggestion: EngineSuggestion; // the engine's advice
  touchedPaths: string[]; // files read or edited so far in the task
  // Switch-cost estimate for moving from the current tier to a target tier,
  // or null when that tier has no prices yet.
  estimateFor: (targetTier: string) => SwitchEstimate | null;
};

export type FinalDecision = {
  tier: string;
  rule: string; // which policy rule decided (for the trace and /route)
  estimate: SwitchEstimate | null; // the stay/switch estimate, when the tier changes or a step down is checked
};

// The policy's decision for the next call. Order matters:
// 1. limit the size of the move, 2. step-up / step-down rules, 3. floors LAST,
// so nothing before them (engine or task text) can end below a floor.
export function decide(policy: Policy, input: DecideInput): FinalDecision {
  const { currentTier, suggestion } = input;
  const current = tierRank(policy, currentTier);
  let wanted = tierRank(policy, suggestion.tier);

  const maxMove = policy.switching.max_tiers_per_switch;
  if (wanted > current + maxMove) wanted = current + maxMove;
  if (wanted < current - maxMove) wanted = current - maxMove;

  let tier = currentTier;
  let rule = "stay";
  let estimate: SwitchEstimate | null = null;

  if (wanted > current) {
    tier = policy.tiers[wanted];
    rule = "step-up";
  } else if (wanted < current) {
    const target = policy.tiers[wanted];
    estimate = input.estimateFor(target);
    const limit = policy.switching.step_down_pays_back_within_calls;
    if (estimate === null) {
      rule = "no-switch:no-prices";
    } else if (estimate.breakEvenCalls !== null && estimate.breakEvenCalls <= limit) {
      tier = target;
      rule = "step-down";
    } else {
      rule = "no-switch:does-not-pay-back";
    }
  }

  const floored = applyFloors(policy, tier, input.touchedPaths);
  if (floored.rule !== "engine-suggestion") {
    tier = floored.tier;
    rule = floored.rule;
  }

  // Every switch is priced before it happens (brief): make sure an estimate
  // exists for the tier actually chosen.
  if (tier !== currentTier && (estimate === null || rule !== "step-down")) {
    estimate = input.estimateFor(tier);
  }
  return { tier, rule, estimate };
}

// Allowed models: why a model is NOT allowed by the policy, or null if it is.
export function whyNotAllowed(policy: Policy, m: ModelProfile): string | null {
  const am = policy.allowed_models;
  if (am.exclude_providers.includes(m.provider)) return `provider '${m.provider}' is excluded`;
  if (am.open_source_only && !m.open_source) return "only open-source models are allowed";
  if (am.max_input_price !== null && m.prices.input > am.max_input_price) {
    return `input price ${m.prices.input} is above the limit of ${am.max_input_price}`;
  }
  if (am.max_output_price !== null && m.prices.output > am.max_output_price) {
    return `output price ${m.prices.output} is above the limit of ${am.max_output_price}`;
  }
  return null;
}

// Every model placed in a tier must be allowed. Checked at start-up, so a
// disallowed model is refused before any task runs, never used silently.
export function checkModelsAllowed(policy: Policy, list: ModelList): void {
  for (const tier of policy.tiers) {
    const name = list.tiers[tier];
    if (!name) continue;
    const reason = whyNotAllowed(policy, list.models[name]);
    if (reason) throw new Error(`policy: tier '${tier}' uses '${name}', which is not allowed: ${reason}`);
  }
}
