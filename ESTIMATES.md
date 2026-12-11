# Switch-cost estimates against reported usage (Best)

Computed by `scripts/results.py` from the joined decision files (`*.decisions.jsonl`) on 2026-12-11 14:12 UTC, same task ids as `RESULTS.md`. For each call: the cost the router predicted before it (stay estimate if it stayed, switch estimate if it changed step) against the cost of the tokens the provider reported for that call, both at `models.yaml` list prices. The last column counts calls the router thought warm where the provider reported no cached tokens (a cache the model did not actually keep).

| Calls compared | Kind | Median predicted ($) | Median actual ($) | Median predicted ÷ actual | Within ±50% | Predicted warm, provider reported no cached tokens |
|---|---|---|---|---|---|---|
| 158 | stay | 0.006087 | 0.003507 | 1.76 | 56 of 158 | 24 |
| 4 | switch | 0.007713 | 0.007269 | 1.03 | 4 of 4 | 4 |
