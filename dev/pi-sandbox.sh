#!/usr/bin/env bash
# Build (if needed) and start Pi inside a Docker container.
# Only this repository is mounted (at /workspace), and only the keys in dev/.env are passed in.
# Any arguments are passed to pi, for example: ./dev/pi-sandbox.sh --version
set -euo pipefail

PI_VERSION="1.8.0"
IMAGE="pi-sandbox:${PI_VERSION}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

docker build -t "$IMAGE" --build-arg PI_VERSION="$PI_VERSION" "$ROOT/dev"

ENV_ARGS=()
if [ -f "$ROOT/dev/.env" ]; then
  ENV_ARGS=(--env-file "$ROOT/dev/.env")
fi

docker run --rm -it \
  "${ENV_ARGS[@]}" \
  -v "$ROOT:/workspace" \
  -v pi-agent-home:/root/.pi/agent \
  "$IMAGE" "$@"
