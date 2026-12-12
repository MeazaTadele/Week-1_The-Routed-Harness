# Results

Computed by `scripts/results.py` from `./runs` and `traces` on 2026-12-12 05:35 UTC. Task ids: HELDOUT.md (5 ids). Every number below comes from those files; none was typed by hand.

Cost is at list prices from `models.yaml` (we pay $0 on free tiers). Pass = the task's own tests pass in Harbor's verifier. Tokens and latency come from the usage the provider reported, recorded per call in the trace (the router in Best; the pacer's recorder in A and B). Best's figures include its helpers. The cost split shows each configuration's total cost by kind of token. Latency caveat: in these held-out runs the router (Best and the AI-engine row) timed each call from its routing decision, so its latency includes pacer waits and Pi's retry back-offs; A and B time from the moment the request is sent. Best's median latency is therefore not comparable with A's and B's. The code was fixed on 11 Dec after the runs (KNOWN_GAPS.md); the runs were not repeated.

| Configuration | Passed / tasks | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Cost split: uncached input ($) | cached input ($) | cache writes ($) | output ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per LLM call (s) | Median wall time per task (s) | Switches: step changes (of which model) | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A: strongest model pinned | 0 / 5 | 0.000 | 0.9821 | n/a (none passed) | 0.4261 | 0.2882 | 0.0000 | 0.2678 | 1,420,192 | 9,606,486 | 107,129 | 0.871 | 238 (27) | 1.5 | 933 | 0 (pinned) | n/a | 3,645 |
| B: cheapest model pinned | 1 / 5 | 0.200 | 0.1498 | 0.1498 | 0.0277 | 0.1094 | 0.0000 | 0.0127 | 1,107,143 | 21,878,208 | 126,900 | 0.952 | 403 (1) | 2.1 | 247 | 0 (pinned) | n/a | 0 |
| Best: the router (engine 1, rules) | 0 / 5 | 0.000 | 0.8653 | n/a (none passed) | 0.4588 | 0.2081 | 0.0000 | 0.1985 | 1,529,227 | 6,935,809 | 79,396 | 0.819 | 204 (37) | 9.6 | 729 | 4 (0) | 0 | 2,530 |

### Comparison only: the same router with engine 2 (AI)

Not one of the three required configurations; shown apart so it is not mistaken for Best.

| Configuration | Passed / tasks | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Cost split: uncached input ($) | cached input ($) | cache writes ($) | output ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per LLM call (s) | Median wall time per task (s) | Switches: step changes (of which model) | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Router with engine 2 (AI), compared only | 0 / 5 | 0.000 | 0.1189 | n/a (none passed) | 0.0625 | 0.0358 | 0.0000 | 0.0207 | 216,091 | 709,868 | 23,156 | 0.767 | 65 (15) | 4.3 | 152 | 7 (4) | 0 | 84 |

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
