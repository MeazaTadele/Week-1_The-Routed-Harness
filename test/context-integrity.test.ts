// Context integrity (12 Dec): the plugin adds no tool and no system-prompt lines to the
// lead, and never edits the messages. Sub-tasks start only through the /helper command.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import plugin from "../src/index.ts";
import { parseHelperSpec } from "../src/helpers.ts";

function fakePi() {
  const calls = { tools: [] as any[], commands: [] as string[], handlers: {} as Record<string, any[]> };
  const pi: any = {
    on: (ev: string, h: any) => ((calls.handlers[ev] ??= []).push(h)),
    registerTool: (t: any) => calls.tools.push(t),
    registerCommand: (name: string) => calls.commands.push(name),
    registerVirtualModel: () => {},
    setModel: async () => true,
    setThinkingLevel: () => {},
  };
  return { pi, calls };
}

test("the lead gets no added tool and no prompt guidelines; /helper is a command", () => {
  process.env.COPPERLINE_TRACE_DIR = mkdtempSync(join(tmpdir(), "ci-"));
  delete process.env.COPPERLINE_ROLE;
  const { pi, calls } = fakePi();
  plugin(pi);
  assert.equal(calls.tools.length, 0);
  assert.ok(calls.commands.includes("helper"));
  assert.ok(calls.commands.includes("route"));
  for (const ev of ["before_agent_start", "context", "context_with_system"]) assert.equal(calls.handlers[ev], undefined, `no ${ev} handler`);
});

test("the request hook leaves messages, system prompt and tools alone", async () => {
  process.env.COPPERLINE_TRACE_DIR = mkdtempSync(join(tmpdir(), "ci-"));
  const { pi, calls } = fakePi();
  plugin(pi);
  const payload = { model: "gemini-3.5-flash-lite", messages: [{ role: "user", content: "x" }], tools: [{ name: "read" }], system: "s" };
  for (const h of calls.handlers["before_provider_request"] ?? []) {
    const out = await h({ payload: structuredClone(payload) });
    const p = out ?? payload;
    assert.deepEqual(p.messages, payload.messages);
    assert.deepEqual(p.tools, payload.tools);
    assert.deepEqual(p.system, payload.system);
  }
});

test("/helper spec: JSON with a goal and done_when; anything else is refused in plain words", () => {
  assert.deepEqual(parseHelperSpec('{"goal":"find uses of f","files":["a.py"],"done_when":"list given"}'), { goal: "find uses of f", files: ["a.py"], known: "", done_when: "list given" });
  assert.equal(typeof parseHelperSpec("not json"), "string");
  assert.equal(typeof parseHelperSpec('{"goal":""}'), "string");
});
