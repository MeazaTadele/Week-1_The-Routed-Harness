// Reads requests.jsonl from the fake server and prints, for each call:
// which model and effort Pi actually sent, and whether the conversation sent
// before is unchanged at the start of this request (a cache needs that).
import { readFileSync } from "node:fs";

const reqs = readFileSync(process.argv[2] ?? "requests.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l).body);
reqs.forEach((r, i) => {
  const line = [`call ${i + 1}: model=${r.model}`, `reasoning_effort=${r.reasoning_effort ?? "(none)"}`, `messages=${r.messages.length}`];
  if (i > 0) {
    const before = reqs[i - 1].messages;
    const same = before.every((m, k) => JSON.stringify(m) === JSON.stringify(r.messages[k]));
    line.push(`earlier messages unchanged=${same}`);
    if (!same) {
      const k = before.findIndex((m, k2) => JSON.stringify(m) !== JSON.stringify(r.messages[k2]));
      line.push(`first difference at message ${k + 1} (role ${before[k].role})`);
    }
    const otherKeys = Object.keys(r).filter((k) => k !== "messages" && JSON.stringify(r[k]) !== JSON.stringify(reqs[i - 1][k]));
    line.push(`other fields changed: ${otherKeys.join(", ") || "none"}`);
  }
  console.log(line.join(" | "));
  // Show the earlier assistant messages as sent, to see what happens to their thinking.
  r.messages.filter((m) => m.role === "assistant").forEach((m, k) => {
    const thinking = m.reasoning_content ?? m.reasoning ?? m.reasoning_text ?? "(no thinking sent back)";
    console.log(`    earlier answer ${k + 1}: thinking sent back = ${JSON.stringify(thinking)}`);
  });
});
