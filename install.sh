#!/usr/bin/env bash
# Install Maestro into a project, for Claude Code.
#   bash /path/to/maestro/install.sh [project-dir] [--force-workflows] [--force]
# Run it again to upgrade. Skills and commands are replaced. Your workflows and templates are
# kept unless you pass --force-workflows.
# .maestro/workspace.yaml and your runs are never touched. It refuses to upgrade while a run is
# running: finish or stop the run first, or pass --force.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="."
FORCE=0
FORCE_RUNNING=0
for arg in "$@"; do
  case "$arg" in
    --force-workflows) FORCE=1 ;;
    --force) FORCE_RUNNING=1 ;;
    -h|--help) sed -n '2,7p' "$0"; exit 0 ;;
    *) DEST="$arg" ;;
  esac
done
DEST="$(cd "$DEST" && pwd)"
if [ "$SRC" = "$DEST" ]; then
  echo "Point this at the project you want to install into, not the Maestro repo." >&2
  exit 1
fi
VERSION="$(tr -d '[:space:]' < "$SRC/VERSION")"
OLD_VERSION="$(sed -n 's/^version: *//p' "$DEST/.maestro/version" 2>/dev/null || true)"

# A run reads its workflow, skills and run.mjs as it goes, so an upgrade must not land mid-run.
running=() waiting=()
for state in "$DEST"/.maestro/runs/*/state.yaml; do
  [ -f "$state" ] || continue
  slug="$(basename "$(dirname "$state")")"
  if grep -qx 'status: running' "$state"; then running+=("$slug")
  elif grep -qx 'status: waiting' "$state"; then waiting+=("$slug"); fi
done
if [ "${#running[@]}" -gt 0 ] && [ "$FORCE_RUNNING" = 0 ]; then
  echo "Not upgrading: these runs are still running: ${running[*]}" >&2
  echo "Finish them, or stop one with: node .claude/skills/maestro/scripts/run.mjs stop <slug>" >&2
  echo "To upgrade anyway, pass --force. Then resume each run in a new Claude Code session." >&2
  exit 1
fi
if [ "${#running[@]}" -gt 0 ]; then echo "Upgrading with runs still running (--force): ${running[*]}"; fi
if [ "${#waiting[@]}" -gt 0 ]; then echo "These runs are waiting and will resume on the new version: ${waiting[*]}"; fi

copy_dir() { rm -rf "$2"; mkdir -p "$(dirname "$2")"; cp -R "$1" "$2"; }

# The lead, agent and sub-skill skills, plus the slash commands. Always replaced.
for skill in "$SRC"/skills/*/ "$SRC"/skills/agents/*/; do
  [ -f "$skill/SKILL.md" ] || continue
  copy_dir "${skill%/}" "$DEST/.claude/skills/$(basename "$skill")"
done
mkdir -p "$DEST/.claude/commands"
cp "$SRC"/commands/*.md "$DEST/.claude/commands/"

# Workflows and their templates are yours to edit, so existing files are kept unless --force-workflows.
(cd "$SRC/workflows" && find . -name '*.yaml' -o -name '*.md') | while read -r f; do
  target="$DEST/.maestro/workflows/${f#./}"
  if [ "$FORCE" = 1 ] || [ ! -e "$target" ]; then
    mkdir -p "$(dirname "$target")"
    cp "$SRC/workflows/$f" "$target"
  elif ! cmp -s "$SRC/workflows/$f" "$target"; then
    echo "kept your .maestro/workflows/${f#./}: it differs from this release's copy"
  fi
done

# The UI (/maestro-ui). Always replaced.
copy_dir "$SRC/ui" "$DEST/.maestro/ui"

# Worktrees are local only, so keep them out of git.
touch "$DEST/.gitignore"
grep -qxF '.maestro/worktrees/' "$DEST/.gitignore" || echo '.maestro/worktrees/' >> "$DEST/.gitignore"

# Archived plans are history: hide them from search unless someone names one.
touch "$DEST/.ignore"
grep -qxF 'docs/plans/' "$DEST/.ignore" || echo 'docs/plans/' >> "$DEST/.ignore"

# Record the version and a fingerprint of each installed file, so a later upgrade can tell
# your changes apart from Maestro's. Commit .maestro/version with the rest.
if command -v node >/dev/null; then
  node "$SRC/scripts/version.mjs" write "$SRC" "$DEST"
else
  echo "Node is missing, so .maestro/version was not written. Install Node 20 or later and run this again." >&2
fi

if [ -n "$OLD_VERSION" ] && [ "$OLD_VERSION" != "$VERSION" ]; then
  echo "Maestro upgraded from $OLD_VERSION to $VERSION in $DEST. See CHANGELOG.md in $SRC."
else
  echo "Maestro $VERSION installed in $DEST"
fi
if [ "${#running[@]}" -gt 0 ] || [ "${#waiting[@]}" -gt 0 ]; then
  echo "Resume open runs in a new Claude Code session, so the lead loads the new version."
fi
[ -f "$DEST/.maestro/workspace.yaml" ] || echo "Next, in Claude Code: /maestro-init."
