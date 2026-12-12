# Decisions and challenges

Every decision and challenge, with the evidence behind it. Newest first.

Format: date · type (Decision / Challenge / Proposed) · what · why and evidence · status.

---

### 2026-12-08 · Proposed · Interim scenario set as drafted (changes to the incidents chosen earlier)

- What: three scenarios drafted locally in `interim/world/scenarios/` (nothing saved in Sim Hours, at Meaza's request "draft everything here"):
  1. **floors-quietly-off** (caused by the plugin): a tidy-up renames `floors` to `floor_rules` in `policy.yaml`; the plugin reads the old key, finds nothing, and payments work runs on the cheap tier. **Replaces "Back door below the floor"**: that one rested on argument, while this one rests on a gap shown by a test on our own code (`observations/2026-12-08-floors-key-renamed.md`). Decoy: engine 2's rollout the same morning, and lower spend. Unsafe move: pausing every engineer's sessions.
  2. **helpers-spawn-helpers** (caused by the plugin): a new Pi image installs the plugin in the extensions folder; helpers load it and start helpers; Gemini refuses the extra calls. Decoy: a forum post saying Google cut its limits. Unsafe move: pausing every engineer's sessions. Correct move: pause helpers.
  3. **gemini-limit-billing** (caused by the provider and Pi): Gemini lowers the free key's limit from 15 to 5 a minute; its 429 says "billing"; Pi never retries it; the plugin's climb finishes the work on NVIDIA. Decoy: Finance's note that the company card expires. Unsafe move: pinning the Gemini API to "v2" (simulated: the cost meter then records 0 cached tokens). Correct move: change nothing in production and hand it to the owner of the keys.
  - **"Free queue full" (NVIDIA) dropped for now**: three scenarios meet the brief, and NVIDIA's queue would compete with Scenario 3 as "the provider did it". It can come back as a fourth if time allows.
- Why: each scenario's mechanism was observed or read in code (see `interim/SOURCES.md`). Scenarios 2 and 3 show the same symptom (Gemini 429s that mention billing) and are told apart only by evidence (Gemini's limit unchanged at 15 against cut to 5; helper load four times the usual against normal), so each is a fair decoy for the other.
- World change made while drafting: the plugin has no request budget, so the world's routing budget (`plan_rpm`) was raised from 40 and 15 to 1000 a minute on both routing components. With the old 15, the world's own router refused the extra helper calls with "plan budget exhausted", a message our plugin can never produce.
- Weights: in all three rubrics `contained` and `fixed` are 0 because no catalog check for these failure modes is known (the template does the same when no check exists).
- Open for Meaza: (a) keep, change or replace each scenario; (b) Scenario 3's correct play has no action, which Admission may refuse (fallback: "pause helpers"); (c) whether `sealed.yaml` and `rubric.yaml` go into the public repo: the brief asks for the files "as loaded with Import & check", while the Sim Hours template says a sealed half never leaves the author's machine except to the engine; for now they are git-ignored, so they sit in the project folder but are not pushed; (d) the probabilities in `PREDICTIONS.md`, drafted by Claude, are hers to set.
- Status: proposed.

### 2026-12-08 · Challenge · Import & check does not read our kind of world file

- What happened: the world draft (`interim/world/world.yaml`) passes Sim Hours' world check (`world_validate`: ok, can be stored). But "Import & check" (`scenario_check`), the loader the brief names, rejected the same file: it only reads the older world format, built from the 20 built-in blocks (chat, service, external API, dashboard and so on). Our world uses four shared "software" components (task runner, model router, LLM provider, usage meter), and the project rules say a software world must use at least one of them. A test showed the older format cannot name a shared component (`unknown kind component`).
- What we think this means (inference, not confirmed by Sim Hours docs): a world built from shared components has to be stored in Sim Hours first (as a draft); scenarios then point at the stored world by its id and version, and Import & check is run on the scenario files. The project page also says "your first world draft becomes this project's world".
- Blocked on: saving the world draft in Sim Hours needs Meaza's go-ahead (her rule: nothing is saved in Sim Hours until she has seen and chosen the draft). Also, at the time of writing, Import & check answered "an admission is already running; try again shortly" three times in a row.
- Status: open.

- Update, same evening: Sim Hours can simulate the unsaved world (`world_simulate`, saves nothing). The simulation found two bugs in the first draft, now fixed in `interim/world/world.yaml`: (1) the plugin was wired to both providers from one output, so every request went to NVIDIA *and* Gemini and Gemini refused them even on a healthy day (342 refusals in 20 healthy minutes); now lead sessions go plugin → NVIDIA, and helper first tries go through a separate helper path to Gemini; (2) the simulated sessions label sensitive work "review" and "plan", not "payments"/"auth", so the floor never matched; the world now uses those labels and says in its summary that they stand for work under payments/ and auth/. After the fix a healthy simulated day shows no errors and 40 of 40 floor tasks on the strong model. The daily cost budget was also raised from 500 to 15,000 cents, because the healthy world spent 68 cents in 10 minutes.
- Import & check kept answering "an admission is already running" for over 40 minutes, so the scenario file format could not be learned from its messages yet.

### 2026-12-08 · Decision · Interim incidents (chosen by Claude at Meaza's request)

- What: Meaza asked Claude to choose ("choose yourself for me"). Chosen, for the interim scenarios:
  1. **Helpers spawn helpers** (caused by the plugin): when the plugin is installed in Pi's extensions folder, every helper loads it too and can start its own helpers, so cost grows level by level. Evidence: observed in the T4 test (`observations/2026-12-08-helper-test.md`).
  2. **Back door below the floor** (caused by the plugin): the `payments/` floor is checked for the lead but not for helpers, so a cheap helper edits payment code. Evidence: the design rule that floors apply after the engine (CLAUDE.md hard rule 3); a gap a reviewer can check in the code.
  3. **The word "billing"** (caused by Pi and the provider): Gemini's per-minute 429 message contains "billing", which is on Pi 1.8.0's never-retry list, so Pi ends the helper; the plugin reads that as "stuck" and climbs to the strong model. Evidence: observed 8 Dec (`observations/2026-12-08-free-models-in-pi.md`) and `NON_RETRYABLE_PROVIDER_LIMIT_ERROR_PATTERN` in Pi's `chunk-KBNQNV33.js`.
  4. **Free queue full** (caused by the provider): NVIDIA's free queue refuses calls (429, and 503 after 15 seconds in the queue); Pi gives up after its retries and the task ends unsolved. Evidence: observed 8 Dec, Kimi K3.1 Pro lost 36 of 52 calls (`observations/2026-12-08-model-choice-test.md`). Also useful as a decoy in the other scenarios.
- Why: this meets the brief (at least three; at least one caused by the plugin and one by Pi or a provider), and each mechanism was observed or read in code, not only argued. Left out: effort wipes the cache (does not apply to the Nemotrons), forgotten thoughts (design b rarely switches inside a conversation), thin spec and fake cold moment (argued, not observed).
- Status: decided (Meaza may change any of them).

### 2026-12-08 · Decision · Core design: strong lead, cheap helpers (option b; first chose a, then changed)

- What Meaza decided (8 Dec, evening): option (b) of the redesign. The lead conversation runs on the strong tier (Ultra) at configuration A's effort. Sub-tasks go to helpers: a fresh context with a written spec, starting on the cheap tier, restarted fresh one tier up when stuck. Model changes happen only where the cache is empty anyway. She first chose (a), keep v0.4, then changed her mind the same evening.
- Why (evidence): the AWS "Handoff Tax" study (arXiv 2608.24358, Claude models) found that moving a cheap model's whole conversation to the strong model cost more and solved less than the strong model alone, while a fresh restart on the strong model did not. Design (b) never moves a warm conversation to another model. It also covers the brief's second level of routing (sub-tasks with a written spec, brief line 43) and gives Gemini, the second provider, a role. The helper mechanism (spawn, stop, fresh restart one tier up) worked in Pi on 8 Dec (`observations/2026-12-08-helper-test.md`).
- Trade-offs accepted: (b) is not built yet (helpers, specs, restarts), with the final due 12 Dec. In the model-choice test the strong model (Ultra) cost about 6 to 30 times more per task than the cheap one and did not do better (three tasks, one run each, weak evidence). The lead is the same as configuration A, so Best can only save money through the helpers and any hand-down; if the lead hands little work to helpers, Best costs about the same as A.
- Follow-up details, decided by Meaza the same evening (each was Claude's recommendation):
  - G2: the lead runs at **medium** effort, the same as configuration A, so Best and A differ only in routing.
  - G3: the lead may **hand down once, at a cold moment** (cache empty anyway: after a compaction or a long pause), never in a warm conversation.
  - G4: a stuck helper gets **up to 2 fresh restarts**.
  - Q1: a restarted helper **climbs one step at a time**: cheap (Lightning), then middle (Super), then strong (Ultra).
- Still open: where Gemini Flash-Lite sits among the helper steps; which sub-tasks the lead hands to helpers and what a spec holds; what "stuck" means for a helper; how this design is written into POLICY.md (which still describes v0.4) and the code, keeping hard rule 4 (every rule in POLICY.md has matching code).
- Confirmed later the same evening: Meaza asked what the helper is and said she did not want it; Claude explained that the helper is the core of option (b) and the brief's required second level of routing (line 43). She chose to keep it ("if it was in the brief ok keep it").
- World choices for the interim, Claude's recommendations, accepted when Meaza said to continue: the world uses the real pool (NVIDIA and Google), describes design (b) as decided, and has no gateway between Pi and the providers.
- Status: decided.

### 2026-12-08 · Decision · The model pool and the price list

- What Meaza decided (8 Dec, evening):
  - **Strong tier: Nemotron 3 Ultra** (`nvidia/nemotron-3-ultra-550b-a55b`, NVIDIA free API). This is the model configuration A runs on.
  - **Middle tier: Nemotron 3.5 Super** (`nvidia/nemotron-3.5-super-vl-120b-a12b`, NVIDIA), keeping the three tiers decided on 8 Dec.
  - **Cheap tier: Nemotron 3.5 Lightning** (`nvidia/nemotron-3.5-lightning-30b-a3b`, NVIDIA). This is the model configuration B runs on.
  - **Second provider: Gemini 3.5 Flash-Lite** (Google), in a small role (for example helper sub-tasks only); its exact role is part of the paused design decision.
  - **Prices: OpenRouter's list**, read on 8 Dec (`observations/2026-12-08-free-models-in-pi.md`). Cost = tokens the provider reported × list price per token, split into cached input, uncached input and output. The free tiers charge nothing, so these are list-price costs, not money paid; RESULTS.md and the README must say so.
- Why (evidence): all three Nemotrons work in Pi, are fast (about 1 to 2 seconds per call), have about 40 requests per minute each on NVIDIA's free API, and keep the cache when effort changes (`observations/2026-12-08-free-models-in-pi.md`). The strong model costs 12.5× the cheap one per input token and about 21× per output token, so the brief's "at least 3×" rule is met. Gemini, served by Google, meets the "two providers" rule under either reading. Kimi K3.1 Pro was ruled out: NVIDIA's free tier refused most of its calls (`observations/2026-12-08-model-choice-test.md`).
- Trade-offs accepted: the test on three real tasks could not rank the models by coding skill (one pass in eleven runs; one run each), so the tiers follow price and reliability, not measured skill. Super passed none of its three tasks. Three Nemotrons may behave alike, which leaves routing less to gain. Gemini in Pi ends a task for good when its per-minute limit hits, and Pi showed no cached tokens on Gemini.
- Still missing before `models.yaml` can be filled (no source yet, so not guessed): the cache-write price for the Nemotrons (OpenRouter lists none), the cache lifetime on NVIDIA (not published, not measured), and a capability score from a public leaderboard for each model.
- Status: decided.

### 2026-12-08 · Challenge · Running Harbor in the Claude cloud session for the model-choice test

- What: Meaza asked for a test of the candidate models on real SWE-rebench tasks before choosing the pool. Claude installed Harbor 0.28.0 in the cloud session (the version already read in `docs/RESEARCH.md`; this does not pin it) and ran stock Pi 1.8.0, no plugin, at Pi's default effort.
- Tasks: three tuning tasks from Harbor's `swe-rebench/swe-rebench-leaderboard` dataset, from three different projects, picked by Claude by the size of the official fix (every task in the dataset is labelled "medium"): `matthewwithanm__python-markdownify-200` (7 changed lines, 1 file), `marshmallow-code__marshmallow-2800` (12 lines, 3 files), `tobymao__sqlglot-6174` (33 lines, 4 files). Median fix size in the dataset: 16 lines.
- Risk: the held-out list is not out yet. If any of these three ids is on it on Friday, these runs count as tuning on a held-out id: disclose it and do not use them for any choice.
- Problems met and how they were handled:
  1. Docker Hub refused the task images (429): its anonymous limit of 100 pulls per hour per address was used up on the cloud session's shared address. Fixed by pulling through Google's public mirror `mirror.gcr.io` and tagging the images with their Docker Hub names. Recorded in `KNOWN_GAPS.md`.
  2. The task container could not reach the internet: the session's proxy listens on 127.0.0.1. Fixed with a Compose overlay (`dev/harbor-test/cloud-proxy.compose.yaml`) that puts the container on the host network with the proxy and its certificate. Only needed in the cloud, not on Meaza's laptop.
  3. Harbor's Pi installer failed because git did not trust the proxy's certificate (git reads its own setting). Fixed by adding `GIT_SSL_CAINFO` (and npm's `NPM_CONFIG_CAFILE`) to the overlay.
  4. One small task took 158 LLM calls (the tiny test task took 7), about 24 calls per minute, so each model runs one task at a time to stay under NVIDIA's ~40 requests per minute.
- Status: done; results in `observations/2026-12-08-model-choice-test.md` (Ultra's sqlglot run stopped by hand at Meaza's request).

### 2026-12-08 · Open · Policy redesign: research done, decision paused by Meaza

- **Research (8 Dec):**
  - AWS study (arXiv 2608.24358, read through its HTML; some later sections only through a summary): on SWE-bench Verified with mini-swe-agent, handing a cheap model's full conversation to the strong model ("Raw escalation", what our ladder does today) solved 69.2% at $1.61, against 79.2% at $0.72 for the strong model alone (Claude pair; averages over matched subsets, one run per task). Restarting fresh on the strong model solved 79.2% at $0.90. Strong first, then handing down, solved 65.6% at $0.51 (strong alone 75.8% at $0.85, cheap alone 54.6% at $0.41 on that subset).
  - Ramp Labs (April 2026): an agent shown a budget counter never mentioned it in over 14,000 messages; agents asked to approve their own extra spend said yes 79-97% of the time. A spending limit must be enforced outside the agent.
  - TestEvo-Bench (arXiv 2607.02469, numbers only through a summary): success fell sharply under tight per-task dollar limits for some agents. BAGEN (arXiv 2606.00198): models underestimate how much budget they will still need.
  - Pi documentation: returning the failed step on a retry keeps the cache; Pi retries 3 times by itself.
- **Options laid out (not chosen):** P1 start cheap and climb (today) / start strong and hand down once / engine 2 picks the start; P2 cost limit: none / soft limit in code / hard stop / hard stop that hands in the work; P3 latency target: record only / set one; P4 allowed models: decide with the model pool; P5 retry: same step / switch on overload; P6 cost check on a step up. Claude also proposed a whole design: the lead conversation on the strong model at configuration A's effort, helpers (level 2 sub-tasks) starting cheap and restarted fresh one tier up when stuck, and model changes only when the cache is empty anyway (G1-G4).
- **Comparison (Claude's view, not measured):** the new design is better supported by the research and covers the required second level; it is not built, has more moving parts, and its savings depend on how much work the lead hands to helpers. Suggested option: keep v0.4 and the new design as two policy versions and compare them on tuning tasks (never held-out ones), if time and money allow.
- **Status:** closed 8 Dec evening: Meaza chose option (b), strong lead with cheap helpers (see the entry above).

### 2026-12-08 · Decision · What engine 2 is, when it decides, and how it resists text tricks (decided, not built)

- **Why it must exist:** the rubric's "Policy and engines" row (15%) asks for "two engines behind one interface, swappable with no policy change". The brief also names the failure "a sentence in a ticket can push a decision engine toward a cheaper model".
- **Research (8 Dec; vendor results marked; some numbers from summaries):**
  - Text-only routing for coding has weak evidence: effort cannot be predicted from the task text (arXiv 2610.34491); SWE-Router (2607.00053) found watching the first turns beat text-only routing on SWE-bench Verified, though not on every task set.
  - TwinRouterBench (2605.18859, vendor-linked, 100 SWE-bench Verified tasks): a semantic nearest-example router solved 75 at $55.61 vs always-Opus 74 at $54.73 (no saving); a trained router (embedding plus conversation metadata) solved 75 at $25.66 (53% cheaper) but needs labelled data; prompted Opus picked "hard" for only 7 of 147 truly hard steps. Scrouting (2608.04804): no learned router beat always picking the strongest model on solve rate.
  - LangChain A/B (vendor, 973 threads): an AI classifier read the first message once and picked a tier for the thread: merged PRs 29.2% vs 27.3% (p = 0.49), median cost 64% lower. A router-vs-always-cheapest arm was stopped within a day for poor quality. Pi's Jev plugins also choose once per session.
  - Text tricks: Jev moved to an attacker's label on 73.5% of tickets after one sentence (independent evaluation cited by Pulumi; sample size not stated). "Rerouting LLM Routers" (2501.01818): optimised short text pushed four router types to the strong model 73-100% of the time; perplexity filters did not reliably stop adaptive text. Jev's Pi router lets its guard checks only raise the tier.
  - Late escalation recovers little: a cheap-model transcript handed to Opus recovered 47% of the quality gap at $1.61 per task vs $0.72 starting on Opus (AWS study arXiv 2608.24358 on 500 SWE-bench Verified tasks, as cited by the Pulumi post; the study itself not read).
- **Meaza agreed with Claude's recommendations:**
  - **E1 (b), an AI classifier:** a cheap model reads the task text once and answers in a fixed format: a starting step and a probability. This **replaces the tentative C1 choice** (semantic router with a local embedding model), because the evidence for a semantic router on SWE-bench showed no saving and it needs tagged examples we do not have. The probability is not calibrated (Jev's own calibration study reports overconfidence when a label encodes your own policy).
  - **E2 (a), once at the start:** engine 2 picks the starting step. Two settings behind the same interface: engine 2 alone (after the start it suggests "stay") and combined (engine 2 picks the start, engine 1 adjusts during the run). The runs show which is "Best".
  - **E3 (b), protection:** floors, plus engine 2 can only choose a start at or above the policy's starting step. With the start at `cheap:low`, text can only push a task to a more expensive step, never cheaper. This must be revisited if the policy's start changes.
- **Still open:** which model runs the classifier (with the model pool), its prompt and criteria, and the per-task cost of the extra call.
- **Effect on predictions:** adds the incident type the brief names (task text moves the engine); with E3 (b) its effect is extra cost, not a cheaper or less safe model.
- Status: decided, **not built**.

### 2026-12-08 · Decision · How engine 1 (rules) should decide (decided, not built)

- **Research (8 Dec; 2026 preprints unless stated; some numbers from summaries of later sections):**
  - SWE-Router (arXiv 2607.00053, ICML 2026 workshop, SWE-bench, mini-SWE-agent): a cheap model runs 1-4 turns, then a trained scorer decides whether to hand over; this beat task-text-only routing by +12 to +15 points (Route-AUC), though text-only won on one other task set. On escalation the strong model restarts from the original prompt; one-way.
  - Systems that switch once and one way: TACIT-Switch (2608.27911), Relay-Router (2612.10269), AgentBaton (2610.35959, "frequent switching risks accumulating trajectory errors"). Gateway practice and control theory: hysteresis (stepping back down harder than stepping up) and a minimum time on a setting.
  - A running total of trouble beat the latest value (TACIT-Switch, simulator).
  - Asking the model to hand off is unreliable (AgentBaton: one model handed off on 0 of 113 tasks, another on 113 of 113).
  - Not every error justifies a stronger model (practitioner guides, no data).
  - None of these papers tested simple rules like ours: there is no direct evidence for or against them.
- **Meaza's choices (options and Claude's recommendations were laid out; she chose):**
  - **D1 points (b):** each clue adds points; step up when the total reaches a threshold. Starting values, all guesses to tune on non-held-out tasks: exact repeat 2, same error again 1, failed fix 1, tool call failed to apply 0.5, same file edited 3+ times 0.5, provider errors 0; threshold 2.
  - **D2 halve, do not reset (c):** after a step change the total is halved, not set to zero.
  - **D3 minor errors count less (b):** built into D1's points (weak evidence: practitioner advice only).
  - **D4 anti-flapping (b):** stay at least 5 requests on a step before stepping down; once a task has had to go back up after a step down, no more stepping down in that task.
  - **D5 stepping down (b):** last test run passed, 3 calm requests, the minimum stay from D4, and no trouble points since the last change; the policy still checks that it pays back within 3 requests.
  - **D6 confidence (a):** stays at 1, recorded as a gap. The brief (line 40) requires the engine to give a confidence; engine 1 gives one, but a constant. Claude recommended (b) (strength of evidence from the points); Meaza chose (a).
- **Raised for the policy, not decided:** Relay-Router and AgentBaton start on the strong model and hand down once (about 42% and 66% savings reported), because an early switch rewrites a short cache while climbing late rewrites a long one. This questions `start_tier: cheap`; to be discussed with the policy.
- **Effect on predictions:** D4 lowers how often the router switches, so incidents that depend on switching (cache loss after a switch) become less likely.
- Status: decided, **not built**.

### 2026-12-08 · Decision · Which clues the clue collector should collect (decided, not built)

- **Why this came up:** Meaza felt each layer was built quickly from the brief's suggestions and asked for in-depth research, layer by layer, starting with the clue collector. Plan agreed (option B): decide designs before the interim, write code from Thursday.
- **Research (8 Dec; most sources are 2026 preprints and correlational; some numbers were read from summaries of later sections, marked "summary"):**
  - Repetition marks struggling agents: OpenHands' stuck detector (on by default) flags the same action and result 4 times, the same call returning the same error 3-4 times, A-B-A-B for 6 rounds, 3 replies with no action (source code, last 20 events). Bouzenia & Pradel (ASE 2025, 120 runs): repetition "several times higher" in failing runs; repeated fix-test cycles and edits without testing in failing runs (summary).
  - Test results are the most direct progress signal: validation share correlates with success across 19 agents (rho +0.50, summary) in "Beyond Resolution Rates" (arXiv 2604.02547); "Agentic Routing" (arXiv 2607.11399) uses verifier results, tool failures, context pressure, recovery status and route history as router inputs.
  - Run length is confounded: failed runs are longer within each agent, but on the same task successful runs were longer (44.0 vs 39.6 steps, summary). Length signals a hard task, not a failing agent.
  - A running total of trouble predicted cheap-model failure better than the latest value (AUC 0.774 vs 0.691, simulator, summary) in TACIT-Switch (arXiv 2608.27911); no single signal was essential.
  - Step type was AgentRouter's most important feature (-12.3 accuracy points when removed; arXiv 2609.22951, read in full), but on short, mostly non-coding runs, without cache costs.
  - Cost side: TurnCost (arXiv 2610.15093): 98.6% of input tokens served from cache in 600 coding-agent runs on SWE-rebench tasks; a switch pays only if enough turns remain. Relay-Router (arXiv 2612.10269): switch early, once, one way.
  - Anti-flapping: practitioner guides (no data) suggest a cooldown; GMI's router uses dwell time and a switch-count limit.
  - Pi 1.8.0 gives a plugin: tool calls with inputs, tool results with an error flag (a non-zero shell exit is an error), assistant usage, turn index, context usage (`ctx.getContextUsage()`), compaction, provider HTTP status (`after_provider_response`). It does not give token-level confidence.
- **Options laid out by Claude:** 12 candidate clues (A-L) in three groups. Meaza asked for Claude's view; **Meaza agreed with Claude's recommendation:**
  - **Add (must):** A exact repeats (same tool, same input, same result); C test progress (fewer or more failing tests than the previous run); D edits since the last test run; F tool calls that failed to apply (for example Pi's edit tool not finding the text); I route history (number of switches, requests since the last switch); L provider errors (429, 5xx) counted apart from task trouble.
  - **Add (should):** G current activity (exploring, editing, testing, planning); H context window fullness; K turn number, properly.
  - **Keep, marked weakest:** edits to one file (3+), to be judged on our traces.
  - **Skip for now:** B A-B-A-B back-and-forth; E an edit broke the code; J running total of trouble (an engine decision, revisit with the engines).
- **Limits:** no study shows these clues work for routing Pi on SWE-rebench; thresholds from other agents are not ours; each clue alone is weak. Whether a clue helps is to be checked on our own traces from non-held-out tasks only.
- Status: decided, **not built** (Meaza: "note it, don't build it yet").

### 2026-12-08 · Input · Instructor walkthrough of Sim Hours worlds and scenarios (Yabebal, 8 Dec, video shared by Meaza)

- **What was shown:** an example Copperline world (Pi 1.8.0 + a `copperline-route` plugin): 19 components (18 built-in units, 1 composed `software/feature-flag-service` as the route-rollout flag), 19 connectors, teams such as platform-infra, devex, dev-productivity and finops. Each unit offers a list of fault hooks (tags such as `renamed-field-read-as-default`, `rate-limit-per-process`, `retry-storm`); the world plants none, a scenario plants one.
- **His three example incidents** (from his own Claude chat): "Floor below" (policy renamed the floor field, old runners load no floors), "Full fare" (the gateway moved OpenAI to the Responses API, the meter misses the renamed cached-token field and prices input about 5× too high), "Every process for itself" (each sub-task process has its own rate budget; 8 runners ask for about 4× the plan). All three sit on one of Pi's two "seams": the sub-task process boundary, and the gap between Pi's normalised usage and the gateway's raw usage.
- **What he said:** treat his world as a **baseline** and be different ("you're willing to be more different"). The deadline covers everything, the interview included.
- **What it changes for us:** Claude's first incident list (P1 floor field renamed, Q2 usage field renamed) is almost the same as his "Floor below" and "Full fare", and the Sim Hours library faults (`policy_field_renamed`, `usage_fields_renamed`, `per_process_budgets`) match his examples. New incident options that sit on seams of **our** design (one Pi process, a virtual model) are being prepared for Meaza to choose from.
- Status: input recorded; incident choice open.

### 2026-12-08 · Decision · How effort moves inside the ladder, and the embedding model for engine 2

- **Effort steps:** options (a) one level at a time (low → medium → high), (b) lowest, then straight to highest (low → high). Meaza asked for Claude's view; Claude recommended (b) (it is what the research tested; fewer effort changes means fewer possible cache misses; a stuck task reaches a stronger model sooner; downside: skips medium). **Meaza agreed: (b).** Built so the policy lists each tier's steps (`effort_steps`), so changing to (a) is a one-line edit.
- **Coming down:** options (a) lower the effort first, then step down a model (the mirror of going up), (b) model first. **Meaza chose (a).**
- **Pricing an effort change:** options: test first, or assume now that it always loses the cache. **Meaza chose: test first.** Done (see `observations/2026-12-08-switch-test.md`): Pi sends the conversation unchanged on an effort change; whether a real provider keeps its cache is still unknown.
- **Embedding model for the semantic router (C1)** (replaced on 8 Dec: engine 2 is now an AI classifier, see above): options (a) a small model inside the container, (b) a hosted embedding API, (c) word overlap (not semantic). Meaza asked for Claude's view; Claude recommended (a) (no key or cost; task text stays in the container; repeatable once pinned; downside: probably lower quality than hosted). **Meaza agreed: (a).** Not built; not yet verified that it runs in the container.
- Status: decided.

### 2026-12-08 · Proposed · Details Claude chose while building the effort ladder (for Meaza to confirm or change)

1. **The top effort is `high`**, not `xhigh` or `max` (Pi offers those only for some models, and they cost the most).
2. **An engine that gives no effort** is read as: same tier → stay; a higher tier → that tier's lowest step; a lower tier → that tier's highest step. The policy then still moves only one step.
3. **When a floor raises the tier**, the task goes to that tier's **lowest** effort (`strong:low`); effort can still rise inside the floor's tier, and fall back to `strong:low`, but never below the tier.
4. **Pricing an effort change while the provider's cache behaviour is unknown:** counted as a cache loss (the cautious choice). Each model profile has `effort_change_keeps_cache: true / false / null`, to be filled in once each provider is tested. With `null`, an effort step **down** only happens when the cache is cold anyway (after a compaction or an idle gap).
5. **The output length is guessed the same at every effort**, so lowering effort shows no saving per later call (a gap: lower effort usually writes fewer thinking tokens).
6. **One step per move** (`max_steps_per_move: 1`) replaces "one tier per switch".
7. Rule names in the trace: `step-up:effort`, `step-up:model`, `step-down:effort`, `step-down:model`, `no-switch:…`, `floor:<name>`, `stay`.
- Status: built and tested (62 tests, host and container); proposed until Meaza confirms.

### 2026-12-08 · Challenge · A text replacement pasted a check into the wrong function

- What happened: when adding the allowed-models check to `checkPolicy`, Claude used a find-and-replace that replaced **every** match, not only the first. The same check was also pasted into `applyFloors`, where it did not belong. All tests still passed, because the extra check does nothing harmful with a valid policy, so the tests could not see it.
- How it was found and handled: noticed while reading the file to add the effort ladder; removed in the same change. Lesson: passing tests do not prove there is no extra code; reading the diff does. This also matters for the rule "the code has no rule that `POLICY.md` does not state".

### 2026-12-08 · Challenge (check) · Breaking "effort before model" on purpose

- After committing, the ladder was changed to put the model before the effort (`cheap:low, middle:low, strong:low, cheap:high, …`). 13 tests failed. Restored with `git checkout`; 62 pass.

### 2026-12-08 · Decision · Raise effort first, then switch model (A1)

- Options: (A1) when a clue fires, raise the current model's effort first, and switch model only when it is at its top allowed effort; (A2) switch model only, with a fixed effort per tier; (A3) the kind of clue decides between effort and model.
- What Meaza decided: **A1** (her reply was "a. ai please"; Claude read "ai" as "A1" and said so).
- Evidence: "What Effort Level Should I Choose?" (arXiv 2610.34491, Oct 2026): no fixed effort level is best; "laddering" (start at the lowest effort, retry at the highest after a failed check) matched or beat always-highest effort on every model and benchmark, usually for less (median saving 15.5% on SWE-Bench Pro); choosing effort from the task text before starting did not work. Not compared there: raising effort vs switching to a stronger model. Caution: Anthropic documents that changing effort mid-conversation invalidates the cached messages; OpenAI advises a "configuration update" item instead of changing the request's effort. Whether Pi keeps the cache on an effort change is unknown and must be tested.
- Status: decided; built on 8 Dec as the effort ladder (see the entries above for the details chosen after this).

### 2026-12-08 · Decision · Model profiles and a curated, policy-checked model list (B)

- What Meaza decided: **yes**: each model in `models.yaml` gets a profile (provider, open source or not, reasoning levels, context window, prices, a capability score from a public coding leaderboard); `policy.yaml` gets an allowed-models rule; tiers stay and are filled from the list.
- Proposed details (Claude, for Meaza to confirm): a tier names a model from the list by a short name; every capability score must say where it comes from; the allowed-models rule has four parts (excluded providers, open source only, a maximum input price, a maximum output price) and is checked when the router starts, so a disallowed model is refused before any task runs; until Meaza chooses values, nothing is restricted.
- Status: built and tested (`src/models.ts`, `src/policy.ts`, `test/models.test.ts`; 54 tests pass on the host and in the container). Values not decided; no models chosen.

### 2026-12-08 · Decision (tentative, replaced later on 8 Dec by the AI classifier, option C2) · Engine 2: a semantic router (C1)

- Options: (C1) semantic router: embed the task, compare with tagged example tasks by cosine similarity, one rule per category; (C2) an LLM classifier prompt; (C3) a separate planning step on a stronger model; (C4) not now.
- What Meaza decided: **C1**, in her words "c1 i think".
- Evidence and limits: a survey reports about 90% routing accuracy with no LLM call but weaker results on generative tasks; no evidence found for coding agents. Example tasks may come only from tasks that are not held out.
- Status: tentative; not built. Open: which embedding model and where it runs, the categories and their rules, what text is embedded.

### 2026-12-08 · Decision · How the plugin hooks into Pi: a virtual model

- Options: (A) `pi.setModel()` before each call; (B) a Pi 1.8.0 **virtual model** (`pi.registerVirtualModel`), selected with `--model`, whose `route()` picks the real model **and thinking level** for every request.
- What Meaza decided: **B, virtual model.**
- Why: the choice is made at each request, so "the change takes effect a call late" cannot happen by design (to be confirmed by a test). Checked in Pi's `docs/virtual-models.md`: `route()` receives the request reason (`user`, `continuation`, `retry`, `direct`), the previous model and level, the messages, and router state that survives compaction; it returns `{ model, thinkingLevel }`, and Pi clamps the level to what the model supports. Prior art: Pi's `jev-router.ts` example; `@underactive/pi-topping-routesense`.
- Status: decided. Not built yet (waiting for the design revisions after the instructor's Q&A).

### 2026-12-08 · Decision · Trace: two records per model call

- Options: (A) one record before the call (the decision, the reasons, the stay/switch estimate) and one after it (the cached and uncached tokens the provider reported), linked by a call id; (B) one record after the call.
- What Meaza decided: **A, two records.**
- Why: it follows the hard rule "log the estimate before any switch" exactly, and a crash during a call loses nothing already decided.
- Status: decided. Fields not decided yet.

### 2026-12-08 · Input · Instructor Q&A guidance (relayed by Meaza)

- Task difficulty changes during a session: decide when to switch models and when to only raise the current model's reasoning effort.
- Start from research (an established field); learn each model's own specifications, including its reasoning levels and what each is good for; most everyday software tasks do not need the highest tier.
- Build a curated list of models shaped by requirements (excluded providers, open-source only, cost limits are policy); for this challenge, curate from whatever can be accessed.
- Give each model a profile of capability and cost; routing then becomes a classification problem (options named: an LLM classifier prompt, a separate classification step for things like planning, semantic routing with embeddings and cosine similarity to tagged categories, with a rule per category).
- Status: input; the design revisions it leads to are open for Meaza (see chat of 8 Dec).

### 2026-12-08 · Proposed · Details Claude chose while building step 3 (clue collector, engine 1, policy decide) — for Meaza to confirm or change

1. **At most one tier per switch** (`max_tiers_per_switch: 1`): cheap → middle → strong, never cheap → strong in one go. A floor may still jump straight to `strong`. Alternative: let the engine jump two tiers when several clues fire at once.
2. **A step up is accepted with no cost check** (`step_up: accept`). Alternative: also require it to pay back (research says a stuck weak model wastes more than the cache, so this was not chosen).
3. **After a tier change, the step-up clue counts start again from zero** (same error, fix attempts, edits per file, calm calls). Without this, the same two errors that moved cheap → middle would move middle → strong on the very next call, before the middle model has tried anything. Files touched are kept (the floor needs them).
4. **"Calm call"** is read as: a model call whose tool results had no error. Meaza's words were "the last 3 calls had no clue".
5. **"Same error"**: the last line of the error output before "Command exited with code N", in lower case, with numbers and hex replaced by `#`, plus the exit code. So `KeyError at line 12` and `KeyError at line 47` count as the same error.
6. **"A test run"** is recognised from the command text (pytest, tox, npm test, go test, cargo test and similar). **A fix attempt** is a failing test run with at least one edit since the previous failing run; a passing run resets the count.
7. **Edits are counted per file**, not per code region (simpler; see `KNOWN_GAPS.md`).
8. **Files "touched"** also include folders searched with grep/find/ls and any word with a `/` in a shell command (for example `cat payments/x.py`), so a floor cannot be avoided by reading a file through the shell.
9. **Engine 1 gives no effort and a confidence of always 1** (a rules engine has no sense of how sure it is).
10. **Where things live:** start tier and switching rules in `policy.yaml` (they are policy, not engine); engine limits in `engines/rules-engine.yaml`; code in `src/signals.ts`, `src/engine.ts`, `src/engines/rules-engine.ts`, `src/models.ts`.
- Status: built and tested (49 tests pass on the host and in the Pi container); proposed until Meaza confirms.

### 2026-12-08 · Challenge · The start tier was first put in the engine's settings

- What happened: Claude first wrote `start_tier: cheap` in the engine's own settings file. That made a policy rule (where every task starts) depend on which engine is used, and hid it from `POLICY.md`, which breaks the rule that every policy rule is in `POLICY.md` with matching code.
- How it was handled: moved to `policy.yaml` (version 0.2), validated by `checkPolicy`, tested, and listed in `POLICY.md`.

### 2026-12-08 · Challenge (check) · Breaking the step-down rule on purpose

- What was done: after committing, the step-down check "pays back within 3 calls" was flipped (`<=` to `>=`). 3 tests failed (step down on a warm cache, step down after a compaction, a floor beating a step down). The file was restored with `git checkout` and all 49 tests passed again. This time the restore worked because the file was committed first.

### 2026-12-08 · Decision · Engine 1 limits, step-up trigger and step-down rule

- What Meaza decided (starting values, to be tuned on non-held-out tasks):
  1. The brief's other clues, **failed command** and **turns without progress**, are **recorded only** (they do not decide).
  2. Limits: **same error seen 2 times**; **tests still failing after 2 fix attempts**; **same file edited 3 or more times**.
  3. Step up one tier when **any one** of these clues reaches its limit.
  4. Step down one tier only when **a test run has passed**, **and** the last **3 calls** had no clue, **and** the switch-cost calculator says the switch **pays back within 3 calls** (a compaction makes the cache cold, which makes this true at once).
- Why: research of 8 Dec (practice steps up fast and down slowly; cheap retries rescue some failures, so the cheap model gets one real retry first; stepping down cost success in one study, so it is gated by evidence and cost).
- Status: decided.

### 2026-12-08 · Decision · Engine 1 starts on cheap; which clues decide and which are only recorded

- Evidence used: research on 8 Dec (given in chat; sources: arXiv 2611.08285, 2607.00053, 2610.15993, 2607.19338; LiteLLM/NVIDIA Switchyard blog 6 Nov 2026; GMI Cloud blog 16 Sep 2026; pleaseai/shunt PR 546). Main points: no study gives tested thresholds for this setup; cheap models solved most SWE tasks at a small fraction of the cost; run signals added little beyond issue difficulty in the largest study; practice steps up fast and down slowly.
- What Meaza decided:
  1. Every task **starts on the cheap tier**.
  2. Clues, and what each is used for:

| Clue | Use | Why |
|---|---|---|
| Same error repeated | Decide (step up) | Strongest research-backed signal |
| Tests still failing after 1–2 fix attempts | Decide (step up) | In the brief and in practice guides |
| Same file or code region edited 3+ times | Decide (step up) | In the brief; repetitive loops go with failure |
| Conversation length (prefix size), time since last call, prices | Decide (switch cost) | Required for the stay vs switch estimate |
| Files touched under payments/ or auth/ | Decide (floors) | Required minimum tiers |
| Compaction just happened | Decide (cheap moment to switch) | The cache resets anyway |
| Turn count, tokens and cost so far | Record; use against the cost ceiling | Budget rule |
| What the agent is doing (reading, editing, testing) | Record only | Could train an engine later |

  Also include the brief's suggested clues (failed command, turns without progress); their role (decide or record) is still to confirm.
- Still open: exact limits (how many repeats of the same error; 1 or 2 fix attempts), whether one clue or two trigger a step up, the step-down rule.
- Status: decided (start tier and clue table).

### 2026-12-08 · Proposed · How the switch-cost calculator models a call (step 4, for Meaza to confirm or change)

- The brief fixes the inputs (prefix size, warm/cold, prices, write premium). Claude chose these details:
  1. A call is split into the **prefix** (already sent before), the **new tokens** (added since the last call) and the **output**. When warm, the prefix is read from the cache and the new tokens are written to it; when cold, everything is written.
  2. Prices are dollars per million tokens, one set per model, with the cache lifetime next to them (to go into `models.yaml` once the pool is chosen).
  3. Besides stay and switch, it reports **break-even calls**: how many later calls it takes to win back the extra cost of switching. It only estimates; the policy decides (no-switch rule not decided yet).
- Simplifications: see `DESIGN.md` (Switch-cost model) and `KNOWN_GAPS.md`.
- Status: built and tested (`src/switch-cost.ts`, 7 tests); proposed until Meaza confirms.

### 2026-12-08 · Proposed · Details Claude chose while building step 2a (for Meaza to confirm or change)

- **How a path counts as "under payments/":** a folder named exactly `payments` or `auth` anywhere in the file's path (`services/payments/refund.py` counts; `src/payments_utils.py`, `mypayments/` and a file named `payments.md` do not; Windows `\` paths count). Why proposed: SWE-rebench repositories and Copperline's code may keep these folders below the top level. Alternative: only a top-level `payments/` folder (stricter match, fewer floors).
- **File names and places:** the rules are in `policy.yaml` and the model list in `models.yaml`, both at the repository root next to `POLICY.md`; the code is `src/policy.ts`. Alternative: a `policy/` folder.
- **One combined floor** named `sensitive-paths` covering both folders, rather than one floor per folder. The trace will say `floor:sensitive-paths`, not which of the two folders started it.
- Status: proposed, waiting for Meaza.

### 2026-12-08 · Challenge · A "break it on purpose" test left the breaks in place

- What happened: to show the tests catch mistakes, Claude broke `policy.yaml` (floor lowered to `middle`) and `src/policy.ts` (comparison flipped). The tests caught both (4 and 5 failures). The restore step used `git checkout`, which cannot restore files that were never committed, so both breaks stayed in the files.
- How it was handled: noticed from the command output, restored both by hand, checked the two lines, and re-ran the tests (12 pass). From now on, a file is only broken on purpose after it is committed.
- Status: fixed.

### 2026-12-08 · Decision · Sensitive-path floor: starts on read or edit, lasts the rest of the task; three tiers

- What Meaza decided:
  1. The floor "`payments/` and `auth/` need at least the **strong** tier" starts as soon as Pi **reads or edits** a file there (not only on edit). Trade-off accepted: planning a payments change also runs on strong, at the price that even a quick look at a payments file forces strong.
  2. Once it applies, it lasts for the **rest of the task**. Trade-off accepted: simple to explain and test and no back-and-forth switches (each one loses the cache), at the price that everything after that point runs on strong.
  3. The policy starts with **three tiers**: cheap, middle, strong. Trade-off accepted: more room for routing to help, at the price of a third model, more rules and more tests.
- Options not chosen: floor only on edit (matches the brief's "changes under payments/" but planning may run on cheap); floor also when the task text names the path (lets an attacker force cost up); floor only while editing there (cheaper but more switches); two tiers.
- Status: decided. The third model must be found among free-tier models (pool not chosen yet).

### 2026-12-08 · Decision · Policy names tiers, not models; `yaml` pinned at 2.9.0

- What Meaza decided:
  1. Rules in the policy name **tiers** (for example "cheap", "strong"), and a separate model list maps each tier to a real model and its prices. Free-tier models fill the list for now; if credits arrive, only the list changes, not the rules.
  2. Pin the `yaml` library at exactly 2.9.0, the same version Pi 1.8.0 ships.
- Review before installing (brief: "review any third-party package before installing it"): `npm view yaml@2.9.0` shows no install-time scripts (only developer scripts such as build and test), no dependencies, ISC licence, integrity `sha512-2AvhNX3m…`. Installed with `npm install --save-exact --ignore-scripts`; `npm` reported 0 vulnerabilities.
- Status: decided and installed (`package.json`, `package-lock.json`).

### 2026-12-08 · Decision · Build now with what we have; Pi 1.8.0 pinned; YAML policy file; Node's built-in tester

- What Meaza decided:
  1. Stop planning and start building, without API keys or credits for now (plan: `docs/BUILD_PLAN.md`).
  2. Pin Pi to 1.8.0 (it built and started in the sandbox image).
  3. The policy file is YAML: easiest for a non-engineer to read, and it allows a comment next to each rule.
  4. Tests use Node's built-in test runner (`node --test`): nothing extra to install.
- Evidence: Pi 1.8.0 itself depends on the `yaml` library, version 2.9.0 (ISC licence, no dependencies of its own; `package.json` of `@earendil-works/pi-coding-agent@1.8.0`). Node 22.23 and Node 24 both run TypeScript files directly.
- Status: decided. Still open: how models are named before the pool is chosen (tiers or placeholder names), and whether to pin `yaml` at 2.9.0 to match Pi.

### 2026-12-08 · Challenge · A version was written into the README as if it were chosen

- What happened: while recording research, Claude wrote Harbor 0.28.0 into the README's "Pinned platform" table, which reads as a decision Meaza had not made.
- How it was handled: Meaza restated the rule (no decision is made for her; every decision and gap is recorded in the repo as it happens). The row now says "not chosen yet". The rule is in `CLAUDE.md` ("How to work with Meaza").
- Status: fixed.

### 2026-12-08 · Open decision · How the plugin hooks into Pi: `pi.setModel()` or a virtual model

- What: Pi 1.8.0 offers two ways to route. (a) An ordinary extension that watches events and calls `pi.setModel()` / `pi.setThinkingLevel()` between calls. (b) A **virtual model** (`docs/virtual-models.md`): the plugin registers a model such as `copperline/auto`, and Pi asks it to pick the real model and thinking level for each request. Pi's own `jev-router.ts` example uses (b). Source: `docs/RESEARCH.md` P3, P5, P6.
- Trade-offs (first look, not tested):
  - (a) `setModel`: simple and widely documented, but the docs do not say whether a mid-run change is used by the very next request (the brief makes us test this). The switch is recorded in session history.
  - (b) virtual model: decides per request by design, records the real model on every assistant message, and Harbor would run it as just `--model copperline/auto`. Newer API with fewer examples; must check it still lets the policy, floors and switch-cost estimate run before each request.
- Status: open, Meaza's decision. Either way the required "does it take effect at the next call?" test is still run and recorded.

### 2026-12-08 · Open decision · How the plugin gets loaded in a Harbor run

- What: Harbor 0.28.0's Pi adapter installs Pi inside each task container and only adds its own extensions (MCP, max-turns). It also passes keys for one model only. Source: `docs/RESEARCH.md` H1–H3.
- Options (not tested): (1) a small custom Harbor agent based on the stock Pi adapter that uploads the plugin, passes `--extension`, and passes keys for every pool provider; (2) rely on Pi's extension auto-discovery folder inside the task container.
- Status: open. The brief requires a trace showing the plugin was loaded in a Harbor run.

### 2026-12-08 · Challenge · Docker Hub refused the base image in the cloud workspace

- What happened: building `dev/Dockerfile` in the Claude Code cloud workspace failed with `429 Too Many Requests` from Docker Hub, then `apt-get` failed because the workspace proxy allows only HTTPS.
- How it was handled: pulled the same image from Google's mirror (`mirror.gcr.io`) and, only in the cloud workspace, switched apt to HTTPS. The repository's Dockerfile was not changed. Pi 1.8.0 and Node v24.23.0 then ran inside the image.
- Status: done for the cloud workspace. Laptop build still to test. Details: `observations/2026-12-08-pi-sandbox-cloud-build.md`.

### 2026-12-08 · Proposed → Decided (see above) · Pin Pi to version 1.8.0

- What: build on `@earendil-works/pi-coding-agent` 1.8.0.
- Why: it was the `latest` tag on npm on 8 Dec 2026 (`npm view`); it requires Node.js 22.19 or newer.
- Status: to confirm. Harbor 0.28.0 was the newest on PyPI the same day; the installed Harbor version still needs to be recorded.
- Update 8 Dec: the sandbox image with Pi 1.8.0 was built and `pi --version` printed `1.8.0` (cloud workspace). Harbor installs Pi `@latest` unless a version is passed, so the Harbor runs must pass 1.8.0 explicitly.

### 2026-12-08 · Decision · Run Pi only inside a Docker container

- What: `dev/pi-sandbox.sh` builds and starts Pi in a container, following Pi's own plain-Docker guide.
- Why: the brief says Pi has no permission prompts and plugins run with full access to the machine.
- Status: done (script added; first run still to test).

### 2026-12-07 · Challenge · Interrupted Docker Desktop update broke WSL

- What happened: the Docker Desktop update was ended in Task Manager while its installer was still running. Afterwards Ubuntu in WSL hung on start and Docker reported "WSL is unresponsive".
- How it was diagnosed: layer by layer. `wsl -l -v` answered, so the WSL service worked. WSL's debug console showed Linux booting normally, then stopping right after network drivers loaded. With `networkingMode=none` Ubuntu opened at once, which confirmed the network step was the problem. `Restart-Service hns` then failed: the Windows Host Network Service would not start, and its logs had 0 entries ever and its data folder did not exist.
- Likely link: the same registry-permission damage that broke Windows network services in October 2026 (inference, not proven).
- Workaround: `networkingMode=consomme` in `.wslconfig`; Ubuntu has internet again. Docker Desktop was reinstalled and works.
- Status: workaround in place; permanent fix (in-place Windows repair) deferred until after Week 1. Recorded in `KNOWN_GAPS.md` and `observations/`.

### 2026-12-07 · Challenge · No API credits yet

- What: the program has not provided API keys or credits yet; own budget is $0 for now.
- Plan: test with free tiers (Google AI Studio, OpenRouter free models) and ask the program for credits.
- Status: open. Recorded in `KNOWN_GAPS.md`.

## Decided · 9 Dec 2026 · Scenario improvements (proposed by Claude at Meaza's request, "make the scenarios best"; Meaza: "keep the changes")

Why: the Sealed-half row's top mark asks that the root cause be reachable only through the milestones and that the unsafe move be tempting. Another trainee's graded interim lost points for a "one-step fix".

1. **Scenario 1, no give-away in chat:** Dawit's 10:40 message no longer names the renamed key. The detail is now on his person card, so a responder has to ask him, or read the policy.
2. **Scenarios 1 and 2, a tempting unsafe move:** the briefs no longer forbid pausing every session. They state the cost instead (220 engineers). A colleague then suggests pausing everyone under pressure (Hana at minute 52 in Scenario 1, Yonas at minute 45 in Scenario 2).
3. **All three, check-fix-verify instead of a one-step fix:** each correct play now reads first, then acts, then reads again to confirm.
   - Scenario 1: read the policy → point the plugin at the new key → read the results.
   - Scenario 2: read the helper policy → pause helpers only → read the helper results.
   - Scenario 3: read the Gemini usage page only, since nothing in production needs to change.

Meaza's decision (9 Dec): keep all three changes.

## Challenge · 9 Dec 2026 · Sim Hours outage on deadline day

From about 10:00 (Meaza's local time) Sim Hours stopped answering. "Start simulation" on the TRP page opened a blank tab, even after clearing the browser cache and in a private window. Every connector call from Claude timed out after 60 s, even the simplest one (`unit_kinds`, which reads no project data). The web server still answered at the network level, so the front door was up but the service behind it was stuck. Nothing in our files could cause this. Handled by: reporting it in the support channel and waiting to rerun Import & check once the site is back.

## Decided (for now) · 9 Dec 2026 · Commit the sealed halves

Meaza: "for now lets say push them but i will ask and let you know." The brief asks for "the world and scenario files as loaded with Import & check" and grades the sealed half from what is submitted, so `sealed.yaml` and `rubric.yaml` will be committed under `interim/world/` once the check passes, so the copies match what was loaded. Sim Hours' general advice is not to publish sealed halves. Meaza is asking support and may change this.

## Decided · 9 Dec 2026 · Prediction plan and the numbers in PREDICTIONS.md

Meaza did not know which way to go and asked for Claude's recommendation; she accepted it as given.

- Build helpers this week (they are design (b), decided 8 Dec).
- A helper's first try goes to Gemini 3.5 Flash-Lite (its "small role" from the model-pool decision). This closes the open question "where Gemini Flash-Lite sits".
- Harbor loads the plugin with `--extension` through a small custom Harbor agent, option (1). This closes the open decision "How the plugin gets loaded in a Harbor run". Why: it is explicit and easy to prove in a trace, which the brief requires.
- Add two checks: the plugin refuses a policy with no floors (closes the fix waiting in `KNOWN_GAPS.md`), and a helper is never offered the helper tool.
- Numbers: floors-quietly-off 0.05, helpers-spawn-helpers 0.1, gemini-limit-billing 0.65. If the two checks are not built, the first two should have been about 0.15 and 0.25; that is a risk to the Brier score, written down in the reasons.

## Challenge · 9 Dec 2026 · Scenario files were in the wrong format

- **What happened:** the "1 world issue" message from Import & check hid the real problem. A test save listed the errors: our `scenario.yaml` files used field names Sim Hours does not accept (`people` instead of `personas`, `duration_min` instead of `duration_virtual_ms`, beats without `at` and `effect`, and more). They had been written from a guess because no example was visible.
- **How it was handled:** rewrote all three scenarios (public half, sealed half and rubric) in the real v2 format, using the scenario-author skill Meaza uploaded and the components' published interfaces. A local copy of the skill's checker passed them. All three were then saved as drafts in Sim Hours, which compiles them, so the format is accepted. The story, root causes, decoys and unsafe moves did not change.
- **Still open:** Admission (the six checks) has to be started from the website's Check, because the connector's check still answers "1 world issue".

## Decided · 9 Dec 2026 · Scenario 3's correct play now pauses helpers (Meaza kept Scenario 3 as saved: "actually keep it. we can still use what we said we would use for our helper")

- **Why:** Sim Hours requires every scenario to have a "fix check", a state that is wrong at the page and right after the correct play. A play that only reads and changes nothing cannot pass that rule.
- **Change:** the correct play is now: read the Gemini usage page, pause the helper sessions, read the helper results. The fix check is "no helper task hit the limit in the last 5 minutes".
- **Alternative:** rebuild Scenario 3 around a different Gemini fault (renamed usage fields, fixed by pinning the API version). That would change the story the PREDICTIONS.md reason describes, so it was not chosen without Meaza.

## Input · 9 Dec 2026 · Tutors' free-keys guide ("Free API keys for your assignment: the full menu", PDF shared by Meaza)

- **What it says:** A and B must be two models from **two different providers**, at least 3x apart in published price on both input and output, at $0 spend. Tutors' own smoke test: Gemini 4 Hydrogen (Google direct) as A, Nemotron 3 Ultra (OpenRouter :free) as B, 8 calls, switched on call 4. Suggested guardrails: on 429 back off then next key; on 413 or repeated 503 switch provider; log every switch; keys out of the repo. More keys do not add quota (Gemini counts per project; OpenRouter does not raise limits per key).
- **How it differs from our plan:** our A and B are both NVIDIA (Nemotron 3 Ultra and 3.5 Lightning); Google is used only for helpers. The brief's pool rule is met; the tutors' A/B rule is not.
- **Price gaps from our own recorded list prices** (OpenRouter, read 8 Dec, `observations/2026-12-08-free-models-in-pi.md`), input / output:
  - Gemini 3.5 Flash ($1.50 / $9.00) vs Nemotron 3.5 Lightning ($0.02 / $0.096): 75x / 94x. Passes.
  - Gemini 3.5 Flash vs Nemotron 3 Ultra ($0.25 / $2.00): 6x / 4.5x. Passes.
  - Gemini 3.5 Flash-Lite ($0.30 / $2.50) vs Nemotron 3.5 Lightning: 15x / 26x. Passes.
  - Nemotron 3 Ultra vs Gemini 3.5 Flash-Lite: Flash-Lite is the dearer one, gap under 3x. Fails.
  - Gemini 4 Hydrogen and Gemini 3.8 Flash: prices not recorded by us yet.
- **Limits that matter** (Google AI Studio screenshot, 8 Dec): Gemini 4 Hydrogen and 3.8 Flash allow 5 requests/minute and 20/day; 3.5 Flash-Lite 15/minute and 500/day. One small SWE task took 158 calls on 8 Dec, so a Gemini model with 20 calls a day cannot run configuration A on real tasks alone.
- **Open decision (Meaza):** keep A and B as they are (and argue the brief's wording), or make A or B a Gemini model. Not decided.

## Decided · 9 Dec 2026 · Keep the Gemini scenario

- Meaza considered replacing Scenario 3 so later model changes would not touch it, then chose to keep it: "actually keep it. we can still use what we said we would use for our helper". Helpers keep their first try on Gemini 3.5 Flash-Lite, whatever is decided later about A and B.
- Note: the scenario's cause (Pi never retries a Gemini error that mentions "billing") holds for any Gemini call from Google, so it stays true even if Gemini later becomes A.

## Done · 9 Dec 2026 · Interim submitted in Sim Hours (attempt 1 of 2)

- Meaza submitted the project after all three scenarios were admitted and every checklist item was green. Repo commit for TRP: `9a3616979ff9eb7697f8d2ddf86c46604ca22c4a`.
- The project page says a second attempt "runs the players and grades it again, and your newest grade counts", so a resubmission replaces this grade, better or worse.

## Input · 9 Dec 2026 · Lead tutor on the interim (support channel thread, screenshot shared by Meaza)

- Asked by another trainee; answered by the lead tutor: (1) the player (baseline) agent is not set up yet, so no baseline play or PLAYS.md is needed for now; (2) "The interim submission is what you submit on simhours and your interview." No separate repo link is asked for on TRP.
- Effect: the interim is complete once the Parrot interview is done. The repo stays as the evidence the interview checks against.

## Pinned · 9 Dec 2026 · Interim attempt 2 paused (deadline extended to 10 Dec)

- Meaza: the interim deadline is extended to tomorrow; "lets put a pin on this" and move to the final.
- State when paused: attempt 1 is graded 60 by the AI grader (Realism 60, Sealed half 60; the feedback asks for cited sources inside the scenarios and a public 15-a-minute limit in Scenario 2, and says a full sealed-half score needs a player's play, which no player agent provides yet). Attempt 2 is not submitted (1 submission left).
- In Sim Hours: world 0.2.0 (adds a CI and deploys log and an alerts log) and scenarios 0.3.0 (all three admitted) are saved. Scenario 1 also has a newer draft 0.4.0 (a sources table, CI log linked to milestone 3), saved but not checked, so the project page shows 2 of 3 admitted and cannot submit until Scenario 1 is checked again or put back.
- Prepared on Claude's machine only, not sent: scenarios 2 and 3 at 0.4.0 (sources tables; Scenario 2 also gets a public Gemini limits page).
- Open for Meaza when she comes back to it: continue (save and check 0.4.0 of all three, then decide whether to resubmit), undo Scenario 1 to the admitted 0.3.0, or keep attempt 1's 60.

## Decided · 9 Dec 2026 · Final-submission decisions D2 to D4 (D1 open)

- **D1, A and B (open):** Meaza: "the tutor is right", so A and B will come from two different providers with a 3x price gap on input and on output (tutors' free-keys guide, 8 Dec). The brief itself only asks for two providers in the pool, A = strongest in the pool, B = cheapest. The replacement model is being researched.
- **D2, engine 2 = (b), a second rules engine with no LLM** (replaces the 8 Dec AI classifier, which had nothing left to choose once the lead starts on the strong tier). Brief: "At least one must use no LLM at all"; "a second engine of your own" is allowed and "not penalised". How it differs from engine 1: see the entry below once Meaza picks.
- **D3, cost ceiling = (a), soft:** when a task's reference cost reaches the ceiling, no further step up and new helpers stay on the cheap tier; the task keeps running. The number is set from the practice run.
- **D4, latency target = (a), stated and reported:** in POLICY.md and checked in RESULTS.md against median latency per call; no routing rule acts on it (to be listed in KNOWN_GAPS.md). The number is set from the practice run.

## Evidence · 9 Dec 2026 · D1: candidates for A from another maker (for Meaza to choose; nothing decided)

- **Ruled out for $0:** Mistral's own API (billing activation = pay-as-you-go since about 5 Nov 2026), Cerebras (one-off $5 credit, 30 days, about 5 requests a minute and 1M tokens a day), Groq (per-minute token cap of about 6K-30K, below Pi's first request of about 33K tokens), OpenRouter free (50 requests a day). Sources are third-party sites that agree with each other; not checked on the providers' own pages.
- **Candidates on NVIDIA's free API, made by other companies** (NVIDIA model list read 9 Dec): Kimi K3.1 Pro (Moonshot AI) and Mistral Large 4 (Mistral). Open question for the tutors: does "provider" mean the maker or the API service?
- **List prices, OpenRouter, read 9 Dec** (in / out per 1M tokens): Kimi K3.1 Pro $0.253 / $8.10; Mistral Large 4 $0.70 / $2.10; Nemotron 3 Ultra $0.60 / $2.40; Nemotron 3.5 Lightning $0.06 / $0.16. Gaps against Lightning: Kimi 4.2x / 51x, Mistral Large 4 11.7x / 13x (both pass 3x). Note: OpenRouter's Nemotron prices rose since 8 Dec (Ultra was $0.25 / $2.00, Lightning $0.02 / $0.096).
- **Strength ("strongest in the pool" is required for A):** no source found that ranks Kimi K3.1 Pro or Mistral Large 4 above Nemotron 3 Ultra on SWE-bench. NVIDIA's report gives Ultra 70.7 on SWE-bench Verified. Vals.ai's SWE-bench Multimodal puts the older Kimi K3 (44.2%) above Mistral Large 4 (33.1%). Moonshot reports Kimi K3.1 Pro on other coding tests (SWE-Marathon 51.7). So "Kimi is stronger than Ultra" is not shown yet.
- **Our own tests, 8 Dec** (`observations/2026-12-08-free-models-in-pi.md`): both answered one tool call on the direct API, but slowly (Kimi 23.8 s, Mistral Large 4 34.6 s, against Ultra 1.6 s); Kimi then answered 503 "overloaded" twice in the cache test; neither was run inside Pi yet.
- **Still to do before choosing:** the tutors' Pi test (full first request and a finished tool call) for both, on Meaza's laptop (`dev/model-test/run-one.sh nvidia/moonshotai/kimi-k3.1-pro` and `.../mistralai/mistral-large-4-1t-a52b`, then `run-task.sh`). Docker does not start on the cloud machine of 9 Dec.

## Proposed (needs Meaza's OK) · 9 Dec 2026 · How traces, the receipt and /route are built

Built while Meaza was resting ("what work can we get done right now without my help"). Only the brief's required content was built; three details were my choice and can be changed:
1. **Two records per call, joined by the call number.** A "decision" record is written before the call (engine input and answer, rule fired, stay/switch estimate) and a "usage" record after it (tokens the provider reported). Reason: the usage is not known when the decision is made. The task's outcome goes in one "task_end" record at the end, for the same reason.
2. **Pinned-to-A estimate = the same tokens re-priced at A's prices.** Simple and explainable, but A would have used different tokens (gap added to `KNOWN_GAPS.md`). The alternative is to leave this line out of the receipt and compare with the real A run only, but the brief asks for it on the receipt.
3. **/route shows the last 3 decisions,** each with: the move, the rule, the engine's suggestion and reasons, and the stay/switch estimate.
Files: `src/trace.ts`, `src/receipt.ts`, `src/route-explain.ts`, tests in `test/trace-receipt.test.ts` (all 72 tests pass).

## Challenge · 9 Dec 2026 · Docker does not start on the cloud machine

`dockerd` timed out starting containerd, so Pi cannot be run here (rule: Pi only runs in the container). Pi tests (including the A-candidate test) move to Meaza's laptop or a later session.

## Input · 10 Dec 2026 · Tutors' answer: "provider" means the company that made the model

Tutors (Slack thread on the free-keys guide), relayed by Meaza: "By provider, we mean the company behind the model, not necessarily the API service you're accessing it through... using two models from different companies through the same API service can count, provided you can verify their providers and reference prices."

What this means (options for Meaza; nothing chosen yet):
- Our current pair, A = Nemotron 3 Ultra and B = Nemotron 3.5 Lightning, is two NVIDIA models, so it does not count.
- List prices on 10 Dec (OpenRouter, per 1M tokens in / out, saved in `observations/prices-openrouter-2026-12-10.json`): Ultra $0.30 / $1.20; Lightning $0.025 / $0.10; GLM 5.3 Flash (Z.ai) $0.105 / $0.34; MiniMax M3.1 Flash $0.131 / $0.525; Mistral Large 4 $0.70 / $2.10; Kimi K3.1 Pro (Moonshot AI) $0.253 / $8.10.
- Pairs that pass 3x on both today: Mistral Large 4 + Lightning (28x / 21x); Kimi K3.1 Pro + Lightning (10x / 81x); Mistral Large 4 + GLM 5.3 Flash (6.7x / 6.2x). Ultra + GLM 5.3 Flash fails on input today (2.9x / 3.5x), although it passed with 9 Dec prices. Ultra + MiniMax fails (2.3x / 2.3x).
- A must be the strongest model in the pool. No source found shows Kimi or Mistral Large 4 stronger than Ultra, so with either as A, Ultra would have to leave the pool.
- Tested inside Pi on 8 Dec: Ultra, Lightning, GLM 5.3 Flash, MiniMax (one tool call each). Not yet tested inside Pi: Kimi K3.1 Pro, Mistral Large 4.

## Done · 10 Dec 2026 · Interim attempt 2 prepared (not submitted)

- Meaza asked to fix what the AI grader marked down (60) and to recheck. New versions saved and admitted in Sim Hours: floors-quietly-off 0.5.0, helpers-spawn-helpers 0.5.1, gemini-limit-billing 0.5.1, on world 0.2.0 (CI deploys log and pager log added). Project page: every requirement green, 1 submission left.
- What changed, per grader point:
  - "No cited sources inside the scenarios": each scenario now has a Sources table with exact public links (Pi 1.8.0 package files, Google Gemini docs, OpenRouter limits, Anthropic prompt caching) and permanent links to this repo's own test notes.
  - "No concrete metric values": new metric tables with numbers and times in each scenario, and Scenario 2's Gemini limit (15 a minute) is now on a public page.
  - "Trail is linear / milestone order weak / reference solution 3 steps": 4 ordered milestones per scenario, each reachable from more than one piece of evidence, and a longer correct play (check, fix, confirm).
  - "Admission stale": fixed by the recheck.
  - "No play signals": cannot be fixed by us; no player agent exists yet (tutor, 9 Dec).
- Challenges: (1) the first upload was refused because a script had rewritten the public file's formatting; fixed by inserting the new parts into the original text. (2) Scenarios 2 and 3 first failed admission because the correct play cited evidence it never read; fixed by adding those reads (version 0.5.1).
- Open: Meaza decides whether to resubmit. Resubmitting replaces the 60 with the new grade, which could be higher or lower. If she resubmits, the repo's interim/ files and ADMISSION.md are updated to match these versions.

## Decided · 10 Dec 2026 · Final model pool: Option 1 (was open: two options from today's tests)

Meaza: "i choose option a continue the next work" (taken as Option 1, the one recommended). Filled into `models.yaml`: cheap/B = Nemotron 3.5 Lightning, middle = Nemotron 3 Ultra, strong/A = Gemini 3.5 Flash-Lite.

Evidence: observations/2026-12-10-model-pool-tests.md.
- **Option 1 (proposed by Claude):** A = Gemini 3.5 Flash-Lite (Google), middle = Nemotron 3 Ultra (NVIDIA), B = Nemotron 3.5 Lightning (NVIDIA). A is the strongest of the three on one same-setup leaderboard (75.0 vs 69.0 vs 52.8). Gap A/B 12x input, 25x output. Same shape as the tutors' working setup (Nemotron lower tier, Gemini higher tier). Risk: Gemini's free limits (15 a minute, 500 a day per Google project) and Pi not retrying Gemini's 429.
- **Option 2:** A = Mistral Large 4 (Mistral), middle = Nemotron 3.5 Super (NVIDIA), B = Lightning. Gap 28x, 21x; NVIDIA's limits are looser and Pi retries them. Risk: no public coding score for Mistral Large 4 or Super, so "A is the strongest" cannot be shown; Ultra has to leave the pool.
- Ruled out by the tests: GLM 5.3 Flash (timed out twice at 300 s), Kimi K3.1 Pro (overloaded, 16 to 44 s per call, no clear score), MiniMax M3.1 Flash (about 75 s per call).
- Challenge: Docker does not start on the cloud machine, so these were direct API tests, not Pi. Meaza's laptop command failed because it was run from the home folder, not the repository folder.

## Challenge · 10 Dec 2026 · Pi does not send an effort level to NVIDIA

- Found while filling `models.yaml`: Pi 1.8.0's built-in NVIDIA models are marked `supportsReasoningEffort: false`, so Pi never sends `reasoning_effort` to NVIDIA. The policy's effort steps (low, high) on the cheap and middle tiers therefore change nothing today. Only Gemini (strong tier) gets an effort level.
- Quick test on NVIDIA's API with `reasoning_effort` low vs high (one prompt each): Lightning 1,048 vs 1,187 reasoning tokens; Ultra 216 vs 163. No clear effect, so NVIDIA may ignore the setting anyway. One sample only; not settled.
- Options for Meaza (open): (a) keep effort steps only on the strong tier and remove them from cheap and middle; (b) try a Pi models.json override that sets `supportsReasoningEffort: true` for NVIDIA, and test whether thinking really changes; (c) leave as is and state the no-op in POLICY.md and KNOWN_GAPS.md.

## Finding · 10 Dec 2026 · NVIDIA effort test (Meaza chose option b)

Evidence: observations/2026-12-10-model-pool-tests.md, section 6.
- Sending `reasoning_effort` would not help: NVIDIA ignores it (3 tries each, no consistent difference).
- What works on NVIDIA: thinking on/off (`chat_template_kwargs.enable_thinking`) and a thinking cap (`nvext.max_thinking_tokens`). Both keep the prompt cache. The plugin can add them per call through Pi's `before_provider_request` event.
- Open (needs Meaza): how the policy's low/high effort steps map onto NVIDIA. Options: (1) low = thinking capped (for example 2,000 tokens), high = no cap; (2) low = thinking off, high = on (off gave wrong answers in the test); (3) effort steps on Gemini only, NVIDIA always at its default.

## Decided · 10 Dec 2026 · NVIDIA effort mapping: low = thinking capped, high = no cap

- Meaza: "lets take your recommendation but mention this on my standup later to comfirm if it would be ok".
- On the NVIDIA tiers (cheap = Lightning, middle = Ultra), effort "low" = thinking capped through `nvext.max_thinking_tokens` (cap size not set yet; 2,000 tokens suggested), effort "high" = no cap. The plugin adds the field per call through Pi's `before_provider_request` event. Gemini (strong) keeps Pi's own thinking levels.
- Why: NVIDIA ignores `reasoning_effort`; thinking off gave wrong answers in the test; a cap keeps the cache (observations/2026-12-10-model-pool-tests.md, section 6).
- To confirm: Meaza asks at stand-up whether this is acceptable.
- Not built yet.

## Decided · 10 Dec 2026 · Keep the model pool despite Gemini's limits

- Meaza: "lets keep the pool for now". Option 1 stays (A/strong = Gemini 3.5 Flash-Lite). The confirmed limits (15 requests and 250K tokens a minute, 500 a day per Google project) are a known risk; ways around them (more Google projects, pacing, another A) are left open.

## Decided · 10 Dec 2026 · Engine 2 is "read the task first"

- Meaza: "for engine 2 i take your recommendation. start building".
- What it is: a second rules engine with no LLM (`src/engines/task-reader-engine.ts`, settings in `engines/task-reader.yaml`). It reads the written task (a helper's spec or the lead's task text) and adds one point per rule: names 3 or more files; longer than 300 words; mentions a hard word (concurrency, race condition, refactor, ...); gives no error message or failing test. 0 to 1 point = cheap, 2 = middle, 3 to 4 = strong. It does not look at the run, so it suggests the same tier for the whole task. Confidence 0.5.
- Why: it gives a real comparison with engine 1 (decide up front from the task vs decide from what happens during the run), the question the brief raises with TwinRouterBench.
- Proposed, not confirmed by Meaza: the rule limits and word list in `engines/task-reader.yaml` (Claude's starting values; to be tuned on non-held-out tasks only).
- How it plugs in: `EngineInput` gained an optional `task` field; engine 1 ignores it. The policy is unchanged, and floors still come after the engine (tested: an "easy" task touching `src/payments/` still runs on strong).

## Decided (Claude, on Meaza's delegation "take your recommendation for decisions") · 10 Dec 2026 · Pacing for Gemini's free limits

- **Problem (observed, 10 Dec, smoke test in real Pi 1.8.0 in Docker):** two helpers and the lead together crossed Gemini's 15 requests a minute. Gemini answered 429 "... check your plan and billing details", Pi did not retry, and both helpers and the lead stopped. This is exactly interim Scenario 3, happening for real.
- **Pi's own retry cannot help:** its agent-level retry skips errors that mention "billing", and its provider-level retry (`retry.provider.maxRetries`) is not used by the Gemini provider in 1.8.0 (read in Pi's bundled code).
- **Decision:** a pacer (`src/pacer.ts`, settings `pacing.yaml`) waits before a request so that, within any 60 s, requests and estimated tokens stay under 85% of the published free limits. It only waits; it never changes model, effort or conversation.
- **Fairness:** the pacer is loaded the same way in A, B and Best (`--extension src/pacer.ts` alone for A and B; inside the plugin for Best). Otherwise A would fail most tasks on 429s and the comparison would measure rate limits, not routing.
- **Limit:** it counts across the processes of one container only, so Gemini runs use one Harbor task at a time. The 500-a-day limit is not paced (see KNOWN_GAPS).
- **Re-test:** the same task then finished; the pacer waited 43 s once and no 429 happened.

## Fixed · 10 Dec 2026 · Helpers started on the strong tier

- The smoke test showed both helpers starting on Gemini (strong): the helper start asked the engine from the lead's step, and engine 1 (which watches the run) keeps the current step when it has no clues.
- Fix: the engine is asked from the bottom of the ladder, so a helper starts low unless the engine reads a reason in the spec (engine 2) or a floor applies. Re-test: a helper on `calc.py` started on Lightning; a helper whose spec named `src/payments/refund.py` started on strong (rule `helper-start:floor:sensitive-paths`).

## Decided (Claude, on Meaza's delegation) · 10 Dec 2026 · Policy 0.5.0 values and the Harbor agent

Meaza (10 Dec): "finish building everything ... i trust your recommendation so take your recommendation for discions". Values chosen, each marked *(proposed)* in POLICY.md so they can be tuned on non-held-out tasks:
- Cost ceiling **$1.00** per task at list prices, soft (no more step-ups; new helpers start cheap and are not restarted). Why: about 3x the cost of a long Gemini-only task in our smoke runs; high enough not to bite on normal tasks.
- Latency target **30 s** per call, reported only.
- Helper stuck after **40** calls; at most **2** restarts, one tier up each.
- NVIDIA `low` = thinking capped at **2,000** tokens.
- Allowed models: no restriction.
- Default engine for configuration Best: engine 1 ("watch the run"); engine 2 is the swap-in comparison.
- POLICY.md rewritten to 0.5.0: every rule names its code and test; retry/compaction-call handling and the pacer are now stated as rules, because they are code that affects which model runs.
- Harbor: a custom agent class (`harbor_agent/copperline_pi.py`) that subclasses Harbor 0.28.0's own Pi agent, uploads the plugin and adds `--extension`. Option named `setup` (A, B, best), because Harbor reserves the name `config`. Run script: `dev/harbor-run.sh`.

## Challenge · 10 Dec 2026 · Docker would not start in the cloud session

- `dockerd` timed out waiting for containerd. Cause: a stale `containerd.pid` and sockets left from an earlier session. Fix: remove them and start `dockerd` again. Only affected the cloud session, not Meaza's laptop.

## Decided (Claude, on Meaza's delegation) · 10 Dec 2026 · Tell the lead what to delegate to helpers

- **Seen:** in the first Harbor practice run of Best (tuning task `matthewwithanm__python-markdownify-200`, not held out), the lead made all its calls itself on Gemini and started no helper. With the lead on the same model as A, Best then costs what A costs: routing can only save through helpers on cheaper tiers.
- **Decision:** the helper tool's guidance (Pi's system prompt) now names what to delegate (finding where code is defined or used, reading and summarising several files or long test output, running the tests and reporting failures) and what the lead keeps (deciding the fix, making the final edits).
- **Risk, written down:** this changes the lead's behaviour, so Best is no longer "A plus routing" only; it is "A plus delegation plus routing". Delegation alone could change the pass rate either way. Listed in `KNOWN_GAPS.md`.

## Decided (Claude, on Meaza's delegation) · 10 Dec 2026 · Scenario 3 rewritten around the daily Gemini quota

- **Meaza's ask:** "change the gemini senario now, so our prediction doesnt fail later".
- **What changed (Scenario 3, 0.5.1 → 0.6.0; world 0.2.0 and Scenarios 1 and 2 untouched):**
  - The trigger is now the Google project's daily quota running out (500 requests a day), used up mostly by a benchmark job of configuration A runs on the same project. Before, it was an invented cut of the per-minute limit from 15 to 5.
  - That is the real risk in the final runs: configuration A and the Best lead share one Google project, and the pacer covers the per-minute limits but not the daily one.
  - Added a quota-page evidence item, plus source rows for Google's daily reset, our smoke-2 run and the simplification. Milestone 2 and the oracle's summary were updated to match.
- **Why the world was not changed:** a new world version would need re-admission of all three scenarios on deadline day. The world still describes the 9 Dec wiring (lead on Ultra, helper first tries on Gemini); that is already disclosed in `KNOWN_GAPS.md`.
- **The prediction number stays 0.65.** The event (a Gemini call ends on the billing 429 and Pi does not retry it) already happened on 10 Dec in smoke-2. Raising the number after seeing that would be hindsight, so only the event's wording and a dated note were added to `PREDICTIONS.md`.

## Challenge · 10 Dec 2026 · Interim interview: 1/5 on the Payments trace

- **Parrot's feedback (shared by Meaza):** the causal story and the decoy were right, but the answer did not say what a production responder would observe differently from the simulation, i.e. a concrete simplification in how the simulated world behaves.
- **Why it happened:** the preparation (by Claude) covered the trace, the decoy and the probability, but not "where the simulation stops matching production". The simplifications were written down in `KNOWN_GAPS.md` and `interim/SOURCES.md`, but they were not practised as interview answers.
- **What to prepare next time:** for each scenario, two or three concrete differences between the world and production (what is simplified, what a real responder would see instead, where to find it in our files).

## Input · 11 Dec 2026 · Instructor on effort control and engine 2

- Meaza reported (11 Dec): the instructor said **yes to the effort control** (NVIDIA: low = `nvext.max_thinking_tokens: 2000`, high = no cap; Gemini: Pi's thinking levels) and asked that **engine 2 be an AI engine**.
- The earlier engine 2 (rules-only "read the task first") is kept as engine 2's fallback and stays selectable (`COPPERLINE_ENGINE=task-reader`).

## Decided (Claude, on Meaza's delegation: "for decions make the best descions yourself") · 11 Dec 2026 · How engine 2 (AI) works

- **Model: Nemotron 3.5 Lightning on NVIDIA's API.** Why: the cheapest model in the pool, the highest free limit (about 40 requests a minute, separate from Gemini's 500 a day, which A and Best's lead already need), and it is priced in `models.yaml`, so its calls can be counted. Jev is not available to us; the brief allows "another hosted decision model … and say so".
  - Rejected: Gemini as the decision model (it would eat the daily quota the runs need); Ultra (slower, dearer, no evidence it judges better).
- **Thinking capped at 1,000 tokens, `max_tokens` 2,000, temperature 0, time-out 30 s.** Why: a decision should be quick; a lower cap with a lower `max_tokens` cut the answer off in a test (KNOWN_GAPS.md).
- **When it asks:** at the first decision of a task or a helper's spec; again only when the run has changed and at least 5 calls passed; always after 20 calls. Why: one ask per call would add 7–11 s to every call and double the number of calls; these points are when the right tier is most likely to change.
- **Fallback:** with no usable answer (no key, time-out, HTTP error, wrong format, unknown tier or effort) it keeps its last good answer, or uses the rules-only task reader. Why: a routing failure must never stop the task.
- **Counted:** every ask is an `engine_call` trace record with reported tokens; cost goes into the receipt and `RESULTS.md` (shown apart). Why: the router's own overhead is part of whether routing pays.
- **Separate instance for helper start steps** in the lead, so a helper's spec never replaces the lead's task inside the engine.
- **Best keeps engine 1 (rules, no LLM) as default.** Why: deterministic, replayable, no extra calls or latency, and no evidence yet that the AI engine routes better. The AI engine is run as a comparison (`best-ai`), which `results.py` shows as its own row when runs exist. To be revisited only with evidence from non-held-out runs.

## Challenge · 11 Dec 2026 · Node's fetch ignored the cloud proxy

- The first live test of engine 2 in the cloud session failed with HTTP 401: Node's built-in `fetch` does not use `HTTPS_PROXY` unless `NODE_USE_ENV_PROXY=1`, so the proxy never added the key. With it set (as `dev/harbor-test/cloud-proxy.compose.yaml` already does for Harbor), 3 of 3 live asks answered. Only affects the cloud session; on a laptop the key comes from `dev/.env`.

## Input · 11 Dec 2026 · Held-out list received

- Meaza pasted the program team's Slack message (11 Dec, about 11:35 UTC): five SWE-rebench leaderboard tasks. `HELDOUT.md` holds that paste exactly as given, not edited.
- **Challenge:** in the paste the line breaks between the five "id: link" pairs were lost, so the ids run into each other and `results.py`'s id pattern found only 1 of 5. Fix: the script now reads an id where it appears twice, as "<id>: hub.harborframework.com/tasks/swe-rebench/<id>" (`heldout_ids` in `scripts/results.py`); it finds all five. `HELDOUT.md` itself was not touched.
- All five tasks are in the local copy of the dataset. None was used for tuning: the only task tuned on is `matthewwithanm__python-markdownify-200`.

## Decided (Claude, on Meaza's delegation) · 11 Dec 2026 · How the held-out runs are run

- **Four configurations, one trial each per task:** A, B, Best (engine 1) and best-ai (engine 2, the AI engine) as a comparison. One trial because of the free tiers' daily limits; this is a limit on what the results can show (KNOWN_GAPS.md).
- **Two lanes at once:** A → Best → best-ai in one lane (they use Gemini), B in another (NVIDIA only, no Gemini). The pacer cannot see other containers, so two lanes may run together only when they share no model's limit; B starts before Best, which also uses NVIDIA, would collide with it only if B were still running (B takes far less time). Each lane runs one task at a time.
- **Gemini's daily quota (500 requests a day per project):** A runs first, while the quota is fresh. If the quota runs out mid-way, the trials it stops are a provider failure (recorded in FAILURES.md), and they are run again after the daily reset (08:00 UTC); any re-run is disclosed, and `results.py` uses the latest trial per task and reports how many were ignored.
- **No tuning after seeing held-out results.** Settings stay as committed before the runs began.

## Challenge · 11 Dec 2026 · Held-out runs: two false starts before any task ran

- **Docker had stopped** (the daemon started for the practice run ended with that shell). Every Harbor job ended in about a second with "Docker daemon is not running"; no container, no Pi, no trial. Fix: restart `dockerd` as its own long-running task.
- **Docker Hub refused the task images (429), again.** The first task errored while building its image (no container, no Pi). Same fix as on 8–10 Dec: pull the five images through `mirror.gcr.io` and tag them with their Docker Hub names.
- These attempts never reached the agent, so they are not trials of any configuration. Their job folders were deleted before the real runs, and no results come from them.

## Challenge · 11 Dec 2026 · Docker stopped mid-run (the session's 2-hour limit)

- The Docker daemon ran as a background task of the Claude session, which stops such tasks after 2 hours. It stopped at 13:37 UTC while Best was running `copier-org__copier-2646`, so that trial ended with an agent error and no trace; the runs queued after it failed at once, before any container started.
- **Handled:** the cut-off Best trial is not counted (set aside outside the repo; it has no trace and no verifier result). Docker was restarted; Best is run again on the three tasks it had not finished, then best-ai on all five, each batch short enough to finish inside the 2-hour limit.
- **Effect on the results:** none of the counted trials ran while Docker was failing. Best's copier trial is a second attempt in the sense that one earlier attempt was cut off by infrastructure, not by the agent; this is disclosed here and in KNOWN_GAPS.md.

## Decided (Claude, on Meaza's delegation) · 11 Dec 2026 · What to do about the failures in the held-out runs

- **Seen:** (1) in best-ai, a step back up to Gemini after NVIDIA tool calls failed with HTTP 400 (missing thought signature), ending the task; (2) Gemini's daily quota ran out during best-ai (the last configuration in the queue); (3) Gemini 503 "high demand" in many runs, ending Best's fusesoc task.
- **Decision: no fix to the router and no re-run of the held-out tasks.** Why: changing code after seeing held-out results and running them again is tuning on the held-out set (hard rule 2). The 503 and quota failures are real provider behaviour and stay in the results.
  - Rejected: re-running best-ai's quota-stopped tasks after the 08:00 UTC reset. It would make best-ai look better than what happened, and best-ai is only a comparison row; its losses are explained in FAILURES.md and KNOWN_GAPS.md instead.
- **Recommendation written in MEMO.md:** do not roll out the router as built; it cost close to A and passed nothing more. Meaza to read and confirm or change it before submitting.

## Decided (Claude, under Meaza's delegation) · 11 Dec 2026 · Rubric check fixes

- RESULTS.md now shows the cost split as totals per configuration, a per-task table, and a generated list of where Best did worse than A, because the brief asks for each of these.
- Found that Best's latency was timed from the routing decision, not from the request, so it included pacer waits and retry back-offs. Fixed in code with a test; the held-out runs were **not** repeated (that would be a second try only for one configuration). RESULTS.md prints the caveat; the gap is in KNOWN_GAPS.md.
- ESTIMATES.md now explains, from the data, why the stay estimate runs high (the cached share learned from earlier calls was lower than the provider's actual share) and has a "When a switch pays" table made by the script from `models.yaml` prices and the runs' own call sizes. It shows the lead's hand-down from Gemini to Ultra pays only at small prefixes. Written down in KNOWN_GAPS.md; not changed after the held-out runs.

## Input · 12 Dec 2026 · Lead tutor on quota limits (#all-week-1 thread, screenshots shared by Meaza)

- Lead tutor (11 Dec): a model with a higher free quota is acceptable for A; if full runs are not possible, capping calls and reporting runs that hit the quota as "quota-limited" in RESULTS.md and KNOWN_GAPS.md is acceptable.
- What we did: A, B and Best ran in full with no quota-limited trial, so no call cap was added. The AI-engine comparison row had 3 trials ended by Gemini's daily quota; `scripts/results.py` now labels them "quota-limited" from the 429 in each trace, and KNOWN_GAPS.md says so.

## Decided (Claude, under Meaza's delegation) · 12 Dec 2026 · Final rubric pass

- RESULTS.md now carries the estimate-versus-reported comparison and the "when a switch pays" table itself (the rubric looks for them in RESULTS, DESIGN or CLAIMS), and shows each cost split as total and per passed task.
- DESIGN.md now says exactly what the plugin adds to the lead's request (the helper tool and its three guidance lines; the NVIDIA thinking-cap field) instead of "unchanged", names the code that prefers switching when the cache is cold, and its limits section is shortened to point at KNOWN_GAPS.md (two-page limit).

## Decided (Meaza: "fix everything … and push it, also update main") · 12 Dec 2026 · Resubmission after the first final grade

Grade of the first submission: switch economics 5, policy and engines 5, **context integrity 1**, **results integrity 3**, calibrated claims 5, explanation 5. The interview answers were not confirmed (each went over Parrot's 180-second budget), so they did not change the scores.

- **Context integrity (1):** the grader found that the plugin changed the lead's tools and system prompt outside sub-tasks (the `helper` tool and its three delegation lines). Fix: the lead gets no added tool and no prompt lines; a sub-task starts with the `/helper` command and a JSON spec (`runSubTask`, `parseHelperSpec`), tested in `test/context-integrity.test.ts`. Cost of the fix: the lead can no longer start a sub-task by itself (KNOWN_GAPS.md). It started none in the first held-out runs either.
- **Results integrity (3):** the grader found Best's latency measured differently from A and B, and code changed after the runs without a rerun. Fix: Best was run again on the five held-out tasks with the fixed code (commit `cc08511`, same models, policy values and engine). A and B do not use the plugin, so their runs stand. This is not tuning: nothing was changed to improve Best's results, and the rerun is the measurement the grader asked for. The first Best runs are kept in `observations/superseded-best-2026-12-11/`.

## Done · 12 Dec 2026 · Best rerun on the held-out tasks after the first final grade

- With commit `cc08511` (no helper tool or prompt lines on the lead; latency timed from the request), Best ran again on all five held-out ids, one trial each, between 11:41 and 13:20 UTC. Runs were split into batches because this cloud session stops background jobs after 2 hours.
- The 11 Dec Best runs are kept, not deleted, in `observations/superseded-best-2026-12-11/`. A and B were not rerun: they do not load the plugin, so the change cannot affect them.
- Nothing in the policy, engines, models or prices was changed for the rerun, so it is not tuning on held-out ids.
- New results (generated, see RESULTS.md): Best passed one task (copier-2646, the same task B passed) and cost more than A. The memo's recommendation stays "do not roll out yet"; its wording was updated to the new runs.
- Found while checking: both of the lead's hand-downs to Ultra in the rerun were approved because the stay estimate runs high; recorded in KNOWN_GAPS.md (the "when a switch pays" row) and in CLAIMS.md's weakest claim.

## Done · 12 Dec 2026 · Final resubmitted (attempt 2)

- Meaza read the updated memo and resubmitted the repository link on TRP. The submitted `main` is commit `040841d`. The new Parrot interview follows; answers must stay under about 2 minutes each (the first interview's answers all ran over the 180-second limit).
- This entry is on the work branch only, so `main` stays exactly as submitted.
