# Routing policy

Policy version: 0.0 (draft, no values chosen yet)

This file explains, in plain words, the rules the router follows. It is written for anyone at Copperline, not only engineers. The rules themselves live in the policy file (TODO: file name and format, Meaza's decision), and every rule below must match the code exactly.

**How the router decides:** an engine suggests a model and effort, with a confidence. The policy then decides, using the rules below. The engine's answer is only advice. Nothing written in a task can push the choice below a minimum.

## Rules

| Rule | Value | Why this rule exists | Where it is in the code |
|---|---|---|---|
| Allowed models | TODO | | TODO |
| Cost ceiling per task | TODO | | TODO |
| Latency target | TODO | | TODO |
| Minimum tier for `payments/` | TODO | | TODO |
| Minimum tier for `auth/` | TODO | | TODO |
| When to step up | TODO | | TODO |
| When to step down | TODO | | TODO |
| When not to switch at all | TODO | | TODO |

## How to turn routing off

TODO: one command that switches routing off and returns Pi to a single pinned model.

## Change log

| Version | Date | What changed | Evidence that it is better |
|---|---|---|---|
| 0.0 | 2026-12-08 | Draft headings only | n/a |
