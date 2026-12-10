# Practice results (not held out)

Computed by `scripts/results.py` from `observations/practice-runs/runs` and `traces` on 2026-12-10 08:39 UTC. Task ids: the ids given on the command line (NOT held out) (1 ids). Every number below comes from those files; none was typed by hand.

Cost is at list prices from `models.yaml` (we pay $0 on free tiers). Pass = the task's own tests pass in Harbor's verifier. Tokens and latency come from the usage the provider reported, recorded per call in the trace (the router in Best; the pacer's recorder in A and B). Best's figures include its helpers.

| Configuration | Tasks run | Passed | Pass rate | Cost at list prices ($) | Cost per passed task ($) | Uncached input tokens | Cached input tokens | Output tokens | Cache hit rate | Model calls (failed) | Median latency per call (s) | Median agent wall time per task (s) | Step changes | Helpers started | Pacer waits (s) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A: strongest model pinned | 0 | 0 | n/a | 0.0000 | n/a | 0 | 0 | 0 | n/a | 0 (0) | n/a | n/a | n/a | n/a | 0 |
| B: cheapest model pinned | 0 | 0 | n/a | 0.0000 | n/a | 0 | 0 | 0 | n/a | 0 (0) | n/a | n/a | n/a | n/a | 0 |
| Best: the router | 1 | 0 | 0.000 | 0.1390 | n/a | 200,772 | 706,621 | 23,041 | 0.779 | 41 (5) | 4.2 | 364 | 0 | 0 | 258 |

Notes:

- A: strongest model pinned: no run for 1 task(s): matthewwithanm__python-markdownify-200
- B: cheapest model pinned: no run for 1 task(s): matthewwithanm__python-markdownify-200
