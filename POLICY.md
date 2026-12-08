# Routing policy

Policy version: 0.1 (8 Dec 2026). Only the rules Meaza has decided are in force; the others are listed at the end as not decided yet.

This file explains, in plain words, the rules the router follows. It is written for anyone at Copperline, not only engineers. The rules themselves live in [`policy.yaml`](policy.yaml), and every rule below has matching code in [`src/policy.ts`](src/policy.ts) and a test in [`test/policy.test.ts`](test/policy.test.ts).

**How the router decides:** before each model call, an engine suggests a tier (and later an effort and a confidence). The policy then decides, using the rules below. The engine's answer is only advice. The policy never reads the task text, so nothing written in a task can change a rule or push the choice below a minimum.

**Tiers, not model names:** the rules talk about tiers. Which real model sits in each tier, and its prices, is in [`models.yaml`](models.yaml). Changing a model changes that list, not these rules.

## Rules in force

| Rule | Value | Why this rule exists | Where it is in the code | Test |
|---|---|---|---|---|
| Tiers | `cheap` < `middle` < `strong` (lowest first) | Gives the router a middle step, so it does not have to jump from the cheapest model straight to the most expensive | `policy.yaml` → `tiers`; checked by `checkPolicy`, ordered by `tierRank` | "policy.yaml loads and has three tiers" |
| Minimum tier for `payments/` and `auth/` | `strong` | Mistakes in payments and login code cost Copperline the most, so this work always gets the strongest model | `policy.yaml` → `floors`; applied by `applyFloors` | "a payments file was READ…", "an auth file was touched…" |
| When that minimum starts | As soon as Pi **reads or edits** any file inside a folder named `payments` or `auth` | So that planning a payments change, not only typing it, is done by the strongest model | `pathIsUnder`, called in `applyFloors` | "a payments file was READ…", "folder names match whole folders only…" |
| How long it lasts | Until the end of the task | Switching models back and forth throws away the prompt cache each time, and a simple rule is easier to trust and check | `applyFloors` uses every file touched so far in the task, a list that only grows | "the floor lasts…" |
| The engine can raise, never lower | If the engine suggests a higher tier than the minimum, the higher tier is kept | The minimum is a floor, not a fixed choice | `applyFloors` only ever raises the tier | "the engine may go ABOVE a floor", "task text cannot push below a floor" |
| A broken policy is not used | If `policy.yaml` names an unknown tier, lists fewer than two tiers, or uses a setting the code does not support, the router stops with a clear message | A wrong rule used silently is worse than no router | `checkPolicy` | "a broken policy is refused, not used" |

## Rules not decided yet

| Rule | Status |
|---|---|
| Allowed models | Not decided: the model pool is not chosen yet (`models.yaml` is empty) |
| Cost ceiling per task | Not decided |
| Latency target | Not decided |
| When to step up | Not decided (needs the engine and its signals, build step 3) |
| When to step down | Not decided |
| When not to switch at all | Not decided (needs the switch-cost calculator, build step 4) |

## How to turn routing off

Not built yet (build step 7): one command that switches routing off and returns Pi to a single pinned model.

## Change log

| Version | Date | What changed | Evidence that it is better |
|---|---|---|---|
| 0.0 | 2026-12-08 | Draft headings only | n/a |
| 0.1 | 2026-12-08 | Three tiers; minimum tier `strong` for `payments` and `auth`, starting on read or edit and lasting the rest of the task | First rules; no runs yet. Decided by Meaza (`DECISIONS.md`), tested in `test/policy.test.ts` |
