import json, sys, time, urllib.request
BASES = {"gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
         "groq": "https://api.groq.com/openai/v1", "openrouter": "https://openrouter.ai/api/v1", "opencode": "https://opencode.ai/inference/openai/v1",
         "nvidia": "https://integrate.api.nvidia.com/v1"}
TOOLS = [{"type": "function", "function": {"name": "bash", "description": "Run a shell command",
          "parameters": {"type": "object", "properties": {"command": {"type": "string"}}, "required": ["command"]}}}]
def probe(provider, model):
    body = {"model": model, "messages": [{"role": "user", "content": "Use the bash tool to run: echo hi"}],
            "tools": TOOLS, "max_tokens": 400}
    req = urllib.request.Request(BASES[provider] + "/chat/completions", data=json.dumps(body).encode(),
        headers={"Authorization": "Bearer proxy-injected", "Content-Type": "application/json", "User-Agent": "routing-test/0.1"})
    t = time.time()
    try:
        r = json.load(urllib.request.urlopen(req, timeout=90))
        msg = r["choices"][0]["message"]; u = r.get("usage", {})
        tc = msg.get("tool_calls")
        return f"OK   {time.time()-t:5.1f}s tool_call={'yes '+tc[0]['function']['arguments'] if tc else 'NO: '+str(msg.get('content'))[:60]} usage_keys={sorted(u.keys())} details={u.get('prompt_tokens_details')}"
    except urllib.error.HTTPError as e:
        return f"FAIL HTTP {e.code}: {e.read().decode()[:200]}"
    except Exception as e:
        return f"FAIL {type(e).__name__}: {e}"
for arg in sys.argv[1:]:
    p, m = arg.split("=", 1)
    print(f"{p:10} {m:45} {probe(p, m)}", flush=True)
