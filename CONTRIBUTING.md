# Contributing to Maestro

1. Read [AGENTS.md](AGENTS.md). It holds the rules: size limits, Maestro-free agent skills, and
   no engine.
2. Run `bash scripts/check.sh` before every commit.
3. To try a change, install into a scratch project (`bash install.sh ../scratch`) and run the
   workflow you changed end to end in Claude Code.
4. Add a line to `CHANGELOG.md` for any change projects should get, naming the files it changes.
   Put it under the next version's entry, marked `(unreleased)`. Breaking changes go under
   **Upgrade notes**, with what a project has to do.

## Releasing a version

Projects update from git tags: `/maestro-update` takes the newest `vX.Y.Z` tag. A release is
only a tag on main, so every step below happens before or at tagging.

1. Pick the number (SemVer). Bump the major number, or the minor while it is 0, when a kept
   workflow or a run in progress could break. Otherwise bump the minor for new features and the
   patch for fixes.
2. On a release branch, set `VERSION` to the new number.
3. In `CHANGELOG.md`, turn `## X.Y.Z (unreleased)` into `## X.Y.Z, YYYY-MM-DD`. Check that each
   line names the files it changes, and that breaking changes have **Upgrade notes**.
4. Run `bash scripts/check.sh`. It fails if `VERSION` has no matching `## X.Y.Z` entry.
5. Try the upgrade: install the previous release into a scratch project, run a workflow there,
   then run this branch's `bash install.sh ../scratch` over it and check the run still resumes.
6. Open a pull request and merge it into main.
7. Tag the merge commit on main and push the tag:
   ```sh
   git switch main && git pull
   git tag -a vX.Y.Z -m "Maestro X.Y.Z"
   git push origin vX.Y.Z
   ```
8. Never move or delete a pushed tag. Projects record the release commit in `.maestro/version`
   and compare against it. To fix a bad release, release a new patch version.
