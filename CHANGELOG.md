# Changelog

One entry per release, newest first. Each line names the files it changes in backticks, so a
project can see which of its edited files a release touches. Breaking changes go under
**Upgrade notes**, with what a project has to do.

## 0.2.0 (unreleased)
### Added
- `/maestro-update` (`commands/maestro-update.md`, `skills/maestro-update/`) updates a project to a
  newer release. Files the project never edited update without asking. For each file both the
  project and the release changed, the person keeps theirs, takes the new one, or has Claude
  combine them. The choices go into the project's `.maestro/CHANGELOG.md`.
- `scripts/update.mjs` plans, applies and checks an update, comparing each file's fingerprint
  with the one in `.maestro/version`.
- `workflows/minor-feature.yaml` starts with an `intake` step that adds the text of a ticket the
  request names to `requirements.md`.
- Cursor and Codex support. `install.sh --host claude,cursor,codex` names the coding agents to
  install for. Without it, the hosts from the last install; on a first install, the agent running
  the script (Claude Code or Codex), else the project's `.claude/`, `.cursor/` and `.codex/`
  folders, else Claude Code. Cursor and Codex
  read `.agents/skills/`, where `scripts/version.mjs` writes each command in `commands/` as a
  skill that runs only when named (`/maestro-fix` in Cursor, `$maestro-fix` in Codex).
  `.maestro/version` records the hosts, and `scripts/update.mjs` updates the files for them.
- `skills/agents/*/agents/openai.yaml` keeps Codex from running an agent skill unasked.
- `run.mjs` fills `${skills}`, the folder the skills are installed in, also in a step's
  `template` (`skills/maestro/references/step-format.md`).

### Changed
- `skills/maestro/SKILL.md` no longer assumes Claude Code: it finds the agent skills next to its
  own folder, treats `model` as a tier (strongest, standard, fastest), does an item inline when
  the host has no subagents, and ends its turn at a gate.
- `workflows/minor-feature.yaml` names its plan template as `${skills}/keystone/templates/plan-minor.md`.
  A kept copy with the old `.claude/skills/...` path still works in Claude Code.
- The UI (`ui/serve.mjs`, `ui/js/`) reads skills and makes commands for the hosts in
  `.maestro/version`, and says "your coding agent" instead of "Claude Code".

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
