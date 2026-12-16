# Test report: <change>

**Commit:** `<repo>` <sha>, per repo · **Doubles:** <third-party services replaced, or "None"> ·
**Environment:** <runtime and service versions, how services were started, random seed>

> [!CAUTION]
> **Fail** · <run> run · <passed> passed · <failed> failed · <flaky> flaky · <skipped> skipped

<For a pass, use `> [!TIP]` and `**Pass**`.>

## Results
| Test-plan row | Test | Result | Notes |
|---|---|---|---|
| [<TP1>](<test plan>#tp1), or what it checks | [<file>::<name>](<path>#L<line>) | <pass / fail / flaky (k of n failed) / not run> | <why, if not pass> |

## Failures
| Test | Class | Cause | Status | Note |
|---|---|---|---|---|
| [<name>](<path>#L<line>) | <product / test / environment> | <cause.> **Evidence:** <[<file>:<line>](<path>#L<line>) or the log path> **Rerun:** `<command>` | open | |

<Status starts as `open`. Whoever fixes a row sets it to `fixed`, or `disputed` with the reason.
The tester then sets it to `closed`, or back to `open` with a note.>

## Tests changed
<"None", or:>

| Test | Change | Why (requirement or plan row) |
|---|---|---|

## Commands run
- `<command>` → exit <code>: <passed>/<total>, <skipped> skipped

## Not covered
- <Anything the plan asked for that could not be tested, and each skipped test, with the reason.
  Otherwise "None".>
