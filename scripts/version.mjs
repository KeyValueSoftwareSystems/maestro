#!/usr/bin/env node
// Records which Maestro version a project has, and a fingerprint of each file it installed.
//   node scripts/version.mjs write <maestro-dir> <project-dir>   write <project>/.maestro/version
//   node scripts/version.mjs list <maestro-dir>                  print each source → installed path
// install.sh calls `write` after copying. The file list mirrors what install.sh copies.
// Node built-ins only.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP = new Set(['.DS_Store', '__pycache__']);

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

// What install.sh copies, as { source, target } paths relative to the Maestro and project folders.
export function files(src) {
  const out = [];
  const add = (source, target) => out.push({ source, target });
  const skillDirs = (parent) => fs.readdirSync(path.join(src, parent), { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(src, parent, e.name, 'SKILL.md')))
    .map((e) => `${parent}/${e.name}`);
  for (const dir of [...skillDirs('skills'), ...skillDirs('skills/agents')])
    for (const f of walk(path.join(src, dir))) add(`${dir}/${f}`, `.claude/skills/${path.basename(dir)}/${f}`);
  for (const f of walk(path.join(src, 'commands')).filter((f) => !f.includes('/') && f.endsWith('.md')))
    add(`commands/${f}`, `.claude/commands/${f}`);
  for (const f of walk(path.join(src, 'workflows')).filter((f) => /\.(yaml|md)$/.test(f)))
    add(`workflows/${f}`, `.maestro/workflows/${f}`);
  for (const f of walk(path.join(src, 'ui'))) add(`ui/${f}`, `.maestro/ui/${f}`);
  return out.sort((a, b) => a.target.localeCompare(b.target));
}

export const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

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
export function write(src, project, { clone = src, sha } = {}) {
  const version = fs.readFileSync(path.join(src, 'VERSION'), 'utf8').trim();
  // A nearby clone (such as ../maestro) is kept relative, so the path works on teammates' machines too.
  const rel = path.relative(project, path.resolve(project, clone)) || '.';
  const source = rel.split(path.sep).filter((p) => p === '..').length <= 2 ? rel : path.resolve(project, clone);
  const lines = [
    '# Written by install.sh. Do not edit: it tells your changes apart from Maestro\'s on an upgrade.',
    `version: ${version}`,
    `commit: "${sha ?? commit(src)}"`,
    `source: ${JSON.stringify(source)}`,
    'files:',
    ...files(src).map((f) => `  ${JSON.stringify(f.target)}: "${hash(path.join(src, f.source))}"`),
  ];
  fs.mkdirSync(path.join(project, '.maestro'), { recursive: true });
  fs.writeFileSync(path.join(project, '.maestro/version'), lines.join('\n') + '\n');
  return version;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, src, project] = process.argv.slice(2);
  if (cmd === 'write' && src && project) write(path.resolve(src), path.resolve(project));
  else if (cmd === 'list' && src) for (const f of files(path.resolve(src))) console.log(`${f.source} → ${f.target}`);
  else { console.error('usage: version.mjs write <maestro-dir> <project-dir> | list <maestro-dir>'); process.exit(1); }
}
