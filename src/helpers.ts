// Helpers: sub-tasks handed to a fresh Pi process with a written spec.
// This is the ONLY place the plugin assembles context: the helper gets the spec,
// not the lead's conversation. A helper is started with COPPERLINE_ROLE=helper,
// so the plugin inside it never registers the /helper command (no helpers of helpers).

import { spawn } from "node:child_process";

export type HelperSpec = {
  goal: string;
  files: string[]; // files the helper should look at
  known: string; // what the lead already knows, so the helper does not rediscover it
  done_when: string; // how the helper knows it is finished
};

// The written spec, as the helper receives it (its whole context).
export function specText(spec: HelperSpec, note: string | null): string {
  const lines = [
    "You are a helper doing one sub-task for a lead engineer. You get only this spec, not the lead's conversation.",
    "",
    `Goal: ${spec.goal}`,
    `Files to look at: ${spec.files.length ? spec.files.join(", ") : "(none named)"}`,
    `What the lead already knows: ${spec.known || "(nothing yet)"}`,
    `Done when: ${spec.done_when}`,
  ];
  if (note) lines.push("", `Note from an earlier attempt that got stuck: ${note}`);
  lines.push("", "Work in the current folder. When you are done, reply with a short summary of what you found or changed.");
  return lines.join("\n");
}

// The /helper command's argument: a JSON spec. Returns the spec, or a plain-words
// error message when it is not a usable spec.
export function parseHelperSpec(text: string): HelperSpec | string {
  let v: any;
  try {
    v = JSON.parse(text);
  } catch {
    return 'give the spec as JSON: {"goal": "...", "files": ["..."], "known": "...", "done_when": "..."}';
  }
  if (!v || typeof v.goal !== "string" || !v.goal.trim()) return "the spec needs a non-empty goal";
  if (typeof v.done_when !== "string" || !v.done_when.trim()) return "the spec needs done_when";
  const files = Array.isArray(v.files) ? v.files.filter((f: unknown) => typeof f === "string") : [];
  return { goal: v.goal, files, known: typeof v.known === "string" ? v.known : "", done_when: v.done_when };
}

// File paths named in a spec (for the floors): the listed files plus any path in the text.
export function specPaths(spec: HelperSpec): string[] {
  const inText = `${spec.goal} ${spec.known} ${spec.done_when}`.split(/[\s"'`,;()]+/).filter((w) => w.includes("/"));
  return [...new Set([...spec.files, ...inText])];
}

export type HelperRun = { output: string; stuck: boolean; failed: boolean; error: string | null; exitCode: number | null };

export const STUCK_MARKER = "copperline-helper-stuck";

// Start one helper process and wait for it. The helper uses the same plugin
// (`--extension`) in helper mode, on the step its parent chose.
export function runHelper(opts: {
  piCli: string; // path of Pi's command-line script (process.argv[1] of the lead)
  extension: string; // path of this plugin's entry file
  spec: string;
  env: Record<string, string>;
  cwd: string;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<HelperRun> {
  return new Promise((resolve) => {
    const args = [opts.piCli, "--mode", "json", "-p", "--no-session", "--extension", opts.extension, "--model", "copperline/route", opts.spec];
    const proc = spawn(process.execPath, args, { cwd: opts.cwd, env: { ...process.env, ...opts.env }, stdio: ["ignore", "pipe", "pipe"] });
    let buffer = "";
    let output = "";
    let error: string | null = null;
    let stuck = false;
    const onLine = (line: string) => {
      if (line.includes(STUCK_MARKER)) stuck = true;
      let e: any;
      try {
        e = JSON.parse(line);
      } catch {
        return;
      }
      if (e.type === "message_end" && e.message?.role === "assistant") {
        const text = (e.message.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
        if (text) output = text;
        if (e.message.stopReason === "error") error = String(e.message.errorMessage ?? "error");
      }
    };
    proc.stdout.on("data", (d: Buffer) => {
      const lines = (buffer + d.toString()).split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(onLine);
    });
    proc.stderr.on("data", (d: Buffer) => {
      if (d.toString().includes(STUCK_MARKER)) stuck = true;
    });
    const timer = setTimeout(() => {
      stuck = true;
      error = `helper timed out after ${Math.round(opts.timeoutMs / 1000)} s`;
      proc.kill("SIGTERM");
    }, opts.timeoutMs);
    opts.signal?.addEventListener("abort", () => proc.kill("SIGTERM"));
    proc.on("close", (code: number | null) => {
      clearTimeout(timer);
      if (buffer) onLine(buffer);
      if (error?.includes(STUCK_MARKER)) stuck = true;
      resolve({ output, stuck, failed: !stuck && (code !== 0 || error !== null), error, exitCode: code });
    });
  });
}
