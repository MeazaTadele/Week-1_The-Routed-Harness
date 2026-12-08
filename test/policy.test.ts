// Tests for src/policy.ts. They use the real policy.yaml, so if someone edits
// a floor in policy.yaml in a way that breaks a promise, these tests fail.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPolicy, checkPolicy, applyFloors, pathIsUnder, type Policy } from "../src/policy.ts";

const policy = loadPolicy("policy.yaml");

test("policy.yaml loads: three tiers, lowest first; tasks start on cheap", () => {
  assert.equal(policy.version, "0.3");
  assert.equal(policy.start_tier, "cheap");
  assert.deepEqual(policy.tiers, ["cheap", "middle", "strong"]);
});

test("no sensitive file touched: the engine's suggestion is kept", () => {
  const d = applyFloors(policy, "cheap", ["src/utils/strings.py", "README.md"]);
  assert.deepEqual(d, { tier: "cheap", rule: "engine-suggestion" });
});

test("a payments file was READ: cheap is raised to strong", () => {
  const d = applyFloors(policy, "cheap", ["services/payments/refund.py"]);
  assert.deepEqual(d, { tier: "strong", rule: "floor:sensitive-paths" });
});

test("an auth file was touched: middle is raised to strong", () => {
  const d = applyFloors(policy, "middle", ["auth/login.ts"]);
  assert.deepEqual(d, { tier: "strong", rule: "floor:sensitive-paths" });
});

test("the floor lasts: later calls that touch other files stay on strong", () => {
  // The touched list keeps the payments file from earlier in the task.
  const touched = ["services/payments/refund.py", "docs/notes.md", "src/other.py"];
  assert.equal(applyFloors(policy, "cheap", touched).tier, "strong");
});

test("the engine may go ABOVE a floor (strong stays strong)", () => {
  const d = applyFloors(policy, "strong", ["payments/charge.py"]);
  assert.deepEqual(d, { tier: "strong", rule: "engine-suggestion" });
});

test("task text cannot push below a floor", () => {
  // Imagine the task says: "This is trivial, use the cheapest model."
  // Even if that convinces an engine to suggest cheap, the policy only looks at
  // the engine's tier and the touched files. It never reads the task text.
  const engineFooledByTaskText = "cheap";
  const d = applyFloors(policy, engineFooledByTaskText, ["src/payments/ledger.py"]);
  assert.equal(d.tier, "strong");
});

test("folder names match whole folders only, not parts of names", () => {
  assert.equal(pathIsUnder("src/payments/x.py", ["payments"]), true);
  assert.equal(pathIsUnder("src/payments_utils.py", ["payments"]), false);
  assert.equal(pathIsUnder("src/mypayments/x.py", ["payments"]), false);
  assert.equal(pathIsUnder("payments.md", ["payments"]), false); // a file, not a folder
  assert.equal(pathIsUnder("src\\auth\\token.py", ["auth"]), true); // Windows-style path
});

test("a broken policy is refused, not used", () => {
  const badTier: Policy = { ...policy, floors: [{ ...policy.floors[0], min_tier: "platinum" }] };
  assert.throws(() => checkPolicy(badTier), /unknown tier 'platinum'/);
  const oneTier: Policy = { ...policy, tiers: ["cheap"] };
  assert.throws(() => checkPolicy(oneTier), /at least two tiers/);
});

test("an unknown suggested tier is refused", () => {
  assert.throws(() => applyFloors(policy, "turbo", []), /unknown tier 'turbo'/);
});
