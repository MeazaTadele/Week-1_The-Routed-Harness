# 2026-12-07: WSL hung at network setup after an interrupted Docker update

## What was done

Docker Desktop was updated, and the installer process was ended in Task Manager before it finished.

## What was expected

Ubuntu in WSL to start in a few seconds, as before.

## What actually happened

- `wsl -d Ubuntu` hung with no prompt; Docker Desktop reported "WSL is unresponsive" (`wsl.exe -l -v --all` timed out).
- With `debugConsole=true` in `.wslconfig`, the boot log showed the Linux kernel booting, disks mounting and network drivers loading by about 7.6 s, then nothing until routine memory messages at 52 s and 137 s.
- With `networkingMode=none`, Ubuntu opened immediately.
- `Restart-Service hns -Force` failed: the Host Network Service could not start. Its two event logs had 0 records, and `C:\ProgramData\Microsoft\Windows\HNS` did not exist.
- With `networkingMode=consomme`, Ubuntu opened and `ping google.com` succeeded (3 of 3 replies).

## Interpretation (not proven)

WSL's default NAT networking waits for the Host Network Service. The service appears never to have run on this laptop, so WSL had probably been falling back to consomme mode silently; after the interrupted update it waited forever instead. Microsoft's WSL settings documentation says that from WSL 2.3.25, if NAT fails, WSL falls back to consomme.

## Evidence

Screenshots of the debug console and PowerShell output were taken during the session (to add to this folder).
