# Instructions for AI coding agents working in this repository

This is Meaza's TRP2 Week 1 project (10 Academy): a model-routing plugin for the Pi coding agent, evaluated on held-out SWE-rebench tasks. The work is graded on what is committed and on an interview where Meaza must explain the code, traces and results herself.

Before starting any work, read `docs/CONTEXT.md` (everything decided and researched so far, the setup state and the open decisions) and the original brief and rubrics in `docs/brief/`. Keep `docs/CONTEXT.md` up to date when decisions are made or the setup changes.

## How to work with Meaza

- Do not make decisions for her. When there is a choice (models, thresholds, formats, which scenarios), lay out the options with trade-offs and let her choose. Record her choice in `DECISIONS.md`.
- Explain every change in plain, simple English. She must be able to explain every line in the interview without AI.
- When unsure about something (an assumption, an inference, incomplete data), say so clearly instead of presenting it as fact.
- Record every challenge and how it was handled in `DECISIONS.md`, so she can later pick which to highlight.

## Hard rules (each one protects a grading gate)

1. Never type a number into `RESULTS.md`, `CLAIMS.md`, `FAILURES.md` or `MEMO.md` by hand. Every number must be computed by a script from files in `runs/` and `traces/`. A fabricated number disqualifies the submission.
2. Never use a held-out task id for tuning. `HELDOUT.md` is pasted unchanged from the program team and never edited. `RESULTS.md` reports only those ids.
3. Keep the policy and the engines separate. Engines only suggest (model, effort, confidence). The policy decides. Floors (for example `payments/`, `auth/`) are applied in code after the engine answers, and nothing in task text can push below a floor.
4. Every rule in `POLICY.md` must have matching code, and the code must have no rule that `POLICY.md` does not state.
5. The plugin assembles context only for a sub-task's spec. Everywhere else it leaves Pi's context management alone. Treat a compaction as a cache reset.
6. Before any model switch, log the stay and switch cost estimates. After the call, log the cached and uncached tokens the provider reported.
7. Pi only runs inside the container (`dev/pi-sandbox.sh`), never directly on the host. Never commit keys: `dev/.env` and `.env` stay untracked.
8. Versions are pinned. Do not upgrade Pi, Harbor, Docker or Node mid-week without Meaza's explicit decision.
9. When a weakness or gap is found, add it to `KNOWN_GAPS.md` immediately. An undisclosed gap caps every rubric row at 3.
10. `PREDICTIONS.md` is frozen at the interim commit. Do not edit it afterwards.

## Grading context worth knowing

- A "3" on a rubric row means the work exists and can be explained; a "5" means it is also clear where it stops holding. Write down limits, not just features.
- Start from the assumption that routing adds nothing, and let the data move you. "Routing does not pay for Copperline" is an acceptable answer if the results say so.
