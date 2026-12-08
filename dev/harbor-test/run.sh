#!/usr/bin/env bash
# Model-choice test: run stock Pi 1.8.0 (no plugin) through Harbor 0.28.0 on chosen SWE-rebench tasks,
# one model per job, at Pi's default effort, one task at a time (N_CONCURRENT) so a model stays under
# NVIDIA's ~40 requests per minute. These are NOT held-out runs and never go into RESULTS.md.
# Usage: ./dev/harbor-test/run.sh <provider/model> <task-name> [<task-name> ...]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
DS="${HARBOR_DATASET_DIR:?set HARBOR_DATASET_DIR to the downloaded swe-rebench-leaderboard folder}"
MODEL="$1"; shift
INCLUDES=(); for t in "$@"; do INCLUDES+=(-i "$t"); done
export NVIDIA_API_KEY=proxy-injected
harbor run -p "$DS" "${INCLUDES[@]}" -a pi -m "$MODEL" --ak version=1.8.0 \
  --extra-docker-compose "$HERE/cloud-proxy.compose.yaml" \
  -o "$HERE/jobs" --job-name "$(echo "$MODEL" | tr '/' '_')-$(date +%H%M%S)" -n "${N_CONCURRENT:-1}" -y -q
