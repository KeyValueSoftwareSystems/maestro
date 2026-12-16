# Changelog

One entry per release, newest first. Each line names the files it changes in backticks, so a
project can see which of its edited files a release touches. Breaking changes go under
**Upgrade notes**, with what a project has to do.

## 0.2.0, 2026-12-16
### Upgrade notes
- A major-feature run already past `approve-plan` has its tasks in `plan.md`. Finish it on the
  old workflow, or `goto` the `tasks` step.

### Added
- `/maestro-update` (`commands/maestro-update.md`, `skills/maestro-update/`) updates a project to a
  newer release. Files the project never edited update without asking. For each file both the
  project and the release changed, the person keeps theirs, takes the new one, or has Claude
  combine them. The choices go into the project's `.maestro/CHANGELOG.md`.
- `scripts/update.mjs` plans, applies and checks an update, comparing each file's fingerprint
  with the one in `.maestro/version`.
- `/maestro-workflow` (`commands/maestro-workflow.md`, `skills/maestro-workflow/`) creates a custom
  workflow with the person, or updates one, and writes its `/maestro-<name>` command.
- `workflows/minor-feature.yaml` starts with an `intake` step that adds the text of a ticket the
  request names to `requirements.md`.
- `skills/agents/birbal/templates/review.md` has a `Fresh context` field, and
  `skills/agents/birbal/SKILL.md` sets it to `no`, with a note in the Summary, when the reviewer
  wrote or planned the work in the same conversation.
- `CONTRIBUTING.md` lists when to review the skills again.

### Changed
- `workflows/major-feature.yaml`: when `plan-review` fails, a new `fix-plan` step (Keystone,
  no person) fixes the blocker and major findings and goes back to `plan-review`, so the person
  approves a plan that has already passed review. A fix that would change the person's choice is
  disputed and left for the `approve-plan` gate. `scripts/test-run.mjs` covers the loop.
- `workflows/major-feature.yaml` plans in two phases. Keystone writes the design to `plan.md`
  without tasks or tests, and Birbal reviews it before the person approves it. Then a new `tasks`
  step writes `tasks.md` and `tests.md`, and a new `approve-tasks` gate lets the person edit them
  or ask for changes. When the tasks need a design change, `tasks` fails back to `plan`. Build,
  code review and test read the new files.
- `skills/agents/keystone/templates/plan.md` and `plan-minor.md` look better, with the same
  sections. Tasks and tests move to their own `tasks.md` and `tests.md` templates, which both
  plans use. IDs and code files are links, and tasks and tests are cards. Contracts are one table
  (Endpoint, Auth, Type, Errors) with each field's type, and shared shapes written once below it;
  Failure handling covers only what those errors don't. The data flow is a mermaid diagram that
  fits the change, and comes right after Open questions. Open questions come right after Scope,
  Rollout says what to watch after deploy, and Decisions come last.
  `skills/agents/keystone/SKILL.md` checks that every link resolves, and
  `workflows/subworkflows/archive.yaml` fixes the links when it copies the plan.
- `skills/agents/birbal/templates/review.md`, `skills/agents/litmus/templates/test-report.md`
  and `skills/agents/sherlock/templates/rca.md` open with the verdict or confidence in a GitHub
  alert block, and link every file:line, requirement and test-plan row. The review counts the
  requirements it checked and folds the evidence table. The test report's Failures table has 5
  columns, not 7. The RCA puts Root cause and Fix before the evidence. Section names, the findings
  and failures columns agents update (Status, Note), and the statuses are unchanged. Review
  findings are numbered F1, F2, ..., so they don't clash with requirements R1, R2, ....
  Contracts in `skills/agents/keystone/templates/plan.md` also fit an RPC, a function or a CLI,
  and use the repo's own error format when it has one.
- `workflows/templates/requirements.md` gives each requirement an anchor, and
  `skills/agents/keystone/SKILL.md` links criteria to them.
- `skills/agents/keystone/SKILL.md` takes a `Part` input: `all` (the default, as before),
  `design` or `tasks`. In `tasks`, it never changes the agreed design: it fails with the conflict.
- `workflows/subworkflows/archive.yaml` appends `tasks.md` and `tests.md`, when they exist, to the
  archived plan.
- `workflows/bug-fix.yaml` and `workflows/minor-feature.yaml` run the Birbal review on `opus`,
  as `workflows/major-feature.yaml` already did, instead of on the lead's model.
- `skills/maestro/SKILL.md`: after compaction, re-read the SKILL.md of an open inline item. An
  item's `kind` is its step's `mode`, also noted in `skills/maestro/references/step-format.md`.
- `skills/agents/keystone/SKILL.md` names `templates/plan-minor.md` as the template for a small
  change, and keeps only "tasks that can run in parallel never share a file".
- `skills/agents/keystone/templates/plan.md` marks Contracts as optional.
- `skills/grill-the-idea/SKILL.md`: the description says when not to use it; the summary's
  Decisions record rejected options; repeated rules are gone.
- `skills/system-design/SKILL.md`: a shorter description that says when not to use it. Interfaces
  go into the plan's Contracts section and rollout into Rollout and rollback. A schema change that
  is more than an added table or nullable column is written out as the migration.
- `skills/agents/birbal/templates/review.md` keeps the Status values and the `question:` rule, and
  leaves the verdict rule to the skill.
- `skills/agents/litmus/SKILL.md` defaults to write mode when asked to add tests.
- `skills/agents/socrates/SKILL.md` searches the code, config and docs before marking a statement
  `(inferred)`.

### Fixed
- `scripts/update.mjs` and `scripts/version.mjs` run when called through a symlinked path
  (such as macOS's `/var` and `/tmp`). Before, they printed nothing and exited 0.
- `skills/agents/sherlock/SKILL.md` ends a bisect with `git bisect reset`, so the worktree isn't
  left on an old commit.

## 0.1.0, 2026-12-01
The first versioned release. Releases are tagged `vX.Y.Z`.

### Added
- `VERSION` and this changelog.
- `install.sh` records the installed version, its commit and a fingerprint of each installed
  file in the project's `.maestro/version`.
- `install.sh` refuses to upgrade while a run is running. Pass `--force` to upgrade anyway.
- `install.sh` says which kept workflows differ from the release.
- `run.mjs start` records the Maestro version in the run's `state.yaml`, and `run.mjs status`
  warns when a run resumes on a version with breaking changes.
