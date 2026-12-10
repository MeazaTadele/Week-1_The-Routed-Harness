import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadPacing, waitMs, limitFor, pace } from "../src/pacer.ts";

const pacing = loadPacing("pacing.yaml");

test("Gemini: the 13th request inside a minute waits (15 a minute at margin 0.85 = 12)", () => {
  const { limit } = limitFor(pacing, "gemini-3.5-flash-lite")!;
  const sent = Array.from({ length: 12 }, (_, i) => ({ t: i * 1000, tokens: 100 }));
  assert.equal(waitMs(pacing, limit, sent, 12_000, 100), 48_000); // until the first one is 60 s old
  assert.equal(waitMs(pacing, limit, sent.slice(1), 12_000, 100), 0);
});

test("Gemini: a request that would cross the tokens-per-minute limit waits", () => {
  const { limit } = limitFor(pacing, "gemini-3.5-flash-lite")!;
  const sent = [{ t: 0, tokens: 100_000 }, { t: 10_000, tokens: 100_000 }];
  // 200K + 50K > 212.5K (250K x 0.85): wait until the first leaves the window.
  assert.equal(waitMs(pacing, limit, sent, 20_000, 50_000), 40_000);
  assert.equal(waitMs(pacing, limit, sent, 20_000, 10_000), 0);
});

test("models without a listed limit are never paced; NVIDIA ids match with their prefix", () => {
  assert.equal(limitFor(pacing, "some-other-model"), null);
  assert.ok(limitFor(pacing, "nvidia/nemotron-3.5-lightning-30b-a3b"));
});

test("pace() shares the count through files and waits with a fake clock", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pacer-"));
  let clock = 0;
  const sleeps: number[] = [];
  const sleep = async (ms: number) => { sleeps.push(ms); clock += ms; };
  for (let i = 0; i < 12; i++) assert.equal(await pace(pacing, dir, "gemini-3.5-flash-lite", 10, () => clock, sleep), 0);
  const waited = await pace(pacing, dir, "gemini-3.5-flash-lite", 10, () => clock, sleep);
  assert.equal(waited, 60_000);
  assert.deepEqual(sleeps, [60_000]);
});
