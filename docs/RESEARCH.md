# Research notes

Facts gathered for the design and the interim, with where each one comes from. Two kinds:

- **Checked in the package (8 Dec):** read directly from the files of Pi 1.8.0 and Harbor 0.28.0. The file path is given so anyone can check it.
- **From the planning chat (7–8 Dec):** web sources found in the planning chat. They were not re-opened in this session, so treat them as "reported", not "checked".

## 1. Pi 1.8.0: checked in the package

How it was read: the Pi sandbox image (`dev/Dockerfile`, `PI_VERSION=1.8.0`) was built in the Claude Code cloud workspace, and the installed package was copied out of the image. Paths below are inside `@earendil-works/pi-coding-agent@1.8.0`.

| # | Fact | Where | Why it matters |
|---|---|---|---|
| P1 | Before each model request Pi runs these hooks in order: `context`, `context_with_system`, `before_provider_headers`, `before_provider_request`, `after_provider_response`, then the stream events. | `docs/extensions.md` ("The model request runs these hooks in order") | Where the plugin can watch and decide before a call. |
| P2 | `before_provider_request` gets the finished payload and may replace it. Pi says this is "mainly useful for debugging provider serialization and cache behavior". | `docs/extensions.md`, section `before_provider_request` | Rewriting the payload outside a sub-task breaks the cache and the brief's context-integrity rule, so the plugin should only read it. |
| P3 | `pi.setModel(model)` sets the model for the session and returns `false` if no key is set for that provider. The docs do **not** say whether a change made during a run is used by the very next request. | `docs/extensions.md`, section `pi.setModel(model)` | The brief requires testing this. It is still unknown. |
| P4 | `model_select` fires when the model changes (`/model`, Ctrl+P, or `pi.setModel()`), with the previous and new model. | `docs/extensions.md`, section `model_select` | Lets the trace record every switch, including manual ones. |
| P5 | **Virtual models:** an extension can register a model (for example `ours/auto`) that picks a real ("physical") model and thinking level for **each request**. Each assistant message records the physical model that answered. | `docs/virtual-models.md`; example `examples/extensions/jev-router.ts` | A second way to hook routing, decided per request by design. Option for Meaza (see `DECISIONS.md`). |
| P6 | Pi's own Jev example switches only once per session ("accepts a single prompt-cache miss"): plan on a strong model, then move to a cheap one after the first successful edit. | `examples/extensions/jev-router.ts`, header comment | A real router that limits switches on purpose because of cache cost. |
| P7 | When the model changes, Pi rebuilds the history for the new model: thinking blocks from another model are **dropped**; text loses provider signatures; tool calls lose `thoughtSignature`; tool-call ids may be renamed. A message is "the same model" only if provider, API and model id all match. | `node_modules/@earendil-works/pi-ai/dist/api/transform-messages.js`, `transformMessages` | Confirms the brief's claim from the code. Inference (not tested): on a switch back to an earlier model, that model's own old thinking blocks are kept again. |
| P8 | Compaction starts when `contextTokens > contextWindow - reserveTokens` (default 16,384). It keeps about the last 20,000 tokens (`keepRecentTokens`), replaces older messages with an LLM-written summary, and rebuilds the context. Summary requests do not write to the prompt cache. | `docs/compaction.md`, "When It Triggers" and "How It Works" | After a compaction the start of the prompt is different, so the cache is cold: a cheap moment to switch. |
| P9 | Events `session_before_compact`, `session_compact` (reason `manual`, `threshold` or `overflow`) and `session_compact_failed`. | `docs/extensions.md` (operations table); `docs/compaction.md` | The plugin can see a compaction and mark the cache as reset. |
| P10 | **Cache warming:** by default (`cacheWarming: "idle"`) Pi sends refresh requests to keep a model's prompt cache warm, during runs and for up to 30 minutes between runs, when the model declares a cache lifetime and Pi estimates at least $0.05 of avoided cost. Refresh usage is recorded as a `usage` entry of kind `cache_warm`. | `docs/settings.md` (`cacheWarming`); `docs/session-format.md` (`UsageEntry`); `docs/extensions.md` (`cache_warming_decision`) | "Time since last call vs cache lifetime" may not be enough to know if the cache is warm, because Pi may have refreshed it. Warming also costs money that must be counted. |
| P11 | `ctx.getContextUsage()` returns current context size, from the last assistant usage plus an estimate for newer messages. | `docs/extensions.md`, section `ctx.getContextUsage()` | A source for "prefix size" in the switch-cost estimate. |
| P12 | `pi.appendUsage()` records usage from outside the session's own messages (for example a sub-agent in its own process). | `docs/extensions.md`, section `pi.appendUsage(record)` | Sub-task costs can be counted in the session totals. |
| P13 | The `subagent` example runs each sub-agent as a separate `pi` process with its own context, and shows its tokens and cost. | `examples/extensions/subagent/README.md` | Starting point for level-2 (sub-task) routing. |

## 2. Harbor 0.28.0: checked in the package

How it was read: `pip download --no-deps harbor==0.28.0` (downloaded, not installed), then the wheel was unpacked. File: `harbor/agents/installed/pi.py`.

| # | Fact | Why it matters |
|---|---|---|
| H1 | Harbor installs Pi **inside each task's container** with `npm install -g --ignore-scripts @earendil-works/pi-coding-agent@<version>`. If no version is given it installs `@latest`. | The Pi version must be passed to Harbor explicitly, or a run may use a newer Pi than 1.8.0. |
| H2 | Pi is started as `pi --print --mode json --session-dir ... --model ... [--extension ...]`. The only extensions Harbor adds are its own MCP adapter and a max-turns extension. | The stock adapter has no setting to load our plugin. Options: a small custom Harbor agent based on this one, or Pi's own extension auto-discovery. Not decided. |
| H3 | Harbor passes credentials for **one** model connection (the `--model` it was given). | A routed run needs keys for every provider in the pool inside the task container. To solve together with H2. |
| H4 | Thinking level is passed with `--thinking` (`off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`); Harbor also reads cached tokens from Pi's session files into `n_cache_tokens`. | How effort is set for configurations A and B, and one place the reported cache usage shows up. |

## 3. From the planning chat (reported, not re-opened in this session)

**Signals for stepping up**
- Route on the agent's tool trajectory (tools used, how they failed) rather than the prompt; repeated identical failures and compaction force escalation. NVIDIA NeMo Switchyard via LiteLLM blog, Nov 2026: https://docs.litellm.ai/blog/switchyard-tool-aware-routing
- Practical escalation signals: tests still failing after 1–2 repair attempts, repeated edits to the same files, cannot reproduce the bug, over budget, contradictory plans: https://www.buildfastwithai.com/blogs/model-routing-for-ai-coding-agents-how-to-cut-costs-without-losing-quality
- Failing trajectories are 12–82% longer and show repetitive, non-adaptive cycles: https://arxiv.org/pdf/2604.03515
- Caution: trajectory signals add about zero beyond issue difficulty and model ability; escalation gains come from the extra attempt ("Hard Issue, Weak Model, or Bad Run?"): https://arxiv.org/html/2611.08285
- Models can repeat the same wrong patch confidently and end runs cleanly: https://arxiv.org/pdf/2608.13867

**Engines and routers**
- TwinRouterBench (cited in the brief): an LLM-as-router predicted "high" for only 7 of 147 verified-high SWE-bench steps and failed every SWE trajectory; a logistic router trained on the labels had the best cost–success trade-off: https://arxiv.org/html/2605.18859
- Factory: routing belongs in the harness because only the harness can price a switch against the cache; 58% cost reduction is vendor-reported: https://factory.ai/news/model-routing-belongs-in-the-harness
- Cache reuse drops sharply after a switch (about 8% vs 55% on the same model, per an article citing arXiv 2608.00101): https://towardsdatascience.com/the-hidden-cost-of-llm-routing-why-switching-models-costs-more/
- Keep a sub-agent loop on one intentional model rather than re-routing every worker turn: https://docs.nvidia.com/nemo/switchyard/routing/overview

**Evals and verification**
- Balanced task sets; a task is clear when two experts would agree on pass/fail; reference solutions: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- "Critique shadowing": binary pass/fail by one domain expert with a written critique per case: https://simonwillison.net/2024/Oct/30/llm-as-a-judge
- Mutation and property-based testing to check that tests test something: https://dev.to/choutos/stop-reading-ai-generated-code-start-verifying-it-1d1o

## 4. Still unknown (to test, not to assume)

- Does `pi.setModel()` during a run change the very next request? (P3; the brief requires a recorded test.)
- Does changing thinking level keep the provider's prompt cache? Depends on the provider; check the price-sheet docs and the logs.
- Do the free-tier providers report cached tokens at all?
- Does Pi's cache warming (P10) run in `--print` mode inside Harbor, and does it apply to the providers in the pool?
