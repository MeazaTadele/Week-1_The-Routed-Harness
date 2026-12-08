# Rate-limit test: N tiny requests at once to one NVIDIA model; counts accepted and refused. Usage: python3 burst.py <N> <model>
import json, sys, time, urllib.request, concurrent.futures as cf
N, model = int(sys.argv[1]), sys.argv[2]
def one(i):
    body = {"model": model, "max_tokens": 5, "messages": [{"role": "user", "content": f"say {i}"}]}
    req = urllib.request.Request("https://integrate.api.nvidia.com/v1/chat/completions", data=json.dumps(body).encode(),
        headers={"Authorization": "Bearer proxy-injected", "Content-Type": "application/json", "User-Agent": "routing-test/0.1"})
    t = time.time()
    try: urllib.request.urlopen(req, timeout=120).read(); return ("200", "", time.time()-t)
    except urllib.error.HTTPError as e: return (str(e.code), e.read().decode()[:150], time.time()-t)
    except Exception as e: return ("ERR", str(e)[:150], time.time()-t)
t0 = time.time()
with cf.ThreadPoolExecutor(25) as ex: res = list(ex.map(one, range(N)))
from collections import Counter
print("elapsed", round(time.time()-t0,1), "s", Counter(r[0] for r in res))
for code, msg in {r[0]: r[1] for r in res if r[0] != "200"}.items(): print(code, msg)
