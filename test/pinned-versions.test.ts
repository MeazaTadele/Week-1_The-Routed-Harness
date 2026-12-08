// Checks that the Pi version is the same everywhere it is written down.
// Why: the brief requires a pinned platform, and CLAUDE.md rule 8 says no
// upgrades mid-week. If someone changes the version in one file but not the
// other, this test fails.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const PINNED_PI_VERSION = "1.8.0";

test("the Dockerfile installs the pinned Pi version", () => {
  const dockerfile = readFileSync("dev/Dockerfile", "utf8");
  assert.match(dockerfile, new RegExp(`ARG PI_VERSION=${PINNED_PI_VERSION}\\b`));
});

test("the sandbox script uses the pinned Pi version", () => {
  const script = readFileSync("dev/pi-sandbox.sh", "utf8");
  assert.match(script, new RegExp(`PI_VERSION="${PINNED_PI_VERSION}"`));
});
