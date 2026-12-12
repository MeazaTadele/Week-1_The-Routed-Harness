# Results

Computed by `scripts/results.py` from `./runs` and `traces` on 2026-12-12 06:14 UTC. Task ids: HELDOUT.md (5 ids). Every number below comes from those files; none was typed by hand.

Cost is at list prices from `models.yaml` (we pay $0 on free tiers). Pass = the task's own tests pass in Harbor's verifier. Tokens and latency come from the usage the provider reported, recorded per call in the trace (the router in Best; the pacer's recorder in A and B). Best's figures include its helpers. The cost split shows each configuration's total cost by kind of token, and in brackets the same divided by the tasks passed. Latency caveat: in these held-out runs the router (Best and the AI-engine row) timed each call from its routing decision, so its latency includes pacer waits and Pi's retry back-offs; A and B time from the moment the request is sent. Best's median latency is therefore not comparable with A's and B's. The code was fixed on 11 Dec after the runs (KNOWN_GAPS.md); the runs were not repeated.

| Configuration | Passed / tasks | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Cost split, total (per passed task): uncached input ($) | cached input ($) | cache writes ($) | output ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per LLM call (s) | Median wall time per task (s) | Switches: step changes (of which model) | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A: strongest model pinned | 0 / 5 | 0.000 | 0.9821 | n/a (none passed) | 0.4261 (n/a) | 0.2882 (n/a) | 0.0000 (n/a) | 0.2678 (n/a) | 1,420,192 | 9,606,486 | 107,129 | 0.871 | 238 (27) | 1.5 | 933 | 0 (pinned) | n/a | 3,645 |
| B: cheapest model pinned | 1 / 5 | 0.200 | 0.1498 | 0.1498 | 0.0277 (0.0277) | 0.1094 (0.1094) | 0.0000 (0.0000) | 0.0127 (0.0127) | 1,107,143 | 21,878,208 | 126,900 | 0.952 | 403 (1) | 2.1 | 247 | 0 (pinned) | n/a | 0 |
| Best: the router (engine 1, rules) | 0 / 5 | 0.000 | 0.8653 | n/a (none passed) | 0.4588 (n/a) | 0.2081 (n/a) | 0.0000 (n/a) | 0.1985 (n/a) | 1,529,227 | 6,935,809 | 79,396 | 0.819 | 204 (37) | 9.6 | 729 | 4 (0) | 0 | 2,530 |

### Comparison only: the same router with engine 2 (AI)

Not one of the three required configurations; shown apart so it is not mistaken for Best.

| Configuration | Passed / tasks | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Cost split, total (per passed task): uncached input ($) | cached input ($) | cache writes ($) | output ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per LLM call (s) | Median wall time per task (s) | Switches: step changes (of which model) | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Router with engine 2 (AI), compared only | 0 / 5 | 0.000 | 0.1189 | n/a (none passed) | 0.0625 (n/a) | 0.0358 (n/a) | 0.0000 (n/a) | 0.0207 (n/a) | 216,091 | 709,868 | 23,156 | 0.767 | 65 (15) | 4.3 | 152 | 7 (4) | 0 | 84 |

### Per task

| Task id | A | B | Best | Router with engine 2 (AI), compared only |
|---|---|---|---|---|
| copier-org__copier-2646 | failed | passed | failed | failed (quota-limited) |
| nesquena__hermes-webui-330_interface | failed | failed | failed | failed |
| olofk__fusesoc-776_interface | failed | failed | failed | failed (quota-limited) |
| pyinfra-dev__pyinfra-1679_interface | failed | failed | failed | failed |
| sigma67__ytmusicapi-909_interface | failed | failed | failed | failed (quota-limited) |

### Where Best did worse than A, or no better

- Pass rate: no better than A (both 0.000).
- Cache hit rate: Best 0.819 against A 0.871.
- Median latency per LLM call: Best 9.6 s against A 1.5 s.
- Share of failed calls: Best 0.181 against A 0.113.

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
| 158 | stay | 0.006087 | 0.003507 | 1.76 | 56 of 158 | 24 |
| 4 | switch | 0.007713 | 0.007269 | 1.03 | 4 of 4 | 4 |

**Why the stay estimate runs high:** the stay estimate prices the prefix with the share this model had cached on *earlier* calls of the task (`cachedShareUsed`). In 129 of 158 stay calls that share was lower than the share the provider actually reported cached on the call itself, so the router over-priced the prefix. The cache was warmer than the router's history said; staying was cheaper than estimated, never dearer, in those calls.

## When a switch pays

Formula from `DESIGN.md` (`src/switch-cost.ts`): extra cost = one cold call on the target − one warm call on the current model; saving per later call = warm current − warm target; the switch pays after extra ÷ saving later calls. Sizes come from Best's held-out calls: new tokens per call = median 3,584, output = median 125; prefixes at three points of Best's prefix sizes. Quality is not in this sum: a cheaper model that fails the task costs the whole task.

| From → to | Prefix (tokens) | Extra cost of the switch ($) | Saving per later call ($) | Pays after |
|---|---|---|---|---|
| strong → middle | 2,741 (smallest twentieth) | 0.000578 | 0.000080 | 8 later calls |
| strong → middle | 15,622 (smallest quarter) | 0.004055 | -0.000306 | never (target is dearer when warm) |
| strong → middle | 46,643 (median) | 0.012431 | -0.001237 | never (target is dearer when warm) |
| strong → middle | 109,897 (largest tenth) | 0.029510 | -0.003134 | never (target is dearer when warm) |
| strong → cheap | 2,741 (smallest twentieth) | -0.001299 | 0.001354 | pays at once |
| strong → cheap | 15,622 (smallest quarter) | -0.001364 | 0.001676 | pays at once |
| strong → cheap | 46,643 (median) | -0.001519 | 0.002452 | pays at once |
| strong → cheap | 109,897 (largest tenth) | -0.001835 | 0.004033 | pays at once |
| middle → cheap | 2,741 (smallest twentieth) | -0.001219 | 0.001274 | pays at once |
| middle → cheap | 15,622 (smallest quarter) | -0.001670 | 0.001982 | pays at once |
| middle → cheap | 46,643 (median) | -0.002756 | 0.003688 | pays at once |
| middle → cheap | 109,897 (largest tenth) | -0.004969 | 0.007167 | pays at once |
| cheap → middle | 2,741 (smallest twentieth) | 0.001932 | -0.001274 | never (target is dearer when warm) |
| cheap → middle | 15,622 (smallest quarter) | 0.005732 | -0.001982 | never (target is dearer when warm) |
| cheap → middle | 46,643 (median) | 0.014883 | -0.003688 | never (target is dearer when warm) |
| cheap → middle | 109,897 (largest tenth) | 0.033543 | -0.007167 | never (target is dearer when warm) |
| middle → strong | 2,741 (smallest twentieth) | 0.000820 | -0.000080 | never (target is dearer when warm) |
| middle → strong | 15,622 (smallest quarter) | 0.003912 | 0.000306 | 13 later calls |
| middle → strong | 46,643 (median) | 0.011357 | 0.001237 | 10 later calls |
| middle → strong | 109,897 (largest tenth) | 0.026538 | 0.003134 | 9 later calls |

Where the saving per later call changes sign (same call sizes): below this prefix the warm target is cheaper per call, above it the warm current model is.

| From → to | Saving per later call turns positive when the prefix is |
|---|---|
| strong → middle | below 5,417 tokens |
| strong → cheap | any size |
| middle → cheap | any size |
| cheap → middle | never |
| middle → strong | above 5,417 tokens |
