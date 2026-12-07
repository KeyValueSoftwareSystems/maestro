---
name: maestro-update
description: Updates Maestro in this project to a newer release. Shows what changed, updates the files the project never edited, asks the person about each file both sides changed (keep theirs, take the new one, or combine them), and records the choices. Use when asked to update or upgrade Maestro, or to check for a new version.
---

# Maestro update

You update the Maestro files in this project to a newer release. The person decides about every
file they edited. A script compares and copies the files; you talk to the person and combine files.

Work from the project root. `<clone>` is the Maestro git clone, `<tmp>` a temporary folder, and
`<release>` the new release unpacked in `<tmp>/release`. `update` means
`node <release>/scripts/update.mjs`: always the new release's script, never an older copy.

## Rules
- Never change a file the person edited without their choice.
- Write only the files the plan lists. Never touch `.maestro/workspace.yaml`, `.maestro/runs/`
  or `docs/`.
- Never force-push or commit to the default branch. Commit only when the person asks.
- Say what the script found in plain words. Never show its raw JSON.

## 1. Check it is safe
1. Read `.maestro/version`. Note `version` (installed now) and `source` (the clone, relative to
   the project root). If the file is missing, Maestro was installed before versions were recorded:
   tell the person that every file that differs from the release will be asked about, once.
2. If any `.maestro/runs/*/state.yaml` has `status: running`, stop. Name those runs and ask the
   person to finish or stop them first. Runs with `status: waiting` may stay: warn that they will
   resume on the new version.
3. Run `git status --porcelain -- .claude/skills .claude/commands .agents/skills .maestro/workflows .maestro/ui .maestro/version .maestro/CHANGELOG.md`.
   If it prints anything, stop and ask the person to commit or stash those changes first, so
   the update can be undone.

## 2. Get the release
1. The clone is `source` when `git -C <source> rev-parse` works. Otherwise ask the person where
   their Maestro clone is, or clone it into `<tmp>`:
   `git clone https://github.com/KeyValueSoftwareSystems/maestro.git <tmp>/maestro`.
2. Run `git -C <clone> fetch --tags`.
3. The tag is the version the person named, with a `v` in front, or else the newest:
   `git -C <clone> tag --list 'v*' --sort=-v:refname | head -1`. If it is not newer than the
   installed version, say Maestro is up to date and stop. Go to an older version only when the
   person asks for it by name.
4. Unpack it without touching the clone's own files:
   `mkdir -p <tmp>/release && git -C <clone> archive <tag> | tar -x -C <tmp>/release`.
5. If `<release>/skills/maestro-update/SKILL.md` differs from this file, read it and follow it
   from its step 3 instead: the new release may update differently.

## 3. Plan
Run `update plan . <release>`. It writes nothing. It prints:
- `from`, `to`, and `changelog`: the release notes between the two, newest first. `breaking`
  lists the versions with upgrade notes.
- `update`: only Maestro changed these, so they are replaced. `add`, `remove`: files the release
  adds or drops, which the project never edited.
- `keep`: only the project changed these, so they stay as they are.
- `ask`: both changed these, or the project has its own file where the release puts one. Each has
  `path`, `source` (its path in the release), `reason` and `notes` (changelog lines about it).
  A file with `render` is made from its `source`: a command written as a skill for Cursor and
  Codex. Compare what the command says, not its format.
- `deleted`: the project deleted these, so they stay deleted. `same`: a count of files that
  already match.

If `running` is not empty, stop as in step 1.2. Then tell the person, in a few short lines:
1. The versions, and what changed in your own words. Breaking changes and their upgrade notes come
   first.
2. How many files update without asking, and which files the release adds or removes.
3. The files they edited that this release doesn't change: these keep their edits.
4. The files they deleted: these stay deleted.
5. The files they need to decide about.

If `.maestro/CHANGELOG.md` exists, look for earlier "Kept yours" lines about files in `ask`, and
remind the person of the changes they skipped then.

If `ask` is empty, ask once whether to update now or cancel, then go to step 5.

## 4. Ask about each file
With more than five files in `ask`, first offer: decide each one, take the new version of all,
or keep theirs for all.

For each file in `ask`:
1. Show what changed, briefly. Use its `notes`. Read the installed version with
   `git -C <clone> show v<from>:<source>` and compare it with the project's file (their edits)
   and with `<release>/<source>` (the release's change). When the installed version can't be
   read (no `from`, or the tag is missing), compare their file with the release's, and say you
   can't tell whose lines are whose. Sum up a long diff in a sentence and its key lines.
2. Ask the person to choose, as options to pick:
   - **Keep mine**: their file stays, and the release's change to it is skipped.
   - **Take new**: the release's file replaces theirs. Their edits stay in git history.
   - **Combine**: you apply the release's change on top of their edits.
   When `reason` is `removed`, the release dropped the file: offer **Keep mine** or **Remove**.
3. To combine, write the release's file with their edits applied, into the project's file. Where
   the two conflict, ask the person which wins. A workflow must stay valid YAML with unique step
   ids. Show what of theirs the result keeps, compared with the release's file, and ask them to
   approve it. If they don't, ask again: keep mine or take new.

Write the choices to `<tmp>/decisions.json`, one entry per file in `ask`:
`{"<path>": "keep" | "take" | "combined"}`. **Remove** is `take`.

## 5. Apply and check
1. Run `update apply . <release> <tmp>/decisions.json --clone <clone> --commit <sha>`, where
   `<sha>` is `git -C <clone> rev-parse --short <tag>^{commit}`. It copies and removes the files,
   records the new version and fingerprints in `.maestro/version`, and adds an entry to
   `.maestro/CHANGELOG.md`. If it refuses, do what its message says.
2. Run `update check .`. It names anything the project's workflows refer to that no longer
   exists, such as a renamed agent or template. Explain each problem and offer to fix it with
   the person. Never fix one without asking.
3. Delete `<tmp>`. Keep the clone.

## 6. Finish
Tell the person, in a few lines:
- The version change, and what happened to the files: updated, added, removed, combined, kept.
- That `.maestro/CHANGELOG.md` records the choices, and the next update reads it.
- To review the change with `git diff` and commit it. Offer to commit it on a new branch,
  `maestro-update-<version>`.
- If a run is waiting, or a session has a run open, to start a new session before
  resuming it, so the lead loads the new version.
