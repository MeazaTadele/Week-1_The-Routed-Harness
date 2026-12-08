# Known gaps

Every gap known so far, added the moment it is found. A gap that grading finds and this file does not disclose caps every rubric row at 3.

| Date found | Gap | Effect on the results | Status |
|---|---|---|---|
| 2026-12-07 | No API credits from the program yet; only free tiers available for testing | Free tiers (e.g. OpenRouter free: 50 requests per day without a purchase) cannot run 3 configurations on every held-out task; cost "at the prices paid" would be $0 | Open: asked the program |
| 2026-12-08 | Sim Hours MCP connection and authoring skill not yet shared by the program | The interim world and scenarios can be drafted but not yet loaded or admission-checked | Open: asked the program |
| 2026-12-08 | The sandbox image uses the floating tag `node:24-bookworm-slim`, so Node is not pinned to an exact version (it was v24.23.0 on 8 Dec) | A later rebuild could run a newer Node 24 than the one tested | Open: Meaza to decide whether to pin the image by digest |
| 2026-12-08 | Harbor 0.28.0's stock Pi adapter cannot load our plugin, passes keys for only one model, and installs Pi `@latest` unless a version is given | Until solved, a Harbor run cannot show the plugin loaded or route across providers | Open: see `DECISIONS.md` |
| 2026-12-08 | Pi's cache warming (on by default) can keep a cache warm past the gap since the last real call | A switch-cost estimate based only on "time since last call" may call a warm cache cold; warming requests also cost money | Open: to check whether warming runs in Harbor's `--print` mode |
| 2026-12-08 | Switch-cost estimate simplifies: later calls assumed the same size as the next one; the target model assumed fully cold even if used earlier in the task; output length guessed, the same for both models | Break-even calls may be off; to be checked against reported usage once real runs exist (Switch economics row) | Open: compare estimates with reported usage in Phase 2 |
| 2026-12-08 | Edits are counted per file, not per code region | A long file edited in 3 different places counts as "the same file edited 3 times" and can cause a step up the brief did not mean | Open: proposed, see `DECISIONS.md` |
| 2026-12-08 | A test run is recognised only from the command text (pytest, npm test, …); a project with its own test script name is missed | Fix attempts are not counted on such projects, so that clue never fires there | Open: check on the non-held-out tasks which test commands Pi actually runs |
| 2026-12-08 | "Same error" is a normalised last line of the error output; two different errors with the same last line count as one, and one error printed differently counts as two | The "same error twice" clue can fire too early or too late | Open: check against real traces |
| 2026-12-08 | Files touched through the shell are found by looking for words with a `/`; a path built inside a script, or a bare file name after `cd payments`, is missed | A floor could start later than it should when Pi works through the shell | Open: proposed, see `DECISIONS.md` |
| 2026-12-08 | Engine 1 always reports confidence 1 and no effort | Confidence is not informative for this engine; the policy does not use it yet | Open: engine 2 may give a real confidence |
| 2026-12-08 | No model is chosen for any tier yet, so the switch-cost calculator has no prices in the real plugin | Every step down is refused ("no prices") until `models.yaml` is filled | Open: waiting for the model pool decision |
