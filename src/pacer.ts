// The pacer: before each provider request, wait if sending now would cross the
// model's free-tier limit (pacing.yaml). It only waits; it never changes what is sent.
// Loaded by the plugin (src/index.ts) and, on its own, in configurations A and B
// (`pi --extension src/pacer.ts`), so all three configurations are paced the same way.

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { readFileSync, writeFileSync, mkdirSync, rmdirSync, existsSync, appendFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

export type Limit = { requests_per_minute?: number; tokens_per_minute?: number };
export type Pacing = { margin: number; window_seconds: number; limits: Record<string, Limit> };
export type Sent = { t: number; tokens: number }; // one request already sent: time (ms) and estimated tokens

export function loadPacing(path: string): Pacing {
  const p = parse(readFileSync(path, "utf8")) as Pacing;
  if (!(p.margin > 0 && p.margin <= 1)) throw new Error("pacing.yaml: margin must be between 0 and 1");
  if (!(p.window_seconds > 0)) throw new Error("pacing.yaml: window_seconds must be positive");
  for (const [k, l] of Object.entries(p.limits ?? {})) {
    if (!l.requests_per_minute && !l.tokens_per_minute) throw new Error(`pacing.yaml: ${k} has no limit`);
  }
  return p;
}

// The limit for a model id as it appears in the request (exact match, or the id ends with the key).
export function limitFor(pacing: Pacing, model: string): { key: string; limit: Limit } | null {
  for (const [key, limit] of Object.entries(pacing.limits)) if (model === key || model.endsWith(key) || key.endsWith(model)) return { key, limit };
  return null;
}

// How long to wait (ms) before sending a request of `tokens` now, given what was sent.
export function waitMs(pacing: Pacing, limit: Limit, sent: Sent[], now: number, tokens: number): number {
  const windowMs = pacing.window_seconds * 1000;
  const recent = sent.filter((s) => now - s.t < windowMs).sort((a, b) => a.t - b.t);
  let wait = 0;
  if (limit.requests_per_minute) {
    const max = Math.max(1, Math.floor(limit.requests_per_minute * pacing.margin));
    if (recent.length >= max) wait = Math.max(wait, recent[recent.length - max].t + windowMs - now);
  }
  if (limit.tokens_per_minute) {
    const max = limit.tokens_per_minute * pacing.margin;
    let total = recent.reduce((a, s) => a + s.tokens, 0) + tokens;
    // Drop the oldest requests until this one fits; wait until the last dropped one leaves the window.
    for (const s of recent) {
      if (total <= max) break;
      total -= s.tokens;
      wait = Math.max(wait, s.t + windowMs - now);
    }
  }
  return Math.max(0, Math.ceil(wait));
}

// Shared record of what was sent, in files, so the lead and its helpers (separate
// processes in one container) count against the same limit.
function withLock<T>(dir: string, fn: () => T): T {
  const lock = join(dir, ".lock");
  for (let i = 0; ; i++) {
    try {
      mkdirSync(lock);
      break;
    } catch {
      if (i > 200) {
        try { rmdirSync(lock); } catch {} // a stale lock from a killed process
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
  try {
    return fn();
  } finally {
    try { rmdirSync(lock); } catch {}
  }
}

export async function pace(pacing: Pacing, dir: string, model: string, tokens: number, now: () => number = Date.now, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<number> {
  const found = limitFor(pacing, model);
  if (!found) return 0;
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${found.key.replace(/[^a-zA-Z0-9.-]/g, "_")}.json`);
  let waited = 0;
  for (;;) {
    const w = withLock(dir, () => {
      const sent: Sent[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
      const t = now();
      const w = waitMs(pacing, found.limit, sent, t, tokens);
      if (w === 0) {
        const keep = sent.filter((s) => t - s.t < pacing.window_seconds * 1000);
        keep.push({ t, tokens });
        writeFileSync(file, JSON.stringify(keep));
      }
      return w;
    });
    if (w === 0) return waited;
    await sleep(w);
    waited += w;
  }
}

const HERE = dirname(fileURLToPath(import.meta.url));

// Register the pacer on a Pi instance. Returns nothing; logs each wait to stderr.
export function registerPacer(pi: ExtensionAPI, onWait?: (model: string, ms: number) => void): void {
  const root = process.env.COPPERLINE_HOME ?? resolve(HERE, "..");
  const pacing = loadPacing(join(root, "pacing.yaml"));
  const dir = process.env.COPPERLINE_PACER_DIR ?? "/tmp/copperline-pacer";
  pi.on("before_provider_request", async (event: any) => {
    const model = String(event.payload?.model ?? "");
    const tokens = Math.ceil(JSON.stringify(event.payload ?? "").length / 4);
    const waited = await pace(pacing, dir, model, tokens);
    if (waited > 0) {
      if (onWait) onWait(model, waited);
      else console.error(`copperline-pacer: waited ${Math.round(waited / 1000)} s before a ${model} request (free-tier limit)`);
    }
    return undefined;
  });
}

// Loaded on its own (configurations A and B): the pacer, plus a recorder that writes
// the same usage records as the router (tokens the provider reported, latency), so
// all three configurations are measured the same way. It makes no decisions.
export default function (pi: ExtensionAPI) {
  const dir = process.env.COPPERLINE_TRACE_DIR;
  const task = process.env.COPPERLINE_TASK_ID ?? `task-${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}`;
  const write = (r: Record<string, unknown>) => {
    if (!dir) return;
    mkdirSync(dir, { recursive: true });
    appendFileSync(join(dir, "trace.jsonl"), JSON.stringify(r) + "\n");
  };
  write({ kind: "plugin_loaded", task, agent: "lead", time: new Date().toISOString(), piVersion: "see Harbor agent_info", policyVersion: "none (pacer only)", engine: "none", routing: "off" });
  registerPacer(pi, (model, ms) => write({ kind: "pace", task, agent: "lead", time: new Date().toISOString(), model, waitedMs: ms }));
  let sentAt = 0;
  let call = 0;
  pi.on("before_provider_request", async () => {
    sentAt = Date.now();
    return undefined;
  });
  pi.on("message_end", async (event: any) => {
    const m = event.message;
    if (m?.role !== "assistant") return;
    call += 1;
    const u = m.usage ?? {};
    write({
      kind: "usage", task, agent: "lead", call, time: new Date().toISOString(), provider: m.provider, model: m.model,
      usage: { inputTokens: u.input ?? 0, cacheReadTokens: u.cacheRead ?? 0, cacheWriteTokens: u.cacheWrite ?? 0, outputTokens: u.output ?? 0 },
      latencyMs: sentAt ? Date.now() - sentAt : null,
      error: m.stopReason === "error" ? String(m.errorMessage ?? "error") : null,
    });
  });
}
