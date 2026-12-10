# Plugin smoke tests in real Pi (10 Dec 2026)

Pi 1.8.0 in the `pi-sandbox:1.8.0` container (cloud session; keys added by the session proxy), plugin loaded with `--extension src/index.ts --model copperline/route`, on a two-file toy repo (`calc.py` with a wrong `add`, `src/payments/refund.py`). Development runs, not held-out tasks.

| Run | Task | What happened | Evidence |
|---|---|---|---|
| smoke-1 | Fix `add()` and run it | Fixed and verified. 10 calls, all on Gemini (`strong:medium`, rule `start:lead` then `stay`). One 503 from Gemini was retried by Pi on the same model. Trace showed `piVersion: unknown` (fixed: the plugin now reads Pi's real `package.json`) | Output quoted in `DECISIONS.md` (10 Dec, pacing entry); trace not kept |
| smoke-2 | Use two helpers (line count of `calc.py`; `refund(2.25)`) | **Both helpers and then the lead stopped on Gemini's 429**: "You exceeded your current quota, please check your plan and billing details … limit: 15 … generate_content_free_tier_requests". Pi did not retry. Both helpers had also started on the strong tier (bug). This is interim Scenario 3 (`gemini-limit-billing`) happening in our own run, caused by our own load (lead + 2 helpers on one key) | Pi output and trace summary in this session's log; trace overwritten by smoke-3 (not kept). Recorded in `DECISIONS.md` and `FAILURES.md` |
| smoke-3 | Same as smoke-2, after the pacer and the helper-start fix | Answered correctly. Helper 1 started on Lightning (`helper-start:engine`, `cheap:low`) and finished in 4 calls; helper 2's spec named `src/payments/refund.py`, so it started on strong (`helper-start:floor:sensitive-paths`). The pacer waited 43 s once; no 429 | `smoke-3-trace.jsonl` in this folder |
