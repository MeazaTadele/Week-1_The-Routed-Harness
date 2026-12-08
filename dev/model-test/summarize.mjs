// Reads Pi's --mode json event stream (stdin) and prints a short summary:
// each model call (model, stop reason, input / cached / output tokens, error) and each tool run.
import { createInterface } from "node:readline";
const rl = createInterface({ input: process.stdin });
let finalText = "";
rl.on("line", (line) => {
  let e; try { e = JSON.parse(line); } catch { return; }
  if (e.type === "message_end" && e.message?.role === "assistant") {
    const m = e.message, u = m.usage ?? {};
    console.log(`call  model=${m.provider}/${m.model} stop=${m.stopReason} input=${u.input} cacheRead=${u.cacheRead} cacheWrite=${u.cacheWrite} output=${u.output}${m.errorMessage ? " ERROR=" + m.errorMessage.slice(0, 200) : ""}`);
    const t = (m.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("");
    if (t) finalText = t;
  }
  if (e.type === "tool_execution_end") {
    console.log(`tool  ${e.toolName} isError=${e.isError} -> ${JSON.stringify(e.result?.content?.[0]?.text ?? "").slice(0, 80)}`);
  }
});
rl.on("close", () => console.log(`final answer: ${JSON.stringify(finalText.slice(0, 150))}`));
