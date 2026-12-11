"""Copy the evidence of Harbor trials into the repository.

For each trial of one configuration, copies:
  result.json                    -> runs/<config>/<task>/<trial>/result.json   (pass/fail, Harbor's timings)
  agent/pi.txt (gzipped)         -> runs/<config>/<task>/<trial>/pi.txt.gz      (Pi's own JSON log)
  agent/copperline/receipt.*     -> runs/<config>/<task>/<trial>/               (Best only)
  agent/copperline/trace.jsonl   -> traces/<config>/<task>/<trial>.jsonl        (decisions, usage, pacing)
     + one task_end record at the end, with the outcome from Harbor's verifier (result.json)
and, for each trace, a joined copy (one line per decision, as the brief asks):
                                 -> traces/<config>/<task>/<trial>.decisions.jsonl
     each line = the decision record (engine input and output, rule, stay and switch
     estimates) + "reportedUsage" (the usage record the provider reported for that same
     call: the last one, i.e. after any retry) + "taskOutcome".
No record is changed: scripts/results.py computes every number from these files.

Usage: python3 scripts/collect.py <harbor-job-dir> <A|B|best> [--into <folder>]
  --into: where runs/ and traces/ go (default: the repository). Practice runs on
          non-held-out tasks go to observations/practice-runs, never to runs/.
"""
import gzip, json, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def main(job_dir: str, config: str, into: Path = ROOT) -> None:
    if config not in ("A", "B", "best", "best-ai"):
        sys.exit("config must be A, B, best or best-ai")
    n = 0
    for res in sorted(Path(job_dir).glob("**/result.json")):
        r = json.loads(res.read_text())
        if "task_name" not in r:  # the job-level result.json
            continue
        task = r["task_name"].split("/")[-1]
        trial = r["trial_name"]
        out = into / "runs" / config / task / trial
        out.mkdir(parents=True, exist_ok=True)
        shutil.copy(res, out / "result.json")
        pi = res.parent / "agent" / "pi.txt"
        if pi.exists():
            with open(pi, "rb") as src, gzip.open(out / "pi.txt.gz", "wb") as dst:
                shutil.copyfileobj(src, dst)
        cl = res.parent / "agent" / "copperline"
        for name in ("receipt.json", "receipt.txt"):
            if (cl / name).exists():
                shutil.copy(cl / name, out / name)
        if (cl / "trace.jsonl").exists():
            t = into / "traces" / config / task
            t.mkdir(parents=True, exist_ok=True)
            reward = ((r.get("verifier_result") or {}).get("rewards") or {}).get("reward")
            outcome = "passed" if reward in (1, 1.0) else ("failed" if reward is not None else "unknown")
            lines = [l for l in (cl / "trace.jsonl").read_text().splitlines() if l.strip()]
            recs = [json.loads(l) for l in lines]
            task_id = next((x.get("task") for x in recs if x.get("task")), task)
            end = {"kind": "task_end", "task": task_id, "time": r.get("finished_at"), "outcome": outcome,
                   "harborTask": task, "harborTrial": trial, "reward": reward}
            (t / f"{trial}.jsonl").write_text("\n".join(lines + [json.dumps(end)]) + "\n")
            usage = {}
            for x in recs:
                if x.get("kind") == "usage":
                    usage[(x.get("agent", "lead"), x.get("call"))] = x  # the last one wins (after retries)
            joined = []
            for x in recs:
                if x.get("kind") == "decision":
                    u = usage.get((x.get("agent", "lead"), x.get("call")))
                    joined.append(json.dumps({**x, "reportedUsage": u and {k: u[k] for k in ("provider", "model", "usage", "latencyMs", "error")},
                                              "taskOutcome": outcome}))
            (t / f"{trial}.decisions.jsonl").write_text("\n".join(joined) + ("\n" if joined else ""))
        n += 1
        print(f"collected {config} {task} {trial}")
    print(f"{n} trial(s) collected")

if __name__ == "__main__":
    args = sys.argv[1:]
    into = ROOT
    if "--into" in args:
        i = args.index("--into"); into = Path(args[i + 1]).resolve(); del args[i:i + 2]
    main(args[0], args[1], into)
