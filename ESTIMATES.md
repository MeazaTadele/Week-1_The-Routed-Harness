# Switch-cost estimates against reported usage (Best)

Computed by `scripts/results.py` from the joined decision files (`*.decisions.jsonl`) on 2026-12-12 13:21 UTC, same task ids as `RESULTS.md`. For each call: the cost the router predicted before it (stay estimate if it stayed, switch estimate if it changed step) against the cost of the tokens the provider reported for that call, both at `models.yaml` list prices. The last column counts calls the router thought warm where the provider reported no cached tokens (a cache the model did not actually keep).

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
