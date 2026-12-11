// The router: holds one task's state and makes each decision.
// It joins the parts: clues (signals.ts) -> engine (suggests) -> policy (decides)
// -> switch-cost estimate -> trace record. It does not talk to Pi: src/index.ts
// does, and calls this file. That keeps every decision testable without Pi.

import type { Engine, Step } from "./engine.ts";
import { ClueCollector } from "./signals.ts";
import { decide, ladder, startStep, topStepOfTier, tierRank, type Policy } from "./policy.ts";
import { estimateSwitch, estimateEffortChange, callCostUsd, cacheIsWarm, type ModelPrices, type SwitchEstimate } from "./switch-cost.ts";
import { profileFor, pricesFor, type ModelList, type ModelProfile } from "./models.ts";
import { usageCostUsd } from "./receipt.ts";
import type { DecisionRecord, ReportedUsage, TraceWriter, UsageRecord } from "./trace.ts";

export type Role = { kind: "lead" } | { kind: "helper"; id: string; start: Step };

// Rough token count of text: about 4 characters per token (used only for estimates).
export function roughTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export type Choice = Step & { provider: string; model: string; rule: string };

export class Router {
  readonly clues = new ClueCollector();
  private current: Step | null = null;
  private call = 0;
  private handDowns = 0;
  private costSoFarUsd = 0;
  private lastPrefixTokens = 0;
  private outputTokensSoFar = 0;
  private lastCallAt = new Map<string, number>(); // "provider/model" -> time of its last call (ms)
  private callPending = false;
  private compactedPending = false;
  // Per model: input tokens the provider reported as cached vs. all input tokens, on calls
  // that followed a warm call. Providers cache only part of a prefix (Gemini's implicit
  // cache), so the stay estimate uses the share this model actually kept in this task.
  private cacheShare = new Map<string, { cached: number; total: number }>();
  private lastWarm: boolean | null = null; // a compaction seen after the last call ended
  private calledAt = 0;
  lastChoice: Choice | null = null;

  readonly policy: Policy;
  readonly models: ModelList;
  readonly engine: Engine;
  readonly role: Role;
  readonly task: string;
  readonly trace: TraceWriter;
  readonly now: () => number;

  constructor(policy: Policy, models: ModelList, engine: Engine, role: Role, task: string, trace: TraceWriter, now: () => number = Date.now) {
    this.policy = policy;
    this.models = models;
    this.engine = engine;
    this.role = role;
    this.task = task;
    this.trace = trace;
    this.now = now;
  }

  get agent(): string {
    return this.role.kind === "lead" ? "lead" : `helper:${this.role.id}`;
  }
  get callsMade(): number {
    return this.call;
  }
  get overCostCeiling(): boolean {
    return this.costSoFarUsd >= this.policy.cost_ceiling_per_task_usd;
  }
  get costUsd(): number {
    return this.costSoFarUsd;
  }

  modelOf(tier: string): ModelProfile {
    const m = profileFor(this.models, tier);
    if (!m) throw new Error(`router: no model in tier '${tier}' (models.yaml)`);
    return m;
  }
  private pricesOf(tier: string): ModelPrices {
    return pricesFor(this.models, tier)!;
  }
  // The current model's prices for the estimate, with the cache-read price blended by the
  // share of input this model actually had cached on earlier warm calls of this task
  // (no history yet: the whole warm prefix is assumed cached).
  observedPrices(tier: string, key: string): ModelPrices {
    const p = this.pricesOf(tier);
    const s = this.cacheShare.get(key);
    if (!s || s.total === 0) return p;
    const h = s.cached / s.total;
    return { ...p, cacheRead: h * p.cacheRead + (1 - h) * p.input };
  }
  cachedShareOf(key: string): number | null {
    const s = this.cacheShare.get(key);
    return s && s.total ? s.cached / s.total : null;
  }

  // Prices by "provider/model", for the cost so far and the receipt.
  pricesByModel(key: string): ModelPrices | null {
    for (const tier of this.policy.tiers) {
      const m = profileFor(this.models, tier);
      if (m && `${m.provider}/${m.model}` === key) return this.pricesOf(tier);
    }
    return null;
  }

  // Decide the step for the next model call. newText = everything added to the
  // conversation since the last call (tool results, user text), for the estimate.
  // taskText = the written task (lead: the user's request; helper: its spec).
  // Engines that need slow work before a decision (engine 2 asks an LLM) do it here;
  // the plugin awaits this just before decideNext. Engines without prepare() skip it.
  async prepareEngine(taskText: string | null): Promise<void> {
    if (!this.engine.prepare) return;
    this.settlePending();
    const current = this.current ?? (this.role.kind === "lead" ? startStep(this.policy) : this.role.start);
    await this.engine.prepare({ ladder: ladder(this.policy), current, clues: this.clues.snapshot(), task: taskText });
  }

  decideNext(newText: string, taskText: string | null): Choice & { stuck: boolean } {
    this.settlePending();
    const clues = this.clues.snapshot();
    const time = new Date(this.now()).toISOString();
    this.call += 1;

    const previous = this.current;
    const shape = {
      prefixTokens: this.lastPrefixTokens,
      newTokens: roughTokens(newText),
      outputTokens: this.call > 1 ? Math.round(this.outputTokensSoFar / (this.call - 1)) : 500,
    };
    return this.decideFrom(previous, clues, shape, time, taskText);
  }

  private settlePending(): void {
    if (this.callPending) {
      this.clues.modelCallFinished();
      this.callPending = false;
    }
    // The clue for "the previous call ended" is closed only now (so the tool
    // results of that call still count for it); a compaction seen in between
    // must survive that, or the next decision would think the cache is warm.
    if (this.compactedPending) {
      this.clues.compacted();
      this.compactedPending = false;
    }
  }

  private decideFrom(previous: Step | null, clues: ReturnType<ClueCollector["snapshot"]>, shape: { prefixTokens: number; newTokens: number; outputTokens: number }, time: string, taskText: string | null): Choice & { stuck: boolean } {
    let rule: string;
    let chosen: Step;
    let estimate: SwitchEstimate | null = null;
    let stayUsd: number | null = null;
    let cacheWarm: boolean | null = null;
    let engineInput, engineOutput;

    if (previous === null) {
      // First call of the task: the start step (lead: start_tier; helper: the step its parent chose).
      chosen = this.role.kind === "lead" ? startStep(this.policy) : this.role.start;
      engineInput = { ladder: ladder(this.policy), current: chosen, clues, task: taskText };
      engineOutput = this.engine.suggest(engineInput);
      rule = this.role.kind === "lead" ? "start:lead" : "start:helper";
    } else {
      const prevModel = this.modelOf(previous.tier);
      const prevKey = `${prevModel.provider}/${prevModel.model}`;
      const cache = {
        secondsSinceCacheLastUsed: (this.now() - (this.lastCallAt.get(prevKey) ?? 0)) / 1000,
        cacheResetSinceLastCall: clues.compactedSinceLastCall,
      };
      cacheWarm = cacheIsWarm(this.pricesOf(previous.tier), cache);
      const currentPrices = this.observedPrices(previous.tier, prevKey);
      stayUsd = callCostUsd(currentPrices, shape, cacheWarm);
      const estimateFor = (target: Step) =>
        target.tier === previous.tier
          ? estimateEffortChange(currentPrices, shape, cache, prevModel.effort_change_keeps_cache)
          : estimateSwitch(currentPrices, this.pricesOf(target.tier), shape, cache);
      engineInput = { ladder: ladder(this.policy), current: previous, clues, task: taskText };
      engineOutput = this.engine.suggest(engineInput);
      const d = decide(this.policy, {
        current: previous,
        suggestion: engineOutput,
        touchedPaths: clues.touchedPaths,
        estimateFor,
        handDownsSoFar: this.handDowns,
        overCostCeiling: this.overCostCeiling,
        topStep: this.role.kind === "helper" ? topStepOfTier(this.policy, this.role.start.tier) : undefined,
      });
      chosen = { tier: d.tier, effort: d.effort };
      rule = d.rule;
      estimate = d.estimate;
      if (rule === "step-down:model") this.handDowns += 1;
      if (chosen.tier !== previous.tier || chosen.effort !== previous.effort) this.clues.stepChanged();
    }

    // Helpers: too many calls without finishing also counts as stuck.
    let stuck = rule === "helper-stuck";
    if (this.role.kind === "helper" && !stuck && this.call > this.policy.helpers.max_calls) {
      stuck = true;
      rule = "helper-stuck:max-calls";
    }

    const m = this.modelOf(chosen.tier);
    const record: DecisionRecord = {
      kind: "decision",
      task: this.task,
      agent: this.agent,
      call: this.call,
      time,
      engine: this.engine.name,
      engineInput: { ...engineInput, task: taskText === null ? null : taskText.slice(0, 2000) },
      engineOutput,
      previous,
      chosen: { ...chosen, provider: m.provider, model: m.model },
      rule,
      estimate,
      stayUsd,
      prefixTokens: shape.prefixTokens,
      cacheWarm,
      compactedBefore: clues.compactedSinceLastCall,
      cachedShareUsed: previous ? this.cachedShareOf(`${this.modelOf(previous.tier).provider}/${this.modelOf(previous.tier).model}`) : null,
      switchLoses: previous ? whatSwitchLoses(previous, chosen, cacheWarm, this.modelOf(previous.tier).effort_change_keeps_cache) : null,
    };
    this.trace.write(record);
    this.lastWarm = cacheWarm === true && previous !== null && previous.tier === chosen.tier;
    this.current = chosen;
    this.lastChoice = { ...chosen, provider: m.provider, model: m.model, rule };
    this.calledAt = this.now();
    return { ...this.lastChoice, stuck };
  }

  // The request is about to leave (after the pacer's wait, and again on each of Pi's
  // retries): latency is measured from here, as the pacer's recorder does for A and B.
  // Added 11 Dec after the held-out runs: before, Best's latency started at the decision
  // and included pacer waits and retry back-offs (KNOWN_GAPS.md).
  requestSent(): void {
    this.calledAt = this.now();
  }

  // Pi finished a model call: record what the provider reported.
  callFinished(provider: string, model: string, usage: ReportedUsage, error: string | null): void {
    const key = `${provider}/${model}`;
    const record: UsageRecord = {
      kind: "usage",
      task: this.task,
      agent: this.agent,
      call: this.call,
      time: new Date(this.now()).toISOString(),
      provider,
      model,
      usage,
      latencyMs: this.calledAt ? this.now() - this.calledAt : null,
      error,
    };
    this.trace.write(record);
    const prices = this.pricesByModel(key);
    if (prices) this.costSoFarUsd += usageCostUsd(prices, usage);
    if (!error && this.lastWarm) {
      const s = this.cacheShare.get(key) ?? { cached: 0, total: 0 };
      s.cached += usage.cacheReadTokens;
      s.total += usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;
      this.cacheShare.set(key, s);
    }
    this.lastCallAt.set(key, this.now());
    this.lastPrefixTokens = usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens + usage.outputTokens;
    this.outputTokensSoFar += usage.outputTokens;
    this.callPending = true;
  }

  compacted(reason: string): void {
    this.compactedPending = true;
    this.trace.write({ kind: "compaction", task: this.task, time: new Date(this.now()).toISOString(), reason });
  }

  // Extra request fields for the chosen model and effort (models.yaml), or null.
  requestFields(): Record<string, unknown> | null {
    if (!this.lastChoice) return null;
    const m = this.modelOf(this.lastChoice.tier);
    return m.request_fields_by_effort?.[this.lastChoice.effort] ?? null;
  }
}

// What a change of step loses, in plain words, for the trace (DESIGN.md, "What each switch loses").
export function whatSwitchLoses(previous: Step, chosen: Step, cacheWarm: boolean | null, effortKeepsCache: boolean | null | undefined): string | null {
  if (previous.tier === chosen.tier && previous.effort === chosen.effort) return null;
  if (previous.tier !== chosen.tier) {
    return `model change: the new model starts with no cache of this conversation${cacheWarm ? " (a warm cache is given up)" : " (the old cache was already cold)"}, and Pi drops the earlier thinking from what it sends`;
  }
  if (effortKeepsCache) return "effort change on the same model: the conversation is sent unchanged and this provider kept the cache in our test";
  return `effort change on the same model: the conversation is sent unchanged; the cache is counted as lost${cacheWarm ? "" : " (it was already cold)"}`;
}

// Merge extra top-level fields into a request body. Only top-level keys are
// added (one level of nesting is merged, e.g. nvext); the conversation, the
// tools and the model are never touched (models.ts refuses fields that would).
export function addRequestFields(payload: Record<string, unknown>, fields: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...payload };
  for (const [k, v] of Object.entries(fields)) {
    const old = out[k];
    out[k] =
      v && typeof v === "object" && !Array.isArray(v) && old && typeof old === "object" && !Array.isArray(old)
        ? { ...(old as object), ...(v as object) }
        : v;
  }
  return out;
}

export { tierRank };
