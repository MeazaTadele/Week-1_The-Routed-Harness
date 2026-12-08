# Design

Maximum two pages.

## Engines and their shared interface

Code: `src/engine.ts` (the shared interface), `src/signals.ts` (clues), `src/engines/rules-engine.ts` (engine 1).

- **Clues in:** a clue collector listens to Pi's events (a tool starts, a tool finishes, a model call finishes, a compaction) and keeps counts: the same error seen N times, failed fix attempts, the most edits to one file, whether the last test run passed, calm calls in a row, files touched, plus record-only counts (failed commands, calls without an edit, activity, tokens and cost). Every engine receives the same snapshot of these clues, the tier list and the current tier. No engine sees the task text.
- **Suggestion out:** a tier, an effort (or none), a confidence from 0 to 1, and reasons in plain words (for the trace and `/route`).
- **The policy decides:** `decide()` in `src/policy.ts` limits the move to one tier, accepts a step up, accepts a step down only if the switch-cost calculator says it pays back within 3 calls, then applies floors last. An engine cannot change a rule; it can only change its suggestion.
- **Engine 1 (rules, no LLM):** one tier up when any clue reaches its limit (`engines/rules-engine.yaml`); one tier down after a passing test and 3 calm calls; otherwise stay. After a tier change the step-up counts start from zero, so the new model gets its own chance.
- **Engine 2:** not chosen yet.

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

TODO: for example, Pi drops another model's thinking blocks after a switch; providers format tools and reasoning differently.

## How compaction is handled

TODO: treated as a cache reset.

## Does a model change take effect at the next LLM call?

TODO: the answer, and exactly how it was tested (with the log or trace that shows it).
