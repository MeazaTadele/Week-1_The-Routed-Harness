# Rate-limit test: a steady <rate> requests per minute for <secs> seconds to one NVIDIA model. Usage: python3 steady.py <rate> <secs> <model>
import json, sys, time, urllib.request, threading
rate, secs, model = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
res = []
def one(i):
    body = {"model": model, "max_tokens": 5, "messages": [{"role": "user", "content": f"say {i}"}]}
    req = urllib.request.Request("https://integrate.api.nvidia.com/v1/chat/completions", data=json.dumps(body).encode(),
        headers={"Authorization": "Bearer proxy-injected", "Content-Type": "application/json", "User-Agent": "routing-test/0.1"})
    try: urllib.request.urlopen(req, timeout=120).read(); res.append((i, "200"))
    except urllib.error.HTTPError as e: res.append((i, str(e.code)))
    except Exception as e: res.append((i, "ERR"))
ts = []
for i in range(int(rate * secs / 60)):
    t = threading.Thread(target=one, args=(i,)); t.start(); ts.append(t); time.sleep(60 / rate)
for t in ts: t.join()
res.sort(); print(f"{rate}/min for {secs}s on {model}:", "".join("." if c == "200" else "X" for _, c in res))
print("ok", sum(c == "200" for _, c in res), "refused", sum(c != "200" for _, c in res))
