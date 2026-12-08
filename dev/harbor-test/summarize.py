# Summarise Harbor trials of the model-choice test, one line per trial, using only the run files:
# result.json (pass/fail, Harbor's token totals, timings) and agent/pi.txt (Pi's JSON event stream: one
# assistant message_end per LLM call, with the usage the provider reported).
# Prices are OpenRouter list prices per million tokens, read on 8 Dec 2026 (observations file); they are
# notional because the NVIDIA free tier charges nothing.
# Usage: python3 dev/harbor-test/summarize.py dev/harbor-test/jobs
import json, sys
from datetime import datetime
from pathlib import Path

PRICES = {  # model id as Pi reports it: (uncached input, cached input, output), dollars per million tokens
    "nvidia/nemotron-3-ultra-550b-a55b": (0.25, 0.10, 2.00),
    "nvidia/nemotron-3.5-super-vl-120b-a12b": (0.06, 0.01, 0.35),
    "nvidia/nemotron-3.5-lightning-30b-a3b": (0.02, 0.01, 0.096),
    "moonshotai/kimi-k3.1-pro": (0.24, 0.20, 8.152),
}

def secs(span):
    a, b = (datetime.fromisoformat(span[k].replace("Z", "+00:00")) for k in ("started_at", "finished_at"))
    return (b - a).total_seconds()

rows = []
for res in sorted(Path(sys.argv[1]).glob("*/*/result.json")):
    r = json.loads(res.read_text())
    calls, errors = [], []
    pi = res.parent / "agent" / "pi.txt"
    if pi.exists():
        for line in pi.read_text(errors="replace").splitlines():
            try: e = json.loads(line)
            except ValueError: continue
            if e.get("type") == "message_end" and e.get("message", {}).get("role") == "assistant":
                m = e["message"]; u = m.get("usage") or {}
                if m.get("errorMessage"): errors.append(m["errorMessage"][:80])
                calls.append((m.get("model"), u.get("input", 0), u.get("cacheRead", 0), u.get("output", 0)))
    model = calls[0][0] if calls else r["config"]["agent"]["model_name"]
    unc = sum(c[1] for c in calls); cac = sum(c[2] for c in calls); out = sum(c[3] for c in calls)
    p = PRICES.get(model)
    cost = (unc * p[0] + cac * p[1] + out * p[2]) / 1e6 if p else None
    reward = (r.get("verifier_result") or {}).get("rewards", {}).get("reward")
    rows.append({
        "task": r["task_name"].split("/")[-1], "model": model, "reward": reward,
        "exception": (r.get("exception_info") or {}).get("exception_type"),
        "llm_calls": len(calls), "error_calls": len(errors),
        "uncached_in": unc, "cached_in": cac, "output": out,
        "cache_hit_rate": round(cac / (unc + cac), 3) if unc + cac else None,
        "list_price_cost_usd": round(cost, 4) if cost is not None else None,
        "agent_seconds": round(secs(r["agent_execution"])) if r.get("agent_execution") else None,
        "first_errors": sorted(set(errors))[:2],
    })

for x in rows: print(json.dumps(x))
