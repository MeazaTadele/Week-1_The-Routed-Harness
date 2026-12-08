# Week 1: The Routed Harness

A Pi plugin that decides, call by call and sub-task by sub-task, which model and how much reasoning effort handles the next piece of work, plus an honest evaluation on held-out SWE-rebench tasks of what it saves and what it costs.

Client (fictional): Copperline, a payments company in Toronto with 220 engineers, whose agent bill doubled.

> Status: project skeleton. Sections marked TODO are filled in as the work happens.

## Install

TODO: one command that installs the plugin into the pinned Pi version.

## Run a configuration through Harbor

TODO: one command that runs A, B or Best on a list of task ids.

## Pinned platform

| Component | Version | How it was checked |
|---|---|---|
| Pi (`@earendil-works/pi-coding-agent`) | 1.8.0 (decided 8 Dec) | Latest on npm on 8 Dec 2026; needs Node.js 22.19 or newer; `pi --version` in the sandbox image printed 1.8.0 |
| Harbor | Not chosen yet. 0.28.0 was the newest on PyPI on 8 Dec; the version installed on the laptop is still to record, and Meaza decides the pin | `harbor --version` |
| Harbor agent adapter for Pi | Not chosen yet (open decision in `DECISIONS.md`). Harbor's built-in `pi` agent (`harbor/agents/installed/pi.py`) cannot load the plugin as it is | Read in the Harbor 0.28.0 package |
| Node.js | TODO | `node --version` |

## Configurations

| Name | What it is |
|---|---|
| A | Pi pinned to the strongest model in the pool, default effort |
| B | Pi pinned to the cheapest model in the pool |
| Best | Pi with this plugin and the engine named as best |

## Running Pi safely

Pi has no permission prompts and plugins run with full access to the machine, so Pi only runs inside a container here. `dev/pi-sandbox.sh` follows Pi's own plain-Docker guide (`docs/containerization.md` in the Pi package): it mounts only this repository at `/workspace` and passes only the keys in `dev/.env`.

```bash
cp dev/.env.example dev/.env   # then add test keys; dev/.env is never committed
./dev/pi-sandbox.sh            # starts Pi inside the container
```

## Repository map

| Path | What it holds |
|---|---|
| `POLICY.md` + policy file | The routing rules, readable by a non-engineer |
| `DESIGN.md` | Engines, routing levels, switch-cost model, context integrity (max 2 pages) |
| `HELDOUT.md` | The shared held-out task ids, committed unchanged |
| `runs/` | Harbor output of A, B and Best on every held-out id |
| `traces/` | One JSONL record per routing decision in the Best runs |
| `RESULTS.md` | Generated from `runs/` and `traces/`, never typed by hand |
| `FAILURES.md` | Every plugin failure seen, matched to a prediction where one fits |
| `CLAIMS.md`, `KNOWN_GAPS.md` | Claims with confidence and evidence; every known gap |
| `MEMO.md` | One page to Copperline's VP of Engineering |
| `PREDICTIONS.md` | Interim predictions, frozen at the interim commit |
| `interim/` | Sim Hours world and scenarios, admission results, sources |
| `DECISIONS.md` | Every decision and challenge, with its evidence |
| `observations/` | Behaviour seen first-hand, with logs and screenshots |
| `FRONTIER_LOG.md` | Weekly notes on new tools and models tested |
| `dev/` | The Pi sandbox container |

## Credits

TODO: any forked code (for example pi-jev-router, MIT), with exactly which parts are original.
