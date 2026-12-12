# Results

Computed by `scripts/results.py` from `./runs` and `traces` on 2026-12-12 13:21 UTC. Task ids: HELDOUT.md (5 ids). Every number below comes from those files; none was typed by hand.

Cost is at list prices from `models.yaml` (we pay $0 on free tiers). Pass = the task's own tests pass in Harbor's verifier. Tokens and latency come from the usage the provider reported, recorded per call in the trace (the router in Best; the pacer's recorder in A and B). Best's figures include its helpers. The cost split shows each configuration's total cost by kind of token, and in brackets the same divided by the tasks passed. Latency: every configuration times each model call from the moment the request is sent to the provider (A and B in the pacer's recorder, Best in the router since 11 Dec, `Router.requestSent`). Best was run again on 12 Dec with that code and with no tool or prompt lines added to the lead; its first runs of 11 Dec are kept in `observations/superseded-best-2026-12-11/` and not used here. The AI-engine comparison row is from 11 Dec, before the fix, so its latency includes pacer waits and is not comparable.

| Configuration | Passed / tasks | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Cost split, total (per passed task): uncached input ($) | cached input ($) | cache writes ($) | output ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per LLM call (s) | Median wall time per task (s) | Switches: step changes (of which model) | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A: strongest model pinned | 0 / 5 | 0.000 | 0.9821 | n/a (none passed) | 0.4261 (n/a) | 0.2882 (n/a) | 0.0000 (n/a) | 0.2678 (n/a) | 1,420,192 | 9,606,486 | 107,129 | 0.871 | 238 (27) | 1.5 | 933 | 0 (pinned) | n/a | 3,645 |
| B: cheapest model pinned | 1 / 5 | 0.200 | 0.1498 | 0.1498 | 0.0277 (0.0277) | 0.1094 (0.1094) | 0.0000 (0.0000) | 0.0127 (0.0127) | 1,107,143 | 21,878,208 | 126,900 | 0.952 | 403 (1) | 2.1 | 247 | 0 (pinned) | n/a | 0 |
| Best: the router (engine 1, rules) | 1 / 5 | 0.200 | 1.1608 | 1.1608 | 0.4422 (0.4422) | 0.4672 (0.4672) | 0.0000 (0.0000) | 0.2514 (0.2514) | 1,473,862 | 13,323,790 | 111,433 | 0.900 | 235 (2) | 2.2 | 948 | 6 (2) | 0 | 3,949 |

### Comparison only: the same router with engine 2 (AI)

Not one of the three required configurations; shown apart so it is not mistaken for Best.

| Configuration | Passed / tasks | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Cost split, total (per passed task): uncached input ($) | cached input ($) | cache writes ($) | output ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per LLM call (s) | Median wall time per task (s) | Switches: step changes (of which model) | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Router with engine 2 (AI), compared only | 0 / 5 | 0.000 | 0.1189 | n/a (none passed) | 0.0625 (n/a) | 0.0358 (n/a) | 0.0000 (n/a) | 0.0207 (n/a) | 216,091 | 709,868 | 23,156 | 0.767 | 65 (15) | 4.3 | 152 | 7 (4) | 0 | 84 |

### Per task

| Task id | A | B | Best | Router with engine 2 (AI), compared only |
|---|---|---|---|---|
| copier-org__copier-2646 | failed | passed | passed | failed (quota-limited) |
| nesquena__hermes-webui-330_interface | failed | failed | failed | failed |
| olofk__fusesoc-776_interface | failed | failed | failed | failed (quota-limited) |
| pyinfra-dev__pyinfra-1679_interface | failed | failed | failed | failed |
| sigma67__ytmusicapi-909_interface | failed | failed | failed | failed (quota-limited) |

### Where Best did worse than A, or no better

- Cost: Best $1.1608 against A $0.9821.
- Median latency per LLM call: Best 2.2 s against A 1.5 s.
- Median wall time per task: Best 948 s against A 933 s.

Notes:

- A: strongest model pinned: no task ended on a provider quota error (not quota-limited)
- B: cheapest model pinned: no task ended on a provider quota error (not quota-limited)
- Best: the router (engine 1, rules): no task ended on a provider quota error (not quota-limited)
- Router with engine 2 (AI), compared only: quota-limited on 3 of 5 task(s) (copier-org__copier-2646, olofk__fusesoc-776_interface, sigma67__ytmusicapi-909_interface): the provider's daily quota (HTTP 429) ended the run, so those tasks say nothing about the router's choices. Counted as not passed; not rerun
- Router with engine 2 (AI), compared only: includes 10 call(s) by the AI engine to its decision model, costing $0.0013 of the total

## Switch-cost estimates against the usage the provider reported (Best)

For each Best call: the cost the router predicted before it (stay estimate if it stayed, switch estimate if it changed step) against the cost of the tokens the provider reported for that same call, both at `models.yaml` list prices. Also in `ESTIMATES.md`.

| Calls compared | Kind | Median predicted ($) | Median actual ($) | Median predicted ÷ actual | Within ±50% | Predicted warm, provider reported no cached tokens |
|---|---|---|---|---|---|---|
| 222 | stay | 0.005593 | 0.003755 | 1.28 | 141 of 222 | 15 |
| 6 | switch | 0.006833 | 0.005412 | 1.17 | 5 of 6 | 4 |

**Why the stay estimate runs high:** the stay estimate prices the prefix with the share this model had cached on *earlier* calls of the task (`cachedShareUsed`). In 181 of 222 stay calls that share was lower than the share the provider actually reported cached on the call itself, so the router over-priced the prefix. The cache was warmer than the router's history said; staying was cheaper than estimated, never dearer, in those calls.

## When a switch pays

Formula from `DESIGN.md` (`src/switch-cost.ts`): extra cost = one cold call on the target − one warm call on the current model; saving per later call = warm current − warm target; the switch pays after extra ÷ saving later calls. Sizes come from Best's held-out calls: new tokens per call = median 3,582, output = median 130; prefixes at three points of Best's prefix sizes. Quality is not in this sum: a cheaper model that fails the task costs the whole task.

| From → to | Prefix (tokens) | Extra cost of the switch ($) | Saving per later call ($) | Pays after |
|---|---|---|---|---|
| strong → middle | 2,778 (smallest twentieth) | 0.000582 | 0.000085 | 7 later calls |
| strong → middle | 25,651 (smallest quarter) | 0.006757 | -0.000601 | never (target is dearer when warm) |
| strong → middle | 43,449 (median) | 0.011563 | -0.001135 | never (target is dearer when warm) |
| strong → middle | 134,463 (largest tenth) | 0.036137 | -0.003866 | never (target is dearer when warm) |
| strong → cheap | 2,778 (smallest twentieth) | -0.001310 | 0.001365 | pays at once |
| strong → cheap | 25,651 (smallest quarter) | -0.001424 | 0.001937 | pays at once |
| strong → cheap | 43,449 (median) | -0.001513 | 0.002382 | pays at once |
| strong → cheap | 134,463 (largest tenth) | -0.001968 | 0.004657 | pays at once |
| middle → cheap | 2,778 (smallest twentieth) | -0.001225 | 0.001280 | pays at once |
| middle → cheap | 25,651 (smallest quarter) | -0.002025 | 0.002538 | pays at once |
| middle → cheap | 43,449 (median) | -0.002648 | 0.003517 | pays at once |
| middle → cheap | 134,463 (largest tenth) | -0.005834 | 0.008523 | pays at once |
| cheap → middle | 2,778 (smallest twentieth) | 0.001947 | -0.001280 | never (target is dearer when warm) |
| cheap → middle | 25,651 (smallest quarter) | 0.008695 | -0.002538 | never (target is dearer when warm) |
| cheap → middle | 43,449 (median) | 0.013945 | -0.003517 | never (target is dearer when warm) |
| cheap → middle | 134,463 (largest tenth) | 0.040794 | -0.008523 | never (target is dearer when warm) |
| middle → strong | 2,778 (smallest twentieth) | 0.000835 | -0.000085 | never (target is dearer when warm) |
| middle → strong | 25,651 (smallest quarter) | 0.006325 | 0.000601 | 11 later calls |
| middle → strong | 43,449 (median) | 0.010596 | 0.001135 | 10 later calls |
| middle → strong | 134,463 (largest tenth) | 0.032439 | 0.003866 | 9 later calls |

Where the saving per later call changes sign (same call sizes): below this prefix the warm target is cheaper per call, above it the warm current model is.

| From → to | Saving per later call turns positive when the prefix is |
|---|---|
| strong → middle | below 5,612 tokens |
| strong → cheap | any size |
| middle → cheap | any size |
| cheap → middle | never |
| middle → strong | above 5,612 tokens |
