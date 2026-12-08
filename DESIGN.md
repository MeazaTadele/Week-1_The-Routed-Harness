# Design

Maximum two pages.

## Engines and their shared interface

TODO: the input every engine receives, the output it returns (model, effort, confidence), and the engines behind it (at least one uses no LLM).

## Levels of routing and what context each receives

| Level | When it decides | What context the work receives | What it costs |
|---|---|---|---|
| 1: between LLM calls | TODO | TODO | TODO |
| 2: sub-tasks with a written spec | TODO | TODO | TODO |

## Switch-cost model

TODO: how "stay" and "switch" are estimated from prefix size, cache state (time since last call vs cache lifetime) and prices, including the cache-write premium. When a switch pays, with numbers.

## What each switch loses

TODO: for example, Pi drops another model's thinking blocks after a switch; providers format tools and reasoning differently.

## How compaction is handled

TODO: treated as a cache reset.

## Does a model change take effect at the next LLM call?

TODO: the answer, and exactly how it was tested (with the log or trace that shows it).
