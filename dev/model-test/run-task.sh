#!/usr/bin/env bash
# T6: run Pi on the tiny bug-fix task (a copy of dev/model-test/tiny-task) and summarise every call.
# Runs INSIDE the Pi container; keys are added by the session proxy. Usage: ./dev/model-test/run-task.sh <provider/model> [thinking]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MODEL="$1"; THINK="${2:-low}"
docker run --rm --network host \
  -e HTTPS_PROXY="$HTTPS_PROXY" -e NODE_USE_ENV_PROXY=1 -e NODE_EXTRA_CA_CERTS=/ca.crt \
  -v /root/.ccr/ca-bundle.crt:/ca.crt:ro \
  -e GROQ_API_KEY=proxy-injected -e OPENROUTER_API_KEY=proxy-injected -e GEMINI_API_KEY=proxy-injected -e NVIDIA_API_KEY=proxy-injected -e PI_SETTINGS \
  -v "$ROOT:/workspace" -w /workspace --entrypoint bash pi-sandbox:1.8.0 -c "
    T=\$(mktemp -d); mkdir -p \$T/agent; cp -r dev/model-test/tiny-task \$T/work; [ -n \"\${PI_SETTINGS:-}\" ] && echo \"\$PI_SETTINGS\" > \$T/agent/settings.json
    cd \$T/work && PI_CODING_AGENT_DIR=\$T/agent timeout 600 pi --mode json -p --no-session --model '$MODEL' --thinking '$THINK' \
      'The tests in this project fail (run them with: node --test). Find the bug and fix it so that all tests pass.' 2>\$T/err.txt \
      | node /workspace/dev/model-test/summarize.mjs
    echo '--- tests after the run ---'; node --test 2>&1 | grep -E '^(# |ℹ )(pass|fail)'"
