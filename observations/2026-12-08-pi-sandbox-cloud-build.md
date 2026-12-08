# 2026-12-08: First build of the Pi sandbox image (in the Claude Code cloud workspace)

## What was done

Built `dev/Dockerfile` (unchanged) and ran `pi --version` and `node --version` inside the image. This was done in the Claude Code cloud workspace, not on Meaza's laptop. No API keys were present.

## What was expected

The image builds from `node:24-bookworm-slim` and Pi prints `1.8.0`.

## What actually happened

1. Pulling `node:24-bookworm-slim` from Docker Hub failed: `429 Too Many Requests`. The cloud workspace shares its internet address with other users, so Docker Hub's anonymous pull limit was already used up. The same image was pulled from Google's Docker Hub mirror (`mirror.gcr.io/library/node:24-bookworm-slim`, digest `sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f`).
2. The cloud workspace sends all traffic through a proxy that only allows HTTPS, so `apt-get` (plain HTTP by default) failed until a local base image switched Debian's package sources to HTTPS and trusted the proxy's certificate. This local base image exists only in the cloud workspace; nothing about it is in the repository.
3. After that, the repository's `dev/Dockerfile` built without changes and printed:
   - `pi --version` → `1.8.0`
   - `node --version` → `v24.23.0`

## What this shows, and what it does not

- Shows: the Dockerfile is correct and Pi 1.8.0 installs and starts in it.
- Does not show: that it works on Meaza's laptop (WSL 2 with `networkingMode=consomme`), that `dev/pi-sandbox.sh` works end to end (it uses `docker run -it`, which needs a terminal), or that Pi can call a model (no keys).
- Problems 1 and 2 are specific to the cloud workspace and are not expected on the laptop.
- The Node version inside the image comes from a floating tag (`node:24-bookworm-slim`), so a later rebuild could get a newer Node 24. See `KNOWN_GAPS.md`.
