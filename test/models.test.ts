// Tests for src/models.ts (model profiles) and the policy's allowed-models rule.
// The models below are MADE-UP examples, not real models or real prices.
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadModels, pricesFor, profileFor } from "../src/models.ts";
import { loadPolicy, checkModelsAgainstPolicy, whyNotAllowed, type Policy } from "../src/policy.ts";

const tiers = ["cheap", "middle", "strong"];
const policy = loadPolicy("policy.yaml");

const example = (provider: string, openSource: boolean, input: number, output: number) => `
    provider: ${provider}
    model: example-model
    open_source: ${openSource}
    reasoning_levels: [low, medium, high]
    context_window: 131072
    prices: { input: ${input}, cache_read: 0.1, cache_write: 1.25, output: ${output} }
    cache_lifetime_seconds: 300
    effort_change_keeps_cache: null
    capability: { score: 40, source: "made-up example" }
    good_for: "made-up example"`;

function writeModels(body: string): string {
  const file = join(mkdtempSync(join(tmpdir(), "models-")), "m.yaml");
  writeFileSync(file, body);
  return file;
}

const twoModels = writeModels(`models:
  small:${example("prov-a", true, 1, 4)}
  big:${example("prov-b", false, 5, 25)}
tiers:
  cheap: small
  middle: null
  strong: big
`);

test("models.yaml loads the chosen pool: B (cheap) is at least 3x cheaper than A (strong) on input and output", () => {
  const list = loadModels("models.yaml", tiers);
  for (const t of tiers) assert.notEqual(pricesFor(list, t), null);
  const a = pricesFor(list, "strong")!;
  const b = pricesFor(list, "cheap")!;
  assert.ok(a.input >= 3 * b.input, "input price gap under 3x");
  assert.ok(a.output >= 3 * b.output, "output price gap under 3x");
  assert.notEqual(profileFor(list, "strong")?.provider, profileFor(list, "cheap")?.provider);
});

test("a tier's model gives its profile and prices in the calculator's shape", () => {
  const list = loadModels(twoModels, tiers);
  assert.deepEqual(profileFor(list, "cheap")?.reasoning_levels, ["low", "medium", "high"]);
  assert.deepEqual(pricesFor(list, "cheap"), { input: 1, cacheRead: 0.1, cacheWrite: 1.25, output: 4, cacheLifetimeSeconds: 300 });
  assert.equal(pricesFor(list, "middle"), null);
});

test("a tier from policy.yaml missing in models.yaml is refused", () => {
  assert.throws(() => loadModels("models.yaml", ["cheap", "turbo"]), /tier 'turbo'/);
});

test("a tier naming a model that is not in the list is refused", () => {
  const file = writeModels(`models: {}\ntiers: { cheap: ghost, middle: null, strong: null }\n`);
  assert.throws(() => loadModels(file, tiers), /'ghost', which is not in the model list/);
});

test("a profile without the source of its capability score is refused", () => {
  const file = writeModels(`models:\n  small:${example("p", true, 1, 4).replace('source: "made-up example"', 'source: ""')}\ntiers: { cheap: small, middle: null, strong: null }\n`);
  assert.throws(() => loadModels(file, tiers), /capability score and the source/);
});

test("an unknown reasoning level is refused", () => {
  const file = writeModels(`models:\n  small:${example("p", true, 1, 4).replace("[low, medium, high]", "[low, turbo]")}\ntiers: { cheap: small, middle: null, strong: null }\n`);
  assert.throws(() => loadModels(file, tiers), /unknown reasoning level 'turbo'/);
});

test("allowed models: today's policy (nothing decided yet) restricts nothing", () => {
  assert.doesNotThrow(() => checkModelsAgainstPolicy(policy, loadModels(twoModels, tiers)));
});

test("allowed models: an excluded provider, a closed model or a high price is refused", () => {
  const list = loadModels(twoModels, tiers);
  const big = list.models.big;
  const strict = (over: Partial<Policy["allowed_models"]>): Policy => ({ ...policy, allowed_models: { ...policy.allowed_models, ...over } });
  assert.match(whyNotAllowed(strict({ exclude_providers: ["prov-b"] }), big) ?? "", /provider 'prov-b' is excluded/);
  assert.match(whyNotAllowed(strict({ open_source_only: true }), big) ?? "", /only open-source/);
  assert.match(whyNotAllowed(strict({ max_output_price: 10 }), big) ?? "", /output price 25 is above the limit of 10/);
  assert.throws(() => checkModelsAgainstPolicy(strict({ open_source_only: true }), list), /tier 'strong' uses 'big', which is not allowed/);
});
