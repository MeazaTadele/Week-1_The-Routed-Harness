# Routing policy

Policy version: 0.4 (8 Dec 2026). Only the rules in "Rules in force" are used by the code. Rules marked **proposed** were chosen by Claude while building and are waiting for Meaza to confirm or change them. The rules not decided yet are listed near the end.

This file explains, in plain words, the rules the router follows. It is written for anyone at Copperline, not only engineers. The rules themselves live in [`policy.yaml`](policy.yaml), and every rule below has matching code in [`src/policy.ts`](src/policy.ts) and a test in [`test/policy.test.ts`](test/policy.test.ts), [`test/decide.test.ts`](test/decide.test.ts) or [`test/models.test.ts`](test/models.test.ts).

**How the router decides:** before each model call, an engine looks at clues from the work so far (for example "the same error appeared twice") and **suggests** a harder or easier setting. A setting is a **step**: a tier and an effort (how long the model thinks), for example `cheap:low`. The policy then **decides**, using the rules below, in this order: (1) move at most one step, (2) the step-up and step-down rules, (3) the minimum tiers ("floors") **last**, so nothing before them can end below a floor. The engine's answer is only advice. The policy never reads the task text, so nothing written in a task can change a rule or push the choice below a minimum.

**Tiers, not model names:** the rules talk about tiers. Which real model sits in each tier, and its prices, is in [`models.yaml`](models.yaml). Changing a model changes that list, not these rules.

## The ladder

The steps, lowest first. The router climbs and comes down **one step at a time**:

`cheap:low` → `cheap:high` → `middle:low` → `middle:high` → `strong:low` → `strong:high`

So the router first lets a model **think harder**, and only changes to a stronger **model** when the current one is already at its highest effort. Coming down, it first lowers the effort, then moves to a cheaper model.

## Rules in force

| Rule | Value | Why this rule exists | Where it is in the code | Test |
|---|---|---|---|---|
| Tiers | `cheap` < `middle` < `strong` (lowest first) | Gives the router a middle step, so it does not have to jump from the cheapest model straight to the most expensive | `policy.yaml` → `tiers`; checked by `checkPolicy`, ordered by `tierRank` | "policy.yaml loads: three tiers…" |
| Effort steps in each tier | `low`, then straight to `high` (no `medium` step), in every tier | Research (arXiv 2610.34491, Oct 2026): starting at the lowest effort and retrying at the highest matched or beat always-highest effort, usually for less. Fewer steps also means fewer effort changes, each of which may cost a cache miss | `policy.yaml` → `effort_steps`; `ladder`, checked by `checkPolicy` | "the ladder: effort climbs inside a tier…", "broken effort steps are refused" |
| Effort before model | The ladder raises effort inside a tier before the tier changes, and lowers effort before stepping down a tier | Meaza's decision (A1, 8 Dec), from the same research and the instructor's guidance: most everyday tasks do not need the strongest model | `ladder` (order of the steps); `decide` moves one step | "step up raises the effort first…", "at top effort, the next step up switches model…" |
| Starting step | Every task starts on `cheap`, at its lowest effort (`cheap:low`) | Research (8 Dec) found cheap models solve most coding tasks at a small fraction of the cost; the router moves up only when clues say the task is hard | `policy.yaml` → `start_tier`; `startStep` | "the ladder: … " |
| Step up | When the engine suggests a harder step, the next step up is taken straight away (no cost check) | Practice steps up fast: staying stuck wastes more than the cache costs. **Proposed:** no cost check on a step up | `policy.yaml` → `switching.step_up: accept`; `decide` (rule `step-up:effort` or `step-up:model`) | "step up raises the effort first…" |
| Step down | Only when the engine suggests it **and** the cost estimate says the move pays back within **3** calls. This applies to lowering effort as well as to a cheaper model | Stepping down throws away a warm cache and lost success in one study, so it must pay for itself quickly. Right after a compaction the cache is cold anyway, so a step down pays at once | `policy.yaml` → `switching.step_down_pays_back_within_calls: 3`; `decide` | "model step down on a big warm cache…", "model step down right after a compaction…", "effort step down…", "step down with no prices yet…" |
| Size of one move | At most **one** step at a time, except a floor (below). **Proposed** | Gives each step a chance before paying for the next | `policy.yaml` → `switching.max_steps_per_move: 1`; `decide` | "one step at a time…" |
| Every change is priced first | Before any change of step (model or effort), the stay and switch cost estimates are worked out, so they can be written to the trace | Required by the brief (switch economics) | `decide` returns `estimate` whenever the step changes | "step up raises the effort first … priced", "a floor jumps … still priced" |
| Minimum tier for `payments/` and `auth/` | `strong`. When a floor raises the tier, the task goes to that tier's lowest effort (`strong:low`); the effort can still rise inside it | Mistakes in payments and login code cost Copperline the most, so this work always gets the strongest model | `policy.yaml` → `floors`; applied by `applyFloors`, called **last** in `decide` | "a payments file was READ…", "a floor beats a step down…", "a floor jumps straight to its tier…", "inside a floor's tier, effort can still rise" |
| When that minimum starts | As soon as Pi **reads or edits** any file inside a folder named `payments` or `auth` | So that planning a payments change, not only typing it, is done by the strongest model | `pathIsUnder`, called in `applyFloors` | "a payments file was READ…", "folder names match whole folders only…" |
| How long it lasts | Until the end of the task | Switching back and forth throws away the prompt cache each time, and a simple rule is easier to trust and check | `applyFloors` uses every file touched so far in the task, a list that only grows | "the floor lasts…" |
| The router refuses a policy without floors | If `policy.yaml` has no floors, an empty list of floors, or any setting the router does not know (for example `floors` renamed to `floor_rules`), the router stops with an error and does not start | A renamed key used to load as "no floors" with no error, so payments work could run on the cheap model without anyone noticing (`observations/2026-12-08-floors-key-renamed.md`) | `checkPolicy` in `src/policy.ts` (`POLICY_KEYS` and the floors check), run by `loadPolicy` | "floors renamed to floor_rules…", "floors missing…", "floors empty…" |
| The engine can raise, never lower | If the engine suggests a higher tier than the minimum, the higher tier is kept | The minimum is a floor, not a fixed choice | `applyFloors` only ever raises the tier | "the engine may go ABOVE a floor", "task text cannot push below a floor", "task text cannot reach the policy…" |
| Allowed models | A model may be placed in a tier only if its provider is not excluded, it is open source when only open-source models are allowed, its input and output prices are within the limits, **and it supports every effort step of its tier**. **Values not decided yet: today nothing is excluded and there is no price limit** | A company may exclude providers, use only open-source models, or cap prices; that is policy, not engine (instructor's guidance, 8 Dec) | `policy.yaml` → `allowed_models`; `whyNotAllowed`, `checkModelsAgainstPolicy` (run when the router starts) | `test/models.test.ts`: "allowed models: …" |
| A broken policy is not used | If `policy.yaml` names an unknown tier or effort, lists fewer than two tiers, lists effort steps out of order, or uses a setting the code does not support, the router stops with a clear message | A wrong rule used silently is worse than no router | `checkPolicy` | "a broken policy is refused, not used", "broken effort steps are refused" |

## What the engine looks at (engine 1, the rules engine)

The engine is not the policy: it only suggests. Its limits live in [`engines/rules-engine.yaml`](engines/rules-engine.yaml), its code in [`src/engines/rules-engine.ts`](src/engines/rules-engine.ts), and the clues are collected by [`src/signals.ts`](src/signals.ts). They are listed here so a reader can see what can make the router move. Starting values decided by Meaza on 8 Dec 2026, to be tuned only on tasks that are not held out.

| The engine suggests | When | Test (`test/rules-engine.test.ts`) |
|---|---|---|
| The next step up | **Any one** of: the same error seen **2** times; tests still failing after **2** fix attempts; the same file edited **3** or more times | "same error seen twice…", "tests still failing after 2 fix attempts…", "same file edited 3 times…" |
| The next step down | A test run has **passed** **and** the last **3** model calls were calm (no tool error) | "step down: needs a passing test AND 3 calm calls; effort comes down first" |
| Stay | Otherwise | "no clue: stay on the same step", "record-only clues never cause a step up" |

After any change of step, the step-up clue counts start again from zero, so the new setting gets its own chance (proposed).

Recorded but not used to decide: failed commands, calls without an edit (the brief's "turns without progress"), what the agent is doing (reading, editing, testing), turn count, tokens and cost so far.

## Rules not decided yet

| Rule | Status |
|---|---|
| Which models are allowed (the values of `allowed_models`) and which model sits in each tier | Not decided: the model list is not chosen yet (`models.yaml` is empty, so no step down can be priced yet; the router stays put and says "no prices") |
| Cost ceiling per task, and what happens when it is reached | Not decided |
| Latency target | Not decided |

## How to turn routing off

Not built yet (build step 7): one command that switches routing off and returns Pi to a single pinned model.

## Change log

| Version | Date | What changed | Evidence that it is better |
|---|---|---|---|
| 0.0 | 2026-12-08 | Draft headings only | n/a |
| 0.1 | 2026-12-08 | Three tiers; minimum tier `strong` for `payments` and `auth`, starting on read or edit and lasting the rest of the task | First rules; no runs yet. Decided by Meaza (`DECISIONS.md`), tested in `test/policy.test.ts` |
| 0.2 | 2026-12-08 | Start on `cheap`; step up accepted; step down only if it pays back within 3 calls; at most one tier per move (floors may jump further); floors applied last | No runs yet: based on research of 8 Dec (see `DECISIONS.md`). Tested in `test/decide.test.ts` |
| 0.3 | 2026-12-08 | Allowed-models rule (excluded providers, open source only, price limits), with no values chosen yet | Instructor's guidance (8 Dec); no runs yet. Tested in `test/models.test.ts` |
| 0.4 | 2026-12-08 | Effort ladder: `low` then `high` in each tier; effort rises before the model changes and falls before it steps down; one step per move; floors go to their tier's lowest effort; a model must support its tier's effort steps | No runs yet: research (arXiv 2610.34491) and the switch test (`observations/2026-12-08-switch-test.md`). Tested in `test/decide.test.ts`, `test/rules-engine.test.ts`, `test/policy.test.ts` |
| 0.4.1 | 2026-12-09 | The router refuses a policy with no floors, empty floors or an unknown setting | Our own test showed a renamed `floors` key loading as no floors with no error (`observations/2026-12-08-floors-key-renamed.md`); decided by Meaza on 9 Dec. Tested in `test/policy.test.ts` |
