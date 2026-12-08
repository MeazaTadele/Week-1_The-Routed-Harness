# Design

Maximum two pages.

## Engines and their shared interface

Code: `src/engine.ts` (the shared interface), `src/signals.ts` (clues), `src/engines/rules-engine.ts` (engine 1).

- **Clues in:** a clue collector listens to Pi's events (a tool starts, a tool finishes, a model call finishes, a compaction) and keeps counts: the same error seen N times, failed fix attempts, the most edits to one file, whether the last test run passed, calm calls in a row, files touched, plus record-only counts (failed commands, calls without an edit, activity, tokens and cost). Every engine receives the same snapshot of these clues, the ladder and the current step. Engine 1 never sees the task text.
- **Clues decided but not built yet (8 Dec, see `DECISIONS.md`):** exact repeats; test progress (failing-test count compared with the previous run); edits since the last test run; tool calls that failed to apply; route history (switches, requests since the last switch); provider errors kept apart from task trouble; current activity (exploring, editing, testing, planning); context window fullness; turn number. "Edits to one file" stays, marked as the weakest clue.
- **Suggestion out:** a tier, an effort (or none, meaning no opinion), a confidence from 0 to 1, and reasons in plain words (for the trace and `/route`).
- **The policy decides:** `decide()` in `src/policy.ts` moves at most one ladder step, accepts a step up, accepts a step down (effort or model) only if the cost estimate says it pays back within 3 calls, then applies floors last. An engine cannot change a rule; it can only change its suggestion.
- **Steps, not just tiers:** a step is a tier and an effort (`cheap:low`). The policy's ladder (`cheap:low → cheap:high → middle:low → … → strong:high`) puts effort before model. Engines receive the ladder and the current step.
- **Engine 1 (rules, no LLM):** the next step up when any clue reaches its limit (`engines/rules-engine.yaml`); the next step down after a passing test and 3 calm calls; otherwise stay. After any change of step the step-up counts start from zero, so the new setting gets its own chance.
- **Engine 1, redesign decided 8 Dec, not built (see `DECISIONS.md`):** clues add points (threshold 2) instead of "any one clue"; the total is halved, not reset, after a step change; stepping down needs 5 requests on the step, no trouble points since the change, and is no longer allowed once a task has gone back up after a step down. Confidence stays 1 (a known gap).
- **Engine 2 (decided 8 Dec, not built, see `DECISIONS.md`):** an AI classifier: a cheap model reads the task text once and suggests a starting step with a probability. It can only choose a start at or above the policy's starting step, so text can never push a task cheaper; floors still apply after it. Two settings behind the same interface: engine 2 alone, or engine 2 for the start and engine 1 during the run. (Replaces the earlier semantic-router plan.)

## Levels of routing and what context each receives

| Level | When it decides | What context the work receives | What it costs |
|---|---|---|---|
| 1: between LLM calls | TODO | TODO | TODO |
| 2: sub-tasks with a written spec | TODO | TODO | TODO |

## Switch-cost model

Code: `src/switch-cost.ts`; tests: `test/switch-cost.test.ts`. Prices are dollars per million tokens, per model: input, cache read, cache write (the premium; equal to input where a provider has none), output, and the cache lifetime in seconds.

- **Warm or cold:** the current model's cache is warm if the time since it was last used is below the provider's cache lifetime **and** no compaction happened since the last call (a compaction changes the start of the prompt, so it counts as a cache reset).
- **Cost of one call:** warm = prefix × cache read + new tokens × cache write + output × output price. Cold = (prefix + new tokens) × cache write + output × output price.
- **Stay** = one call on the current model, warm or cold as above. **Switch** = one call on the target model, always cold (it has never seen this conversation).
- **Break-even:** after a switch both models would be warm, so each later call saves (warm cost on current − warm cost on target). Break-even calls = extra cost of switching ÷ saving per later call, rounded up; 0 if switching is already cheaper; none if it never pays back.
- **Example from the brief (a test):** 60,000-token warm prefix, cache read 0.05× and write 1.25× the input price, target at one fifth of the price: stay = 3,000 token-equivalents, switch = 15,000, five times dearer.

Simplifications (also in `KNOWN_GAPS.md`): later calls are assumed to look like this one (real prefixes grow); the target model is assumed fully cold even if it was used earlier in the task; the output length is a guess, the same for both models; and "time since last used" must include Pi's own cache-warming refreshes (not built yet).

## What each switch loses

Shown by the switch test (`observations/2026-12-08-switch-test.md`, fake `openai-completions` server, Pi 1.8.0):

- **Effort change on the same model:** Pi sends the earlier conversation unchanged, thinking included; only the request's effort field changes. Whether the provider keeps its cache is up to the provider (Anthropic documents a loss of cached messages; OpenAI advises against changing the request's effort mid-conversation), so it is counted as a loss until tested per provider.
- **Model switch:** the new model has no cache of the conversation (the first call is fully cold), and Pi **drops the earlier thinking** from the conversation it sends, so the new model does not see how the earlier answers were reasoned. Pi's own code also strips thinking signatures and may rename tool-call ids on a switch (`transform-messages.js`).
- Not yet checked: other APIs (Anthropic-style, Google-style), and thinking with signatures.

## How compaction is handled

TODO: treated as a cache reset.

## Does a model change take effect at the next LLM call?

**Yes: it takes effect at that very call, not one call late.** The router is a Pi virtual model, whose `route()` runs before every request and returns the model and effort for that request. Test (`dev/switch-test/run.sh`, inside the Pi container, with a fake model server that records every request): the router chose `fake-small:low`, then `fake-small:high`, then `fake-big:low`; the server received exactly those, in that order (`reasoning_effort=low`, `high`, then model `fake-big`). Output in `observations/2026-12-08-switch-test.md`. Limit: shown with a fake server and the `openai-completions` API; to be repeated with the real providers.
