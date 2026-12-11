# Design

Two pages. Code paths in brackets.

## The parts, and who decides

Pi asks the plugin before **every** model call which real model and effort to use: the plugin registers a Pi *virtual model*, `copperline/route`, whose `route()` runs before each request [`src/index.ts`]. The router [`src/router.ts`] then:

1. reads the **clues** collected from Pi's events (tool starts and ends, model calls, compactions) [`src/signals.ts`];
2. asks the **engine** for a suggestion: a tier, an effort, a confidence and plain reasons [`src/engine.ts`];
3. works out the **stay and switch cost estimates** for the next call [`src/switch-cost.ts`];
4. lets the **policy** decide [`src/policy.ts`, `policy.yaml`]: one step at most, step up accepted, step down only if it pays back within 3 calls, the lead hands down a model at most once, the cost ceiling, and the **floors last** (`payments/`, `auth/` → strong);
5. writes one **decision record** (engine input and output, previous and chosen step, rule, both estimates, cache warm or cold) before the call, and one **usage record** (uncached, cached, cache-write and output tokens as the provider reported them, latency, error) after it [`src/trace.ts`].

The engine only suggests. `decide()` never receives the task text, so nothing written in a task can lower a floor.

## The engines (same interface, swapped by `COPPERLINE_ENGINE`, no policy change)

- **Engine 1, "watch the run"** [`src/engines/rules-engine.ts`]: one step up when the same error is seen twice, tests still fail after 2 fix attempts, or one file is edited 3 times; one step down after a passing test and 3 calm calls. It never reads the task. Default for configuration Best.
- **Engine 2, the AI engine** [`src/engines/ai-engine.ts`]: a hosted decision model (Nemotron 3.5 Lightning, thinking capped) reads the task and the clue counts and answers in JSON. It is asked at the start, then only when the run changed (after 5+ calls) or after 20 calls, so it adds a few calls per task, not one per call. The plugin awaits it before a decision (Pi awaits the virtual model's `route()`); `suggest()` stays synchronous. Its calls are traced (`engine_call`) and counted in cost. With no usable answer it falls back to the rules-only task reader [`src/engines/task-reader-engine.ts`] (3+ files named, over 300 words, a hard word, no error given).
- **Why engine 1 stays the default for Best:** it is deterministic and replayable from the trace, adds no calls and no latency, and there is no evidence yet that the AI engine routes better. `best-ai` runs are a comparison (`dev/harbor-run.sh best-ai`).

The comparison they allow: decide up front from the wording, or decide from what happens.

## Levels of routing and what context each receives

| Level | When it decides | What context the work receives | What it costs |
|---|---|---|---|
| 1: between LLM calls (the lead) | Before every call of the lead conversation. Starts `strong:medium` (= configuration A); effort moves first; a model step down at most once, and only when it pays back within 3 calls | Pi's own conversation, unchanged. The plugin never edits it; on NVIDIA it adds one top-level request field (the thinking cap) that does not touch the messages | A model change makes the next call fully cold (the new model has no cache) and Pi drops earlier thinking from what it sends |
| 2: sub-tasks with a written spec (helpers) | When the lead calls the `helper` tool. The engine suggests the start tier from the spec (from the bottom of the ladder; no opinion = cheap); floors apply to paths in the spec; a helper may raise effort inside its tier; if it needs more, it is stopped and restarted fresh one tier up (at most twice) | **Only** the spec the lead writes: goal, files, what is known, done-when (+ a note from a stuck attempt). This is the only place the plugin assembles context [`src/helpers.ts`] | A fresh process: no cache to lose, but the spec must be written well; the helper re-reads files the lead may already have read |

Helpers run as separate Pi processes started with `COPPERLINE_ROLE=helper`, which does not register the helper tool, so helpers cannot start helpers.

## Switch-cost model [`src/switch-cost.ts`]

Prices per model (input, cache read, cache write, output, cache lifetime) come from `models.yaml`; cache lifetimes were measured on 10 Dec (Lightning ≥ 600 s, Ultra and Gemini ≥ 120 s).

- **Warm or cold:** warm if the model was last used less than its cache lifetime ago **and** no compaction happened since.
- **One call:** warm = prefix × cache read + new tokens × cache write + output × output price; cold = (prefix + new) × cache write + output × output price.
- **Partial caching:** providers cache only part of a warm prefix (Gemini's implicit cache kept about three quarters in our first practice run). The stay estimate therefore prices the prefix with the share of input this model actually had cached on earlier warm calls of the same task (`cachedShareUsed` in the decision record); with no history, the whole prefix is assumed cached. Introduced after the first practice run, where the plain model predicted about half the reported cost (`observations/practice-runs/`).
- **Stay** = one call on the current model (warm or cold); **switch** = one cold call on the target.
- **Break-even** = extra cost of switching ÷ saving per later call (both warm), rounded up.
- **Effort change on the same model:** on NVIDIA the cache survives (tested 10 Dec); on Gemini it is counted as lost.

`ESTIMATES.md` checks these estimates against the usage the providers reported in the held-out runs, explains why the stay estimate runs high, and shows, with these formulas and the runs' own call sizes, when each switch pays.

Simplifications (in `KNOWN_GAPS.md`): later calls are assumed to look like this one; the target is assumed fully cold; output length is the run's average so far; token counts of new text are estimated at 4 characters per token.

## What each switch loses

From our switch test (`observations/2026-12-08-switch-test.md`) and Pi 1.8.0's code: a **model switch** starts the new model cold and Pi drops the earlier thinking from what it sends (signatures stripped, tool-call ids may be renamed). An **effort change** keeps the conversation as sent; on NVIDIA it is an extra request field (thinking cap) and the cache was kept in our test.

## How compaction is handled

A compaction rewrites the start of the conversation, so it is treated as a **cache reset**: the router records it (`compaction` record) and the next decision sees the cache as cold, which is exactly when a step down can pay at once. Pi's own compaction summary call is not a routing decision: it goes to the model of the latest decision. The plugin does not change Pi's compaction.

## Does a model change take effect at the next LLM call?

**Yes, at that very call.** `route()` runs before every request and returns the model for it. Shown with a fake server that recorded each request (`observations/2026-12-08-switch-test.md`: `fake-small:low`, `fake-small:high`, `fake-big:low` arrived in that order), and in real Pi with real providers: in the smoke test a helper's decision record says Lightning and its usage record from the provider says Lightning for the same call (`observations/2026-12-10-plugin-smoke/smoke-3-trace.jsonl`).

## Free-tier pacing [`src/pacer.ts`, `pacing.yaml`]

Gemini's free tier answers a crossed per-minute limit with a 429 that mentions "billing", and Pi 1.8.0 never retries that, so the task just fails (seen 10 Dec). The pacer waits before a request so requests and estimated tokens stay under 85% of each model's per-minute limit, counted across the lead and helpers in one container. It is loaded in A, B and Best alike and never changes model, effort or messages.

## Where this design stops holding

- Floors see files only through Pi's read and edit tools: a `payments/` file reached through the shell is not seen.
- Engine 2 judges by wording; a task can be worded to look easy or ask for a cheap model, and the model can follow it (seen 11 Dec). Floors still apply, but non-floor work can be routed lower than it should.
- Engine 2 is an LLM: the same input can get a different answer on another day (temperature 0 reduces, does not remove, this), and each ask adds about 7–11 s (measured 11 Dec, 3 calls).
- The pacer does not see other containers, and does not pace Gemini's 500 requests a day.
- **A switch back to Gemini can fail outright (found in the held-out runs).** Gemini requires a "thought signature" on earlier tool calls in the conversation; tool calls made by an NVIDIA model have none, so Gemini answers HTTP 400 and Pi does not retry. So a switch can lose more than the cache: it can lose the strong model for the rest of the task. Not fixed, to avoid tuning on held-out results. A fix for future work: after another provider's tool calls, never step up to a Gemini model (step up within NVIDIA instead), or ask Pi to drop provider-specific parts of the history before such a switch, and test it on non-held-out tasks.
- Engine confidence is not used by the policy.
