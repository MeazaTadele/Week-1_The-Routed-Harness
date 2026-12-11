#!/usr/bin/env bash
# Run one configuration (A, B or best) on SWE-rebench tasks through Harbor 0.28.0,
# with Pi 1.8.0 and the custom agent in harbor_agent/copperline_pi.py.
#   A    = Pi pinned to the strongest model (strong tier in models.yaml), Pi's default effort
#   B    = Pi pinned to the cheapest model (cheap tier), Pi's default effort
#   best = Pi with the router (model copperline/route), engine 1 (rules, no LLM)
#   best-ai = the same router with engine 2 (the AI engine, engines/ai-engine.yaml)
# All three load the pacer, so free-tier limits are handled the same way.
# One task at a time (-n 1): the pacer cannot see other containers (KNOWN_GAPS.md).
#
# Usage: ./dev/harbor-run.sh <A|B|best|best-ai> <dataset-dir> <out-dir> <task-name> [<task-name> ...]
# Keys: on a laptop, export NVIDIA_API_KEY and GEMINI_API_KEY first (from dev/.env).
# In the Claude cloud session, set CLOUD=1 (the proxy adds the keys; see dev/harbor-test/cloud-proxy.compose.yaml).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CONFIG="$1"; DS="$2"; OUT="$3"; shift 3
model_of() { # provider/model of a tier, read from models.yaml
  node -e '
    const {parse}=require(process.argv[1]+"/node_modules/yaml");
    const y=parse(require("fs").readFileSync(process.argv[1]+"/models.yaml","utf8")); const m=y.models[y.tiers[process.argv[2]]];
    console.log(m.provider+"/"+m.model)' "$ROOT" "$1"
}
case "$CONFIG" in
  A) MODEL="$(model_of strong)" ;;
  B) MODEL="$(model_of cheap)" ;;
  best) MODEL="copperline/route"; ENGINE=rules ;;
  best-ai) MODEL="copperline/route"; ENGINE=ai ;;
  *) echo "config must be A, B, best or best-ai" >&2; exit 2 ;;
esac
INCLUDES=(); for t in "$@"; do INCLUDES+=(-i "$t"); done
EXTRA=(); ENVS=()
if [ "${CLOUD:-0}" = 1 ]; then
  EXTRA=(--extra-docker-compose "$ROOT/dev/harbor-test/cloud-proxy.compose.yaml")
  export NVIDIA_API_KEY=proxy-injected GEMINI_API_KEY=proxy-injected
fi
ENVS+=(--ae "NVIDIA_API_KEY=${NVIDIA_API_KEY:?}" --ae "GEMINI_API_KEY=${GEMINI_API_KEY:?}")
ENVS+=(--ae "COPPERLINE_TRACE_DIR=/logs/agent/copperline" --ae "COPPERLINE_PACER_DIR=/tmp/copperline-pacer")
ENVS+=(--ae "COPPERLINE_ENGINE=${ENGINE:-rules}")
cd "$ROOT"
PYTHONPATH="$ROOT" harbor run -p "$DS" "${INCLUDES[@]}" \
  -a harbor_agent.copperline_pi:CopperlinePi -m "$MODEL" \
  --ak version=1.8.0 --ak setup="$CONFIG" "${ENVS[@]}" "${EXTRA[@]}" \
  -o "$OUT" --job-name "${CONFIG}-$(date -u +%Y%m%dT%H%M%S)" -n 1 -y -q
