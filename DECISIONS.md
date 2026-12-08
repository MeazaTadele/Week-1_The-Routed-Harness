# Decisions and challenges

Every decision and challenge, with the evidence behind it. Newest first.

Format: date · type (Decision / Challenge / Proposed) · what · why and evidence · status.

---

### 2026-12-08 · Proposed · Pin Pi to version 1.8.0

- What: build on `@earendil-works/pi-coding-agent` 1.8.0.
- Why: it was the `latest` tag on npm on 8 Dec 2026 (`npm view`); it requires Node.js 22.19 or newer.
- Status: to confirm. Harbor 0.28.0 was the newest on PyPI the same day; the installed Harbor version still needs to be recorded.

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

### 2026-12-07 · Decision · Develop on the Windows laptop through WSL 2 Ubuntu

- Why: 16 GB RAM and 56 GB free disk, above Harbor's recommended minimum and the brief's ~30 GB.
- Status: done.

### 2026-12-07 · Challenge · No API credits yet

- What: the program has not provided API keys or credits yet; own budget is $0 for now.
- Plan: test with free tiers (Google AI Studio, OpenRouter free models) and ask the program for credits.
- Status: open. Recorded in `KNOWN_GAPS.md`.
