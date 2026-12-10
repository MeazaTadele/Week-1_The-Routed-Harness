// The policy: reads policy.yaml and applies its rules to an engine's suggestion.
// The engine only suggests. This file decides the final step (tier + effort).
// It never reads the task text, so nothing written in a task can change a rule.

import { readFileSync } from "node:fs";
import { parse } from "yaml";
import type { EngineSuggestion, Step } from "./engine.ts";
import type { SwitchEstimate } from "./switch-cost.ts";
import { PI_THINKING_LEVELS, type ModelList, type ModelProfile } from "./models.ts";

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
  start_tier: string; // where the LEAD conversation starts (design b: the strong tier, like configuration A)
  // Effort steps per tier, lowest first. Together with the tiers they make
  // the ladder: cheap:low, cheap:high, middle:low, ... (effort before model).
  effort_steps: Record<string, string[]>;
  switching: {
    max_steps_per_move: number;
    step_up: "accept";
    step_down_pays_back_within_calls: number;
  };
  floors: Floor[];
  // The lead conversation may step down to a cheaper model at most this many times per task.
  lead: { max_hand_downs: number };
  // Helpers: sub-tasks handed to a fresh Pi process with a written spec.
  helpers: {
    start: "engine"; // a helper starts on the tier the engine suggests from its spec (no opinion: the lowest tier)
    max_restarts: number; // a stuck helper is restarted fresh one tier up, at most this many times
    max_calls: number; // a helper that has made this many model calls without finishing counts as stuck
  };
  // Cost ceiling per task, in US dollars at list prices (we pay $0 on free tiers).
  // Soft: once reached, no more step-ups, and new helpers start (and stay) on the lowest tier. Floors still apply.
  cost_ceiling_per_task_usd: number;
  // Latency target per model call, in seconds. Reported on the receipt and in RESULTS.md; no routing rule acts on it.
  latency_target_seconds_per_call: number;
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

// The only top-level keys policy.yaml may have. A key that is not on this list
// is refused, so a renamed key (for example "floors" renamed to "floor_rules")
// stops the plugin with an error instead of being skipped in silence.
export const POLICY_KEYS = [
  "version",
  "tiers",
  "start_tier",
  "effort_steps",
  "switching",
  "floors",
  "lead",
  "helpers",
  "cost_ceiling_per_task_usd",
  "latency_target_seconds_per_call",
  "allowed_models",
];

export function checkPolicy(policy: Policy): void {
  if (policy === null || typeof policy !== "object" || Array.isArray(policy)) {
    throw new Error("policy: the file must hold the policy's settings (it is empty or not a list of settings)");
  }
  for (const key of Object.keys(policy)) {
    if (!POLICY_KEYS.includes(key)) {
      throw new Error(`policy: unknown setting '${key}'. Allowed settings: ${POLICY_KEYS.join(", ")}`);
    }
  }
  // Floors must be there: a policy without floors would let sensitive work run on any tier.
  if (!Array.isArray(policy.floors) || policy.floors.length === 0) {
    throw new Error("policy: 'floors' is missing or empty. The router refuses to start without floors");
  }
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
  if (!sw || !Number.isInteger(sw.max_steps_per_move) || sw.max_steps_per_move < 1) {
    throw new Error("policy: 'switching.max_steps_per_move' must be a whole number of at least 1");
  }
  if (sw.step_up !== "accept") {
    throw new Error("policy: 'switching.step_up' uses a setting the code does not support");
  }
  if (!Number.isInteger(sw.step_down_pays_back_within_calls) || sw.step_down_pays_back_within_calls < 0) {
    throw new Error("policy: 'switching.step_down_pays_back_within_calls' must be a whole number of 0 or more");
  }
  const es = policy.effort_steps;
  if (!es || typeof es !== "object") throw new Error("policy: 'effort_steps' must give the effort steps of every tier");
  for (const tier of Object.keys(es)) {
    if (!policy.tiers.includes(tier)) throw new Error(`policy: 'effort_steps' names unknown tier '${tier}'`);
  }
  for (const tier of policy.tiers) {
    const levels = es[tier];
    if (!Array.isArray(levels) || levels.length === 0) throw new Error(`policy: 'effort_steps' has no steps for tier '${tier}'`);
    let last = -1;
    for (const level of levels) {
      const rank = PI_THINKING_LEVELS.indexOf(level);
      if (rank === -1) throw new Error(`policy: tier '${tier}' has unknown effort '${level}'`);
      if (rank <= last) throw new Error(`policy: the effort steps of tier '${tier}' must go from lowest to highest, each once`);
      last = rank;
    }
  }
  if (!policy.lead || !Number.isInteger(policy.lead.max_hand_downs) || policy.lead.max_hand_downs < 0) {
    throw new Error("policy: 'lead.max_hand_downs' must be a whole number of 0 or more");
  }
  const h = policy.helpers;
  if (!h || h.start !== "engine") throw new Error("policy: 'helpers.start' uses a setting the code does not support (only 'engine')");
  if (!Number.isInteger(h.max_restarts) || h.max_restarts < 0) throw new Error("policy: 'helpers.max_restarts' must be a whole number of 0 or more");
  if (!Number.isInteger(h.max_calls) || h.max_calls < 1) throw new Error("policy: 'helpers.max_calls' must be a whole number of at least 1");
  for (const key of ["cost_ceiling_per_task_usd", "latency_target_seconds_per_call"] as const) {
    if (typeof policy[key] !== "number" || !(policy[key] > 0)) throw new Error(`policy: '${key}' must be a number above 0`);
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
  for (const floor of policy.floors) {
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
  for (const floor of policy.floors) {
    const started = touchedPaths.some((p) => pathIsUnder(p, floor.folders));
    if (started && tierRank(policy, decision.tier) < tierRank(policy, floor.min_tier)) {
      decision = { tier: floor.min_tier, rule: `floor:${floor.name}` };
    }
  }
  return decision;
}

// The ladder: every (tier, effort) step, lowest first. Effort climbs inside a
// tier before the tier changes (Meaza's decision A1, 8 Dec).
export function ladder(policy: Policy): Step[] {
  return policy.tiers.flatMap((tier) => policy.effort_steps[tier].map((effort) => ({ tier, effort })));
}

// Position of a step on the ladder (0 = lowest).
export function stepIndex(policy: Policy, step: Step): number {
  const i = ladder(policy).findIndex((s) => s.tier === step.tier && s.effort === step.effort);
  if (i === -1) throw new Error(`policy: '${step.tier}:${step.effort}' is not a step of the ladder`);
  return i;
}

// Every task starts on the start tier, at its lowest effort step.
export function startStep(policy: Policy): Step {
  return { tier: policy.start_tier, effort: policy.effort_steps[policy.start_tier][0] };
}

// Where the engine's suggestion sits on the ladder. An engine may give no
// effort (null): then the same tier means "stay"; a higher tier means its
// lowest step; a lower tier means its highest step.
function suggestedIndex(policy: Policy, current: Step, s: EngineSuggestion): number {
  if (s.effort !== null) return stepIndex(policy, { tier: s.tier, effort: s.effort });
  const wantedRank = tierRank(policy, s.tier);
  const currentRank = tierRank(policy, current.tier);
  if (wantedRank === currentRank) return stepIndex(policy, current);
  const efforts = policy.effort_steps[s.tier];
  return stepIndex(policy, { tier: s.tier, effort: wantedRank > currentRank ? efforts[0] : efforts[efforts.length - 1] });
}

// What the policy needs to decide one call.
export type DecideInput = {
  current: Step; // the step the last call used
  suggestion: EngineSuggestion; // the engine's advice
  touchedPaths: string[]; // files read or edited so far in the task
  // Cost estimate for moving from the current step to a target step (a model
  // switch or an effort change), or null when the prices are not known yet.
  estimateFor: (target: Step) => SwitchEstimate | null;
  // How many times the lead has already stepped down to a cheaper model in this task.
  handDownsSoFar?: number;
  // True once the task's cost at list prices has reached the policy's ceiling.
  overCostCeiling?: boolean;
  // Helpers only: the highest step this helper may use (the top effort of its tier).
  // A suggestion above it means the helper is stuck: it is stopped and restarted fresh one tier up.
  topStep?: Step;
};

export type FinalDecision = Step & {
  rule: string; // which policy rule decided (for the trace and /route)
  estimate: SwitchEstimate | null; // the stay/switch estimate, whenever the step changes or a step down is checked
};

// The policy's decision for the next call. Order matters:
// 1. move at most one step, 2. step-up / step-down rules, 3. floors LAST,
// so nothing before them (engine or task text) can end below a floor.
export function decide(policy: Policy, input: DecideInput): FinalDecision {
  const steps = ladder(policy);
  const current = stepIndex(policy, input.current);
  let wanted = suggestedIndex(policy, input.current, input.suggestion);

  const maxMove = policy.switching.max_steps_per_move;
  if (wanted > current + maxMove) wanted = current + maxMove;
  if (wanted < current - maxMove) wanted = current - maxMove;

  let chosen = current;
  let rule = "stay";
  let estimate: SwitchEstimate | null = null;
  const kind = (i: number) => (steps[i].tier === input.current.tier ? "effort" : "model");

  const top = input.topStep ? stepIndex(policy, input.topStep) : steps.length - 1;

  if (wanted > current && input.overCostCeiling) {
    rule = "no-switch:cost-ceiling-reached";
  } else if (wanted > top) {
    rule = "helper-stuck";
  } else if (wanted > current) {
    chosen = wanted;
    rule = `step-up:${kind(wanted)}`;
  } else if (wanted < current && kind(wanted) === "model" && (input.handDownsSoFar ?? 0) >= policy.lead.max_hand_downs) {
    rule = "no-switch:hand-down-already-used";
  } else if (wanted < current) {
    estimate = input.estimateFor(steps[wanted]);
    const limit = policy.switching.step_down_pays_back_within_calls;
    if (estimate === null) {
      rule = "no-switch:no-prices";
    } else if (estimate.breakEvenCalls !== null && estimate.breakEvenCalls <= limit) {
      chosen = wanted;
      rule = `step-down:${kind(wanted)}`;
    } else {
      rule = "no-switch:does-not-pay-back";
    }
  }

  // Floors last. A floor raises the TIER; when it does, the task goes to that
  // tier's lowest effort step. Effort can still change inside the floor's tier.
  const floored = applyFloors(policy, steps[chosen].tier, input.touchedPaths);
  if (floored.rule !== "engine-suggestion") {
    chosen = stepIndex(policy, { tier: floored.tier, effort: policy.effort_steps[floored.tier][0] });
    rule = floored.rule;
  }

  // Every change is priced before it happens (brief): make sure an estimate
  // exists for the step actually chosen.
  if (chosen !== current && (estimate === null || !rule.startsWith("step-down"))) {
    estimate = input.estimateFor(steps[chosen]);
  }
  return { ...steps[chosen], rule, estimate };
}

// HELPERS (sub-tasks in a fresh context with a written spec).

// Where a new helper starts: on the tier the engine suggests from the spec
// (no opinion: the lowest tier), at that tier's lowest effort. Over the cost
// ceiling it starts on the lowest tier. Floors last: if the spec names a file
// under a floor's folder, the helper starts on at least the floor's tier.
export function helperStartStep(
  policy: Policy,
  suggestion: EngineSuggestion,
  specPaths: string[],
  overCostCeiling: boolean,
): Step & { rule: string } {
  let tier = suggestion.confidence > 0 ? suggestion.tier : policy.tiers[0];
  let rule = suggestion.confidence > 0 ? "helper-start:engine" : "helper-start:lowest-tier";
  if (overCostCeiling) {
    tier = policy.tiers[0];
    rule = "helper-start:cost-ceiling-reached";
  }
  const floored = applyFloors(policy, tier, specPaths);
  if (floored.rule !== "engine-suggestion") {
    tier = floored.tier;
    rule = `helper-start:${floored.rule}`;
  }
  return { tier, effort: policy.effort_steps[tier][0], rule };
}

// A stuck helper is stopped and restarted fresh one tier up, at most
// helpers.max_restarts times, and never above the top tier. Returns null when
// no restart is allowed (the lead then gets the helper's failure as its answer).
export function helperRestartStep(policy: Policy, stuckTier: string, restartsSoFar: number, overCostCeiling: boolean): Step | null {
  if (restartsSoFar >= policy.helpers.max_restarts || overCostCeiling) return null;
  const next = tierRank(policy, stuckTier) + 1;
  if (next >= policy.tiers.length) return null;
  const tier = policy.tiers[next];
  return { tier, effort: policy.effort_steps[tier][0] };
}

// The top step a helper on this tier may use (its tier's highest effort).
export function topStepOfTier(policy: Policy, tier: string): Step {
  const efforts = policy.effort_steps[tier];
  return { tier, effort: efforts[efforts.length - 1] };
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

// Every model placed in a tier must be allowed, and must support every effort
// step of its tier. Checked at start-up, so a model that does not fit is
// refused before any task runs, never used silently.
export function checkModelsAgainstPolicy(policy: Policy, list: ModelList): void {
  for (const tier of policy.tiers) {
    const name = list.tiers[tier];
    if (!name) continue;
    const m = list.models[name];
    const reason = whyNotAllowed(policy, m);
    if (reason) throw new Error(`policy: tier '${tier}' uses '${name}', which is not allowed: ${reason}`);
    for (const effort of policy.effort_steps[tier]) {
      if (!m.reasoning_levels.includes(effort)) {
        throw new Error(`policy: tier '${tier}' uses '${name}', which does not support effort '${effort}'`);
      }
    }
  }
}
