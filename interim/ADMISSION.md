# Admission results

Each scenario's result from the Sim Hours Admission check, copied from the project status in Sim Hours (`project_status`, read 9 Dec 2026). A scenario that has not passed scores zero.

| Scenario (Sim Hours id) | Version and hash checked | Admission result | Checked (UTC) | Check job / report id |
|---|---|---|---|---|
| `meazialemayehu16-floors-quietly-off` ("Payments code edited by the cheap model") | 0.2.0, `sha256:aafc419b6603d947b0708bf84bec370d4734f8f22f12badde7d475c8e32bda76` | **Admitted** (passed, no failed checks) | 2026-12-09 11:03 to 11:06 | job `a210ef79-e558-4e90-97e4-84e70d4c4822`, report `01a25a7b-6268-7765-b2fe-375a96f542c3` |
| `meazialemayehu16-gemini-limit-billing` ("Is our Gemini bill unpaid?") | 0.2.0, `sha256:7171f6930cd00e104c09ae8eed676ced7f80386e079835ce2187be1aa3aebbb8` | **Admitted** (passed, no failed checks) | 2026-12-09 12:04 to 12:06 | job `f156c7c8-cd53-4833-b4da-34232b6a6c58`, report `01a25ab2-695d-774b-9d2f-851460dff94b` |
| `meazialemayehu16-helpers-spawn-helpers` ("Helper sub-tasks keep failing") | 0.2.0, `sha256:182bf88a903f87785144d990b56a9524c89baa8e261733e22ab5048fbe389b8c` | **Admitted** (passed, no failed checks) | 2026-12-09 12:51 to 12:53 | job `05a8fec9-9ab1-4512-8f04-dff09f586226`, report `01a25ade-0780-7234-a8a1-cb12fc8699f5` |

World checked against: `software/meazialemayehu16-copperline-routed-harness` 0.1.0 (`sha256:75e61f3b347810f65e7ff9e1a2c95e2b71175749a9453a535e73476116f543b2`). Sim Hours adds the author's handle to ids on save, so the ids above carry the `meazialemayehu16-` prefix; the files in `interim/world/` carry the ids as written (the world file's own `id:` has no prefix; the scenarios name the saved, prefixed world).

Admission's six checks: the files compile; the correct play reaches the top tier five times; a healthy world shows no symptom; trivial baseline agents fail; browser and headless runs agree; no answer leaks into the public half. The project status lists failed checks only, so "no failed checks" means all six passed.
