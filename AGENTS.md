# Maestro

Maestro runs software delivery workflows inside a coding agent (Claude Code, Cursor or Codex). A **lead**
skill reads a short YAML workflow and handles each step: it hands the step to an **agent** (a
skill), runs a command, or asks a person. There is no engine: the lead drives the run, and one
small script keeps its state. The workflow file, the run folder and `state.yaml` are the whole system.

## Layout
| Path | What it holds |
|---|---|
| `skills/maestro/` | The lead coordinator. With `maestro-update`, it is the only skill that knows about Maestro. `scripts/run.mjs` keeps a run's state, and `references/step-format.md` defines the step format. |
| `skills/agents/<agent>/` | One skill per agent, with its default `templates/` and `agents/openai.yaml` (keeps Codex from running it unasked). Installed flat, as `<skills>/<agent>/`. |
| `skills/grill-the-idea/`, `skills/system-design/` | Sub-skills that agents load when a workflow names them. |
| `workflows/` | major-feature, minor-feature, bug-fix, knowledge, init, sync. |
| `workflows/subworkflows/` | Pieces shared by several workflows (archive). |
| `workflows/templates/` | Files a workflow hands to a worker: the requirements template. |
| `skills/maestro-update/` | `/maestro-update`: updates a project to a newer release, asking about each file both the project and the release changed. `scripts/update.mjs` does the comparing and copying. |
| `commands/` | One slash command per workflow, plus `/maestro-ui` and `/maestro-update`. For Cursor and Codex, `scripts/version.mjs` makes each one a skill that runs only when named. |
| `ui/` | The local web UI: plain HTML, CSS and JS modules with no build step, and `serve.mjs` (Node built-ins only). Installed as `.maestro/ui/`. It reads run files and writes only workflow YAML; the lead never calls it. `run.mjs` borrows its YAML parser, `vendor/js-yaml.mjs`. |
| `install.sh` | Copies everything above into a project, for the hosts `--host` names. `<skills>` is `.claude/skills` for Claude Code and `.agents/skills` for Cursor and Codex. `scripts/version.mjs` then writes `.maestro/version` there: the version, the hosts and a fingerprint of each installed file. |
| `VERSION`, `CHANGELOG.md` | The release number (SemVer) and what each release changed, naming the files. |
| `scripts/check.sh` | Size and wiring checks. Run it before every commit. |

## Agents
| Agent | Role | Default templates |
|---|---|---|
| Keystone | Planner and designer: brainstorms, designs, writes the plan | `plan.md`, `plan-minor.md` |
| Brew | Implementer: code and tests, then fixes from checks and reviews | none |
| Birbal | Reviewer of plans, code and docs; keeps a findings table | `review.md` |
| Litmus | Tester: writes tests, or runs them and reports | `test-report.md` |
| Sherlock | Debugger: reproduces a bug and finds the root cause | `rca.md` |
| Socrates | Knowledge keeper: builds the docs, or updates them after a change | `architecture.md`, `domain.md` |
| Worker | Has no skill and runs the instructions it is given | none |

## How a run works
1. The person types `/maestro-fix <bug>`, and the lead loads `.maestro/workflows/bug-fix.yaml`.
2. The lead calls `run.mjs start`, which creates `.maestro/runs/<slug>/` and `state.yaml`, and
   writes the request to `requirements.md`.
3. For each step, `run.mjs next` prints the step with `${slug}`, `${run}`, `${repo}` and the other
   variables filled in. The lead starts the agent, runs the command, or asks the person (gate),
   then records the result with `run.mjs end`.
4. When a step fails, `run.mjs` sends the run to its `on_fail` step, up to the workflow's `max_steps`.
   The fix step's `next` names the step to go back to, usually the one that failed.
5. The archive steps save the plan (or RCA) as `docs/plans/<slug>.md`, which merges with the
   change. A `.ignore` hides `docs/plans/` from search, so agents read a plan only when named.

## Rules for this repo
1. **Size limits.** This file stays under 100 lines (150 at most). Every `SKILL.md`, reference
   and template is 200 lines at most. Keep workflows short; there is no line limit.
2. **The workflow owns the what; the skill owns the how.** Paths, file names, order and which
   sub-skills to use belong in the workflow. A skill never mentions Maestro, run folders,
   workflows or other agents.
3. **Skills work standalone.** Every input an agent skill reads has a default. Its templates live
   in its own `templates/` folder, and a project can override one from `.maestro/templates/`.
   Agent skills set `disable-model-invocation: true`, so their descriptions stay out of every
   session: the lead names them by path, and a person runs one as `/brew`.
4. **Sub-skills are swappable.** An agent skill names its sub-skills by role (brainstorm, design)
   and takes the actual skill from its instructions.
5. **No engine.** The lead drives the run; `run.mjs` only keeps its state and never calls a
   model. Don't add other scripts for the lead to call. If the lead keeps getting something
   wrong, fix the wording first, and discuss before adding code.
6. **Subworkflows only after discussion**, and only for steps that several workflows share.
7. Write plainly: short sentences, rules rather than explanations.
8. **No language or framework rules.** They belong in each project's own AGENTS.md, CLAUDE.md or
   skills, not in Maestro.

## Safety (the lead adds these to every agent prompt)
- Never force-push, rewrite shared history, or run `rm -rf`, `DROP` or `TRUNCATE` on real data.
- Never read, write or print secrets: `.env` files, keys, tokens or production config.
- Never skip, weaken or delete a test to make it pass.
- Work only in the folders the task names, and never commit straight to the default branch.

## Checks
Run `bash scripts/check.sh` before committing. It checks the size limits, that agent skills don't
mention Maestro, that skill names match their folders and don't clash, that every agent and
workflow a workflow names exists and has a command, that every `on_fail`, `on_reject` and `next`
names a real step, that the YAML parses, and that `VERSION` has a `CHANGELOG.md` entry. With Node,
it also runs two tests. `scripts/test-run.mjs` drives `run.mjs` through the real workflows,
checks that step ids are unique, and checks what `install.sh` records. `scripts/test-update.mjs`
updates a project between two fake releases.

## Releases
A change that projects should get updates `CHANGELOG.md` under the next version. To release, set
`VERSION`, date the entry, merge, then tag `vX.Y.Z` on main and push the tag. Bump the major
number (the minor while it is 0) when a kept workflow or a run in progress could break.
