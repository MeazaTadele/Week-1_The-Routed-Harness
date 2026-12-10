# Model pool tests for A and B, 10 Dec 2026

Why: the tutors said (10 Dec) that A (strongest model in the pool) and B (cheapest) must come from different model makers, with at least a 3x gap in list price on both input and output. Our first pair (Nemotron 3 Ultra and Nemotron 3.5 Lightning) are both made by NVIDIA, so it fails.

## 1. Which candidate is strongest at coding (public leaderboard)

Source: Vals AI, SWE-bench Verified, https://www.vals.ai/benchmarks/swebench, page "Updated 9/1/2026", archived (no new models added). Every row below uses the same test setup (mini-SWE-agent, one bash tool), so these rows can be compared with each other.

| Model (maker) | Score | Note |
|---|---|---|
| GLM 5.3 Flash (Z.ai) | 92.00% | |
| Gemini 3.5 Flash Lite (Google) | 75.00% | |
| MiniMax-M3 (MiniMax) | 75.00% | M3, not the M3.1 Flash we can reach |
| Nemotron 3 Ultra (NVIDIA) | 69.00% | |
| Nemotron 3.5 Lightning (NVIDIA) | 52.80% | |
| Kimi K3.1 Pro (Moonshot) | not listed | Kimi K3 (a different model) has 93.40%; one other site lists K3.1 Pro at 65.6% |
| Mistral Large 4 (Mistral) | not listed | Mistral Large 3 has 41.40% |
| Nemotron 3.5 Super (NVIDIA) | not listed | |

Limits: one leaderboard, one test setup, scores from before 1 Sep 2026; our runs use Pi, not mini-SWE-agent.

## 2. Pi-like test, direct API (not Pi)

Docker does not start on the cloud machine, so Pi could not run here. Instead, `dev/model-test/pi_like.py` sends the kind of request Pi sends: a first request of about 34,000 to 43,000 tokens with a bash tool (the size the tutors' guide names), the model must call the tool, the tool's output is sent back, the model must answer; then the first request is sent again to see cached tokens. Keys were added by the session proxy, as before.

| Model | 1st call | tool call | 2nd call, right answer | repeat: cached tokens |
|---|---|---|---|---|
| gemini-3.5-flash-lite (Google API) | 1.6 s | yes | 0.6 s, yes | 40,921 of 43,214 |
| nemotron-3.5-lightning (NVIDIA API) | 2.4 s | yes | 0.8 s, yes | 42,240 |
| nemotron-3-ultra (NVIDIA API) | 3.2 s | yes | 1.7 s, yes | 39,456 |
| mistral-large-4 (NVIDIA API) | 4.3 s | yes | 6.1 s, yes | 34,304 |
| kimi-k3.1-pro (NVIDIA API) | 24.4 s | yes | 1st try: HTTP 503 "Overloaded"; retry: 16 to 44 s per call, yes | 34,304 |
| minimax-m3.1-flash (NVIDIA API) | 81.6 s | yes | 72.7 s, yes | 30,464 |
| glm-5.3-flash (NVIDIA API) | timed out after 300 s, twice | | | |

So GLM 5.3 Flash, the top scorer above, cannot be used through NVIDIA's free API today.

## 3. List prices (OpenRouter, per million tokens, read 10 Dec)

| Model | Input | Output | Cache read |
|---|---|---|---|
| google/gemini-3.5-flash-lite | $0.30 | $2.50 | $0.03 |
| nvidia/nemotron-3-ultra | $0.30 | $1.20 | $0.06 |
| mistralai/mistral-large-4 | $0.70 | $2.10 | $0.07 |
| nvidia/nemotron-3.5-lightning | $0.025 | $0.10 | $0.005 |

Gaps against Lightning: Flash-Lite 12x input, 25x output; Mistral Large 4 28x, 21x. Both pass the 3x rule. Prices move daily (see observations/prices-openrouter-2026-12-10.json and KNOWN_GAPS.md).

## 4. Free limits that matter for the runs

- Gemini 3.5 Flash-Lite free tier: 15 requests a minute, 500 a day, per Google project (AI Studio, 8 Dec). Pi 1.8.0 does not retry Gemini's 429, because its message mentions "billing" (observations/2026-12-08-free-models-in-pi.md).
- NVIDIA free API: about 40 requests a minute per model (measured 8 Dec, not published); Pi retries NVIDIA's 429 and 503.

## 5. Inside Pi, on Meaza's laptop (10 Dec)

`./dev/pi-sandbox.sh -p --no-session --model google/gemini-3.5-flash-lite --thinking low "Use the bash tool to run: echo hello-from-pi ..."` answered "It printed `hello-from-pi`." So Gemini 3.5 Flash-Lite runs a real bash tool call inside Pi 1.8.0 in the container (key from dev/.env). Nemotron 3 Ultra and Nemotron 3.5 Lightning already passed the same kind of test inside Pi on 8 Dec (observations/2026-12-08-free-models-in-pi.md). Mistral Large 4 has not run inside Pi yet.
- First try failed with "No API key found for google": the key had been typed into dev/.env.example, which the script does not read; it reads only dev/.env.

## 6. Effort on the NVIDIA models (10 Dec, direct API calls to NVIDIA, not through Pi)

Why: Pi 1.8.0 marks its built-in NVIDIA models `supportsReasoningEffort: false`, so it never sends an effort level to them. Meaza chose to test whether forcing it would help (option b).

- **`reasoning_effort` low vs high is ignored.** Same question (train arrival time), 3 tries each. Reasoning tokens: Lightning low 1,998 / 2,583 / 3,006, high 2,122 / 2,553 / 2,441; Ultra low 2,043 / 3,367 / 3,495, high 1,528 / 4,324 / 729. No consistent difference, so sending it from Pi would change nothing.
- **Two other controls do work** (one try each):
  - `chat_template_kwargs: {enable_thinking: false}` turns thinking off: 0 reasoning tokens, 6 output tokens. Both models then got the answer wrong (09:11 and 15:34; correct is 15:42).
  - `nvext: {max_thinking_tokens: 200}` caps thinking at 199 tokens. Ultra answered wrong (15:05); Lightning spilled its unfinished reasoning into the answer.
  - `chat_template_kwargs: {low_effort: true}`: no clear effect (Lightning 2,699 reasoning tokens, Ultra 648).
- **Both working controls keep the prompt cache.** 38,511-token prompt: after the first call, every later call hit the cache (Lightning 38,016 cached, Ultra 35,072) whether thinking was on, capped at 200 or off, and after switching back.
- A Pi extension can add these fields to each request through the `before_provider_request` event (Pi docs, extensions.md), so the plugin could set them per call.
- Limits: few tries, one short question; whether a cap or "off" hurts real coding tasks is not tested.

## 7. The makers' own model pages, and more limits (10 Dec)

Sources read 10 Dec 2026:
- Google, Gemini 3.5 Flash-Lite model page (`https://aistudio.google.com/docs/models/gemini-3.5-flash-lite`): "optimized for high-throughput, low-cost execution for subagent tasks and document parsing". Input limit 1,048,576 tokens, output 65,536. Context cache read $0.03 per 1M.
- Google, caching page (`https://aistudio.google.com/docs/caching`): implicit cache entries have "a best-effort time to live (TTL) of up to 24 hours"; "Implicit caching is opportunistic and offers no guaranteed retention window". Minimum 4,096 input tokens for "Gemini 4 and Gemini 3 models" (3.5 Flash-Lite is not named, so this is an inference).
- NVIDIA, Nemotron 3 Ultra model card (`https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/modelcard`, read with a browser because the page needs JavaScript): "Best For: Frontier reasoning, complex agentic workflows, long-context analysis, tool use, multilingual reasoning, high-stakes RAG". Context up to 1M tokens. Reasoning "Configurable on/off via chat template (enable_thinking=True/False)"; documents a "Medium-effort reasoning" mode (`medium_effort: true`, "significantly fewer reasoning tokens") and a `reasoning_budget` ceiling.
- NVIDIA, Nemotron 3.5 Lightning model card (`https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b/modelcard`): "Best For: Long-running autonomous agents, sub-agent workhorse deployments, and agentic workflows". Context up to 1M tokens (Pi 1.8.0's own data says 262,144; Pi uses its own number). The card documents no effort mode.

NVIDIA's documented medium-effort mode, 3 tries each on the same train question (reasoning tokens):
- Ultra: 876, 572, 701 (full thinking earlier: 2,043 to 4,324, once 729). Clearly fewer; answers right where a time was given.
- Lightning: 2,705, 2,030, 2,182 (full thinking earlier: 1,998 to 3,006). No clear effect, as its card does not offer the mode.

Gemini token limit seen: while priming the cache test, the 6th call of about 53,000 input tokens within roughly a minute got HTTP 429 "Too Many Requests", although the request limit is 15 a minute. This suggests a per-minute **token** limit of about 250,000 tokens (inferred, not read from Google's page or the AI Studio limits page).

Confirmed from Meaza's Google AI Studio "Rate limits by model" page (screenshot, 10 Dec 2026): **Gemini 3.5 Flash Lite: 15 requests a minute, 250K tokens a minute, 500 requests a day.** Peak use shown that day: 6 / 15 requests, 261.55K / 250K tokens (this cache test went over the token limit), 42 / 500 a day. Other models on the same page have much lower limits (Gemini 3.6 and 3.8 Flash: 5 a minute, 20 a day; Gemini 4 Hydrogen: 5 a minute, 20 a day). Not known: whether cached input tokens count toward the 250K.

What this means (arithmetic, not measured): a Pi conversation of about 50,000 tokens allows about 5 calls a minute; at 100 to 150 calls per task, one task needs 20 to 30 minutes at least, and 500 requests a day is about 3 to 5 tasks a day per Google project, shared by configuration A and the lead in Best.

## 8. How long each provider keeps the prompt cache (10 Dec, 07:57–08:22 UTC)

Method: send one distinct ~52,000-token prompt per model per delay, then send the same prompt once after the delay and read the cached tokens the provider reports. Script: a one-off Python script (not committed; requests went through the session proxy).

| Model | after 2 min | after 5 min | after 10 min | after 20 min |
|---|---|---|---|---|
| Nemotron 3.5 Lightning | 52,800 cached | 52,800 cached | 54,912 cached | 0 |
| Nemotron 3 Ultra | 52,608 cached | 0 | 0 | 0 |
| Gemini 3.5 Flash-Lite | 49,116 cached | 0 | 0 | 0 |

What this supports: Lightning kept the cache at least 10 minutes; Ultra and Gemini at least 2 minutes but not 5. `models.yaml` now uses 600 s and 120 s (the longest delay that was still cached, so a lower bound).
Limits: one probe per delay per model, on one morning; shared free endpoints may evict earlier when busy. Google calls its implicit cache "best effort".
