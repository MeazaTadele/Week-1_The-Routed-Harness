# Helper test (T4, T5), 8 Dec 2026

**Question T4:** when the lead Pi process starts a helper (a separate Pi process, as in Pi's sub-agent example), is our plugin loaded inside the helper too?
**Question T5:** can the plugin stop a helper that is stuck and start a fresh one on a stronger model, with the same spec plus a note?

**How:** `dev/helper-test/run.sh`, inside the Pi container (Pi 1.8.0), with a fake model server (no key, no cost) that answers by a fixed script. A test plugin (`dev/helper-test/helper-plugin.ts`, not the real router) writes a line each time it is loaded and registers a `helper` tool. The tool starts a helper the way Pi's sub-agent example does (`pi --mode json -p --no-session --model …`), reads the helper's event stream, stops it with SIGTERM after 2 failed tool calls, and starts a fresh helper on the bigger model with the spec plus a note of the last error. Two runs: A, plugin given to the lead with `-e`; B, plugin installed in Pi's extensions folder.

## What happened

- **T4, run A (`-e`):** the plugin was loaded **only in the lead**. The helpers did not load it.
- **T4, run B (installed in the extensions folder):** the plugin was loaded **in the lead and in every helper**. Each helper was therefore also offered the `helper` tool (the fake server saw `tools=read,bash,edit,write,helper` in the helpers' requests), so a helper could start helpers of its own.
- **T5 (both runs):** the helper on `fake-small` was stopped after 2 failed commands (exit code 143 = stopped by SIGTERM). A fresh helper started on `fake-big`; its first request held only the spec plus the note (2 messages), so it started with an empty conversation. The lead stayed on its own model throughout and got the helper's answer as a normal tool result.

## What this means (Claude's reading, for Meaza to check)

- Restarting a stuck helper fresh on a stronger model is possible from a plugin with Pi 1.8.0.
- How the plugin is installed changes what runs inside helpers. Installed globally, every helper also runs the plugin, so the plugin needs a rule for "I am a helper" (for example: do not offer the `helper` tool inside a helper, do not write lead trace records there).
- Stopping happens only when the plugin sees an event, and the stopped attempt's calls are still paid for.

## Limits

- Fake server and fake models: a real model may not call the `helper` tool at all, or may call it differently.
- SIGTERM can stop a helper in the middle of a command; files it had half-changed stay on disk.
- The note passed to the fresh helper includes text from a failed command's output, so text from the work can reach the new helper's spec.
- Not tested: the real router, real providers, Harbor.

## Raw output

```
=================== Run A (plugin loaded via: flag) ===================
--- plugin log (loads, helper starts and stops) ---
plugin loaded: pid=20 args=["--print","--no-session","-e","/workspace/dev/helper-test/helper-plugin.ts","--model","fake/fake-big","Please fix the failing test."]
helper started: pid=32 model=fake/fake-small
helper stopped: pid=32 after 2 failed tool calls
helper ended: pid=32 code=143 signal=null
helper started: pid=46 model=fake/fake-big
helper ended: pid=46 code=0 signal=null
--- lead final answer ---
lead done
--- requests the fake server received ---
lead    fake-big    messages=2 toolResults=0 tools=read,bash,edit,write,helper | first user msg: "Please fix the failing test."
helper  fake-small  messages=2 toolResults=0 tools=read,bash,edit,write | first user msg: "Task: Fix the failing test in src/app.py"
helper  fake-small  messages=4 toolResults=1 tools=read,bash,edit,write | first user msg: "Task: Fix the failing test in src/app.py"
helper  fake-small  messages=6 toolResults=2 tools=read,bash,edit,write | first user msg: "Task: Fix the failing test in src/app.py"
helper  fake-big    messages=2 toolResults=0 tools=read,bash,edit,write | first user msg: "Task: Fix the failing test in src/app.py\nNote: an earlier attempt on fake/fake-small was stopped after 2 failed commands, the last error: ls: cannot access '/no"
helper  fake-big    messages=4 toolResults=1 tools=read,bash,edit,write | first user msg: "Task: Fix the failing test in src/app.py\nNote: an earlier attempt on fake/fake-small was stopped after 2 failed commands, the last error: ls: cannot access '/no"
lead    fake-big    messages=4 toolResults=1 tools=read,bash,edit,write,helper | first user msg: "Please fix the failing test."
=================== Run B (plugin loaded via: installed) ===================
--- plugin log (loads, helper starts and stops) ---
plugin loaded: pid=84 args=["--print","--no-session","--model","fake/fake-big","Please fix the failing test."]
helper started: pid=96 model=fake/fake-small
plugin loaded: pid=96 args=["--mode","json","-p","--no-session","--model","fake/fake-small","--thinking","low","Task: Fix the failing test in src/app.py"]
helper stopped: pid=96 after 2 failed tool calls
helper ended: pid=96 code=143 signal=null
helper started: pid=110 model=fake/fake-big
plugin loaded: pid=110 args=["--mode","json","-p","--no-session","--model","fake/fake-big","--thinking","low","Task: Fix the failing test in src/app.py\nNote: an earlier attempt on fake/fake-small was stopped after 2 failed commands, the last error: ls: cannot access '/no/such/dir': No such file or directory\n\n\nCommand exited with code 2"]
helper ended: pid=110 code=0 signal=null
--- lead final answer ---
lead done
--- requests the fake server received ---
lead    fake-big    messages=2 toolResults=0 tools=read,bash,edit,write,helper | first user msg: "Please fix the failing test."
helper  fake-small  messages=2 toolResults=0 tools=read,bash,edit,write,helper | first user msg: "Task: Fix the failing test in src/app.py"
helper  fake-small  messages=4 toolResults=1 tools=read,bash,edit,write,helper | first user msg: "Task: Fix the failing test in src/app.py"
helper  fake-small  messages=6 toolResults=2 tools=read,bash,edit,write,helper | first user msg: "Task: Fix the failing test in src/app.py"
helper  fake-big    messages=2 toolResults=0 tools=read,bash,edit,write,helper | first user msg: "Task: Fix the failing test in src/app.py\nNote: an earlier attempt on fake/fake-small was stopped after 2 failed commands, the last error: ls: cannot access '/no"
helper  fake-big    messages=4 toolResults=1 tools=read,bash,edit,write,helper | first user msg: "Task: Fix the failing test in src/app.py\nNote: an earlier attempt on fake/fake-small was stopped after 2 failed commands, the last error: ls: cannot access '/no"
lead    fake-big    messages=4 toolResults=1 tools=read,bash,edit,write,helper | first user msg: "Please fix the failing test."
```
