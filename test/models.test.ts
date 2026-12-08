// Tests for src/models.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadModels, pricesFor } from "../src/models.ts";

const tiers = ["cheap", "middle", "strong"];

test("models.yaml loads; no tier chosen yet, so no prices", () => {
  const list = loadModels("models.yaml", tiers);
  for (const t of tiers) assert.equal(pricesFor(list, t), null);
});

test("a chosen tier gives prices in the calculator's shape", () => {
  const dir = mkdtempSync(join(tmpdir(), "models-"));
  const file = join(dir, "m.yaml");
  writeFileSync(file, `tiers:
  cheap: { provider: p, model: m, prices: { input: 1, cache_read: 0.1, cache_write: 1.25, output: 4 }, cache_lifetime_seconds: 300 }
  middle: null
  strong: null
`);
  const p = pricesFor(loadModels(file, tiers), "cheap");
  assert.deepEqual(p, { input: 1, cacheRead: 0.1, cacheWrite: 1.25, output: 4, cacheLifetimeSeconds: 300 });
});

test("a tier from policy.yaml missing in models.yaml is refused", () => {
  assert.throws(() => loadModels("models.yaml", ["cheap", "turbo"]), /tier 'turbo'/);
});
