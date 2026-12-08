// Test plugin for T4 and T5 (not the real router).
// T4: on load it writes one line to $HELPER_TEST_LOG, so we can see in which Pi
//     processes (the lead, the helper) a plugin is loaded.
// T5: it registers a `helper` tool. The tool starts a helper Pi process on the
//     cheap model with a written spec. If the helper's tool calls fail twice, the
//     tool stops that process and starts a fresh one on the bigger model, with the
//     same spec plus a short note of what failed. Files on disk are not touched.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";

const LOG = process.env.HELPER_TEST_LOG ?? "/tmp/helper-test.log";
const log = (line: string) => appendFileSync(LOG, line + "\n");

const TIERS = ["fake/fake-small", "fake/fake-big"];
const MAX_FAILED_TOOL_CALLS = 2;

function runHelper(model: string, prompt: string): Promise<{ output: string; failed: number; stopped: boolean; errors: string[] }> {
  return new Promise((resolve) => {
    const args = [process.argv[1], "--mode", "json", "-p", "--no-session", "--model", model, "--thinking", "low", prompt];
    const proc = spawn(process.execPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    log(`helper started: pid=${proc.pid} model=${model}`);
    let buffer = "", output = "", failed = 0, stopped = false;
    const errors: string[] = [];
    proc.stdout.on("data", (d) => {
      const lines = (buffer + d.toString()).split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        let e: any;
        try { e = JSON.parse(line); } catch { continue; }
        if (e.type === "tool_execution_end" && e.isError) {
          failed++;
          errors.push(String(e.result?.content?.[0]?.text ?? "").slice(0, 120));
          if (failed >= MAX_FAILED_TOOL_CALLS && !stopped) {
            stopped = true;
            log(`helper stopped: pid=${proc.pid} after ${failed} failed tool calls`);
            proc.kill("SIGTERM");
          }
        }
        if (e.type === "message_end" && e.message?.role === "assistant") {
          const t = (e.message.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
          if (t) output = t;
        }
      }
    });
    proc.on("close", (code, signal) => {
      log(`helper ended: pid=${proc.pid} code=${code} signal=${signal}`);
      resolve({ output, failed, stopped, errors });
    });
  });
}

export default function (pi: ExtensionAPI) {
  log(`plugin loaded: pid=${process.pid} args=${JSON.stringify(process.argv.slice(2))}`);
  pi.registerTool({
    name: "helper",
    label: "Helper",
    description: "Hand a well-defined piece of work to a helper with a fresh context.",
    parameters: Type.Object({ task: Type.String() }),
    async execute(_id, params) {
      let note = "";
      for (const model of TIERS) {
        const spec = `Task: ${params.task}${note}`;
        const r = await runHelper(model, spec);
        if (!r.stopped) {
          return { content: [{ type: "text", text: `helper on ${model}: ${r.output}` }], details: { model } };
        }
        note = `\nNote: an earlier attempt on ${model} was stopped after ${r.failed} failed commands, the last error: ${r.errors.at(-1)}`;
      }
      return { content: [{ type: "text", text: "all helper attempts failed" }], details: {} };
    },
  });
}
