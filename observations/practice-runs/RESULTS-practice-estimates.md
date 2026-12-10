# Switch-cost estimates against reported usage (Best)

Computed by `scripts/results.py` from the joined decision files (`*.decisions.jsonl`) on 2026-12-10 08:41 UTC, same task ids as `RESULTS-practice.md`. For each call: the cost the router predicted before it (stay estimate if it stayed, switch estimate if it changed step) against the cost of the tokens the provider reported for that call, both at `models.yaml` list prices. The last column counts calls the router thought warm where the provider reported no cached tokens (a cache the model did not actually keep).

| Calls compared | Kind | Median predicted ($) | Median actual ($) | Median predicted ÷ actual | Within ±50% | Predicted warm, provider reported no cached tokens |
|---|---|---|---|---|---|---|
| 35 | stay | 0.002033 | 0.002397 | 0.58 | 21 of 35 | 7 |
| 0 | switch | n/a | n/a | n/a | n/a | n/a |
