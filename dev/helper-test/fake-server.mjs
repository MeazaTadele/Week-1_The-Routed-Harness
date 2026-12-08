// A fake OpenAI-compatible model server for the helper test (T4, T5). Free, no key.
// It writes every request Pi sends to requests.jsonl and answers by a fixed script:
//   the lead (first user message does not start with "Task:"):
//     no tool result yet -> calls the `helper` tool; afterwards -> "lead done"
//   a helper on fake-small: always runs a failing shell command (it "gets stuck")
//   a helper on fake-big: runs one working command, then answers "helper done"
import { createServer } from "node:http";
import { appendFileSync } from "node:fs";

const LOG = process.argv[2] ?? "requests.jsonl";
const PORT = Number(process.argv[3] ?? 8787);

function sse(res, model, delta, finish, usage) {
  const chunk = { id: "fake", object: "chat.completion.chunk", created: 0, model,
    choices: usage ? [] : [{ index: 0, delta, finish_reason: finish }], ...(usage ? { usage } : {}) };
  res.write(`data: ${JSON.stringify(chunk)}\n\n`);
}
function toolCall(res, model, n, name, args) {
  sse(res, model, { role: "assistant", tool_calls: [{ index: 0, id: `call_${n}`, type: "function",
    function: { name, arguments: JSON.stringify(args) } }] }, null);
  sse(res, model, {}, "tool_calls");
}
function text(res, model, t) {
  sse(res, model, { role: "assistant", content: t }, null);
  sse(res, model, {}, "stop");
}
function firstUserText(messages) {
  const m = messages.find((x) => x.role === "user");
  if (!m) return "";
  return typeof m.content === "string" ? m.content : (m.content ?? []).map((c) => c.text ?? "").join("");
}

createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const json = JSON.parse(body || "{}");
    const messages = json.messages ?? [];
    const toolResults = messages.filter((m) => m.role === "tool").length;
    const who = firstUserText(messages).startsWith("Task:") ? "helper" : "lead";
    appendFileSync(LOG, JSON.stringify({ who, model: json.model, toolResults,
      firstUser: firstUserText(messages).slice(0, 300), messageCount: messages.length,
      tools: (json.tools ?? []).map((t) => t.function?.name) }) + "\n");
    res.writeHead(200, { "content-type": "text/event-stream" });
    const model = json.model;
    if (who === "lead") {
      if (toolResults === 0) toolCall(res, model, 1, "helper", { task: "Fix the failing test in src/app.py" });
      else text(res, model, "lead done");
    } else if (model === "fake-small") {
      if (toolResults < 6) toolCall(res, model, toolResults + 1, "bash", { command: "ls /no/such/dir" });
      else text(res, model, "helper gave up");
    } else {
      if (toolResults === 0) toolCall(res, model, 1, "bash", { command: "echo fixed" });
      else text(res, model, "helper done");
    }
    sse(res, model, null, null, { prompt_tokens: 1000, completion_tokens: 10, total_tokens: 1010,
      prompt_tokens_details: { cached_tokens: 0 } });
    res.end("data: [DONE]\n\n");
  });
}).listen(PORT, () => console.error(`fake model server on ${PORT}`));
