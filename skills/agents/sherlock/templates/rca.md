# Root cause: <bug title>

**Introduced in:** <linked commit or PR, or unknown>

> [!TIP]
> **Confirmed.** <how: the reproduction rate, and the failing test that fails for this reason>

<When unconfirmed, use `> [!WARNING]` and `**Unconfirmed.**` with what is still missing.>

## Symptom
<What the person sees: expected vs actual.>

## Root cause
<The wrong decision in the code, linked as [<file>:<line>](<path>#L<line>), and how it produces
the symptom.>

Contributing factors: <what let it through, or "None">

## Fix
- **Fix:** <the change at the root cause, covering every instance under Same cause elsewhere>
- **Mitigation:** <only if needed now; otherwise "None">
- **Prevention:** <one item per test, type, check or alert that should have caught it>

## Reproduction
- **Version:** `<repo>` <sha> · **Environment:** <runtime, config, data>
- **Rate:** <e.g. 20 of 20 runs> · **Minimal case:** <the smallest input or steps that still fail>
- **Steps or command:**
  ```
  <exact steps or command>
  ```

## Hypotheses
<The reporter's guess first, when there is one.>

| # | Hypothesis | Experiment and prediction | Result (confirmed / ruled out, with evidence) |
|---|---|---|---|

## Same cause elsewhere
- <linked file:line>, or "None. Searched for: <pattern>"

## Failing test
**File:** [<path>:<line>](<path>#L<line>) · **Run:** `<command>` ·
**Fails with:** <quoted assertion message>
```
<a test that fails now and will pass after the fix>
```

## Impact
<Who and which versions are affected, since when, and any bad data or state that needs repair.>

## Repos and areas affected
- <repo / area>

## Open questions
- <otherwise "None">
