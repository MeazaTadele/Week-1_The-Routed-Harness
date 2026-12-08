# Free models in Pi: access, tool calls, cache and effort (T1, T2), 8 Dec 2026

Keys: Meaza's free keys for Google Gemini, Groq and OpenRouter, saved on the cloud environment and added to requests by the session's network proxy (never in the container, never in the repo). Pi 1.8.0 ran inside the container (`dev/model-test/run-one.sh`), reaching the providers through that proxy.

## T1a: which listed models a free key can really use (one small tool-calling request each, `dev/model-test/probe.py`)

| Provider | Model | Result |
|---|---|---|
| Groq | openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b | Work, with a tool call. **First refused (HTTP 403, "error code: 1010") until the request carried a client name (User-Agent)**; Python's default one was blocked |
| Gemini | gemini-3.5-flash, gemini-3.5-flash-lite | Work, with a tool call |
| Gemini | gemini-3.1-pro-preview, gemini-pro-latest, gemini-4-carbon | Listed, but refused on the first request: HTTP 429 "You exceeded your current quota" (not in the free tier) |
| Gemini | gemini-2.5-pro, gemini-2.5-flash, gemini-4-argon | Listed, but HTTP 404 "no longer available to new users" |
| Gemini | gemini-3.8-flash, gemini-flash-latest | HTTP 503 "high demand" at the time of the test |
| OpenRouter | nvidia/nemotron-3-ultra-550b-a55b:free, meta/muse-ember-1.1:free, recursive/flint-v1.1:free | Work, with a tool call |
| OpenRouter | google/gemma-4-31b-it:free | HTTP 429 "temporarily rate-limited upstream" |

The Gemini key's model list had about 70 models; only 2 answered.

## T1b: the same models inside Pi (print mode, as Harbor runs Pi; one real bash tool call, then an answer)

| Model in Pi | Result |
|---|---|
| groq/openai/gpt-oss-120b, groq/openai/gpt-oss-20b, groq/qwen/qwen3.8-27b | Work: tool ran, correct answer |
| openrouter/nvidia/nemotron-3-ultra-550b-a55b:free | Works |
| openrouter/meta/muse-ember-1.1:free | Works, but Pi warned `Model "meta/muse-ember-1.1:free" not found for provider "openrouter". Using custom model id.`: Pi's saved model list does not have it. Pi's list also shows models this key cannot use |
| google/gemini-3.5-flash (Pi's built-in Google provider) | HTTP 401: Google's own API takes the key in its `x-goog-api-key` header, and the proxy can add a saved key only as `Authorization: Bearer` |
| Gemini through Google's OpenAI-compatible endpoint (custom provider in `dev/model-test/models.json`) | First refused: `Unknown name "store"` (fixed with `supportsStore: false`). Then the **first call works, the second fails**: HTTP 400 "Function call is missing a thought_signature in functionCall parts". Same with thinking off. Pi's OpenAI-style requests do not carry Gemini's thought signatures back, so a multi-step task cannot run this way |

## T2: cached tokens and effort changes (same ~10,000-token prompt sent 4 times: effort low, low, high, low; `dev/model-test/cache-test.py`)

| Model | Call 1 low | Call 2 low | Call 3 **high** | Call 4 low |
|---|---|---|---|---|
| gemini-3.5-flash-lite | not cached | 8,164 cached | **not cached** | 8,164 cached |
| gemini-3.5-flash | not cached | 8,464 cached | **not cached** | 8,464 cached |
| openrouter nemotron-3-ultra:free | 0 cached | 8,768 cached | **8,768 cached** | 8,768 cached |
| openrouter muse-ember-1.1:free | 0 | 0 | 0 | 0 |
| groq gpt-oss-120b | refused: HTTP 413, the request (~9,000 tokens) is over the free limit of 8,000 tokens per minute | | | |

- **Gemini: changing effort missed the cache**, and going back to the first effort hit it again, so the cache looks separate for each effort level. Only one call at high effort was made, so whether a second high call would hit its own cache was not tested.
- Nemotron (OpenRouter free) kept the cache across the effort change. Muse-ember reported no cached tokens on repeats.
- These were direct API calls, not through Pi.

## Free-tier limits seen

- Groq (from response headers): 1,000 requests a day and **8,000 tokens per minute** per model; one request above 8,000 tokens is refused outright.
- OpenRouter: the key reports `is_free_tier: true`; OpenRouter documents 50 requests a day for free models without a purchase.
- Gemini: no limits in the responses; they are shown in Google AI Studio.

## Paid list prices (OpenRouter's model list, per million tokens, 8 Dec)

| Model | Input | Output | Cache read |
|---|---|---|---|
| google/gemini-3.5-flash | $1.50 | $9.00 | $0.15 |
| google/gemini-3.5-flash-lite | $0.30 | $2.50 | $0.03 |
| nvidia/nemotron-3-ultra-550b-a55b | $0.25 | $2.00 | $0.10 |
| meta/muse-ember (1.1 not listed) | $0.10 | $0.50 | $0.004 |
| openai/gpt-oss-120b | $0.03 | $0.15 | $0.015 |
| openai/gpt-oss-20b | $0.017 | $0.085 | $0.0085 |
| qwen/qwen3.8-27b | $0.034 | $1.25 | $0.0034 |

## Limits of these tests

One request (or one short Pi task) per model, on one day; providers and free tiers change often. Not tested: a model switch with a real provider inside Pi (T3), how many calls one SWE task takes (T6).

## Addendum (later on 8 Dec): Gemini with the key under `x-goog-api-key`

Meaza saved the Gemini key under the `x-goog-api-key` header in the environment's settings. Then:

- **Pi's own Google provider works:** gemini-3.5-flash and gemini-3.5-flash-lite each ran a real bash tool call and answered (`dev/model-test/run-one.sh`). Flash-Lite hit one HTTP 503 "high demand", which Pi retried by itself.
- **A small bug-fix task (`dev/model-test/run-task.sh`, Gemini 3.5 Flash, effort low) stopped with HTTP 429** "You exceeded your current quota, please check your plan and billing details" after 4 calls. A minute later the same key answered again, so the limit was a per-minute one, not a daily one.
- **Pi does not retry that error.** In Pi 1.8.0's code (`dist/bundle/chunks/chunk-KBNQNV33.js`), an error message matching `NON_RETRYABLE_PROVIDER_LIMIT_ERROR_PATTERN` (words such as "billing", "quota exceeded", "insufficient_quota") is never retried, and that list is checked before the retryable list ("rate limit", "too many requests", "high demand" …). Google's per-minute message contains "billing", so Pi treats a limit that clears within a minute as a permanent one and ends the task.
- With `retry.provider.maxRetries: 6` in Pi's settings (provider-level retries), the same task got further (10 calls) and then stopped on the same 429.
- **Pi reported `cacheRead=0` on every Gemini call** in these runs (prompts of 1,300 to 5,800 tokens). Not known yet whether Gemini cached nothing at these sizes or whether Pi's Google provider does not pass the cached count through; the direct API test above did report cached tokens at about 10,000 tokens.
- **Claude's mistake:** the tiny task's second test expected 25.43, but 25 × 0.9 × 1.13 is 25.425, which the code rounds to 25.42 because of floating-point error. The model spent calls on that. The test now uses a 20% tax (expected 27, checked against the fixed code).

## Addendum: Gemini free-tier limits (Google AI Studio, "Rate Limit" page, screenshot shared by Meaza on 8 Dec)

Limits per model on Meaza's free project (requests per minute / tokens per minute / requests per day):

| Model | RPM | TPM | RPD |
|---|---|---|---|
| Gemini 3.8 Flash | 5 | 250K | 20 |
| Gemini 3.6 Flash | 5 | 250K | 20 |
| Gemini 3.5 Flash Lite | 15 | 250K | 500 |
| Gemini 4 Hydrogen | 5 | 250K | 20 |
| Gemini 4 Neon, Genie 4 | 0 | 0 | 0 |

Gemini 3.5 Flash was not visible in the screenshot. The 429 after about 5 quick calls fits a limit of 5 requests per minute, but its daily limit was not seen.

## Addendum: OpenCode Zen free models (Meaza's key, 8 Dec)

- The key lists 111 models (`https://opencode.ai/zen/v1/models`, same list at `https://opencode.ai/inference/openai/v1/models`), 12 of them free: big-pickle, deepseek-v4.1-flash-free, mimo-v2.6-flash-free, iceman-free, flint-40b-free, nemotron-3.5-super-vl-free, nemotron-3.5-lightning-free, hy4-flash-free, seaglass-alpha-free, subq-savant-1.4-free, muse-ember-1.1-free, jev-1.13-free. All but jev list tool support. Every model in the list says `"effort_updates": false`.
- **Every free model refused the first API request**: HTTP 429 `FreeUsageLimitError`, "Free usage limit reached. Free models work in OpenCode (https://opencode.ai); subscribe to OpenCode Go to keep going" (tested: deepseek-v4.1-flash-free, big-pickle, nemotron-3.5-super-vl-free, mimo-v2.6-flash-free, muse-ember-1.1-free). So OpenCode's free models work only inside OpenCode's own app, not from Pi.
- `FreeUsageLimitError` is on Pi 1.8.0's list of errors it never retries (see the Gemini addendum above).
