#!/usr/bin/env bash
# Repo checks: size limits, Maestro-free agent skills, and workflow wiring.
# Run before every commit: bash scripts/check.sh
set -u
cd "$(dirname "$0")/.."
fail=0
err() { echo "FAIL: $*"; fail=1; }

n=$(wc -l < AGENTS.md)
if [ "$n" -gt 150 ]; then err "AGENTS.md has $n lines (max 150)"
elif [ "$n" -gt 100 ]; then echo "WARN: AGENTS.md has $n lines (target 100)"; fi

# The release number is SemVer, and the changelog has an entry for it.
v="$(tr -d '[:space:]' < VERSION 2>/dev/null)"
if ! [[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then err "VERSION: '$v' is not X.Y.Z"
elif ! grep -Eq "^## ${v//./\\.}(,|$)" CHANGELOG.md 2>/dev/null; then err "CHANGELOG.md: no '## $v' entry"; fi

# Every skill, reference and template stays within 200 lines.
while read -r f; do
  n=$(wc -l < "$f")
  [ "$n" -le 200 ] || err "$f has $n lines (max 200)"
done < <(find skills workflows -name '*.md')

# Only the lead and the updater may know about Maestro.
while read -r f; do
  grep -qi 'maestro' "$f" && err "$f mentions Maestro (only skills/maestro and skills/maestro-update may)"
done < <(find skills -name '*.md' ! -path 'skills/maestro/*' ! -path 'skills/maestro-update/*')

# Every skill has a name in its frontmatter that matches its folder.
for d in skills/*/ skills/agents/*/; do
  [ "$d" = skills/agents/ ] && continue
  name="$(basename "$d")"
  head -5 "$d/SKILL.md" 2>/dev/null | grep -qx "name: $name" || err "$d/SKILL.md: missing or wrong 'name: $name'"
done
# Codex ignores disable-model-invocation, so such a skill also needs agents/openai.yaml.
for f in $(grep -lx 'disable-model-invocation: true' skills/*/SKILL.md skills/agents/*/SKILL.md); do
  grep -q 'allow_implicit_invocation: false' "$(dirname "$f")/agents/openai.yaml" 2>/dev/null ||
    err "$(dirname "$f"): needs agents/openai.yaml with allow_implicit_invocation: false"
done
# Agents install next to the other skills, so their names must not clash.
for d in skills/agents/*/; do [ ! -d "skills/$(basename "$d")" ] || err "$d: also in skills/"; done

# Every agent and workflow file that a workflow names exists, and every workflow has a command.
agents=" worker $(ls skills/agents | tr '\n' ' ') "
while read -r wf; do
  for a in $(sed -n 's/^[ -]*agent: *\([a-z-]*\).*/\1/p' "$wf"); do
    case "$agents" in *" $a "*) ;; *) err "$wf: unknown agent '$a'" ;; esac
  done
  for w in $(sed -n 's/^[ -]*workflow: *\([^ ]*\).*/\1/p' "$wf"); do
    [ -f "workflows/$w" ] || err "$wf: workflow file '$w' not found"
  done
done < <(find workflows -name '*.yaml')
# Every on_fail, on_reject and next names a step in the same file.
while read -r wf; do
  ids=" $(sed -n 's/^[ -]*id: *\([a-z0-9-]*\).*/\1/p' "$wf" | tr '\n' ' ') "
  for t in $(sed -En 's/^ *(on_fail|on_reject|next): *([a-z0-9-]*).*/\2/p' "$wf"); do
    case "$ids" in *" $t "*) ;; *) err "$wf: no step '$t'" ;; esac
  done
done < <(find workflows -name '*.yaml')
for wf in workflows/*.yaml; do
  grep -q "workflows/$(basename "$wf")" commands/*.md || err "$wf: no command in commands/ runs it"
done

# Every file the UI loads exists: page links, CSS url()s, JS imports and agent avatars.
for ref in $(grep -ohE '(href|src)="[^"#:]+"' ui/index.html | sed -E 's/.*="([^"]+)"/\1/'); do
  [ -f "ui/$ref" ] || err "ui/index.html: missing $ref"
done
for ref in $(grep -ohE 'url\([^):]+\)' ui/app.css | sed -E 's/url\(([^)]+)\)/\1/'); do
  [ -f "ui/$ref" ] || err "ui/app.css: missing $ref"
done
for f in ui/js/*.js; do
  for ref in $(grep -ohE "from '\./[^']+'|from '\.\./[^']+'" "$f" | sed -E "s/from '([^']+)'/\1/"); do
    [ -f "ui/js/$ref" ] || err "$f: missing import $ref"
  done
done
for a in $(ls skills/agents) worker; do [ -f "ui/assets/agents/$a.svg" ] || err "ui/assets/agents/$a.svg missing"; done

# YAML parses, when PyYAML is available.
if python3 -c 'import yaml' 2>/dev/null; then
  for wf in $(find workflows -name '*.yaml'); do
    python3 -c 'import sys, yaml; yaml.safe_load(open(sys.argv[1]))' "$wf" 2>/dev/null || err "$wf: invalid YAML"
  done
else
  echo "SKIP: YAML parse (PyYAML not installed)"
fi

# The lead's state script parses, and drives every workflow correctly.
if command -v node >/dev/null; then
  node --check skills/maestro/scripts/run.mjs || err "skills/maestro/scripts/run.mjs: syntax error"
  node --check scripts/version.mjs || err "scripts/version.mjs: syntax error"
  node --check scripts/update.mjs || err "scripts/update.mjs: syntax error"
  node scripts/test-run.mjs >/dev/null || err "scripts/test-run.mjs failed: run it to see which check"
  node scripts/test-update.mjs >/dev/null || err "scripts/test-update.mjs failed: run it to see which check"
else
  echo "SKIP: run.mjs checks (Node not installed)"
fi

[ "$fail" = 0 ] && echo "All checks passed."
exit "$fail"
