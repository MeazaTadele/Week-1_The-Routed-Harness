# Model-choice test on real SWE-rebench tasks (8 Dec, evening)

Asked by Meaza before choosing the model pool. Stock Pi 1.8.0 (no plugin) through Harbor 0.28.0, Pi's default effort, NVIDIA free API, run in the Claude cloud session (`dev/harbor-test/run.sh`, setup and problems in `DECISIONS.md`). Tuning tasks only, not held-out runs; if any of the three ids appears in `HELDOUT.md`, these runs must be disclosed and not used.

Tasks: `matthewwithanm__python-markdownify-200` (official fix 7 lines), `marshmallow-code__marshmallow-2800` (12 lines), `tobymao__sqlglot-6174` (33 lines). Harbor's oracle (the official fix) passed marshmallow-2800 in this setup, so that task works.

Every number below is written by `dev/harbor-test/summarize.py` from the committed run files in `dev/harbor-test/jobs/` (pass/fail from the repository's tests; tokens as the provider reported them to Pi; cost at OpenRouter list prices, not money paid). One run per model and task, so a single pass or fail is weak evidence.

| Model | Task | Passed | Stopped early | LLM calls | Error calls | Cache hit rate | Cost at list prices ($) | Agent seconds |
|---|---|---|---|---|---|---|---|---|
| moonshotai/kimi-k3.1-pro | marshmallow-code__marshmallow-2800 | no |  | 19 | 12 | 0.365 | 0.0316 | 416 |
| moonshotai/kimi-k3.1-pro | matthewwithanm__python-markdownify-200 | no |  | 17 | 12 | 0.0 | 0.0122 | 366 |
| moonshotai/kimi-k3.1-pro | tobymao__sqlglot-6174 | no |  | 16 | 12 | 0.0 | 0.0053 | 297 |
| nvidia/nemotron-3-ultra-550b-a55b | marshmallow-code__marshmallow-2800 | no |  | 67 | 0 | 0.936 | 0.4035 | 841 |
| nvidia/nemotron-3-ultra-550b-a55b | matthewwithanm__python-markdownify-200 | no |  | 60 | 0 | 0.912 | 0.2431 | 577 |
| nvidia/nemotron-3-ultra-550b-a55b | tobymao__sqlglot-6174 | no result | CancelledError | 72 | 0 | 0.939 | 0.4025 | 617 |
| nvidia/nemotron-3.5-lightning-30b-a3b | matthewwithanm__python-markdownify-200 | yes |  | 158 | 2 | 0.968 | 0.0685 | 398 |
| nvidia/nemotron-3.5-lightning-30b-a3b | marshmallow-code__marshmallow-2800 | no |  | 32 | 0 | 0.868 | 0.0043 | 103 |
| nvidia/nemotron-3.5-lightning-30b-a3b | tobymao__sqlglot-6174 | no |  | 63 | 1 | 0.921 | 0.0119 | 179 |
| nvidia/nemotron-3.5-super-vl-120b-a12b | marshmallow-code__marshmallow-2800 | no |  | 56 | 0 | 0.877 | 0.0255 | 244 |
| nvidia/nemotron-3.5-super-vl-120b-a12b | matthewwithanm__python-markdownify-200 | no |  | 34 | 0 | 0.821 | 0.0154 | 152 |
| nvidia/nemotron-3.5-super-vl-120b-a12b | tobymao__sqlglot-6174 | no |  | 95 | 0 | 0.917 | 0.0566 | 453 |

Notes:
- The Ultra run on sqlglot-6174 was stopped by hand at Meaza's request (`CancelledError`), so it has no result.
- Kimi K3.1 Pro's runs ended early: most of its calls failed with NVIDIA's 429 "Too Many Requests" or 503 "queue max_wait_ms limit reached", and Pi stopped after its retries ran out. They measure NVIDIA's free capacity for Kimi, not Kimi's coding.
- The first Lightning run on markdownify-200 was the setup check; it ran alone, the others ran with up to four models side by side.
