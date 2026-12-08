# T2: does the provider report cached tokens, and does changing effort keep the cache?
# Same long prefix sent 4 times: effort low, low, high, low. Prints cached tokens and rate-limit headers.
import json, sys, time, urllib.request
BASES = {"groq": "https://api.groq.com/openai/v1", "openrouter": "https://openrouter.ai/api/v1",
         "gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
         "nvidia": "https://integrate.api.nvidia.com/v1"}
prefix = "\n".join(f"def helper_{i}(x):\n    '''Helper number {i}: returns x plus {i} times three.'''\n    return x + {i} * 3\n" for i in range(260))
def call(provider, model, effort):
    body = {"model": model, "max_tokens": 300, "messages": [
        {"role": "system", "content": "You are a code reviewer. Here is the file under review:\n" + prefix},
        {"role": "user", "content": "In one short sentence: what does helper_7 return for x=1?"}]}
    if provider == "openrouter": body["reasoning"] = {"effort": effort}
    else: body["reasoning_effort"] = effort
    req = urllib.request.Request(BASES[provider] + "/chat/completions", data=json.dumps(body).encode(),
        headers={"Authorization": "Bearer proxy-injected", "Content-Type": "application/json", "User-Agent": "routing-test/0.1"})
    try:
        resp = urllib.request.urlopen(req, timeout=120); r = json.load(resp); u = r.get("usage", {})
        d = u.get("prompt_tokens_details") or {}
        lim = {k: v for k, v in resp.headers.items() if "ratelimit" in k.lower()}
        return f"prompt={u.get('prompt_tokens')} cached={d.get('cached_tokens')} output={u.get('completion_tokens')}", lim
    except urllib.error.HTTPError as e:
        return f"FAIL HTTP {e.code}: {e.read().decode()[:160]}", {}
provider, model, pause = sys.argv[1], sys.argv[2], int(sys.argv[3])
for i, effort in enumerate(["low", "low", "high", "low"]):
    res, lim = call(provider, model, effort)
    print(f"{provider} {model} call {i+1} effort={effort:4} {res}", flush=True)
    if i == 0 and lim: print("   rate-limit headers:", lim, flush=True)
    time.sleep(pause)
