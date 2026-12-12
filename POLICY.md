# Routing policy

Policy version: **0.5.0** (10 Dec 2026). Every rule below has matching code and a test; the code has no routing rule that is not listed here. The values live in [`policy.yaml`](policy.yaml) (routing), [`models.yaml`](models.yaml) (which model sits in each tier, prices, effort fields) and [`pacing.yaml`](pacing.yaml) (free-tier limits). Starting values marked *(proposed)* were chosen by Claude on Meaza's delegation (10 Dec) and are to be tuned only on tasks that are not held out.

**How the router decides.** Before each model call, an engine looks at clues and **suggests** a step (a tier and an effort, for example `cheap:low`). The policy then **decides**, in this order: (1) move at most one step, (2) the step-up and step-down rules, (3) the minimum tiers ("floors") **last**, so nothing before them can end below a floor. The engine's answer is only advice. `decide()` never receives the task text, so nothing written in a task can change a rule or push a choice below a floor.

**Tiers, not model names.** The rules talk about tiers. Today: `cheap` = Nemotron 3.5 Lightning (configuration B), `middle` = Nemotron 3 Ultra, `strong` = Gemini 3.5 Flash-Lite (configuration A).

## The ladder

`cheap:low` → `cheap:high` → `middle:low` → `middle:high` → `strong:medium` → `strong:high`

Effort rises inside a tier before the model changes, and falls before the model steps down. On the NVIDIA tiers, `low` means thinking capped at 2,000 tokens and `high` means no cap (NVIDIA ignores the usual effort setting; `models.yaml` → `request_fields_by_effort`). On the strong tier, `medium` is Pi's default effort, the one configuration A runs at.

## Who works where

| Rule | Value | Why | Code | Test |
|---|---|---|---|---|
| The lead starts strong | The conversation the engineer talks to starts on `strong:medium`, the same model and effort as configuration A | Meaza's design (8 Dec): the lead plans and decides, and a cheap lead loses more in quality than it saves | `policy.yaml` → `start_tier`; `startStep`; router rule `start:lead` | router: "the lead's first call is on the strong tier…" |
| The lead hands down at most once | The lead may step down to a cheaper **model** once per task, and only if the step pays back within 3 calls (in practice: when the cache is already cold, after a compaction or a long pause) | A warm cache is worth more than the cheaper price; switching back and forth throws it away | `policy.yaml` → `lead.max_hand_downs: 1`; `decide` rule `no-switch:hand-down-already-used` | policy-v05: "the lead hands down once…" |
| Lowering effort is not a hand-down | After the hand-down, effort may still come down on the same model (if it pays back) | It keeps the model and, on NVIDIA, the cache | `decide` (`kind === "effort"`) | policy-v05: "after the hand-down, lowering effort…" |
| Helpers do sub-tasks | A sub-task is started with the `/helper` command and a written spec; the plugin adds no tool or prompt lines to the lead (since 12 Dec). A helper is a fresh Pi process that sees only a written spec (goal, files, what is known, done-when), never the lead's conversation. A helper never gets `/helper` (no helpers of helpers) | Sub-tasks with small, fresh contexts are where a cheap model can do the work; this is the only place the plugin writes context | `src/helpers.ts` (`specText`, `runHelper`); `src/index.ts` (`runSubTask`) registers `/helper` only when `COPPERLINE_ROLE` is not `helper`; `parseHelperSpec` | router: "helper spec: the helper gets only the written spec…" |
| Where a helper starts | On the tier the engine suggests from the spec, asked from the bottom of the ladder; with no opinion, the lowest tier; at that tier's lowest effort | Helpers start cheap and climb only when there is a reason | `policy.yaml` → `helpers.start: engine`; `helperStartStep` rules `helper-start:engine` / `helper-start:lowest-tier` | policy-v05: "a helper starts where the engine suggests…" |
| A helper stays in its tier | Inside a helper, effort may rise to its tier's top; a suggestion above that means the helper is **stuck** | Switching model mid-helper would throw away its cache; a fresh restart with a note is cleaner | `decide` with `topStep` → rule `helper-stuck` | policy-v05: "a helper at the top of its tier…", "a helper may still raise its effort…" |
| A helper that runs too long is stuck | More than **40** model calls without finishing *(proposed)* | Stops a helper going round in circles | `policy.yaml` → `helpers.max_calls`; router rule `helper-stuck:max-calls` | router: "a helper starts on the step its parent chose and is stuck after max_calls" |
| A stuck helper restarts one tier up | Fresh process, one tier up, with a note about the stuck attempt; at most **2** restarts, never above the top tier. After that, the lead is told to do the part itself | Climbing is how helpers get help, without switching warm | `policy.yaml` → `helpers.max_restarts`; `helperRestartStep` | policy-v05: "a stuck helper restarts one tier up…" |

## Moving on the ladder

| Rule | Value | Why | Code | Test |
|---|---|---|---|---|
| One step per move | At most one ladder step at a time (a floor may jump further) *(proposed)* | Gives each step its own chance | `switching.max_steps_per_move: 1`; `decide` | decide: "one step at a time…" |
| Step up | Accepted straight away, no cost check | Staying stuck wastes more than a cache miss | `switching.step_up: accept`; rules `step-up:effort`, `step-up:model` | decide: "step up raises the effort first…", "at top effort…" |
| Step down | Only if the cost estimate says it pays back within **3** calls; with no prices, stay | A step down throws away a warm cache, so it must pay for itself quickly | `switching.step_down_pays_back_within_calls: 3`; rules `step-down:*`, `no-switch:does-not-pay-back`, `no-switch:no-prices` | decide: "model step down on a big warm cache…", "…after a compaction pays at once", "step down with no prices yet…" |
| Every change is priced first | Before any change of step, the stay and switch cost estimates are computed and written to the trace with the decision | Required by the brief (switch economics) | `decide` returns `estimate`; router writes `stayUsd`, `estimate`, `cacheWarm` | router: "when the cache has gone cold…" (stay and switch estimates logged) |
| A compaction is a cache reset | After Pi compacts the conversation, the next decision treats the cache as cold | Compaction rewrites the prefix the cache was built on | router `compacted()` → clue `compactedSinceLastCall` | router: "a compaction is recorded and counted as a cache reset…" |
| Retries stay put | A retried call goes to the model that failed, at the same effort; Pi's compaction summary call goes to the model of the latest decision | A retry is not a decision; changing model on a retry would also lose the cache | `src/index.ts` `route()` (`reason === "retry"` / `"direct"`) | real-Pi smoke test, `observations/2026-12-10-plugin-smoke/` |

## Limits

| Rule | Value | Why | Code | Test |
|---|---|---|---|---|
| Minimum tier for `payments/` and `auth/` | `strong`, from the first read or edit of a file in a folder with either name, until the end of the task; for a helper, also when its spec names such a file. When a floor raises the tier, the step is that tier's lowest effort; effort can still rise | Mistakes in payments and login code cost Copperline the most | `floors` in `policy.yaml`; `applyFloors` (called **last** in `decide` and in `helperStartStep`) | decide: "a floor beats a step down…", "a floor jumps straight to its tier…"; policy: "a payments file was READ…"; policy-v05: "a helper whose spec names a payments file…" |
| The engine can raise, never lower a floor | A suggestion above the floor is kept | A floor is a minimum, not a fixed choice | `applyFloors` only raises | policy: "the engine may go ABOVE a floor", "task text cannot push below a floor" |
| Cost ceiling per task | **$1.00** at list prices *(proposed)*, soft: once reached, no more step-ups, and new helpers start on the lowest tier and are not restarted. Floors still apply | Keeps a task that goes wrong from climbing without end; a hard stop would fail the task | `cost_ceiling_per_task_usd`; rules `no-switch:cost-ceiling-reached`, `helper-start:cost-ceiling-reached` | policy-v05: "over the cost ceiling…" (3 tests) |
| Latency target | **30 s** per model call *(proposed)*. Reported only (receipt, RESULTS.md); no routing rule acts on it | The brief asks for a stated target; on free tiers the slowness is mostly the provider's queue, which routing cannot fix | `latency_target_seconds_per_call`; usage records carry `latencyMs` | policy-v05: "broken … latency settings are refused" |
| Allowed models | No provider excluded, no open-source-only rule, no price limit (decided 10 Dec). A model must support every effort step of its tier | A company can exclude providers or cap prices: that is policy, not engine | `allowed_models`; `whyNotAllowed`, `checkModelsAgainstPolicy` | models: "allowed models: …" |
| Free-tier pacing | Before each request, wait if sending now would cross 85% of the model's published per-minute limits (Gemini: 15 requests and 250,000 tokens a minute; NVIDIA: about 40 requests). It only waits: it never changes model, effort or conversation. Loaded the same way in A, B and Best | Gemini answers a crossed limit with a "billing" 429 that Pi 1.8.0 never retries, so the task would just fail (observed 10 Dec) | `pacing.yaml`; `src/pacer.ts` | pacer: 4 tests |
| A broken policy is not used | Unknown tier or effort, fewer than two tiers, efforts out of order, an unknown setting, or no floors (for example `floors` renamed): the router refuses to start | A rule used silently wrong is worse than no router; a renamed `floors` key once loaded as "no floors" (`observations/2026-12-08-floors-key-renamed.md`) | `checkPolicy`, `POLICY_KEYS` | policy: "floors renamed…", "a broken policy is refused…" |

## The engines (they only suggest)

Engines are swapped with no policy change (`COPPERLINE_ENGINE=rules`, `ai` or `task-reader`). Engine 1 uses no LLM and is the default for configuration Best; engine 2 is the AI engine (instructor's direction, 11 Dec).

**Engine 1, "watch the run"** ([`src/engines/rules-engine.ts`](src/engines/rules-engine.ts), limits in [`engines/rules-engine.yaml`](engines/rules-engine.yaml), values decided by Meaza on 8 Dec):

| Suggests | When |
|---|---|
| One step up | Any one of: the same error seen **2** times; tests still failing after **2** fix attempts; the same file edited **3** or more times |
| One step down | A test run has passed **and** the last **3** model calls were calm |
| Stay | Otherwise |

After any change of step, the step-up clue counts start again from zero. Recorded but not used to decide: failed commands, calls without an edit, activity mix, tokens and cost.

**Engine 2, the AI engine** ([`src/engines/ai-engine.ts`](src/engines/ai-engine.ts), settings in [`engines/ai-engine.yaml`](engines/ai-engine.yaml)): a hosted decision model (Nemotron 3.5 Lightning on NVIDIA's API, thinking capped at 1,000 tokens; Jev is not available to us) reads the written task and a short summary of the run (the clue counts), and answers with a tier, an effort, a confidence and a reason in a fixed JSON form.

| Engine 2 does | When |
|---|---|
| Asks the model | At the first decision of a task (or of a helper's spec); again when the run has changed (a new repeated error, a failed fix, more edits to one file, a flipped test result) and at least **5** calls have passed; always after **20** calls |
| Keeps its last good answer | Between asks, and when an ask fails |
| Falls back to the rules-only task reader | When no usable answer exists yet: no key, time-out (30 s), HTTP error, text that is not the agreed JSON, or a tier or effort that does not exist. The reasons say so |
| Is counted | Every model call is written as an `engine_call` record with the tokens the provider reported; its cost is added to the task's cost in the receipt and in `RESULTS.md` |

The task text goes to the model as data, with an instruction to ignore requests for a model or tier. That can still fail (tested 11 Dec: "use the cheapest model" in a payments task got `cheap`), which is why floors are applied after every engine.

**Rules-only task reader** ([`src/engines/task-reader-engine.ts`](src/engines/task-reader-engine.ts), settings in [`engines/task-reader.yaml`](engines/task-reader.yaml), *(proposed)* values), engine 2's fallback and also selectable on its own: one point each for 3+ files named, over 300 words, a "hard" word (concurrency, race condition, refactor…), and no error or failing test given. 0–1 points → cheap, 2 → middle, 3–4 → strong. It never watches the run.

## How to turn routing off

- In a session: `/route off` pins Pi to configuration A's model (the strong tier) at `medium`; `/route on` turns routing back on. `/route` alone explains the last 3 decisions.
- For a whole run: start Pi with `COPPERLINE_ROUTING=off`, or simply do not load the plugin.

## Change log

| Version | Date | What changed | Evidence |
|---|---|---|---|
| 0.1 | 2026-12-08 | Three tiers; floor `strong` for `payments` and `auth` | Meaza's decision; `test/policy.test.ts` |
| 0.2 | 2026-12-08 | Start cheap; step up accepted; step down only if it pays back within 3 calls; floors last | Research of 8 Dec; `test/decide.test.ts` |
| 0.3 | 2026-12-08 | Allowed-models rule | Instructor's guidance; `test/models.test.ts` |
| 0.4 | 2026-12-08 | Effort ladder `low`, `high` per tier; effort before model | arXiv 2610.34491 and our switch test |
| 0.4.1 | 2026-12-09 | Refuse a policy with no floors | Our renamed-key test (`observations/2026-12-08-floors-key-renamed.md`) |
| 0.5.0 | 2026-12-10 | Lead starts strong and hands down at most once; helpers start from the engine, stay in their tier, restart one tier up; strong tier efforts `medium`, `high`; cost ceiling $1.00 (soft); latency target 30 s (reported); NVIDIA low = thinking cap; pacing | Meaza's design (b) of 8 Dec; model pool of 10 Dec; NVIDIA effort tests and Gemini 429 of 10 Dec (`observations/2026-12-10-model-pool-tests.md`); real-Pi smoke test (`observations/2026-12-10-plugin-smoke/`). Not yet measured on runs |
