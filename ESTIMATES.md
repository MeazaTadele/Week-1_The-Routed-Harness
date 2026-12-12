# Switch-cost estimates against reported usage (Best)

Computed by `scripts/results.py` from the joined decision files (`*.decisions.jsonl`) on 2026-12-12 05:35 UTC, same task ids as `RESULTS.md`. For each call: the cost the router predicted before it (stay estimate if it stayed, switch estimate if it changed step) against the cost of the tokens the provider reported for that call, both at `models.yaml` list prices. The last column counts calls the router thought warm where the provider reported no cached tokens (a cache the model did not actually keep).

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
