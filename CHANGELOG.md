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
- `/maestro-workflow` (`commands/maestro-workflow.md`, `skills/maestro-workflow/`) creates a custom
  workflow with the person, or updates one, and writes its `/maestro-<name>` command.
- `workflows/minor-feature.yaml` starts with an `intake` step that adds the text of a ticket the
  request names to `requirements.md`.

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
