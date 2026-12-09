# Project context (handoff from the planning chat, 8 Dec 2026)

Read this together with `CLAUDE.md` (rules) and `docs/brief/` (the original brief, interim and final rubrics, the TRP2 curriculum, and the Lumen challenge rubric). This file is a summary; where it and the brief disagree, the brief wins.

Also: `docs/REQUIREMENTS.md` (every requirement with its status, the optional choices, and possible extras), `docs/RESEARCH.md` (facts checked in the Pi and Harbor packages, with sources), `docs/research/engine-rules-research.md` (research on start tier, step-up signals and step-down rules, 8 Dec), and `docs/brief/references-with-links.md` (the brief's and curriculum's reference lists with their links).

## 1. The challenge in plain English

Copperline (fictional payments company, 220 engineers) runs the Pi coding agent on one expensive frontier model for everything. Their agent bill doubled. The VP wants a router that picks a cheaper model when work is easy and a stronger one when it is hard, that engineers can read and switch off, that explains itself, and that proves on real tasks what it saves and what it costs in failed tasks. If routing does not pay, they want that honest answer.

We build a model router inside Pi (a Pi plugin), not a harness router.

Analogy used in planning: Pi is a worker who asks an expert many times per task. The router is a receptionist deciding, before each question, which expert to ask. Switching experts costs extra because the new one must re-read the whole conversation at full price (the warm prompt cache is lost). Some work (`payments/`, `auth/`) must always go to the strong expert.

## 2. Deadlines and weights

| Submission | Due | Weight | What |
|---|---|---|---|
| Interim | Wed 9 Dec 2026, 20:00 UTC (23:00 EAT) | 30% | One Sim Hours submission: a world of Copperline's agent platform + at least 3 scenarios where routing goes wrong (at least 1 caused by the plugin, at least 1 by Pi or a provider), public + sealed halves, PREDICTIONS.md |
| Final | Sat 12 Dec 2026, 20:00 UTC (23:00 EAT) | 70% | The plugin repo with A, B and Best on the shared held-out tasks |

Both are followed by an interview with Parrot (the tenx interviewer). Interview answers are checked against code, traces and results; a contradiction takes the lower score, and code Meaza cannot explain scores 1 on its row.

## 3. What gets graded (key points; full rubrics in `docs/brief/`)

**Interim:** Realism 35% (every mechanism cited and correct; owners, dashboards, traces in the world; at least one scenario based on behaviour observed first-hand), Sealed half 25% (root cause reachable only through the milestones; decoy needs evidence to clear; baseline agent tempted by the unsafe move), Predictions 15% (probabilities based on named plugin features, with real spread), Interview 25% (also say where the world simplifies reality and what the scenarios mean for the router). Admission is a gate: unadmitted scenarios score 0; fewer than 3 admitted caps every row at 3.

**Final:** Switch economics 15%, Policy and engines 15%, Context integrity 10%, Results integrity 20%, Failure prediction 10% (Brier score of PREDICTIONS.md vs FAILURES.md), Calibrated claims 15%, Explanation 10% (Parrot draws 5 decision records: which model ran, why, cost of staying), Ownership 5% (a finding nobody asked for, with evidence). Gates: a number with no run file or trace scores 0; a fabricated number disqualifies; a missing held-out id or configuration scores 1 on Results integrity; an undisclosed gap caps every row at 3.

**Pattern across rubrics:** "3" = the work exists and can be explained; "5" = it is also clear where it stops holding.

## 4. Lessons from the previous challenge (Lumen x Ivy, scored 81/100)

Each rubric section is all-or-nothing per level: one missing item drops it from full marks to about 60%. Points were lost for: describing symptoms instead of causes; no case-level evidence in the document itself; a scoring criterion that double-counted another; a recommendation not tied to business priorities; a spec that left decisions to the builder and had no time window on its success metric; and an email that stated an inference (what the 31% counted) as a known fact. Apply these here: causes not symptoms, evidence in the document, every number with a denominator, known / inferred / unknown kept separate.

## 5. How Meaza wants to work (the TRP2 "Gym")

The agent does the plausible 80%; Meaza is graded on the last 20%: verification, calibration, comprehension, contact with the world, autonomy judgement, evidence, adaptation. A weak skill is not offset by a strong one.

Habits to support while working:
- Generate, then question it, then Meaza explains it back without AI, then test with checks the AI did not write.
- Keep `DECISIONS.md`, `KNOWN_GAPS.md`, `observations/`, `CLAIMS.md` and `FRONTIER_LOG.md` up to date as work happens, not at the end.
- Lay out options; Meaza decides. State uncertainty plainly. Explain in simple English.
- Reminder before any submission: go through the rubric item by item; name any submitted files like `Name_Date_Task1.pdf`.

Planning docs (claude.ai): TRP2 Playbook https://claude.ai/artifact/CALrJwPy3rgjynusbch7jk and Week 1 Plan https://claude.ai/artifact/MkoYTKk4GhftUBLyZd97Jq

## 6. Environment and setup state (as of 8 Dec)

- Everything runs in WSL 2 Ubuntu.
- WSL networking uses `networkingMode=consomme` because the Windows Host Network Service will not start (see `observations/2026-12-07-wsl-networking.md`). Do not change `.wslconfig` without reason.
- Docker Desktop was reinstalled after an interrupted update and works; WSL integration for Ubuntu is on. Do not update Docker, WSL, Pi, Harbor or Node this week.
- git 2.43, Python 3.12.3; Node.js (via nvm), uv and Harbor were installed on 8 Dec. TODO: record exact Node and Harbor versions (`node --version`, `harbor --version`). Newest Harbor on PyPI on 8 Dec was 0.28.0.
- Pi: 1.8.0, decided by Meaza on 8 Dec (npm `latest` on 8 Dec; needs Node 22.19+). Pi runs only in the container `dev/pi-sandbox.sh` (from Pi's own `docs/containerization.md`). The image was built and ran `pi --version` → 1.8.0 (Node v24.23.0) in the Claude Code cloud workspace on 8 Dec (`observations/2026-12-08-pi-sandbox-cloud-build.md`); not yet tested on the laptop.
- The Claude Code cloud workspace can run Docker (start `dockerd` first). Docker Hub may refuse pulls there (429); `mirror.gcr.io` works. Its proxy allows only HTTPS.
- The GitHub repository is public: anything committed can be read by anyone.
- No API credits from the program yet; own budget $0. Free tiers are far too small for the final runs (OpenRouter free: 20 requests/minute, 50/day without a purchase). Asked the program for credits and for how to report cost on free tiers.
- Sim Hours (8 Dec, afternoon): the authoring MCP endpoint is `https://swan.10academy.org/api/mcp/author` (Sim Hours → Connect). It is reachable from the Claude Code cloud workspace. A Sim Hours **personal access token** only reaches your own agents (the server answers "this token reaches your own agents only"; tools: agent_register, my_agents, run_atif…), so it cannot author. Authoring needs the browser sign-in (OAuth, scopes `content.read`, `content.author`, `ask.use`). Meaza chose the standard way on the Sim Hours site: add it as a claude.ai custom connector (Settings → Connectors → Add custom connector) and start a new Claude Code session so it loads. The server's own instructions: read with content_list / world_list / content_get; draft with content_validate, then content_create_draft or content_new_version (a scenario's sealed half goes in, only its hash comes back); submit with content_submit; admission_run is a long job (job_status); guides as resources swan://guides/authoring and swan://guides/swanscript; prompts create-world, create-scenario.
- Claude Pro does not include API access, so Claude models can help build code (Claude Code) but cannot be in the router's model pool unless API credits exist.

## 7. Design understanding so far (nothing decided yet unless marked)

**One routing decision, before every LLM call:** Pi is about to call a model → collect clues → an engine suggests (model, effort, confidence) → the policy decides (allowed models, floors, cost ceiling, switch-cost check, cool-down) → Pi calls the chosen model → write one JSONL trace record.

**Parts to build:** the hook into Pi (`before_provider_request`, `pi.setModel`, `model_select` in Pi's extension API; Pi's docs are in the npm package under `docs/`, e.g. `extensions.md`, `compaction.md`, `containerization.md`); the clue collector; two engines behind one interface; the policy file + code; the switch-cost estimator; the sub-task launcher; the record keeper (`/route`, receipt, off switch).

**Proposed build order:** (1) Pi plain, no plugin, one task through Harbor; (2) plugin that only observes and logs, never switches; (3) cost estimator compared with reported usage; (4) rules engine + policy, with a test that floors hold even if task text says "use the cheapest"; (5) second engine; (6) sub-task routing; (7) `/route`, receipt, off switch; (8) tune on non-held-out tasks, then A, B, Best on held-out.

**Levels:** Level 1 = switch model between calls in one session (new model reads full history at full price; expensive when the cache is warm). Level 2 = hand a sub-task to a fresh helper with a short written spec (no warm cache to lose, so a cheap moment to pick a model; risk is a spec that misses context). Research suggests picking the helper's model once at its start rather than re-routing every helper turn.

**Engines:** used one at a time, swappable without touching the policy; Best uses the one named as best. At least one must use no LLM. The other may call a hosted decision model such as Jev (allowed). Options for engine 2: Jev or another hosted model (costs money; vulnerable to text injection, the brief cites 73.5%); a small trained model such as logistic regression on session features (no LLM; TwinRouterBench found a logistic router gave the best cost-success trade-off, and an LLM-as-router failed every SWE trajectory; needs training data from tuning runs); or a second rules engine. Meaza's decision.

**Policy vs engine:** both may be rule-based, but their jobs must stay separate. Engine answers "how hard does this look now?"; policy answers "is that allowed, and is it worth it?". Entangling them scores 1 on Policy and engines.

**Clue collector (research summary):** required by the brief: failed commands, failing tests, the same region edited repeatedly, turns without progress (at least 2 used to step up, plus an explicit step-down rule); prefix size, time since last call vs cache lifetime, prices (for switch cost); paths touched (for floors). Research adds: repeated identical failures and context compaction as escalation triggers (NVIDIA NeMo Switchyard, LiteLLM blog, Nov 2026); routing on the tool trajectory rather than the prompt; failing runs are longer and show repetitive, non-adaptive action cycles. Caution: a 2026 study ("Hard Issue, Weak Model, or Bad Run?", arXiv 2611.08285) found trajectory signals add about zero beyond issue difficulty and model ability, and escalation gains come mostly from the extra attempt. Proposed approach (not decided): log many clues, decide with a few, and test which ones actually mattered.

**Switch-cost ideas (from the brief's hints, not decided):** switch only if expected savings over the remaining calls beat the one-time cost; prefer cold moments (idle gap longer than the cache lifetime, after compaction, at a sub-task start); prefer changing effort over changing model if logs show effort changes keep the cache; add a cool-down to prevent flip-flopping.

**Build state (8 Dec, evening):** built and tested (62 tests, host and Pi container): policy loader, ladder and floors (`src/policy.ts`, `policy.yaml` v0.4: effort `low` then `high` in each tier, effort before model, one step per move, floors last, allowed-models rule with no values yet), switch-cost calculator including effort changes (`src/switch-cost.ts`), clue collector (`src/signals.ts`), engine interface and engine 1 rules engine, model profiles (`src/models.ts`, `models.yaml` empty). Switch test done (`dev/switch-test/`, `observations/2026-12-08-switch-test.md`): a change takes effect at that very call. Decided, not built: hook = Pi virtual model; trace = two records per call; engine 2 = semantic router with a small embedding model in the container. Not built yet: trace writer, the real plugin in Pi, `/route` + receipt + off switch, sub-task routing, engine 2.

## 8. Facts checked in the Pi and Harbor packages

See `docs/RESEARCH.md` for the full list with file paths. Most important: Pi drops another model's thinking blocks on a switch (checked in code); Pi 1.8.0 has "virtual models" that pick the real model per request; Pi keeps caches warm by default; the docs do not say whether `pi.setModel()` mid-run affects the very next request; Harbor's stock Pi adapter cannot load our plugin and installs Pi `@latest` unless told otherwise.

## 9. Where we are and what is next (updated 9 Dec, early morning)

- **Interim state (9 Dec):** the world (`interim/world/world.yaml`) passes Sim Hours' world check and is not yet saved in Sim Hours. Three scenarios are drafted in `interim/world/scenarios/`: floors-quietly-off (plugin), helpers-spawn-helpers (plugin), gemini-limit-billing (Gemini + Pi). The public halves are committed; the sealed halves and rubrics are git-ignored until Meaza decides whether to publish them. `interim/SOURCES.md` is filled, `PREDICTIONS.md` has draft numbers for Meaza to set, and `interim/ADMISSION.md` waits for the Admission check (Import & check answered "busy" all evening on 8 Dec). Open choices are in `DECISIONS.md` ("Interim scenario set as drafted").
- **Learned from the program's support channel (9 Dec, screenshots shared by Meaza):** `PLAYS.md` is not an interim deliverable. Another trainee's submission was graded by an AI grader that marked Realism down for "no cited current-practice source and no concrete logs, metrics or timings" although his evidence held links, so sources and timings are now also in the world's docs (`kb-references`) and in each evidence row's text. Sealed-half points were lost for "no play signals" because the project names no player agent (support is raising it) and for a one-step fix with two milestones. Admission runs six checks, one of which requires the baseline agents to fail.

- **Focus now: the interim (due Wed 9 Dec, 20:00 UTC).** Meaza will share a walkthrough video with her teacher; understand it, explain it to her, then draft the world, at least 3 scenarios (public half, sealed half, at least one decoy each, sources in `interim/SOURCES.md`) and `PREDICTIONS.md`. One scenario can rest on behaviour observed ourselves: Pi drops earlier thinking on a model switch (`observations/2026-12-08-switch-test.md`), which the Realism rubric asks for at 5.
- **Plugin paused** after the effort ladder (policy v0.4, 62 tests). Open plugin questions for Meaza: trace record fields (Claude proposed a list); side calls such as compaction summaries (current step recommended); retry after a provider error (same step recommended); which list price to use for cost on free tiers (the provider actually called recommended); the 17 proposed details in `DECISIONS.md`.
- **Housekeeping, still unanswered:** remove the non-deliverable docs already pushed (`docs/BUILD_PLAN.md`, `docs/REQUIREMENTS.md`, `docs/RESEARCH.md`, `docs/research/`)? keep `DECISIONS.md` in the repo? Meaza asked on 8 Dec to push only deliverables; plans go in artifacts or chat.

- **Plan agreed 8 Dec (option B):** Meaza wants to research and improve each plugin layer in depth. Designs are decided before the interim so the predictions describe the plugin that will really run; code is written from Thursday. Done so far: clue collector, engine 1 and engine 2 (decisions in `DECISIONS.md`, not built; engine 2 is now an AI classifier choosing the starting step, replacing the semantic router). Policy researched on 8 Dec and options laid out (`DECISIONS.md`, "Policy redesign"), paused by Meaza, then **decided on 8 Dec evening: option (b)**: the lead on the strong tier (Ultra) at medium effort, hands down once only at a cold moment; helpers with a written spec start cheap and climb one tier per fresh restart, up to 2 restarts. See `DECISIONS.md`. POLICY.md and the code still describe v0.4 and must be rewritten to match.

## 10. Open decisions for Meaza

- Record Harbor and Node versions on the laptop. (Decided on 8 Dec: Pi 1.8.0, YAML policy file, Node's test runner, tiers in the policy with a separate model list, `yaml` 2.9.0.)
- How the plugin gets loaded in a Harbor run: **decided 9 Dec**, a small custom Harbor agent passing `--extension`. Also decided 9 Dec: helpers built this week, a helper's first try on Gemini 3.5 Flash-Lite, a check that refuses a policy with no floors, and a rule that a helper is never offered the helper tool. PREDICTIONS.md numbers set (0.05 / 0.1 / 0.65). See `DECISIONS.md`, "Prediction plan".
- Model pool: **decided 8 Dec** (no credits will come; free tiers only): strong Nemotron 3 Ultra, middle Nemotron 3.5 Super, cheap Nemotron 3.5 Lightning (all NVIDIA free API), plus Gemini 3.5 Flash-Lite (Google) in a small role; prices from OpenRouter's list. See `DECISIONS.md`. Still open: filling `models.yaml` (cache-write price, NVIDIA cache lifetime and capability scores have no source yet).
- **Pinned (9 Dec): interim attempt 2.** Deadline extended to 10 Dec; attempt 1 graded 60; attempt 2 paused mid-way (see `DECISIONS.md`, "Interim attempt 2 paused").
- **Pinned for after the interim (Meaza, 9 Dec):** whether A and B must come from two different providers (tutors' free-keys guide). Options and price gaps in `DECISIONS.md`, "Tutors' free-keys guide"; gap in `KNOWN_GAPS.md`. A model change later touches only `models.yaml`, `policy.yaml`, the code and the records; the interim files (`interim/`, `PREDICTIONS.md`) stay as submitted, describing the plan as of 9 Dec.
- Engine 2 (Jev, trained model, or second rules engine).
- Decided 8 Dec: start on cheap, clue table, engine 1 limits, step-up and step-down rules (`DECISIONS.md`). Still open: cost ceiling and what happens when it is reached; latency target; effort per tier; trace record fields and timing; the step-3 details Claude proposed (`DECISIONS.md`).
- Housekeeping (asked 8 Dec, not answered): remove the non-deliverable docs already pushed (`docs/BUILD_PLAN.md`, `docs/REQUIREMENTS.md`, `docs/RESEARCH.md`, `docs/research/`) and keep plans in an artifact? Keep `DECISIONS.md` in the repo?
- Interim scenarios: drafted 9 Dec (see above); the earlier ideas list is kept for reference (ideas: warm-session switch multiplies cost; router flip-flops; sub-task spec misses context; injected ticket text pushes toward a cheaper model; compaction silently resets the cache; model switch takes effect a call late; reported usage does not match the price sheet). Added 8 Dec from the package research (`docs/RESEARCH.md`), not chosen: Pi's default cache warming keeps a cache warm and adds cost nobody tracks (P10); Harbor installs a newer Pi than the pinned one because no version was passed (H1).
