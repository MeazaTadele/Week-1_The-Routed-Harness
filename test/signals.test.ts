// Tests for the clue collector (src/signals.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ClueCollector, errorSignature, isTestCommand } from "../src/signals.ts";

// Small helper: one finished tool call (started + finished, like Pi sends them).
let id = 0;
function tool(c: ClueCollector, name: string, args: Record<string, unknown>, text = "", isError = false) {
  const callId = `call-${++id}`;
  c.toolStarted(callId, name, args);
  c.toolFinished(callId, name, text, isError);
}
const failText = (msg: string, code = 1) => `${msg}\nCommand exited with code ${code}`;

test("the same error twice counts 2, even with different line numbers", () => {
  const c = new ClueCollector();
  tool(c, "bash", { command: "python run.py" }, failText("Traceback...\nKeyError: 'amount' at line 12"), true);
  tool(c, "bash", { command: "python run.py" }, failText("Traceback...\nKeyError: 'amount' at line 47"), true);
  assert.equal(c.snapshot().sameErrorCount, 2);
});

test("two different errors each count 1", () => {
  const c = new ClueCollector();
  tool(c, "bash", { command: "a" }, failText("ImportError: no module x"), true);
  tool(c, "bash", { command: "b" }, failText("SyntaxError: bad token"), true);
  assert.equal(c.snapshot().sameErrorCount, 1);
});

test("error signature ignores numbers and keeps the exit code", () => {
  assert.equal(errorSignature("bash", failText("Error at 0x1f line 3", 2)), "bash|2|error at # line #");
});

test("test commands are recognised", () => {
  for (const cmd of ["pytest tests/", "python -m pytest -x", "npm test", "npm run test", "go test ./...", "cargo test", "tox -e py311"]) {
    assert.equal(isTestCommand(cmd), true, cmd);
  }
  assert.equal(isTestCommand("cat test_utils.py"), false);
  assert.equal(isTestCommand("ls tests"), false);
});

test("fix attempts: a failing test run after an edit counts; passing resets", () => {
  const c = new ClueCollector();
  tool(c, "bash", { command: "pytest" }, failText("1 failed"), true); // first failure: not a fix attempt yet
  assert.equal(c.snapshot().failedFixAttempts, 0);
  tool(c, "edit", { path: "src/a.py" });
  tool(c, "bash", { command: "pytest" }, failText("1 failed"), true); // fix attempt 1 failed
  tool(c, "edit", { path: "src/a.py" });
  tool(c, "bash", { command: "pytest" }, failText("1 failed"), true); // fix attempt 2 failed
  assert.equal(c.snapshot().failedFixAttempts, 2);
  tool(c, "bash", { command: "pytest" }, failText("1 failed"), true); // no edit in between: not a new attempt
  assert.equal(c.snapshot().failedFixAttempts, 2);
  tool(c, "edit", { path: "src/a.py" });
  tool(c, "bash", { command: "pytest" }, "3 passed"); // passes
  assert.equal(c.snapshot().failedFixAttempts, 0);
  assert.equal(c.snapshot().lastTestRunPassed, true);
});

test("edits are counted per file", () => {
  const c = new ClueCollector();
  for (let i = 0; i < 3; i++) tool(c, "edit", { path: "./src/a.py" });
  tool(c, "write", { path: "src/b.py" });
  const s = c.snapshot();
  assert.equal(s.maxEditsToOneFile, 3);
  assert.equal(s.mostEditedFile, "src/a.py");
});

test("touched paths: read, edit, folders searched, and paths in shell commands", () => {
  const c = new ClueCollector();
  tool(c, "read", { path: "services/payments/refund.py" });
  tool(c, "ls", { path: "auth" });
  tool(c, "bash", { command: "cat 'billing/payments/ledger.py' | head" });
  const t = c.snapshot().touchedPaths;
  assert.ok(t.includes("services/payments/refund.py"));
  assert.ok(t.includes("auth/"));
  assert.ok(t.includes("billing/payments/ledger.py"));
});

test("calm calls: count up without errors, back to 0 after an error", () => {
  const c = new ClueCollector();
  c.modelCallFinished();
  c.modelCallFinished();
  assert.equal(c.snapshot().calmCalls, 2);
  tool(c, "bash", { command: "make" }, failText("boom"), true);
  c.modelCallFinished();
  assert.equal(c.snapshot().calmCalls, 0);
});

test("record-only clues: failed commands, calls without an edit, activity, usage", () => {
  const c = new ClueCollector();
  tool(c, "read", { path: "a.py" });
  tool(c, "bash", { command: "make" }, failText("boom"), true);
  c.modelCallFinished({ inputTokens: 100, outputTokens: 20, costUsd: 0.01 });
  tool(c, "edit", { path: "a.py" });
  c.modelCallFinished({ inputTokens: 50, costUsd: 0.005 });
  const s = c.snapshot();
  assert.equal(s.failedCommands, 1);
  assert.equal(s.callsWithoutEdit, 0);
  assert.equal(s.modelCalls, 2);
  assert.deepEqual(s.activity, { read: 1, edit: 1, test: 0, command: 1, other: 0 });
  assert.equal(s.usage.inputTokens, 150);
  assert.ok(Math.abs(s.usage.costUsd - 0.015) < 1e-12);
});

test("compaction marks the next call as cold, then clears", () => {
  const c = new ClueCollector();
  c.compacted();
  assert.equal(c.snapshot().compactedSinceLastCall, true);
  c.modelCallFinished();
  assert.equal(c.snapshot().compactedSinceLastCall, false);
});

test("after a step change (model or effort), step-up clues start again from zero; touched files stay", () => {
  const c = new ClueCollector();
  tool(c, "read", { path: "payments/x.py" });
  tool(c, "bash", { command: "a" }, failText("E"), true);
  tool(c, "bash", { command: "a" }, failText("E"), true);
  c.stepChanged();
  const s = c.snapshot();
  assert.equal(s.sameErrorCount, 0);
  assert.ok(s.touchedPaths.includes("payments/x.py"));
});
