# Switch-cost estimates against reported usage (Best)

Computed by `scripts/results.py` from the joined decision files (`*.decisions.jsonl`) on 2026-12-11 10:59 UTC, same task ids as `RESULTS-practice.md`. For each call: the cost the router predicted before it (stay estimate if it stayed, switch estimate if it changed step) against the cost of the tokens the provider reported for that call, both at `models.yaml` list prices. The last column counts calls the router thought warm where the provider reported no cached tokens (a cache the model did not actually keep).

| Calls compared | Kind | Median predicted ($) | Median actual ($) | Median predicted ÷ actual | Within ±50% | Predicted warm, provider reported no cached tokens |
|---|---|---|---|---|---|---|
| 48 | stay | 0.002500 | 0.002290 | 1.05 | 42 of 48 | 5 |
| 8 | switch | 0.003096 | 0.002489 | 1.13 | 7 of 8 | 1 |
