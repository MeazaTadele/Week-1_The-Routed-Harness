# Observation: a renamed `floors` key turns the floors off without an error (8 Dec 2026)

**Question.** What does the plugin do if the `floors:` key in `policy.yaml` is renamed or misspelled?

**Method.** Copy `policy.yaml`, rename `floors:` to `floor_rules:`, load both copies with the plugin's own `loadPolicy` (`src/policy.ts`), and ask `applyFloors` for the tier of a session that has touched `src/payments/refund.py`, starting from the cheap tier.

```ts
// run with: node --experimental-strip-types floor-check.ts
import { loadPolicy, applyFloors } from "./src/policy.ts";
const good = loadPolicy("policy.yaml");
const bad = loadPolicy("policy-renamed.yaml"); // same file, `floors:` renamed to `floor_rules:`
const touched = ["src/payments/refund.py"];
console.log(applyFloors(good, good.tiers[0], touched));
console.log(applyFloors(bad, bad.tiers[0], touched));
```

**Result (copied from the terminal).**

```
normal policy  : {"tier":"strong","rule":"floor:sensitive-paths"}
renamed 'floors': {"tier":"cheap","rule":"engine-suggestion"} (loaded without error)
```

**What it means.** `checkPolicy` and `applyFloors` both read `policy.floors ?? []`, and the loader does not refuse unknown keys. With the key renamed, the policy has no floors, loads without an error, and payments work stays on the cheap model. The trace still records a valid rule (`engine-suggestion`), so nothing in the record says a floor is missing. This is the mechanism of the interim scenario "Floors quietly off" (`interim/world/`), and it is listed in `KNOWN_GAPS.md`.

**Limits.** This is a unit-level check of the policy code, not a run of Pi. It does not show how often a key would really be renamed; that is a guess, stated in `PREDICTIONS.md`.
