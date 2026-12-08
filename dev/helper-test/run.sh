#!/usr/bin/env bash
# Runs the helper test (T4 and T5) INSIDE the Pi container (never on the host).
# Run A: the plugin is given to the lead with -e.
# Run B: the plugin is installed in Pi's extensions folder (auto-discovery).
# Usage (from the repository root): ./dev/helper-test/run.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
docker run --rm -v "$ROOT:/workspace" -w /workspace --entrypoint bash pi-sandbox:1.8.0 -c '
  set -e
  run() {
    local name=$1 mode=$2
    T=$(mktemp -d); mkdir -p "$T/agent" "$T/work"
    cp dev/switch-test/models.json "$T/agent/models.json"
    node dev/helper-test/fake-server.mjs "$T/requests.jsonl" 8787 2>/dev/null &
    local SRV=$!; sleep 1
    export PI_CODING_AGENT_DIR="$T/agent" HELPER_TEST_LOG="$T/plugin.log"
    local EXT=()
    if [ "$mode" = flag ]; then EXT=(-e /workspace/dev/helper-test/helper-plugin.ts)
    else mkdir -p "$T/agent/extensions" && cp dev/helper-test/helper-plugin.ts "$T/agent/extensions/"; fi
    (cd "$T/work" && pi --print --no-session "${EXT[@]}" --model fake/fake-big "Please fix the failing test." \
      > "$T/out.txt" 2> "$T/err.txt") || true
    kill $SRV 2>/dev/null || true
    echo "=================== Run $name (plugin loaded via: $mode) ==================="
    echo "--- plugin log (loads, helper starts and stops) ---"; cat "$T/plugin.log" 2>/dev/null || echo "(empty)"
    echo "--- lead final answer ---"; cat "$T/out.txt"; tail -3 "$T/err.txt"
    echo "--- requests the fake server received ---"
    node -e "for (const l of require(\"fs\").readFileSync(process.argv[1],\"utf8\").trim().split(\"\n\")) { const r=JSON.parse(l); console.log(r.who.padEnd(7), r.model.padEnd(11), \"messages=\"+r.messageCount, \"toolResults=\"+r.toolResults, \"tools=\"+r.tools.join(\",\"), \"| first user msg: \"+JSON.stringify(r.firstUser.slice(0,160))) }" "$T/requests.jsonl"
  }
  run A flag
  run B installed
'
