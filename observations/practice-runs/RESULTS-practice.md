# Practice results (not held out)

Computed by `scripts/results.py` from `observations/practice-runs/runs` and `traces` on 2026-12-10 11:13 UTC. Task ids: the ids given on the command line (NOT held out) (1 ids). Every number below comes from those files; none was typed by hand.

Cost is at list prices from `models.yaml` (we pay $0 on free tiers). Pass = the task's own tests pass in Harbor's verifier. Tokens and latency come from the usage the provider reported, recorded per call in the trace (the router in Best; the pacer's recorder in A and B). Best's figures include its helpers.

| Configuration | Tasks run | Passed | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per call (s) | Median agent wall time per task (s) | Step changes | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A: strongest model pinned | 1 | 0 | 0.000 | 0.2077 | n/a | 310,260 | 1,272,215 | 30,581 | 0.804 | 57 (9) | 1.4 | 723 | n/a | n/a | 556 |
| B: cheapest model pinned | 1 | 0 | 0.000 | 0.0187 | n/a | 124,054 | 2,509,056 | 30,690 | 0.953 | 99 (0) | 1.8 | 296 | n/a | n/a | 1 |
| Best: the router | 1 | 0 | 0.000 | 0.1428 | n/a | 169,154 | 1,189,125 | 17,828 | 0.875 | 57 (0) | 5.0 | 583 | 8 | 0 | 40 |

Notes:

- Best: the router: 1 extra trial(s) ignored (the most recent trial per task is used)
