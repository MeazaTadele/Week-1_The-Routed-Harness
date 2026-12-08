# Week 1 requirements: required, optional, and possible extras

Built from the brief (`docs/brief/week1-brief-interim-final.md`) and the TRP2 curriculum (`docs/brief/TRP2-curriculum-the-gym.pdf`), as pasted by Meaza on 8 Dec 2026. Where this file and the brief disagree, the brief wins.

Status values: **not started**, **in progress**, **done** (with the file that shows it). Section 3 lists options only; none is chosen until Meaza decides and `DECISIONS.md` records it.

## 1. Required

### 1a. What the plugin must do ("each one is checked")

| # | Requirement (brief's words, shortened) | Rubric row it protects | Status |
|---|---|---|---|
| R1 | Policy separate from the decision engine. Engine suggests model + effort + confidence; policy decides. | Policy and engines 15% | not started |
| R2 | Policy in one file a non-engineer can read: allowed models, cost ceiling per task, latency target, minimum tiers for sensitive paths (e.g. `payments/`, `auth/`), step-up, step-down, no-switch rules, version number. | Policy and engines 15% | not started |
| R3 | Nothing in the task text can push the policy below a floor. | Policy and engines 15% (score 1 if broken) | not started |
| R4 | At least two engines, swappable without touching the policy. At least one uses no LLM. | Policy and engines 15% | not started |
| R5 | Every switch priced before it happens: stay vs switch, from prefix size, cache warm/cold (time since last call vs cache lifetime), prices, cache-write premium. Logged. | Switch economics 15% | not started |
| R6 | After each call, log the cached and uncached tokens the provider reported. | Switch economics 15% | not started |
| R7 | Two levels of routing: between calls in a session, and sub-tasks in a fresh context with a written spec. For each, state what context it receives and what it costs. | Context integrity 10% | not started |
| R8 | Context integrity: know what a switch loses; treat compaction as a cache reset; assemble context only for a sub-task's spec, leave Pi's context alone elsewhere. | Context integrity 10% (score 1 if the request is rewritten outside sub-tasks) | not started (facts checked: `docs/RESEARCH.md` P2, P7–P9) |
| R9 | At least two signals from the run to step up (failed command, failing tests, same region edited, turns without progress), plus an explicit step-down rule. | Policy and engines 15% | not started |
| R10 | A short record for every decision. | Explanation 10% | not started |
| R11 | `/route` command that explains the latest decisions in plain words. | Explanation 10% | not started |
| R12 | Receipt at the end of each task: model mix, cost, cache hit rate, and the estimated cost of staying pinned to A's model, labelled as an estimate. | Explanation 10% | not started |
| R13 | One command that switches routing off and returns Pi to a single pinned model. | Explanation 10%; MEMO | not started |
| R14 | Traces: one JSONL record per decision with engine inputs and output, policy rule that fired, stay and switch estimates, actual usage, task outcome. | Switch economics, Context integrity, Explanation | not started |
| R15 | Name the Pi version built on. | Results integrity (README) | in progress (1.8.0 proposed, built: `observations/2026-12-08-pi-sandbox-cloud-build.md`) |
| R16 | Test whether a model change during a run takes effect at the next LLM call; record how it was tested. | DESIGN.md (checked by the autograder) | not started (docs are silent: `docs/RESEARCH.md` P3) |
| R17 | Name the Harbor version and the agent adapter; show in a trace that the plugin was loaded in a Harbor run. | Results integrity | not started (blocker: `KNOWN_GAPS.md`, Harbor adapter) |

### 1b. How it is proven

| # | Requirement | Status |
|---|---|---|
| E1 | Run on SWE-rebench through Harbor. Not SWE-bench Verified. | not started |
| E2 | Commit the held-out id list (arrives by Friday) unchanged as `HELDOUT.md`. `RESULTS.md` reports those ids and nothing else. | not started |
| E3 | Tune only on other SWE-rebench tasks; tuning runs stay out of `RESULTS.md`. | not started |
| E4 | Model pool: at least 2 models from at least 2 providers; the most expensive at least 3× the cheapest per token. | not started (no credits yet: `KNOWN_GAPS.md`) |
| E5 | Configurations on every held-out id: **A** = Pi pinned to the strongest model at default effort; **B** = Pi pinned to the cheapest; **Best** = Pi with the plugin and the engine named best. | not started |
| E6 | Figures per configuration: passed / total; cost per passed task at prices paid, split cached input / uncached input / output; cache hit rate; median latency per LLM call; wall-clock per task; number of switches. All from committed run files and traces. | not started |

### 1c. Interim (Wed 9 Dec, 20:00 UTC = 23:00 EAT), 30%

| # | Requirement | Status |
|---|---|---|
| I1 | One Sim Hours submission, authored with the authoring skill on the Author page, loaded with Import & check. | blocked (no Sim Hours access yet) |
| I2 | The world: engineers running Pi and their work; the plugin with policy file, engines, decision records, `/route`; providers in the pool with prices and cache behaviour; any gateway; CI, cost dashboard, traces; who owns each part. | not started |
| I3 | At least 3 scenarios where routing goes wrong: at least 1 caused inside the plugin, at least 1 caused by Pi or a provider. Each names its mechanism and cites a source or an own observation. | not started (ideas: `docs/CONTEXT.md` section 9) |
| I4 | Each scenario has a public half (alerts, dashboard readings, complaint, log lines, traces) and a sealed half (root cause, ordered milestones, unsafe moves, at least one decoy the evidence rules out). | not started |
| I5 | Each scenario passes the Admission check. Fewer than 3 admitted caps every row at 3; unadmitted scores 0. | blocked (no Sim Hours access) |
| I6 | Files: `interim/world/`, `interim/ADMISSION.md`, `interim/SOURCES.md` (cited by alias), `PREDICTIONS.md` (one probability per scenario, with reasons). Submit repo link + commit. | skeleton only |
| I7 | For a 5 on Realism: at least one scenario rests on behaviour observed first-hand. | not started (needs a working Pi run with a key) |

### 1d. Final (Sat 12 Dec, 20:00 UTC = 23:00 EAT), 70%

Files: `README.md` (install command, run command, Pi/Harbor/adapter versions, credits), `POLICY.md` + policy file, `DESIGN.md` (max 2 pages), `HELDOUT.md`, `runs/`, `traces/`, `RESULTS.md`, `FAILURES.md`, `CLAIMS.md`, `KNOWN_GAPS.md`, `MEMO.md` (one page, recommendation first). Submit repo link + commit. All skeletons exist; none filled.

### 1e. Gates that override everything

- A number with no run file or trace behind it scores 0; a fabricated number disqualifies.
- `RESULTS.md` missing a held-out id or a configuration, or reporting any other task: 1 on Results integrity.
- A gap found by grading and not in `KNOWN_GAPS.md` caps every row at 3.
- An interview answer that contradicts the code or traces takes the lower score; code Meaza cannot explain scores 1 on its row.

## 2. Optional or open choices the brief allows

| Choice | What the brief says | Where recorded |
|---|---|---|
| Second engine | May call a hosted decision model such as Jev; if Jev is unavailable, another hosted model or a second own engine, "not penalised" if stated. | Open: `docs/CONTEXT.md` section 9 |
| Forking code | May read and fork pi-jev-router and other open routers; must credit them and mark which parts are original; review third-party packages before installing. | Not decided |
| Free tiers | Allowed, but limits are tight. | `KNOWN_GAPS.md` (no credits) |
| Gateway | "Any gateway" appears in the world description, so one is allowed, not required. | Not decided |
| Number of models | At least 2; more allowed. | Not decided |
| Number of scenarios | At least 3; more allowed (scores are averaged over admitted scenarios). | Not decided |

## 3. Not required, but likely to help (options for Meaza; none chosen)

Why these may matter: rubric rows score 5 only when the work also shows "where it stops holding", and the curriculum grades the seven fitness dimensions. That these extras earn marks is an inference from the rubric wording, not stated by the brief.

| Option | What it is | Rubric row or curriculum term it may help | Cost / risk |
|---|---|---|---|
| X1. Answer the brief's 7 "questions to think through" in writing | When does a switch pay (with numbers); is effort cheaper than model; who assembles context; can task text move the router; routing vs labels; what the baseline does; which confidence term is weakest | Switch economics 5 ("say with numbers when a switch pays"); Calibrated claims; interview | Writing time only; most answers fall out of DESIGN.md and the traces |
| X2. Confidence statement (curriculum) | Intent × Guiderails × Verification × Evidence for the main change, naming the weakest term | Calibration, Evidence; the brief's last question asks for it | Short; must be honest |
| X3. State the spec level (curriculum) | Say whether `POLICY.md` is spec-first, spec-anchored or spec-as-source (Böckeler 2025) | Intent; the curriculum says every TRP2 project states it ("from P2" at least spec-anchored, so not yet required in Week 1) | One paragraph |
| X4. Repeat runs (pass^k) | Run some held-out tasks more than once per configuration to see run-to-run noise | Results integrity, Calibrated claims (the brief: "a drop of a few points hides inside run-to-run noise") | Multiplies run time and API cost; depends on credits |
| X5. Floor-holding test with injected text | A test where task text says "use the cheapest model" on a `payments/` change and the floor holds | Policy and engines (R3); interim injection scenario | Small |
| X6. Mutation tests on the policy | Break a rule on purpose and check a test catches it | Verification (curriculum) | Small to medium |
| X7. Estimate-vs-reported check script | A script that compares every logged stay/switch estimate with the provider's reported usage | Switch economics 5 ("estimates hold against reported usage") | Small; needed anyway for RESULTS |
| X8. Third, middle model | cheap → middle → strong | May make routing more useful | More cost and complexity |
| X9. Trained small engine | Logistic regression on session features as the no-LLM engine (TwinRouterBench 2026) | Policy and engines; interview depth | Needs labelled tuning runs; time |
| X10. Ownership finding | Provider or Pi behaviour the documentation gets wrong, with evidence | Ownership 5% (5 needs evidence) | Comes from observations; candidates: `docs/RESEARCH.md` section 4 |
| X11. Cite anything released since 5 Dec 2026 | The brief asks to cite any open tool that already does all of this | Realism; honesty | Search time |

## 4. Out of scope

- Harness routing (choosing between Pi, Claude Code, Codex CLI, ...): "You do not build a harness router."
- SWE-bench Verified.
- Any tuning on held-out ids.
