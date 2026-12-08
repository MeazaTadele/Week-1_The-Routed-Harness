// A fake OpenAI-compatible model server, for testing only. It costs nothing
// and needs no key. It writes every request Pi sends to requests.jsonl, and
// answers by a fixed script: a tool call on the 1st and 2nd request of the
// task, plain text on the 3rd. So one task makes exactly 3 model calls.
// Each answer starts with "thinking" text, as a reasoning model's would.
import { createServer } from "node:http";
import { appendFileSync } from "node:fs";

const LOG = process.argv[2] ?? "requests.jsonl";
const PORT = Number(process.argv[3] ?? 8787);

function sse(res, model, delta, finish, usage) {
  const chunk = { id: "fake", object: "chat.completion.chunk", created: 0, model,
    choices: usage ? [] : [{ index: 0, delta, finish_reason: finish }], ...(usage ? { usage } : {}) };
  res.write(`data: ${JSON.stringify(chunk)}\n\n`);
}

createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const json = JSON.parse(body || "{}");
    appendFileSync(LOG, JSON.stringify({ path: req.url, body: json }) + "\n");
    const toolResults = (json.messages ?? []).filter((m) => m.role === "tool").length;
    res.writeHead(200, { "content-type": "text/event-stream" });
    const model = json.model;
    // Every answer starts with some "thinking" text, like a reasoning model.
    sse(res, model, { role: "assistant", reasoning_content: `thinking by ${model} on call ${toolResults + 1}` }, null);
    if (toolResults < 2) {
      sse(res, model, { role: "assistant", tool_calls: [{ index: 0, id: `call_${toolResults + 1}`, type: "function",
        function: { name: "bash", arguments: JSON.stringify({ command: `echo step ${toolResults + 1}` }) } }] }, null);
      sse(res, model, {}, "tool_calls");
    } else {
      sse(res, model, { role: "assistant", content: "done" }, null);
      sse(res, model, {}, "stop");
    }
    sse(res, model, null, null, { prompt_tokens: 1000 + toolResults, completion_tokens: 10, total_tokens: 1010,
      prompt_tokens_details: { cached_tokens: 0 } });
    res.end("data: [DONE]\n\n");
  });
}).listen(PORT, () => console.error(`fake model server on ${PORT}`));
