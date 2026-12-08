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
