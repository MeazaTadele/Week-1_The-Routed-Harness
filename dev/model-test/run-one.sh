#!/usr/bin/env bash
# T1: does one model work inside Pi (print mode, as Harbor runs it) with a real tool call?
# Runs INSIDE the Pi container. Keys are never in the container: the cloud session's proxy adds them,
# so the key variables hold a placeholder. Usage: ./dev/model-test/run-one.sh <provider/model> [thinking]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MODEL="$1"; THINK="${2:-low}"
docker run --rm --network host \
  -e HTTPS_PROXY="$HTTPS_PROXY" -e NODE_USE_ENV_PROXY=1 -e NODE_EXTRA_CA_CERTS=/ca.crt \
  -v /root/.ccr/ca-bundle.crt:/ca.crt:ro \
  -e GROQ_API_KEY=proxy-injected -e OPENROUTER_API_KEY=proxy-injected -e GEMINI_API_KEY=proxy-injected -e NVIDIA_API_KEY=proxy-injected \
  -v "$ROOT:/workspace" -w /workspace --entrypoint bash pi-sandbox:1.8.0 -c "
    T=\$(mktemp -d); mkdir -p \$T/agent \$T/work
    [ -f dev/model-test/models.json ] && cp dev/model-test/models.json \$T/agent/models.json
    cd \$T/work && PI_CODING_AGENT_DIR=\$T/agent timeout 300 pi --mode json -p --no-session --model '$MODEL' --thinking '$THINK' \
      'Use the bash tool to run: echo hello-from-pi   Then tell me exactly what it printed.' 2>\$T/err.txt \
      | node /workspace/dev/model-test/summarize.mjs; tail -2 \$T/err.txt"
