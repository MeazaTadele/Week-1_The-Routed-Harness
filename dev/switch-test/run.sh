#!/usr/bin/env bash
# Runs the switch test INSIDE the Pi container (never on the host).
# Usage (from the repository root): ./dev/switch-test/run.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
docker run -v "$ROOT:/workspace" -w /workspace --entrypoint bash pi-sandbox:1.8.0 -c '
  set -e
  T=$(mktemp -d)
  mkdir -p "$T/agent" && cp dev/switch-test/models.json "$T/agent/models.json"
  node dev/switch-test/fake-server.mjs "$T/requests.jsonl" 8787 &
  sleep 1
  cd "$T" && PI_CODING_AGENT_DIR="$T/agent" pi --print --no-session \
    -e /workspace/dev/switch-test/test-router.ts --model test/router "Run the steps." \
    > "$T/pi-output.txt" 2> "$T/pi-stderr.txt" || true
  echo "--- router log (what the router chose) ---"; grep "^router:" "$T/pi-stderr.txt" || cat "$T/pi-stderr.txt"
  echo "--- Pi final answer ---"; cat "$T/pi-output.txt"
  echo "--- what Pi actually sent (from the fake server) ---"; node /workspace/dev/switch-test/check.mjs "$T/requests.jsonl"
'
