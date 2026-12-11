# Results

Computed by `scripts/results.py` from `./runs` and `traces` on 2026-12-11 14:28 UTC. Task ids: HELDOUT.md (5 ids). Every number below comes from those files; none was typed by hand.

Cost is at list prices from `models.yaml` (we pay $0 on free tiers). Pass = the task's own tests pass in Harbor's verifier. Tokens and latency come from the usage the provider reported, recorded per call in the trace (the router in Best; the pacer's recorder in A and B). Best's figures include its helpers.

| Configuration | Tasks run | Passed | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per call (s) | Median agent wall time per task (s) | Step changes | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A: strongest model pinned | 5 | 0 | 0.000 | 0.9821 | n/a | 1,420,192 | 9,606,486 | 107,129 | 0.871 | 238 (27) | 1.5 | 933 | n/a | n/a | 3,645 |
| B: cheapest model pinned | 5 | 1 | 0.200 | 0.1498 | 0.1498 | 1,107,143 | 21,878,208 | 126,900 | 0.952 | 403 (1) | 2.1 | 247 | n/a | n/a | 0 |
| Best: the router (engine 1, rules) | 5 | 0 | 0.000 | 0.8653 | n/a | 1,529,227 | 6,935,809 | 79,396 | 0.819 | 204 (37) | 9.6 | 729 | 4 | 0 | 2,530 |
| Router with engine 2 (AI), compared only | 5 | 0 | 0.000 | 0.1189 | n/a | 216,091 | 709,868 | 23,156 | 0.767 | 65 (15) | 4.3 | 152 | 7 | 0 | 84 |

Notes:

- Router with engine 2 (AI), compared only: includes 10 call(s) by the AI engine to its decision model, costing $0.0013 of the total
