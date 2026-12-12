# Week 1: The Routed Harness

A Pi plugin that decides, call by call and sub-task by sub-task, which model and how much reasoning effort handles the next piece of work, plus an evaluation on held-out SWE-rebench tasks of what it saves and what it costs.

Client (fictional): Copperline, a payments company in Toronto with 220 engineers, whose agent bill doubled.

## Install

The plugin is a Pi extension loaded from this folder. With Pi 1.8.0 installed (`npm install -g @earendil-works/pi-coding-agent@1.8.0`) and Node.js 22.19 or newer:

```bash
git clone https://github.com/MeazaTadele/Week-1_The-Routed-Harness && cd Week-1_The-Routed-Harness && npm ci
```

Then start Pi with the plugin and the router as the model (inside the container, see "Running Pi safely"):

```bash
./dev/pi-sandbox.sh --extension /workspace/src/index.ts --model copperline/route
```

Keys: `NVIDIA_API_KEY` and `GEMINI_API_KEY` in `dev/.env` (never committed). In a session: `/route` explains the last 3 decisions, `/route off` pins configuration A's model, `/route on` turns routing back on, and `/helper {"goal": "…", "files": ["…"], "known": "…", "done_when": "…"}` starts a sub-task in a fresh context.

## Run a configuration through Harbor

```bash
./dev/harbor-run.sh best <swe-rebench-dataset-dir> <output-dir> <task-id> [<task-id> ...]
```

Use `A`, `B` or `best` as the first argument. Then copy the evidence into the repo and compute the tables:

```bash
python3 scripts/collect.py <output-dir>/<job-name> best
```

```bash
python3 scripts/results.py && python3 scripts/failures.py
```

`dev/harbor-run.sh` runs one task at a time (`-n 1`), because the pacer cannot see other containers (`KNOWN_GAPS.md`).

## Configurations

| Name | What it is | How it is run |
|---|---|---|
| A | Pi pinned to the strongest model in the pool (Gemini 3.5 Flash-Lite, strong tier), Pi's default effort | `-m google/gemini-3.5-flash-lite`, `--extension src/pacer.ts` |
| B | Pi pinned to the cheapest model (Nemotron 3.5 Lightning, cheap tier), Pi's default effort | `-m nvidia/nvidia/nemotron-3.5-lightning-30b-a3b`, `--extension src/pacer.ts` |
| Best | Pi with this plugin, engine 1 ("watch the run", no LLM) | `-m copperline/route`, `--extension src/index.ts` |
| best-ai (comparison) | The same router with engine 2, the AI engine | as Best, plus `COPPERLINE_ENGINE=ai` (`dev/harbor-run.sh best-ai …`) |

All three load the pacer (`src/pacer.ts`), which only waits before a request so free-tier per-minute limits are not crossed, and records each call's reported tokens and latency the same way. Without it, Gemini's "billing" 429 (which Pi 1.8.0 never retries) would end A's tasks and the comparison would measure rate limits, not routing.

## Pinned platform

| Component | Version | How it was checked |
|---|---|---|
| Pi (`@earendil-works/pi-coding-agent`) | 1.8.0 | `pi --version` in `pi-sandbox:1.8.0`; every trace's `plugin_loaded` record carries Pi's version read from its own `package.json` |
| Harbor | 0.28.0 | `harbor --version`; `test/pinned-versions.test.ts` |
| Harbor agent adapter | `harbor_agent/copperline_pi.py`: a subclass of Harbor 0.28.0's own Pi agent that installs Pi 1.8.0, uploads the plugin to `/opt/copperline` and adds `--extension` | Read and tested against Harbor 0.28.0 (practice run on a tuning task) |
| Node.js | 22 (Harbor's install of Pi uses `nvm install 22`); 22.23.5 for the tests here; the sandbox image uses `node:24-bookworm-slim` | `node --version` |
| `yaml` (npm) | 2.9.0 | `package.json`, `package-lock.json` |

## Running Pi safely

Pi has no permission prompts and plugins run with full access to the machine, so Pi only runs inside a container here. `dev/pi-sandbox.sh` follows Pi's own plain-Docker guide: it mounts only this repository at `/workspace` and passes only the keys in `dev/.env`.

```bash
cp dev/.env.example dev/.env
```

## Tests

```bash
npm test
```

## Repository map

| Path | What it holds |
|---|---|
| `src/index.ts` | The Pi plugin: virtual model `copperline/route`, the `/helper` command (sub-tasks), `/route`, the receipt |
| `src/router.ts`, `src/policy.ts` | The router (clues → engine → policy → estimates → trace) and the policy rules |
| `src/engines/` | Engine 1 (`rules-engine.ts`, watches the run, no LLM), engine 2 (`ai-engine.ts`, asks a small hosted model) and its rules-only fallback (`task-reader-engine.ts`, reads the task first) |
| `src/switch-cost.ts`, `src/signals.ts`, `src/helpers.ts`, `src/pacer.ts`, `src/trace.ts`, `src/receipt.ts` | Switch-cost model, clue collector, helper launcher, pacer, trace records, receipt |
| `policy.yaml`, `POLICY.md` | The routing rules, and the same rules in plain words |
| `models.yaml`, `pacing.yaml` | The model pool (tiers, prices, cache lifetimes, effort fields) and free-tier limits |
| `DESIGN.md` | Engines, routing levels, switch-cost model, context integrity |
| `HELDOUT.md` | The shared held-out task ids, committed unchanged |
| `runs/`, `traces/` | Harbor output and plugin traces of A, B and Best (copied by `scripts/collect.py`) |
| `RESULTS.md`, `FAILURES.md` | Generated by `scripts/results.py` and `scripts/failures.py`, never typed by hand |
| `CLAIMS.md`, `KNOWN_GAPS.md`, `MEMO.md` | Claims with evidence; every known gap; one page to the VP of Engineering |
| `PREDICTIONS.md`, `interim/` | Interim predictions (frozen) and the Sim Hours world and scenarios |
| `DECISIONS.md`, `observations/` | Every decision and challenge; behaviour seen first-hand |
| `harbor_agent/`, `dev/` | The Harbor agent; the Pi sandbox and test scripts |

## Credits

All code in this repository was written for this project; no code was forked. The design of the virtual model follows Pi's own documentation (`docs/virtual-models.md`, Pi 1.8.0) and the Harbor agent subclasses Harbor 0.28.0's `harbor/agents/installed/pi.py` (Apache-2.0) without copying it.
