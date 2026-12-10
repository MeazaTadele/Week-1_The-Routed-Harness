# Admission results

Each scenario's result from the Sim Hours Admission check, copied from the project status in Sim Hours (`project_status`, read 10 Dec 2026). A scenario that has not passed scores zero.

These are the versions for the **second attempt** (Meaza resubmits them herself). The first attempt (submitted 9 Dec 13:12 UTC, graded 60) used world 0.1.0 and scenarios 0.2.0; its results are in this file's git history.

| Scenario (Sim Hours id) | Version and hash checked | Admission result | Checked (UTC) | Check job / report id |
|---|---|---|---|---|
| `meazialemayehu16-floors-quietly-off` ("Payments code edited by the cheap model") | 0.5.0, `sha256:2da7c6c7872330c2b47e9ceaa4a69c96864a9f530a22e7639574baf5421ab8ce` | **Admitted** (passed, no failed checks) | 2026-12-10 06:04 to 06:07 | job `17fd636c-6df5-485b-b8a2-2e7068980de8`, report `01a25e90-2a66-75fc-8b8a-8e25d84e03ec` |
| `meazialemayehu16-helpers-spawn-helpers` ("Helper sub-tasks keep failing") | 0.5.1, `sha256:ad4e845de26a5b48fca19fd274b0fe58a811128373e57d744c252fd77005143d` | **Admitted** (passed, no failed checks) | 2026-12-10 06:09 to 06:12 | job `a05c1ecd-2f5b-47ed-adb3-e55ab7ddbefb`, report `01a25e94-906d-72fe-b28f-dc0fb964feb1` |
| `meazialemayehu16-gemini-limit-billing` ("Is our Gemini bill unpaid?") | 0.6.0, `sha256:0659e301a0c305fe1983269bf6af6a43d62a2c9bf09088df574402ee976f5e4d` | **Admitted** (passed, no failed checks) | 2026-12-10 15:55 to 15:57 | job `29812ff0-9ed8-429e-9c59-e628580a89c3`, report `01a260ac-7bf8-77a8-b469-8070e0d1cfdf` |

World checked against: `software/meazialemayehu16-copperline-routed-harness` 0.2.0 (`sha256:c83ba3e15ae36ea6744703b18d1f4541376353b6749a1d81378e2a91582bb620`), 12 components, observed through `ci-deploys`, `pager-alerts` and `route-traces`. Sim Hours adds the author's handle to ids on save, so the ids carry the `meazialemayehu16-` prefix.

Project checklist on 10 Dec: every item green (world compiles, in domain, has observability, 12 of 6 components, 3 of 3 admitted, 3 sealed halves complete).

Admission's six checks: the files compile; the correct play reaches the top tier five times; a healthy world shows no symptom; trivial baseline agents fail; browser and headless runs agree; no answer leaks into the public half. The project status lists failed checks only, so "no failed checks" means all six passed.

What changed from attempt 1, in answer to the AI grader's feedback (60): a CI and deploys log and an alerts and pages log in the world; a "Sources" table inside each scenario's public half (the grader reads only Sim Hours, not this repo); Scenario 2's Gemini limits shown in a public page; more evidence linked to the milestones in the sealed halves.
