#!/usr/bin/env bash
# Install Maestro into a project, for Claude Code, Cursor or Codex.
#   bash /path/to/maestro/install.sh [project-dir] [--host claude,cursor,codex] [--force-workflows] [--force]
# --host names the coding agents to install for. Without it: the ones installed before, else the
# agent running this script (Claude Code or Codex), else the .claude/, .cursor/ or .codex/ folders
# the project has, else claude.
# Run it again to upgrade. Skills and commands are replaced. Your workflows and templates are
# kept unless you pass --force-workflows.
# .maestro/workspace.yaml and your runs are never touched. It refuses to upgrade while a run is
# running: finish or stop the run first, or pass --force.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST="."
FORCE=0
FORCE_RUNNING=0
HOSTS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --force-workflows) FORCE=1 ;;
    --force) FORCE_RUNNING=1 ;;
    --host) HOSTS="${2:-}"; shift ;;
    --host=*) HOSTS="${1#--host=}" ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
    *) DEST="$1" ;;
  esac
  shift
done
DEST="$(cd "$DEST" && pwd)"
if [ "$SRC" = "$DEST" ]; then
  echo "Point this at the project you want to install into, not the Maestro repo." >&2
  exit 1
fi
VERSION="$(tr -d '[:space:]' < "$SRC/VERSION")"
OLD_VERSION="$(sed -n 's/^version: *//p' "$DEST/.maestro/version" 2>/dev/null || true)"
[ -n "$HOSTS" ] || HOSTS="$(sed -n 's/^hosts: *\[\(.*\)\]/\1/p' "$DEST/.maestro/version" 2>/dev/null || true)"
# No --host and no earlier install: the agent running this script, else the agent folders the
# project has, else Claude Code.
if [ -z "$HOSTS" ]; then
  found=()
  if [ -n "${CODEX_THREAD_ID:-}" ]; then found=(codex); why="it runs from Codex"
  elif [ -n "${CLAUDECODE:-}" ]; then found=(claude); why="it runs from Claude Code"
  else
    for h in claude cursor codex; do [ -d "$DEST/.$h" ] && found+=("$h"); done
    why="the project has $(printf '.%s/ ' "${found[@]}")"
  fi
  if [ "${#found[@]}" -gt 0 ]; then
    HOSTS="$(IFS=,; echo "${found[*]}")"
    echo "No --host given: installing for $HOSTS, as ${why% }. Pass --host claude, cursor or codex to choose."
  fi
fi
HOSTS="$(echo "${HOSTS:-claude}" | tr 'A-Z' 'a-z' | tr -d ' ')"
CLAUDE=0 AGENTS=0
for h in ${HOSTS//,/ }; do
  case "$h" in
    claude) CLAUDE=1 ;;
    cursor|codex) AGENTS=1 ;;
    *) echo "Unknown host '$h'. Use claude, cursor or codex, such as --host cursor,codex." >&2; exit 1 ;;
  esac
done
if [ "$AGENTS" = 1 ] && ! command -v node >/dev/null; then
  echo "Cursor and Codex need Node 20 or later to install. Install Node and run this again." >&2
  exit 1
fi
RUN_MJS=".claude/skills/maestro/scripts/run.mjs"
[ "$CLAUDE" = 1 ] || RUN_MJS=".agents/skills/maestro/scripts/run.mjs"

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
  echo "Finish them, or stop one with: node $RUN_MJS stop <slug>" >&2
  echo "To upgrade anyway, pass --force. Then resume each run in a new session." >&2
  exit 1
fi
if [ "${#running[@]}" -gt 0 ]; then echo "Upgrading with runs still running (--force): ${running[*]}"; fi
if [ "${#waiting[@]}" -gt 0 ]; then echo "These runs are waiting and will resume on the new version: ${waiting[*]}"; fi

copy_dir() { rm -rf "$2"; mkdir -p "$(dirname "$2")"; cp -R "$1" "$2"; }

# The lead, agent and sub-skill skills, plus the slash commands. Always replaced.
# Claude Code reads .claude/. Cursor and Codex both read .agents/skills, where each command
# becomes a skill that runs only when named: /maestro-fix in Cursor, $maestro-fix in Codex.
install_skills() {
  for skill in "$SRC"/skills/*/ "$SRC"/skills/agents/*/; do
    [ -f "$skill/SKILL.md" ] || continue
    copy_dir "${skill%/}" "$DEST/$1/$(basename "$skill")"
  done
}
if [ "$CLAUDE" = 1 ]; then
  install_skills .claude/skills
  mkdir -p "$DEST/.claude/commands"
  cp "$SRC"/commands/*.md "$DEST/.claude/commands/"
fi
if [ "$AGENTS" = 1 ]; then
  install_skills .agents/skills
  for cmd in "$SRC"/commands/*.md; do
    name="$(basename "$cmd" .md)"
    [ -d "$SRC/skills/$name" ] || rm -rf "$DEST/.agents/skills/$name"
  done
  node "$SRC/scripts/version.mjs" commands "$SRC" "$DEST" "$HOSTS"
fi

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
  node "$SRC/scripts/version.mjs" write "$SRC" "$DEST" "$HOSTS"
else
  echo "Node is missing, so .maestro/version was not written. Install Node 20 or later and run this again." >&2
fi

if [ -n "$OLD_VERSION" ] && [ "$OLD_VERSION" != "$VERSION" ]; then
  echo "Maestro upgraded from $OLD_VERSION to $VERSION in $DEST. See CHANGELOG.md in $SRC."
else
  echo "Maestro $VERSION installed in $DEST for $HOSTS"
fi
if [ "${#running[@]}" -gt 0 ] || [ "${#waiting[@]}" -gt 0 ]; then
  echo "Resume open runs in a new session, so the lead loads the new version."
fi
if [ ! -f "$DEST/.maestro/workspace.yaml" ]; then
  for h in ${HOSTS//,/ }; do
    case "$h" in
      claude) echo "Next, in Claude Code: /maestro-init" ;;
      cursor) echo "Next, in Cursor: /maestro-init" ;;
      codex) echo "Next, in Codex: \$maestro-init" ;;
    esac
  done
fi
