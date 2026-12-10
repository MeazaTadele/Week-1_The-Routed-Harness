# Pi-like check, direct API (not Pi): ~33K-token first request with a bash tool,
# the model must call the tool; we send the tool result back; it must answer.
# Then the same first request again, to see cached tokens. Times each call.
import json, sys, time, urllib.request, urllib.error
NV = "https://integrate.api.nvidia.com/v1/chat/completions"
GG = "https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"
UA = {"User-Agent": "routing-test/0.1", "Content-Type": "application/json"}
prefix = "\n".join(f"def helper_{i}(x):\n    '''Helper number {i}: returns x plus {i} times three. Used by module m{i%17}.'''\n    return x + {i} * 3\n" for i in range(900))
SYSTEM = "You are a coding agent. Use the bash tool to inspect things. Repository file utils.py:\n" + prefix
ASK = "Use the bash tool to run exactly: echo hello-from-pi   Then tell me exactly what it printed."
def post(url, body, headers):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={**UA, **headers})
    t = time.time()
    try:
        r = json.load(urllib.request.urlopen(req, timeout=300)); return r, time.time()-t, None
    except urllib.error.HTTPError as e: return None, time.time()-t, f"HTTP {e.code}: {e.read().decode()[:150]}"
    except Exception as e: return None, time.time()-t, f"{type(e).__name__}: {e}"
def nvidia(model):
    tools=[{"type":"function","function":{"name":"bash","description":"Run a shell command","parameters":{"type":"object","properties":{"command":{"type":"string"}},"required":["command"]}}}]
    msgs=[{"role":"system","content":SYSTEM},{"role":"user","content":ASK}]
    H={"Authorization":"Bearer proxy-injected"}
    out=[]
    r,dt,err=post(NV,{"model":model,"messages":msgs,"tools":tools,"max_tokens":2000},H)
    if err: return [f"call1 FAIL {dt:.0f}s {err}"]
    m=r["choices"][0]["message"]; u=r.get("usage",{}); tc=m.get("tool_calls")
    out.append(f"call1 {dt:.1f}s prompt={u.get('prompt_tokens')} cached={(u.get('prompt_tokens_details') or {}).get('cached_tokens')} tool_call={'yes' if tc else 'NO'}")
    if not tc: return out
    msgs += [{"role":"assistant","content":m.get("content") or "","tool_calls":tc},
             {"role":"tool","tool_call_id":tc[0]["id"],"content":"hello-from-pi\n"}]
    r,dt,err=post(NV,{"model":model,"messages":msgs,"tools":tools,"max_tokens":2000},H)
    if err: out.append(f"call2 FAIL {dt:.0f}s {err}"); return out
    txt=(r["choices"][0]["message"].get("content") or ""); u=r.get("usage",{})
    out.append(f"call2 {dt:.1f}s cached={(u.get('prompt_tokens_details') or {}).get('cached_tokens')} answer_ok={'hello-from-pi' in txt}")
    r,dt,err=post(NV,{"model":model,"messages":msgs[:2],"tools":tools,"max_tokens":2000},H)
    if err: out.append(f"call3 FAIL {dt:.0f}s {err}"); return out
    u=r.get("usage",{}); out.append(f"call3(repeat) {dt:.1f}s cached={(u.get('prompt_tokens_details') or {}).get('cached_tokens')}")
    return out
def gemini(model):
    tools=[{"functionDeclarations":[{"name":"bash","description":"Run a shell command","parameters":{"type":"object","properties":{"command":{"type":"string"}},"required":["command"]}}]}]
    sysi={"parts":[{"text":SYSTEM}]}
    contents=[{"role":"user","parts":[{"text":ASK}]}]
    H={"x-goog-api-key":"proxy-injected"}; url=GG.format(m=model); out=[]
    r,dt,err=post(url,{"systemInstruction":sysi,"contents":contents,"tools":tools},H)
    if err: return [f"call1 FAIL {dt:.0f}s {err}"]
    parts=r["candidates"][0]["content"]["parts"]; u=r.get("usageMetadata",{})
    fc=[p for p in parts if "functionCall" in p]
    out.append(f"call1 {dt:.1f}s prompt={u.get('promptTokenCount')} cached={u.get('cachedContentTokenCount')} tool_call={'yes' if fc else 'NO'}")
    if not fc: return out
    contents += [{"role":"model","parts":parts},{"role":"user","parts":[{"functionResponse":{"name":"bash","response":{"output":"hello-from-pi\n"}}}]}]
    r,dt,err=post(url,{"systemInstruction":sysi,"contents":contents,"tools":tools},H)
    if err: out.append(f"call2 FAIL {dt:.0f}s {err}"); return out
    txt="".join(p.get("text","") for p in r["candidates"][0]["content"]["parts"]); u=r.get("usageMetadata",{})
    out.append(f"call2 {dt:.1f}s cached={u.get('cachedContentTokenCount')} answer_ok={'hello-from-pi' in txt}")
    r,dt,err=post(url,{"systemInstruction":sysi,"contents":contents[:1],"tools":tools},H)
    if err: out.append(f"call3 FAIL {dt:.0f}s {err}"); return out
    u=r.get("usageMetadata",{}); out.append(f"call3(repeat) {dt:.1f}s cached={u.get('cachedContentTokenCount')}")
    return out
for arg in sys.argv[1:]:
    p,m=arg.split("=",1)
    res = gemini(m) if p=="gemini" else nvidia(m)
    print(f"{m}: " + " | ".join(res), flush=True)
