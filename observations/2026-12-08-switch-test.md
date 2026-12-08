# Switch test: does a model or effort change take effect at the next call, and what does Pi send?

Date: 8 Dec 2026. Pi 1.8.0 inside the container (`pi-sandbox:1.8.0`, Node 24). No real provider, no key, no cost.

## How to run it

```bash
./dev/switch-test/run.sh
```

- `dev/switch-test/fake-server.mjs`: a fake OpenAI-compatible model server. It records every request Pi sends. It answers with "thinking" text and then a tool call (calls 1 and 2) or the text "done" (call 3).
- `dev/switch-test/test-router.ts`: a Pi virtual model with a fixed plan: call 1 → `fake-small` effort `low`; call 2 → `fake-small` effort `high` (effort change only); call 3 → `fake-big` effort `low` (model change).
- `dev/switch-test/check.mjs`: compares what the router chose with what Pi actually sent.

## Output (copied from the run)

```
fake model server on 8787
--- router log (what the router chose) ---
router: call 1 reason=user -> fake-small:low
router: call 2 reason=continuation -> fake-small:high
router: call 3 reason=continuation -> fake-big:low
--- Pi final answer ---
done
--- what Pi actually sent (from the fake server) ---
call 1: model=fake-small | reasoning_effort=low | messages=2
call 2: model=fake-small | reasoning_effort=high | messages=4 | earlier messages unchanged=true | other fields changed: reasoning_effort
    earlier answer 1: thinking sent back = "thinking by fake-small on call 1"
call 3: model=fake-big | reasoning_effort=low | messages=6 | earlier messages unchanged=false | first difference at message 3 (role assistant) | other fields changed: model, reasoning_effort
    earlier answer 1: thinking sent back = "(no thinking sent back)"
    earlier answer 2: thinking sent back = "(no thinking sent back)"
```

## What it shows

1. **A change takes effect at that very call, not one call late.** The router chose `high` for call 2, and call 2 was sent with `reasoning_effort=high`. It chose `fake-big` for call 3, and call 3 went to `fake-big`.
2. **An effort change on the same model leaves the conversation unchanged.** Call 2 repeated call 1's messages exactly, thinking included. Only the top-level `reasoning_effort` field changed.
3. **A model change rewrites the earlier conversation.** In call 3, the earlier answers were sent **without their thinking** (Pi drops another model's thinking on a switch). The conversation differs from message 3 onward, so the new model also loses the earlier reasoning.

## What it does not show

- Whether a **real provider** keeps its cache when only `reasoning_effort` changes. Pi keeps the messages the same, but the provider decides what its cache key includes. OpenAI advises not changing the request's effort mid-conversation; Anthropic documents that an effort change invalidates cached messages. This needs a run against a real provider, reading the cached tokens it reports.
- Other APIs (`anthropic-messages`, `google-generative-ai`) send effort differently; only `openai-completions` with `thinkingFormat: openai` was tested.
- Thinking with signatures (as some providers send) was not simulated.
