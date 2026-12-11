// copperline-route: the Pi plugin. Load it with `pi --extension <this file>`
// and pick the model `copperline/route`.
//
// What it does in Pi:
// - registers a virtual model, copperline/route: before EVERY model call Pi asks
//   it which real model and effort to use (Pi docs, virtual-models.md). The
//   router (src/router.ts) decides; every decision goes to the trace (JSONL).
// - watches tool calls and compactions (the clues), and the usage each call reports.
// - adds the per-effort request fields of models.yaml (the NVIDIA thinking cap)
//   to the outgoing request. Top-level fields only: the conversation is never changed.
// - the lead gets a `helper` tool: a sub-task in a fresh Pi process with a written spec.
// - /route explains the latest decisions; /route off pins Pi to configuration A's
//   model; /route on turns routing back on. COPPERLINE_ROUTING=off starts it off.
// - a receipt at the end of each task.

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPolicy, checkModelsAgainstPolicy, helperStartStep, helperRestartStep, ladder } from "./policy.ts";
import { loadModels } from "./models.ts";
import { createRulesEngine, loadRulesEngineConfig } from "./engines/rules-engine.ts";
import { createTaskReaderEngine, loadTaskReaderConfig } from "./engines/task-reader-engine.ts";
import type { Engine, Step } from "./engine.ts";
import { Router, addRequestFields, roughTokens } from "./router.ts";
import { TraceWriter, parseTrace, type TraceRecord } from "./trace.ts";
import { explainLatest } from "./route-explain.ts";
import { makeReceipt, formatReceipt } from "./receipt.ts";
import { ClueCollector } from "./signals.ts";
import { runHelper, specText, specPaths, STUCK_MARKER, type HelperSpec } from "./helpers.ts";
import { registerPacer, loadPacing, pace } from "./pacer.ts";
import { createAiEngine, loadAiEngineConfig, type EngineCallReport } from "./engines/ai-engine.ts";

const ENTRY = fileURLToPath(import.meta.url);
const ROOT = process.env.COPPERLINE_HOME ?? resolve(dirname(ENTRY), "..");

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((c: any) => (c?.type === "text" ? String(c.text ?? "") : c?.type === "toolCall" ? JSON.stringify(c.arguments ?? {}) : "")).join("\n");
}

function piVersion(): string {
  // Pi's own package.json: walk up from Pi's real command-line script.
  try {
    let dir = dirname(realpathSync(process.argv[1] ?? ""));
    for (let i = 0; i < 6; i++) {
      try {
        const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
        if (String(pkg.name ?? "").endsWith("pi-coding-agent")) return String(pkg.version);
      } catch {}
      dir = dirname(dir);
    }
  } catch {}
  return "unknown";
}

export default function (pi: ExtensionAPI) {
  const policy = loadPolicy(join(ROOT, "policy.yaml"));
  const models = loadModels(join(ROOT, "models.yaml"), policy.tiers);
  checkModelsAgainstPolicy(policy, models);
  const engineName = process.env.COPPERLINE_ENGINE ?? "rules";
  const isHelper = process.env.COPPERLINE_ROLE === "helper";
  const task = process.env.COPPERLINE_TASK_ID ?? `task-${new Date().toISOString().replace(/[:.]/g, "-")}-${process.pid}`;
  const traceDir = process.env.COPPERLINE_TRACE_DIR ?? join(process.cwd(), ".copperline");
  const trace = new TraceWriter(join(traceDir, "trace.jsonl"));
  const agentName = isHelper ? `helper:${process.env.COPPERLINE_HELPER_ID ?? "h?"}` : "lead";

  // Engine 2 (AI): asks a hosted decision model; the rules-only task reader is its
  // fallback when the model gives no usable answer. Each engine call is traced and its
  // tokens count in the task's cost. Its requests go through the same pacer files.
  const makeEngine = (): Engine => {
    const taskReader = () => createTaskReaderEngine(loadTaskReaderConfig(join(ROOT, "engines", "task-reader.yaml")));
    if (engineName === "task-reader") return taskReader();
    if (engineName === "ai") {
      const pacing = loadPacing(join(ROOT, "pacing.yaml"));
      const pacerDir = process.env.COPPERLINE_PACER_DIR ?? "/tmp/copperline-pacer";
      return createAiEngine(loadAiEngineConfig(join(ROOT, "engines", "ai-engine.yaml")), {
        fallback: taskReader(),
        efforts: policy.effort_steps,
        beforeCall: async (model, tokens) => {
          await pace(pacing, pacerDir, model, tokens);
        },
        onCall: (r: EngineCallReport) =>
          trace.write({ kind: "engine_call", task, agent: agentName, time: new Date().toISOString(), engine: "ai", ...r }),
      });
    }
    if (engineName !== "rules") throw new Error(`copperline: unknown COPPERLINE_ENGINE '${engineName}' (rules, task-reader or ai)`);
    return createRulesEngine(loadRulesEngineConfig(join(ROOT, "engines", "rules-engine.yaml")));
  };
  const engine = makeEngine();
  // A separate instance picks helper start steps, so a helper's spec never replaces
  // the lead's task inside the lead's engine (engine 2 keeps one answer per task).
  const helperStartEngine = engineName === "ai" ? makeEngine() : engine;
  const helperStart: Step = (() => {
    const [tier, effort] = (process.env.COPPERLINE_HELPER_STEP ?? "").split(":");
    return tier && effort ? { tier, effort } : { tier: policy.tiers[0], effort: policy.effort_steps[policy.tiers[0]][0] };
  })();
  const helperId = process.env.COPPERLINE_HELPER_ID ?? "h?";
  const router = new Router(policy, models, engine, isHelper ? { kind: "helper", id: helperId, start: helperStart } : { kind: "lead" }, task, trace);
  let routingOn = process.env.COPPERLINE_ROUTING !== "off";
  let helperCount = 0;

  trace.write({
    kind: "plugin_loaded",
    task,
    agent: router.agent,
    time: new Date().toISOString(),
    piVersion: piVersion(),
    policyVersion: policy.version,
    engine: engine.name,
    routing: routingOn ? "on" : "off",
  });

  const aModel = router.modelOf(policy.tiers[policy.tiers.length - 1]); // configuration A's model: the strongest tier

  pi.registerVirtualModel({
    provider: "copperline",
    id: "route",
    name: "Copperline router",
    thinkingLevels: ["medium"],
    async route(request: any, ctx: any) {
      // Retries stay on the model that failed (keeps the cache); direct requests
      // (a compaction summary) go to the model of the latest choice.
      if (request.reason === "retry" && request.failed) return { model: request.failed.model, thinkingLevel: request.failed.thinkingLevel ?? "medium" };
      if (request.reason === "direct" && router.lastChoice) {
        const c = router.lastChoice;
        return { model: ctx.modelRegistry.find(c.provider, c.model)!, thinkingLevel: c.effort };
      }
      if (!routingOn) return { model: ctx.modelRegistry.find(aModel.provider, aModel.model)!, thinkingLevel: "medium" };

      const msgs = request.messages as any[];
      const firstUser = msgs.find((m) => m.role === "user");
      const lastAssistant = msgs.map((m) => m.role).lastIndexOf("assistant");
      const newText = msgs.slice(lastAssistant + 1).map((m) => textOf(m.content)).join("\n");
      const taskText = firstUser ? textOf(firstUser.content) : null;
      await router.prepareEngine(taskText);
      const choice = router.decideNext(newText, taskText);
      if (choice.stuck) {
        console.error(`${STUCK_MARKER}: ${choice.rule} after ${router.callsMade - 1} calls`);
        throw new Error(`${STUCK_MARKER}: ${choice.rule}`);
      }
      const model = ctx.modelRegistry.find(choice.provider, choice.model);
      if (!model) throw new Error(`copperline: model ${choice.provider}/${choice.model} is not in Pi's catalog`);
      return { model, thinkingLevel: choice.effort };
    },
  });

  // Clues from the run.
  pi.on("tool_execution_start", async (event: any) => {
    router.clues.toolStarted(event.toolCallId, event.toolName, event.args ?? {});
  });
  pi.on("tool_execution_end", async (event: any) => {
    router.clues.toolFinished(event.toolCallId, event.toolName, textOf(event.result?.content), Boolean(event.isError));
  });
  pi.on("session_compact", async (event: any) => {
    router.compacted(String(event.reason ?? "unknown"));
  });

  // What the provider reported for each call.
  pi.on("message_end", async (event: any) => {
    const m = event.message;
    if (m?.role !== "assistant" || !routingOn) return;
    const u = m.usage ?? {};
    router.callFinished(
      m.provider,
      m.model,
      { inputTokens: u.input ?? 0, cacheReadTokens: u.cacheRead ?? 0, cacheWriteTokens: u.cacheWrite ?? 0, outputTokens: u.output ?? 0 },
      m.stopReason === "error" ? String(m.errorMessage ?? "error") : null,
    );
  });

  // Pacing first (it only waits), then the request fields.
  registerPacer(pi, (model, ms) => trace.write({ kind: "pace", task, agent: router.agent, time: new Date().toISOString(), model, waitedMs: ms }));

  // The NVIDIA thinking cap: top-level request fields only, for the chosen model.
  // Registered after the pacer, so it runs once the pacer's wait is over.
  pi.on("before_provider_request", (event: any) => {
    router.requestSent();
    if (!routingOn) return undefined;
    const fields = router.requestFields();
    const c = router.lastChoice;
    if (!fields || !c || event.payload?.model !== c.model) return undefined;
    return addRequestFields(event.payload, fields);
  });

  // Receipt at the end of the lead's task.
  const writeReceipt = (): string => {
    let records: TraceRecord[] = [];
    try {
      records = parseTrace(readFileSync(trace.path, "utf8"));
    } catch {}
    const r = makeReceipt(task, records, (k) => router.pricesByModel(k), router.pricesByModel(`${aModel.provider}/${aModel.model}`)!);
    const text = formatReceipt(r);
    mkdirSync(traceDir, { recursive: true });
    writeFileSync(join(traceDir, "receipt.json"), JSON.stringify(r, null, 2) + "\n");
    writeFileSync(join(traceDir, "receipt.txt"), text + "\n");
    return text;
  };
  if (!isHelper) {
    pi.on("agent_settled", async (_e: any, ctx: any) => {
      const text = writeReceipt();
      if (ctx?.hasUI) ctx.ui.notify(text, "info");
      else console.error(text);
    });
  }

  // /route, /route off, /route on
  pi.registerCommand("route", {
    description: "Explain the router's latest decisions; '/route off' pins configuration A's model; '/route on' turns routing back on",
    handler: async (args: string, ctx: any) => {
      const say = (t: string) => (ctx?.hasUI ? ctx.ui.notify(t, "info") : console.error(t));
      const arg = (args ?? "").trim();
      if (arg === "off") {
        routingOn = false;
        const ok = await pi.setModel(ctx.modelRegistry.find(aModel.provider, aModel.model));
        pi.setThinkingLevel("medium");
        say(ok ? `Routing is OFF. Pi is pinned to ${aModel.provider}/${aModel.model} at medium effort (configuration A).` : "Routing is OFF, but the pinned model has no API key.");
        return;
      }
      if (arg === "on") {
        routingOn = true;
        await pi.setModel(ctx.modelRegistry.find("copperline", "route"));
        say("Routing is ON (model copperline/route).");
        return;
      }
      let records: TraceRecord[] = [];
      try {
        records = parseTrace(readFileSync(trace.path, "utf8")).filter((r) => r.task === task);
      } catch {}
      say(`${routingOn ? "Routing is ON" : "Routing is OFF"} (policy ${policy.version}, engine ${engine.name}).\n\n${explainLatest(records, 3)}`);
    },
  });

  // The helper tool (lead only).
  if (!isHelper) {
    pi.registerTool({
      name: "helper",
      label: "Helper",
      description:
        "Hand one well-defined piece of work (for example: find where a function is used, summarise a test file, try a fix in one file) to a helper with a fresh context. The helper sees only the spec you write, not this conversation.",
      promptSnippet: "Delegate a well-defined sub-task to a helper with a fresh context and a written spec",
      // Guidance for the lead (shown in Pi's system prompt). Routing saves money only when
      // work is delegated to cheaper helpers, so the lead is told what to delegate (DECISIONS.md, 10 Dec).
      promptGuidelines: [
        "Delegate self-contained pieces of work to the helper tool instead of doing them yourself: finding where something is defined or used across the codebase, reading and summarising several files or a long test output, and running the test suite and reporting which tests fail and why.",
        "Keep for yourself: deciding what the fix is, and making the final edits to the code.",
        "In the spec, name the files and say what you already know, so the helper does not repeat your work.",
      ],
      parameters: Type.Object({
        goal: Type.String({ description: "What the helper must do" }),
        files: Type.Array(Type.String(), { description: "Files the helper should look at" }),
        known: Type.String({ description: "What you already know, so the helper does not rediscover it" }),
        done_when: Type.String({ description: "How the helper knows it is finished" }),
      }),
      async execute(_id: string, params: HelperSpec, signal: AbortSignal | undefined, _onUpdate: unknown, ctx: any) {
        helperCount += 1;
        const id = `h${helperCount}`;
        const emptyClues = new ClueCollector().snapshot();
        const firstSpec = specText(params, null);
        // The engine is asked from the bottom of the ladder: helpers start low unless the
        // engine reads a reason in the spec to start higher (engine 1 watches the run,
        // so with no run yet it keeps the lowest step).
        const startInput = { ladder: ladder(policy), current: ladder(policy)[0], clues: emptyClues, task: firstSpec };
        await helperStartEngine.prepare?.(startInput);
        const suggestion = helperStartEngine.suggest(startInput);
        let step: Step & { rule: string } = helperStartStep(policy, suggestion, specPaths(params), router.overCostCeiling);
        let note: string | null = null;
        for (let attempt = 1; ; attempt++) {
          const spec = specText(params, note);
          trace.write({ kind: "helper", task, agent: router.agent, time: new Date().toISOString(), helper: id, attempt, event: "start", step: { tier: step.tier, effort: step.effort }, rule: step.rule, spec, specTokensEstimate: roughTokens(spec) });
          const r = await runHelper({
            piCli: process.argv[1],
            extension: ENTRY,
            spec,
            cwd: ctx?.cwd ?? process.cwd(),
            timeoutMs: 20 * 60 * 1000,
            signal,
            env: {
              COPPERLINE_ROLE: "helper",
              COPPERLINE_HELPER_ID: `${id}.${attempt}`,
              COPPERLINE_HELPER_STEP: `${step.tier}:${step.effort}`,
              COPPERLINE_TASK_ID: task,
              COPPERLINE_TRACE_DIR: traceDir,
              COPPERLINE_ENGINE: engineName,
              COPPERLINE_HOME: ROOT,
            },
          });
          if (!r.stuck) {
            trace.write({ kind: "helper", task, agent: router.agent, time: new Date().toISOString(), helper: id, attempt, event: r.failed ? "failed" : "done", step: { tier: step.tier, effort: step.effort }, rule: step.rule, note: r.error ?? undefined });
            const text = r.failed ? `The helper failed (${r.error ?? `exit code ${r.exitCode}`}). Its last words: ${r.output || "(none)"}` : r.output || "(the helper gave no answer)";
            return { content: [{ type: "text", text }], details: { helper: id, attempt, step } };
          }
          trace.write({ kind: "helper", task, agent: router.agent, time: new Date().toISOString(), helper: id, attempt, event: "stuck", step: { tier: step.tier, effort: step.effort }, rule: step.rule, note: r.error ?? undefined });
          const next = helperRestartStep(policy, step.tier, attempt - 1, router.overCostCeiling);
          if (!next) {
            return { content: [{ type: "text", text: `The helper got stuck ${attempt} time(s) and was not restarted again. Do this part yourself. Its last words: ${r.output || "(none)"}` }], details: { helper: id, attempt, step } };
          }
          note = `the attempt on the ${step.tier} tier was stopped as stuck${r.output ? `; its last words: ${r.output.slice(0, 500)}` : ""}`;
          step = { ...next, rule: "helper-restart:one-tier-up" };
        }
      },
    });
  }
}
