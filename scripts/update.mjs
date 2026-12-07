#!/usr/bin/env node
// Updates the Maestro files in a project to a newer release, keeping the project's own edits.
// Run it from the NEW release's folder, so the newest rules do the update:
//   node <release>/scripts/update.mjs plan  <project> <release>     what would change, as JSON; writes nothing
//   node <release>/scripts/update.mjs apply <project> <release> <decisions.json> [--clone <path>] [--commit <sha>] [--force]
//   node <release>/scripts/update.mjs check <project>               check the project's workflows, as JSON
// Each file has three fingerprints: was (recorded in .maestro/version at install), now (the
// project's file) and next (the release's file). Only Maestro changed it: update it. Only the
// project changed it: keep it. Both changed it: ask. <decisions.json> answers each asked file
// with "keep", "take" or "combined" (the file in the project already holds the combined text).
// Node built-ins, plus the release's own js-yaml.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { content, files, hash, hashOf, hostList, write } from './version.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const yaml = await import(pathToFileURL(path.join(HERE, '../ui/vendor/js-yaml.mjs')).href);
const die = (msg) => { console.error(`update.mjs: ${msg}`); process.exit(1); };
const fingerprint = (f) => fs.existsSync(f) && fs.statSync(f).isFile() ? hash(f) : undefined;
const ver = (v) => String(v).split('.').map(Number);
const cmp = (a, b) => { const [x, y] = [ver(a), ver(b)]; for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; return 0; };

// What the project recorded at its last install or update, or null when it has no usable record.
function recorded(project) {
  try { const v = yaml.load(fs.readFileSync(path.join(project, '.maestro/version'), 'utf8')); return v?.files ? v : null; }
  catch { return null; }
}

// The release's changelog entries after `from`, up to `to`, newest first, each with its bullets.
function changelog(release, from, to) {
  const file = path.join(release, 'CHANGELOG.md');
  if (!fs.existsSync(file)) return [];
  const entries = [];
  let cur = null;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^## (\d+\.\d+\.\d+)/);
    if (m) { cur = { version: m[1], text: [], bullets: [], breaking: false }; entries.push(cur); continue; }
    if (!cur) continue;
    cur.text.push(line);
    if (/^### Upgrade notes/i.test(line)) cur.breaking = true;
    if (line.startsWith('- ')) cur.bullets.push(line.slice(2).trim());
    else if (/^\s+\S/.test(line) && cur.bullets.length) cur.bullets[cur.bullets.length - 1] += ` ${line.trim()}`;
  }
  return entries.filter((e) => (!from || cmp(e.version, from) > 0) && cmp(e.version, to) <= 0)
    .map((e) => ({ version: e.version, breaking: e.breaking, text: e.text.join('\n').trim(), bullets: e.bullets }));
}

// The changelog lines that name a file, by its release path, its project path, or a folder above it.
function notes(entries, source, target) {
  const names = (b) => [...b.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  const hit = (n) => n === source || n === target || (n.endsWith('/') && (source?.startsWith(n) || target.startsWith(n)));
  return entries.flatMap((e) => e.bullets.filter((b) => names(b).some(hit)).map((b) => `${e.version}: ${b}`));
}

function runs(project, status) {
  const dir = path.join(project, '.maestro/runs');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((slug) => {
    const f = path.join(dir, slug, 'state.yaml');
    return fs.existsSync(f) && new RegExp(`^status: ${status}$`, 'm').test(fs.readFileSync(f, 'utf8'));
  });
}

export function plan(project, release) {
  const rec = recorded(project);
  const from = rec?.version ? String(rec.version) : null;
  const to = fs.readFileSync(path.join(release, 'VERSION'), 'utf8').trim();
  const entries = changelog(release, from, to);
  const hosts = hostList(rec?.hosts);
  const shipped = new Map(files(release, hosts).map((f) => [f.target, f]));
  const targets = [...new Set([...Object.keys(rec?.files ?? {}), ...shipped.keys()])].sort();
  const out = {
    from, to, hosts, baseline: Boolean(rec), clone: rec?.source ?? null,
    running: runs(project, 'running'), waiting: runs(project, 'waiting'),
    update: [], add: [], remove: [], keep: [], ask: [], deleted: [], same: 0,
    breaking: entries.filter((e) => e.breaking).map((e) => e.version),
    changelog: entries.map(({ version, text }) => ({ version, text })),
  };
  for (const target of targets) {
    const f = shipped.get(target);
    const source = f?.source;
    const was = rec?.files?.[target];
    const now = fingerprint(path.join(project, target));
    const next = f ? hashOf(release, f) : undefined;
    const item = { path: target, ...(source ? { source } : {}), ...(f?.render ? { render: f.render } : {}) };
    const ask = (reason) => out.ask.push({ ...item, reason, notes: notes(entries, source, target) });
    if (now === next) out.same++;
    else if (!was) now ? ask(rec ? 'exists' : 'no-baseline') : out.add.push(item);
    else if (!now) out.deleted.push(item);
    else if (now === was) (next ? out.update : out.remove).push(item);
    else if (next === was) out.keep.push(item);
    else ask(next ? 'both-changed' : 'removed');
  }
  return out;
}

// The project's own record of its updates, newest first.
function record(project, p, done) {
  const file = path.join(project, '.maestro/CHANGELOG.md');
  const head = '# Maestro updates\n\nOne entry per update, newest first. Written by the update; the next one reads it.\n';
  const list = (xs) => xs.map((x) => x.path).join(', ');
  const lines = [`## ${p.to} (from ${p.from ?? 'an unrecorded version'}), ${new Date().toISOString().slice(0, 10)}`];
  const add = (label, xs) => { if (xs.length) lines.push(`- ${label}: ${list(xs)}`); };
  add('Updated without asking', p.update);
  add('Added', p.add);
  add('Removed', p.remove);
  add('Took the new version', done.take);
  add('Combined with your edits', done.combined);
  for (const k of done.keep) lines.push(`- Kept yours: ${k.path}.${k.notes.length ? ` Skipped: ${k.notes.join(' | ')}` : ''}`);
  add('Kept your edits, unchanged in this release', p.keep);
  add('Left deleted', p.deleted);
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(head, '').trim() : '';
  fs.writeFileSync(file, `${head}\n${lines.join('\n')}\n${old ? `\n${old}\n` : ''}`);
}

export function apply(project, release, decisionsFile, opt = {}) {
  const p = plan(project, release);
  if (p.running.length && !opt.force) die(`runs are still running: ${p.running.join(', ')}. Finish or stop them, or pass --force.`);
  let decisions;
  try { decisions = JSON.parse(fs.readFileSync(decisionsFile, 'utf8')); } catch (e) { die(`cannot read ${decisionsFile}: ${e.message}`); }
  const open = p.ask.filter((a) => !['keep', 'take', 'combined'].includes(decisions[a.path]));
  if (open.length) die(`no decision for: ${open.map((a) => a.path).join(', ')}. Answer each with "keep", "take" or "combined".`);
  const copy = (x) => { const to = path.join(project, x.path); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, content(release, x)); };
  const remove = (x) => fs.rmSync(path.join(project, x.path), { force: true });
  p.update.forEach(copy);
  p.add.forEach(copy);
  p.remove.forEach(remove);
  const done = { keep: [], take: [], combined: [] };
  for (const a of p.ask) {
    const d = decisions[a.path];
    if (d === 'take') (a.source ? copy(a) : remove(a));
    done[d].push(a);
  }
  write(release, project, { clone: opt.clone ?? p.clone ?? release, sha: opt.commit, hosts: p.hosts });
  record(project, p, done);
  const names = (xs) => xs.map((x) => x.path);
  return { from: p.from, to: p.to, updated: names(p.update), added: names(p.add), removed: names(p.remove),
    took: names(done.take), combined: names(done.combined), kept: names(done.keep), kept_unchanged: names(p.keep), left_deleted: names(p.deleted) };
}

// Every agent, workflow file, step and template the project's workflows name must exist.
export function check(project) {
  const dir = path.join(project, '.maestro/workflows');
  const agents = new Set(['worker']);
  const skillDirs = ['.claude/skills', '.agents/skills'].map((d) => path.join(project, d)).filter((d) => fs.existsSync(d));
  for (const skills of skillDirs)
    for (const d of fs.readdirSync(skills)) if (fs.existsSync(path.join(skills, d, 'SKILL.md'))) agents.add(d);
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const flat = (steps) => (Array.isArray(steps) ? steps : []).flatMap((s) => s?.parallel ? flat(s.parallel) : [s]);
  const problems = [];
  for (const file of fs.existsSync(dir) ? walk(dir).filter((f) => f.endsWith('.yaml')) : []) {
    const rel = path.relative(project, file);
    let wf;
    try { wf = yaml.load(fs.readFileSync(file, 'utf8')); } catch (e) { problems.push(`${rel}: invalid YAML (${e.reason ?? e.message})`); continue; }
    const steps = flat(wf?.steps);
    const ids = new Set(steps.map((s) => s?.id));
    for (const s of steps) {
      const at = `${rel}: step '${s?.id ?? '?'}'`;
      if (!s?.id) problems.push(`${rel}: a step has no id`);
      if (s?.agent && !agents.has(s.agent)) problems.push(`${at} names agent '${s.agent}', which is not installed`);
      if (s?.mode === 'workflow' && !fs.existsSync(path.join(dir, String(s.workflow)))) problems.push(`${at} runs '${s.workflow}', which is missing`);
      for (const key of ['on_fail', 'on_reject', 'next'])
        if (s?.[key] && !ids.has(s[key])) problems.push(`${at}: ${key} names '${s[key]}', which is not a step in this file`);
      // ${skills} is wherever the skills are installed; any other variable is known only in a run.
      const tpl = typeof s?.template === 'string' ? s.template : null;
      const paths = !tpl ? [] : tpl.startsWith('${skills}/') ? skillDirs.map((d) => path.join(d, tpl.slice(10)))
        : tpl.includes('${') ? [] : [path.join(project, tpl)];
      if (paths.length && !paths.some((p) => fs.existsSync(p))) problems.push(`${at} uses template '${tpl}', which is missing`);
    }
  }
  return { ok: problems.length === 0, problems };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const force = args.includes('--force') ? (args.splice(args.indexOf('--force'), 1), true) : false;
  const cloneArg = flag('--clone'), commit = flag('--commit');
  const clone = cloneArg && path.resolve(cloneArg);
  const [cmd, project, release, decisions] = args;
  const print = (x) => console.log(JSON.stringify(x, null, 2));
  if (cmd === 'plan' && project && release) print(plan(path.resolve(project), path.resolve(release)));
  else if (cmd === 'apply' && project && release && decisions) print(apply(path.resolve(project), path.resolve(release), decisions, { clone, commit, force }));
  else if (cmd === 'check' && project) { const r = check(path.resolve(project)); print(r); process.exit(r.ok ? 0 : 1); }
  else die('usage: plan <project> <release> | apply <project> <release> <decisions.json> [--clone <path>] [--commit <sha>] [--force] | check <project>');
}
