# Review: <what was reviewed>

**Against:** <link> · **Round:** <n> ·
**Reviewed:** <`base..head` sha range, or the file and version> ·
**Scope:** <full | partial (what was not read line by line)> · **Fresh context:** <yes | no> ·
**Ran:** <commands and results, or none>

> [!CAUTION]
> **Fail.** <counts by severity; the open or upheld blocker and major rows, linked: [F1](#f1)>

<For a pass, use `> [!TIP]` and `**Pass.**` with the counts by severity.>

## Summary
<Two or three sentences: the overall state, what you checked, and what must change before this
ships. List any escalated rows here for a person to decide.>

## Requirements
<For code reviewed against a plan, request or root-cause report; delete it otherwise.>
<n> checked: <n> met, <n> not met (<links to the requirements not met, and the finding for each>).

<details>
<summary>Evidence for each requirement</summary>

| Requirement or task | Met | Evidence |
|---|---|---|
| [<AC1>](<plan>#ac1) <name> | <yes / no, see [F1](#f1)> | [<file>:<line>](<path>#L<line>) or the test |

</details>

## Findings
| ID | Severity | Where | Finding | Status | Note |
|---|---|---|---|---|---|
| <a id="f1"></a>F1 | <blocker / major / minor / nit> | [<file>:<line>](<path>#L<line>) | <what is wrong and why it matters.> **Fix:** <if not obvious> | open | |

Status: `open`, then `fixed` or `disputed` by the author, then `closed`, `withdrawn`, `upheld` or
`escalated` by the reviewer. A minor that starts with `question:` asks the author to confirm or
explain in Note; it never fails the review. In a Note, write `|` as `\|`.

## Outside this change
- <Problems in code the change didn't touch, linked, as follow-ups. They never affect the verdict.
  Otherwise "None".>
