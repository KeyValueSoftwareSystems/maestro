# <Imperative title, under 70 characters>

> **Request:** <link> · **Repos:** `<repo>`, `<repo>` · **Date:** <YYYY-MM-DD>

## Goal
<One or two sentences on what changes for the user and why.>

## Scope
- **In:** <what this change does>
- **Out:** <what someone could reasonably expect it to do, which it deliberately won't>

## Open questions
> [!IMPORTANT]
> - <question> **Recommended:** <answer>. Approving the plan accepts it.

<Otherwise "None", without the block.>

## Acceptance criteria
- [ ] <a id="ac1"></a>**AC1 · <short name>**
  - **Given** <state, with real values>
  - **When** <action>
  - **Then** <observable result, with real values>

## Decisions
| Decision | Choice | Rejected | Why, and the cost we accept | Decided by |
|---|---|---|---|---|
| <open point> | **<choice>** | <other options> | <reason; downside> | person / planner |

## Contracts (optional: only when tasks in different repos or areas talk to each other)
<Each endpoint or event once, with types, not values. Errors use RFC 9457 Problem Details.>

### <a id="c-<name>"></a>`<METHOD> <path>`
<What it does.> **Auth:** <who may call it, and how they prove it>

```ts
// Request · <param>: <path|query|header> <type>
{ <field>: <type>, <field>?: <type> }  // <rules: a limit, a format>

// <201> <what it means>
{ <field>: <type>, <field>: "<value>" | "<value>", <field>: <Type>[] }
```
**Errors:** `400` <when> · `403` <when> · `409` <when>

### <a id="e-<name>"></a>Event `<topic>`
<What it signals.> **From** <publisher> **to** <consumers>

```ts
{ <field>: <type>, <field>?: <type> }
```

## Design

### Components
| Component | Repo | Change |
|---|---|---|
| <component> | `<repo>` | <what it does in this change> |

### Data flow
<A mermaid `sequenceDiagram` for calls, `stateDiagram-v2` for status changes, `flowchart` for
jobs and fan-out; numbered steps for a change inside one component. Show checks and failure
branches.>

### Data changes
| Store | Column, index or key | Type | Change | Expected volume |
|---|---|---|---|---|
| `<table, cache or file>` | `<column>` | `<type>` | add / change / drop | <rows, growth> |

<The migration, when it is more than an added table or nullable column. "None" for the whole
section when nothing stored changes.>

### Failure handling
| Failure | What happens |
|---|---|
| <bad input, a dependency down, two users at once> | <the behaviour, with the status or message> |

### Access
<Who may call each new entry point the Contracts don't cover (a job, a CLI, a page), and what a
caller who may not gets. "As in Contracts" when they cover them all.>

## Rollout and rollback
1. <deploy order and migration steps: expand, migrate, contract; or "Revert the PR.">
2. <how to turn it off>
3. <what to watch after deploy: the metric, log or alert that shows it works, and the signal to
   roll back>

> [!WARNING]
> <what can't be undone. Delete this block when everything can.>

## Risks and assumptions
| Risk, unknown or assumption | Handled by |
|---|---|
| <risk> | a first task probes it / <fallback> / accepted |
