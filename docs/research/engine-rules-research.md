# Research: start tier, step-up signals, step-up trigger, step-down rule

Done 8 Dec 2026 at Meaza's request, before she chooses the rules for engine 1 (build step 3). Each source was opened and read, except where marked. "Summary-derived" means the number came from an automatic summary of a long page, not from text read word for word: treat it as less certain.

## Bottom line (read this first)

1. **No study gives tested thresholds for our setup** (Pi, SWE-rebench, three tiers, free models). Every number we pick is a starting value, to be tuned on non-held-out tasks and written down as such.
2. **The strongest academic evidence is sceptical.** On SWE-bench Verified, signals read from the run added about nothing beyond "how hard is the issue" and "which model"; gains from escalating came mostly from getting a second attempt. This matches the brief: "start from the assumption that routing adds nothing".
3. **Practice (vendors and open-source routers) agrees on a shape, not on numbers:** step up quickly on repeated failures or compaction; step down slowly, only after several calm turns or a passing test; avoid stepping down while the cache is warm.
4. **Stepping down mid-task cost success in the one study that measured it** (4 to 17 points lower, not on coding tasks).

## Sources read

| Short name | What it is | Strength |
|---|---|---|
| Hard Issue 2026 | Shi & Assunção (NC State), "Hard Issue, Weak Model, or Bad Run? Rethinking Failure Prediction for Coding Agents", arXiv 2611.08285, 5 Nov 2026. 3,492 runs, 7 models, SWE-bench Verified, mini-swe-agent. https://arxiv.org/html/2611.08285 | Academic preprint, large data, not peer-reviewed |
| SWE-Router 2026 | Son et al., "SWE-Router: Routing in Multi-turn Agentic Software Engineering Tasks", arXiv 2607.00053, DL4C workshop at ICML 2026. https://arxiv.org/abs/2607.00053 | Workshop paper; routing metric, not task outcomes |
| Handoff Curves 2026 | Matos, Liu, Zhang (Huawei), "Handoff Curves: Initial Selection, Later Handoff, and Supervision Targets in Multi-turn LLM Routing", arXiv 2610.15993, 11 Oct 2026. https://arxiv.org/abs/2610.15993 | Preprint; tool-calling and dialogue tasks, **not coding** |
| CodeRescue 2026 | He et al. (UW, NYU, ByteDance), "CodeRescue: Budget-Calibrated Recovery Routing for Coding Agents", arXiv 2607.19338, 21 Jul 2026. https://arxiv.org/html/2607.19338v1 | Preprint; single-shot code generation, **not multi-step agents** |
| Switchyard 2026 | LiteLLM blog, "Tool-Aware Model Routing for Coding Agents with NVIDIA NeMo Switchyard", 6 Nov 2026. https://docs.litellm.ai/blog/switchyard-tool-aware-routing | Vendor design post, **no measured results** |
| GMI 2026 | GMI Cloud blog, "Dynamic Model Escalation for Coding Agents", 16 Sep 2026. https://www.gmicloud.ai/en/blog/dynamic-model-escalation-for-coding-agents-a-gmi-router-experiment-across-two-harnesses | Vendor "early experiment"; live test on 9 tasks; about 40% of the page not read |
| shunt PR 546 | pleaseai/shunt pull request 546, "pin stage-router tiers per session with asymmetric hysteresis", merged 15 Sep 2026. https://github.com/pleaseai/shunt/pull/546 | Open-source code design; no results |

Not opened (seen only in search results, so unverified): an older SWE-agent paper (arXiv 2405.15793) reported that the chance of recovering falls as failed edits pile up; a blog summarising a June 2026 paper said five or more edits in a row with no test or file read in between predicts failure; search snippets of other open-source routers (a Pi router setting "consecutive lower verdicts before downgrade", default 2; `drewpayment/jev-route` blocking downgrades for about 5 minutes while the cache is warm and once the context is large).

## Q1. Which tier should a task start on?

What the evidence says:
- **A cheap model solves most of what a strong one solves, far cheaper** (SWE-Router 2026, single-model results on SWE-bench Verified, summary-derived): gpt-5-mini 55.6% resolved at $16.6 vs gemini-3-pro-preview 70.4% at $391.3. So starting cheap could save a lot, but loses tasks only the strong model solves.
- **Looking at the first few cheap turns helps decide** (SWE-Router 2026): a router that saw 1 to 4 turns of the cheap model ranked "needs the strong model" better than one that saw only the prompt (Route-AUC about 0.55 → 0.70 for one model pair), but on another data split it was worse. On escalation, that design **restarts** the strong model from the task, not from the cheap model's conversation.
- **Switching later rarely beat choosing well at the start** (Handoff Curves 2026, not coding): "allowing a later handoff does not establish an improvement in utility over initial selection … and increases cost on BFCL". Its router's ability to predict whether a handoff helps was near chance (rank correlation about 0.07).
- **Starting strong and stepping down lost success** (Handoff Curves 2026, summary-derived): downward handoffs lowered success by 4.2 to 17.4 points while saving little.
- **Difficulty of the issue explains most failures** (Hard Issue 2026): 53% from issue difficulty, 42% from run-to-run variation, 4.6% from which model suits which issue.
- **What Copperline runs today** is configuration A (strongest model, default effort). The brief: savings "against what the client actually runs are the ones that count".

Options (Meaza decides):

| Start on | For it | Against it |
|---|---|---|
| cheap | Biggest possible saving; matches "assume routing adds nothing, let data move you"; SWE-Router shows cheap models solve most tasks | Every escalation pays a full cache write on the stronger model; tasks the cheap model cannot solve depend on the step-up signals, which the academic evidence says are weak |
| middle | A hedge: one step up or down available; fewer big jumps | Needs a third model; benefit not measured anywhere |
| strong | Same as A at the start, so the fewest failed tasks; payments/auth floors already strong | Savings only come from stepping down, which lost success in Handoff Curves; smallest saving |

## Q2. Which signals should trigger a step up?

| Signal | Evidence | How reliably Pi lets us detect it (from Pi 1.8.0 docs) |
|---|---|---|
| Failed commands (non-zero exit) | Switchyard 2026 weights failures "from a non-zero exit through to a critical error" and escalates on "repeated identical failures" | High: every tool call ends with `tool_execution_end` and an error flag |
| Failing tests | SWE-Router 2026: failed tests and stack traces are signal "no prompt-only router can access"; Switchyard counts "a passing test run after a failure" as recovery | Medium: we must recognise test commands (pytest, npm test, …) and read their result; unusual test runners may be missed |
| Same file edited repeatedly | Older SWE-agent work (unverified here): recovery chances fall as failed edits pile up | High: the `edit`/`write` tool calls name the file |
| Turns without progress | Failing runs are longer and repetitive (planning-chat source, arXiv 2604.03515, not re-opened) | Medium: "progress" must be defined (e.g. no file edited); normal exploring at the start looks the same |
| Context compaction | Switchyard 2026: compaction "force[s] an escalation"; it is also a cold-cache moment, so a switch there is cheap (`docs/RESEARCH.md` P8) | High: Pi fires `session_compact` |

Caution (Hard Issue 2026): "what predictors gain from the trajectory is statistically equivalent to zero" beyond issue difficulty and model. Those authors tested text-based predictors, not these named signals, so this is a warning, not a proof that our signals fail. They recommend judging an alarm by whether the switch it triggers actually fixes the run, at equal attempts.

## Q3. When should the engine suggest stepping up?

- No source gives tested numbers ("after N failures").
- Practice is **fast**: Switchyard escalates on repeated identical failures; shunt PR 546: "Efficient → Capable fires as soon as the signals say so".
- Trade-off: one signal over its limit reacts sooner (more switches, each a cache write); requiring two at once switches less but rescues a struggling run later.
- Our own switch-cost calculator (step 4) adds a cost view: a step up on a warm cache costs a full cache write on the dearer model, and never pays back on price alone (it is bought for quality).

## Q4. When should the engine suggest stepping down?

- Practice is **slow and asymmetric**: shunt PR 546 requires `min_dwell_turns` **and** a de-escalation threshold before stepping down (values not given); GMI 2026 (summary-derived): "the downshift head returns to Flash after two consecutive safe steps"; Switchyard: steps down "when the trajectory stabilizes", and treats a passing test after a failure as recovery.
- Cache: stepping down on a warm cache pays a full cache write on the cheaper model (our calculator gives the break-even calls), so several routers block downgrades while the cache is warm (search snippet, unverified).
- Outcome evidence: Handoff Curves 2026 found downward handoffs lowered success by 4 to 17 points (not coding).
- The brief requires an explicit step-down rule; "never step down" is allowed only if it is the stated rule.

## What this means for the evaluation (not a decision)

Because the evidence that run signals help is weak, the honest test is the brief's own: compare Best with A and B on the held-out tasks and say plainly where Best did worse. The Hard Issue authors' suggestion (does the switch actually fix the run?) can be checked in the traces: for each step up, did the task then pass?

## Prior art to cite (brief: "If you find anything released since, cite it")

- `@underactive/pi-topping-routesense` 0.2.0, MIT, a Pi package: "LiteLLM-style Jev auto-router provider for pi", first published 25 Nov 2026 (`npm view`). Not reviewed or installed.
- Seen in search only, not opened: GitHub `ANierbeck/pi-model-dynamic-router`, `zew1me/pi-buildout` issue 101 ("deterministic model router (router/auto) for Pi >=1.6"), `drewpayment/jev-route`.
