#!/usr/bin/env node
// Records which Maestro version a project has, and a fingerprint of each file it installed.
//   node scripts/version.mjs write <maestro-dir> <project-dir> [hosts]     write <project>/.maestro/version
//   node scripts/version.mjs commands <maestro-dir> <project-dir> [hosts]  write the commands made into skills
//   node scripts/version.mjs list <maestro-dir> [hosts]                    print each source → installed path
// [hosts] is a comma list of claude, cursor and codex (default claude). install.sh calls
// `commands` and `write` after copying. The file list mirrors what install.sh copies.
// Node built-ins only.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP = new Set(['.DS_Store', '__pycache__']);
export const HOSTS = ['claude', 'cursor', 'codex'];
// Where each host reads skills. Cursor and Codex share .agents/skills, and take each command
// as a skill that runs only when named.
const LAYOUT = { claude: 'claude', cursor: 'agents', codex: 'agents' };

// A comma list or array of hosts, checked and in a fixed order.
export function hostList(v = ['claude']) {
  const list = (Array.isArray(v) ? v : String(v).split(',')).map((h) => String(h).trim().toLowerCase()).filter(Boolean);
  const bad = list.filter((h) => !HOSTS.includes(h));
  if (bad.length) throw new Error(`unknown host '${bad.join(', ')}'. Use ${HOSTS.join(', ')}.`);
  return list.length ? HOSTS.filter((h) => list.includes(h)) : ['claude'];
}

// Every file under dir, as paths relative to it, sorted.
function walk(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(dir, p));
    else if (e.isFile()) out.push(p);
  }
  return out.sort();
}

const skillDirs = (src, parent) => fs.readdirSync(path.join(src, parent), { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(src, parent, e.name, 'SKILL.md')))
  .map((e) => `${parent}/${e.name}`);

// What install.sh copies, as { source, target } paths relative to the Maestro and project folders.
// A file with `render` is made from its source by content(): a command turned into a skill.
export function files(src, hosts) {
  const out = [];
  const add = (source, target, render) => out.push({ source, target, ...(render ? { render } : {}) });
  const skills = [...skillDirs(src, 'skills'), ...skillDirs(src, 'skills/agents')];
  const commands = walk(path.join(src, 'commands')).filter((f) => !f.includes('/') && f.endsWith('.md'));
  for (const layout of new Set(hostList(hosts).map((h) => LAYOUT[h]))) {
    const base = `.${layout}/skills`;
    for (const dir of skills) for (const f of walk(path.join(src, dir))) add(`${dir}/${f}`, `${base}/${path.basename(dir)}/${f}`);
    for (const f of commands) {
      const name = f.replace(/\.md$/, '');
      if (layout === 'claude') add(`commands/${f}`, `.claude/commands/${f}`);
      else if (!skills.some((d) => path.basename(d) === name)) { // a skill of the same name already runs it
        add(`commands/${f}`, `${base}/${name}/SKILL.md`, 'skill');
        add(`commands/${f}`, `${base}/${name}/agents/openai.yaml`, 'policy');
      }
    }
  }
  for (const f of walk(path.join(src, 'workflows')).filter((f) => /\.(yaml|md)$/.test(f)))
    add(`workflows/${f}`, `.maestro/workflows/${f}`);
  for (const f of walk(path.join(src, 'ui'))) add(`ui/${f}`, `.maestro/ui/${f}`);
  return out.sort((a, b) => a.target.localeCompare(b.target));
}

// A Claude command as a skill that runs only when named: /<name> in Cursor, $<name> in Codex.
export function commandSkill(name, text) {
  const fm = text.match(/^---\n([\s\S]*?)\n---\n?/);
  const field = (k) => fm?.[1].match(new RegExp(`^${k}:\\s*(.*)$`, 'm'))?.[1].trim().replace(/^"(.*)"$/, '$1');
  const hint = field('argument-hint');
  const body = (fm ? text.slice(fm[0].length) : text).trim()
    .replace(/\$ARGUMENTS/g, `the text the person typed after the skill's name${hint ? ` (${hint})` : ''}`);
  return `---\nname: ${name}\ndescription: ${JSON.stringify(field('description') ?? `Runs ${name}`)}\ndisable-model-invocation: true\n---\n\n${body}\n`;
}
export const POLICY = '# Codex: run this skill only when it is named.\npolicy:\n  allow_implicit_invocation: false\n';

// A file's installed content.
export function content(src, f) {
  if (f.render === 'skill') return commandSkill(path.basename(f.source, '.md'), fs.readFileSync(path.join(src, f.source), 'utf8'));
  if (f.render === 'policy') return POLICY;
  return fs.readFileSync(path.join(src, f.source));
}
const digest = (data) => crypto.createHash('sha256').update(data).digest('hex');
export const hash = (file) => digest(fs.readFileSync(file));
export const hashOf = (src, f) => digest(content(src, f));

// Writes the files that are made, not copied: the commands as skills.
export function commands(src, project, hosts) {
  for (const f of files(src, hosts).filter((x) => x.render)) {
    const to = path.join(project, f.target);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, content(src, f));
  }
}

function commit(src) {
  try {
    const sha = execFileSync('git', ['-C', src, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const dirty = execFileSync('git', ['-C', src, 'status', '--porcelain'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return dirty ? `${sha}-dirty` : sha;
  } catch { return 'unknown'; }
}

// The fingerprints are of the files as Maestro ships them, even where install.sh kept the
// project's own copy: they record what this release installs, not what the project has.
// `clone` and `sha` name the Maestro clone and commit when src is an unpacked release, not the clone.
export function write(src, project, { clone = src, sha, hosts } = {}) {
  const version = fs.readFileSync(path.join(src, 'VERSION'), 'utf8').trim();
  const list = hostList(hosts);
  // A nearby clone (such as ../maestro) is kept relative, so the path works on teammates' machines too.
  const rel = path.relative(project, path.resolve(project, clone)) || '.';
  const source = rel.split(path.sep).filter((p) => p === '..').length <= 2 ? rel : path.resolve(project, clone);
  const lines = [
    '# Written by install.sh. Do not edit: it tells your changes apart from Maestro\'s on an upgrade.',
    `version: ${version}`,
    `commit: "${sha ?? commit(src)}"`,
    `source: ${JSON.stringify(source)}`,
    `hosts: [${list.join(', ')}]`,
    'files:',
    ...files(src, list).map((f) => `  ${JSON.stringify(f.target)}: "${hashOf(src, f)}"`),
  ];
  fs.mkdirSync(path.join(project, '.maestro'), { recursive: true });
  fs.writeFileSync(path.join(project, '.maestro/version'), lines.join('\n') + '\n');
  return version;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, src, a, b] = process.argv.slice(2);
  try {
    if (cmd === 'write' && src && a) write(path.resolve(src), path.resolve(a), { hosts: b });
    else if (cmd === 'commands' && src && a) commands(path.resolve(src), path.resolve(a), b);
    else if (cmd === 'list' && src) for (const f of files(path.resolve(src), a)) console.log(`${f.source} → ${f.target}`);
    else { console.error('usage: version.mjs write <maestro-dir> <project-dir> [hosts] | commands <maestro-dir> <project-dir> [hosts] | list <maestro-dir> [hosts]'); process.exit(1); }
  } catch (e) { console.error(`version.mjs: ${e.message}`); process.exit(1); }
}
