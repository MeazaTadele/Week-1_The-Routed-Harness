"""Compute the results table from the committed run files. No number is typed by hand.

Reads, for each configuration (A, B, best) and each task id:
  runs/<config>/<task>/<trial>/result.json  -> passed (verifier reward 1), wall time of the agent
  traces/<config>/<task>/<trial>.jsonl       -> every model call: tokens the provider reported,
                                               latency; decisions (switches), helpers, pacing waits
Prices: models.yaml (list prices; we pay $0 on free tiers, so cost is "at list prices").
If a task has more than one trial in a configuration, the most recent trial is used and the
others are counted in "extra trials ignored".

Usage:
  python3 scripts/results.py               -> task ids from HELDOUT.md, writes RESULTS.md
  python3 scripts/results.py --ids a,b --out path.md   -> other ids (practice runs), never RESULTS.md
"""
import argparse, json, re, statistics
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT  # where runs/ and traces/ are read from (--data for practice runs)
ID = re.compile(r"\b[A-Za-z0-9_.-]+__[A-Za-z0-9_.-]+-\d+\b")
# HELDOUT.md is kept exactly as pasted. The program's message lists "id: link" pairs,
# and in the paste the line breaks between pairs were lost, so ids run into each other.
# Each pair repeats its id at the end of its link, so an id is read where it appears
# twice: "<id>: hub.harborframework.com/tasks/swe-rebench/<id>".
HELDOUT_PAIR = re.compile(r"([A-Za-z0-9.-]+__[A-Za-z0-9_.-]+?): hub\.harborframework\.com/tasks/swe-rebench/\1")

def heldout_ids(text):
    return sorted(set(HELDOUT_PAIR.findall(text)) or set(ID.findall(text)))
CONFIGS = [("A", "A: strongest model pinned"), ("B", "B: cheapest model pinned"), ("best", "Best: the router (engine 1, rules)"),
           ("best-ai", "Router with engine 2 (AI), compared only")]

def load_yaml(path):
    import subprocess
    js = subprocess.run(["node", "-e", "const {parse}=require(process.argv[1]+'/node_modules/yaml');"
                         "console.log(JSON.stringify(parse(require('fs').readFileSync(process.argv[2],'utf8'))))",
                         str(ROOT), str(path)], capture_output=True, text=True, check=True).stdout
    return json.loads(js)

def prices_by_model():
    m = load_yaml(ROOT / "models.yaml")["models"]
    return {v["model"]: v["prices"] for v in m.values()}

def secs(span):
    a, b = (datetime.fromisoformat(span[k].replace("Z", "+00:00")) for k in ("started_at", "finished_at"))
    return (b - a).total_seconds()

def latest_trial(config, task):
    d = DATA / "runs" / config / task
    trials = []
    for res in d.glob("*/result.json"):
        r = json.loads(res.read_text())
        trials.append((r.get("started_at", ""), res.parent.name, r))
    trials.sort()
    return (trials[-1] if trials else None), max(0, len(trials) - 1)

def trace_records(config, task, trial):
    p = DATA / "traces" / config / task / f"{trial}.jsonl"  # the raw trace (not .decisions.jsonl)
    if not p.exists():
        return None
    return [json.loads(l) for l in p.read_text().splitlines() if l.strip()]

def summarise(config, ids, prices):
    s = {"tasks": 0, "missing": [], "passed": 0, "errors_infra": 0, "cost": 0.0, "uncached": 0, "cached": 0, "cache_write": 0,
         "output": 0, "calls": 0, "failed_calls": 0, "latencies": [], "walls": [], "switches": 0, "helpers": 0,
         "pace_ms": 0, "engine_calls": 0, "engine_cost": 0.0, "no_trace": [], "extra": 0, "unpriced": set(), "plugin_loaded": 0}
    for task in ids:
        found, extra = latest_trial(config, task)
        s["extra"] += extra
        if not found:
            s["missing"].append(task)
            continue
        _, trial, r = found
        s["tasks"] += 1
        reward = ((r.get("verifier_result") or {}).get("rewards") or {}).get("reward")
        if reward == 1 or reward == 1.0:
            s["passed"] += 1
        if r.get("exception_info"):
            s["errors_infra"] += 1
        if r.get("agent_execution"):
            s["walls"].append(secs(r["agent_execution"]))
        recs = trace_records(config, task, trial)
        if recs is None:
            s["no_trace"].append(task)
            continue
        for x in recs:
            k = x.get("kind")
            if k == "plugin_loaded":
                s["plugin_loaded"] += 1
            elif k == "usage":
                s["calls"] += 1
                if x.get("error"):
                    s["failed_calls"] += 1
                u = x["usage"]
                s["uncached"] += u["inputTokens"]; s["cached"] += u["cacheReadTokens"]
                s["cache_write"] += u["cacheWriteTokens"]; s["output"] += u["outputTokens"]
                if x.get("latencyMs") is not None and not x.get("error"):
                    s["latencies"].append(x["latencyMs"] / 1000)
                p = prices.get(x["model"])
                if p is None:
                    s["unpriced"].add(x["model"])
                else:
                    s["cost"] += (u["inputTokens"] * p["input"] + u["cacheReadTokens"] * p["cache_read"]
                                  + u["cacheWriteTokens"] * p["cache_write"] + u["outputTokens"] * p["output"]) / 1e6
            elif k == "decision" and x.get("previous") and (
                    x["previous"]["tier"] != x["chosen"]["tier"] or x["previous"]["effort"] != x["chosen"]["effort"]):
                s["switches"] += 1
            elif k == "helper" and x.get("event") == "start":
                s["helpers"] += 1
            elif k == "engine_call":
                # Engine 2's own calls to its decision model: counted in tokens and cost,
                # and shown apart, so the router's overhead is visible.
                s["engine_calls"] += 1
                u = x["usage"]
                s["uncached"] += u["inputTokens"]; s["cached"] += u["cacheReadTokens"]
                s["cache_write"] += u["cacheWriteTokens"]; s["output"] += u["outputTokens"]
                p = prices.get(x["model"])
                if p is None:
                    s["unpriced"].add(x["model"])
                else:
                    c = (u["inputTokens"] * p["input"] + u["cacheReadTokens"] * p["cache_read"]
                         + u["cacheWriteTokens"] * p["cache_write"] + u["outputTokens"] * p["output"]) / 1e6
                    s["cost"] += c; s["engine_cost"] += c
            elif k == "pace":
                s["pace_ms"] += x["waitedMs"]
    return s

def fmt(v, nd=2):
    return "n/a" if v is None else (f"{v:,.{nd}f}" if isinstance(v, float) else f"{v:,}")

def table(ids, prices):
    rows = []
    sums = {}
    head = ["Configuration", "Tasks run", "Passed", "Pass rate", "Cost at list prices ($)", "Cost per passed task ($)",
            "Uncached input tokens", "Cached input tokens", "Output tokens", "Cache hit rate", "Model calls (failed)",
            "Median latency per call (s)", "Median agent wall time per task (s)", "Step changes", "Helpers started", "Pacer waits (s)"]
    notes = []
    for key, name in CONFIGS:
        s = summarise(key, ids, prices)
        sums[key] = s
        if key == "best-ai" and s["tasks"] == 0:
            continue  # the AI engine is an extra comparison: no row until it has been run
        inp = s["uncached"] + s["cached"]
        rows.append([
            name, fmt(s["tasks"]), fmt(s["passed"]),
            fmt(s["passed"] / s["tasks"] if s["tasks"] else None, 3),
            fmt(s["cost"], 4), fmt(s["cost"] / s["passed"] if s["passed"] else None, 4),
            fmt(s["uncached"]), fmt(s["cached"]), fmt(s["output"]),
            fmt(s["cached"] / inp if inp else None, 3),
            f"{s['calls']:,} ({s['failed_calls']:,})",
            fmt(statistics.median(s["latencies"]) if s["latencies"] else None, 1),
            fmt(statistics.median(s["walls"]) if s["walls"] else None, 0),
            fmt(s["switches"]) if key.startswith("best") else "n/a", fmt(s["helpers"]) if key.startswith("best") else "n/a",
            fmt(s["pace_ms"] / 1000, 0),
        ])
        if s["missing"]: notes.append(f"{name}: no run for {len(s['missing'])} task(s): {', '.join(s['missing'])}")
        if s["no_trace"]: notes.append(f"{name}: no trace for {', '.join(s['no_trace'])} (tokens and latency missing for those)")
        if s["errors_infra"]: notes.append(f"{name}: {s['errors_infra']} trial(s) ended with a Harbor exception (counted as not passed)")
        if s["extra"]: notes.append(f"{name}: {s['extra']} extra trial(s) ignored (the most recent trial per task is used)")
        if s["engine_calls"]: notes.append(f"{name}: includes {s['engine_calls']:,} call(s) by the AI engine to its decision model, costing ${s['engine_cost']:.4f} of the total")
        if s["unpriced"]: notes.append(f"{name}: calls to models without a price in models.yaml: {', '.join(sorted(s['unpriced']))}")
    out = ["| " + " | ".join(head) + " |", "|" + "---|" * len(head)]
    out += ["| " + " | ".join(r) + " |" for r in rows]
    return "\n".join(out), notes, sums

def estimate_check(ids, prices):
    """Switch economics: the cost the router predicted for each call against the cost of
    the usage the provider reported for that same call (Best only, joined decisions)."""
    rows = []
    for task in ids:
        found, _ = latest_trial("best", task)
        if not found:
            continue
        p = DATA / "traces" / "best" / task / f"{found[1]}.decisions.jsonl"
        if not p.exists():
            continue
        for line in p.read_text().splitlines():
            d = json.loads(line)
            u = d.get("reportedUsage")
            if not u or u.get("error") or d.get("previous") is None:
                continue
            changed = d["previous"] != {"tier": d["chosen"]["tier"], "effort": d["chosen"]["effort"]}
            predicted = (d.get("estimate") or {}).get("switchUsd") if changed else d.get("stayUsd")
            pr = prices.get(u["model"])
            if predicted is None or pr is None:
                continue
            x = u["usage"]
            actual = (x["inputTokens"] * pr["input"] + x["cacheReadTokens"] * pr["cache_read"]
                      + x["cacheWriteTokens"] * pr["cache_write"] + x["outputTokens"] * pr["output"]) / 1e6
            hit = x["cacheReadTokens"] / (x["inputTokens"] + x["cacheReadTokens"]) if x["inputTokens"] + x["cacheReadTokens"] else 0
            rows.append({"changed": changed, "predicted": predicted, "actual": actual, "warm": d.get("cacheWarm"), "hit": hit})
    return rows

def estimate_text(rows):
    if not rows:
        return ["No Best decision with both an estimate and reported usage yet."]
    out = ["| Calls compared | Kind | Median predicted ($) | Median actual ($) | Median predicted ÷ actual | Within ±50% | Predicted warm, provider reported no cached tokens |",
           "|---|---|---|---|---|---|---|"]
    for kind, sel in (("stay", [r for r in rows if not r["changed"]]), ("switch", [r for r in rows if r["changed"]])):
        if not sel:
            out.append(f"| 0 | {kind} | n/a | n/a | n/a | n/a | n/a |")
            continue
        ratios = [r["predicted"] / r["actual"] for r in sel if r["actual"] > 0]
        within = sum(1 for q in ratios if 0.5 <= q <= 1.5)
        miss = sum(1 for r in sel if r["warm"] and r["hit"] == 0)
        out.append(f"| {len(sel):,} | {kind} | {statistics.median(r['predicted'] for r in sel):.6f} | {statistics.median(r['actual'] for r in sel):.6f} | "
                   f"{statistics.median(ratios):.2f} | {within:,} of {len(ratios):,} | {miss:,} |")
    return out

def headline(sums):
    """Plain-language numbers for MEMO.md and CLAIMS.md, all from the same summaries."""
    A, B, X = sums["A"], sums["B"], sums["best"]
    rate = lambda s: s["passed"] / s["tasks"] if s["tasks"] else None
    pct = lambda v: "n/a" if v is None else f"{100 * v:.1f}%"
    money = lambda v: f"${v:,.4f}"
    lines = [
        f"- Tasks run: A {A['tasks']}, B {B['tasks']}, Best {X['tasks']}.",
        f"- Pass rate: A {pct(rate(A))}, B {pct(rate(B))}, Best {pct(rate(X))}.",
        f"- Cost at list prices: A {money(A['cost'])}, B {money(B['cost'])}, Best {money(X['cost'])}.",
    ]
    if A["cost"] > 0:
        lines.append(f"- Best cost {pct(X['cost'] / A['cost'])} of A's cost; B cost {pct(B['cost'] / A['cost'])} of A's.")
    if rate(A) is not None and rate(X) is not None:
        lines.append(f"- Best's pass rate minus A's: {100 * (rate(X) - rate(A)):+.1f} percentage points.")
    inp = X["uncached"] + X["cached"]
    if inp:
        lines.append(f"- Best's cache hit rate: {pct(X['cached'] / inp)} (A: {pct(A['cached'] / (A['uncached'] + A['cached'])) if A['uncached'] + A['cached'] else 'n/a'}).")
    lines.append(f"- Best changed step {X['switches']} times and started {X['helpers']} helpers across its tasks.")
    return lines

def put_block(path, lines):
    start, end = "<!-- generated by scripts/results.py: start -->", "<!-- generated by scripts/results.py: end -->"
    text = path.read_text()
    block = "\n".join([start, *lines, end])
    if start in text:
        text = text[: text.index(start)] + block + text[text.index(end) + len(end):]
    else:
        text = text.rstrip() + "\n\n" + block + "\n"
    path.write_text(text)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids")
    ap.add_argument("--out")
    ap.add_argument("--data", help="folder holding runs/ and traces/ (practice runs); only with --ids")
    a = ap.parse_args()
    global DATA
    if a.data:
        if not a.ids:
            raise SystemExit("--data only with --ids (RESULTS.md reads the repository's runs/ and traces/)")
        DATA = Path(a.data).resolve()
    if a.ids:
        if not a.out or Path(a.out).resolve() == (ROOT / "RESULTS.md").resolve():
            raise SystemExit("--ids needs --out, and never RESULTS.md (RESULTS.md reports only HELDOUT.md ids)")
        ids, out, src = a.ids.split(","), Path(a.out), "the ids given on the command line (NOT held out)"
    else:
        ids = heldout_ids((ROOT / "HELDOUT.md").read_text())
        if not ids:
            raise SystemExit("HELDOUT.md holds no task ids yet")
        out, src = ROOT / "RESULTS.md", "HELDOUT.md"
    t, notes, sums = table(ids, prices_by_model())
    text = [
        "# Results" if out.name == "RESULTS.md" else "# Practice results (not held out)",
        "",
        f"Computed by `scripts/results.py` from `{DATA.relative_to(ROOT) if DATA != ROOT else '.'}/runs` and `traces` on {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M')} UTC. "
        f"Task ids: {src} ({len(ids)} ids). Every number below comes from those files; none was typed by hand.",
        "",
        "Cost is at list prices from `models.yaml` (we pay $0 on free tiers). Pass = the task's own tests pass in Harbor's verifier. "
        "Tokens and latency come from the usage the provider reported, recorded per call in the trace (the router in Best; the pacer's recorder in A and B). "
        "Best's figures include its helpers.",
        "",
        t,
        "",
    ]
    if notes:
        text += ["Notes:", ""] + [f"- {n}" for n in notes] + [""]
    out.write_text("\n".join(text))
    print(f"wrote {out}")
    est = out.with_name("ESTIMATES.md" if out.name == "RESULTS.md" else out.stem + "-estimates.md")
    est.write_text("\n".join([
        "# Switch-cost estimates against reported usage (Best)", "",
        f"Computed by `scripts/results.py` from the joined decision files (`*.decisions.jsonl`) on {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M')} UTC, same task ids as `{out.name}`. "
        "For each call: the cost the router predicted before it (stay estimate if it stayed, switch estimate if it changed step) against the cost of the tokens the provider reported for that call, both at `models.yaml` list prices. "
        "The last column counts calls the router thought warm where the provider reported no cached tokens (a cache the model did not actually keep).", "",
        *estimate_text(estimate_check(ids, prices_by_model())), ""]))
    print(f"wrote {est}")
    if out.name == "RESULTS.md":
        h = headline(sums)
        for name in ("MEMO.md", "CLAIMS.md"):
            put_block(ROOT / name, ["", "Numbers from `RESULTS.md` (written by `scripts/results.py`, not by hand):", "", *h, ""])
            print(f"updated {name}")

if __name__ == "__main__":
    main()
