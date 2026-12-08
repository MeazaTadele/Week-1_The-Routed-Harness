// The policy: reads policy.yaml and applies its rules to an engine's suggestion.
// The engine only suggests a tier. This file decides the final tier.
// It never reads the task text, so nothing written in a task can change a rule.

import { readFileSync } from "node:fs";
import { parse } from "yaml";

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
  floors: Floor[];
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

  for (const floor of policy.floors ?? []) {
    const started = touchedPaths.some((p) => pathIsUnder(p, floor.folders));
    if (started && tierRank(policy, decision.tier) < tierRank(policy, floor.min_tier)) {
      decision = { tier: floor.min_tier, rule: `floor:${floor.name}` };
    }
  }
  return decision;
}
