// Drives scripts/update.mjs through an update between two fake releases, with no model.
// Run it from the repo: node scripts/test-update.mjs   (scripts/check.sh runs it too)
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// install.sh picks the host of the agent that runs it, so its tests run with neither marker set.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !['CLAUDECODE', 'CODEX_THREAD_ID'].includes(k)));
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'maestro-update-'));
const R1 = path.join(T, 'r1'), R2 = path.join(T, 'r2'), P = path.join(T, 'project');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; if (!cond) console.log(`FAIL ${name} ${extra}`); };
const read = (f) => fs.readFileSync(f, 'utf8');
const put = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const append = (f, text) => fs.appendFileSync(f, text);
const release = (dir, version, notes) => {
  fs.cpSync(SRC, dir, { recursive: true, filter: (s) => !['.git', 'node_modules'].includes(path.basename(s)) });
  put(path.join(dir, 'VERSION'), `${version}\n`);
  put(path.join(dir, 'CHANGELOG.md'), `# Changelog\n\n${notes}\n`);
};
const update = (dir, ...args) => {
  const r = spawnSync('node', [path.join(dir, 'scripts/update.mjs'), ...args], { encoding: 'utf8' });
  return { status: r.status, out: r.status === 0 || args[0] === 'check' ? JSON.parse(r.stdout || '{}') : null, err: r.stderr };
};
const paths = (xs) => xs.map((x) => x.path).sort().join(',');

// Release 0.3.0, with an extra file that 0.4.0 removes.
release(R1, '0.3.0', '## 0.3.0, 2026-01-01\n- First.');
put(path.join(R1, 'skills/agents/brew/extra.md'), 'extra\n');
fs.mkdirSync(P);
execFileSync('bash', [path.join(R1, 'install.sh'), P], { env: ENV, stdio: 'ignore' });

// Release 0.4.0 changes a, b, c and d, adds one file, removes one, and makes the same change to h as the project.
release(R2, '0.4.0', '## 0.4.0, 2026-03-01\n### Fixed\n- Fix a typo in `workflows/bug-fix.yaml`.\n- Clearer steps in\n  `skills/agents/brew/`.\n### Upgrade notes\n- Nothing to do.\n\n## 0.3.0, 2026-01-01\n- First.');
fs.rmSync(path.join(R2, 'skills/agents/brew/extra.md'), { force: true });
const a = '.maestro/workflows/minor-feature.yaml', b = '.claude/commands/maestro-fix.md';
const c = '.maestro/workflows/bug-fix.yaml', d = '.claude/skills/brew/SKILL.md';
const e = '.maestro/workflows/sync.yaml', f = '.claude/commands/maestro-kb.md';
const g = '.claude/commands/maestro-ui.md', h = '.maestro/workflows/init.yaml';
append(path.join(R2, 'workflows/minor-feature.yaml'), '\n# release change a\n');
append(path.join(R2, 'commands/maestro-fix.md'), '\nRelease change b.\n');
append(path.join(R2, 'workflows/bug-fix.yaml'), '\n# release change c\n');
append(path.join(R2, 'skills/agents/brew/SKILL.md'), '\nRelease change d.\n');
append(path.join(R2, 'workflows/init.yaml'), '\n# same change h\n');
put(path.join(R2, 'skills/agents/brew/new.md'), 'new\n');

// The project edits c, d, e and f, deletes g, makes the same change to h, and adds its own workflow.
append(path.join(P, c), '\n# our change c\n');
append(path.join(P, d), '\nOur change d.\n');
append(path.join(P, e), '\n# our change e\n');
append(path.join(P, f), '\nOur change f.\n');
fs.rmSync(path.join(P, g));
append(path.join(P, h), '\n# same change h\n');
put(path.join(P, '.maestro/workflows/ours.yaml'), 'name: ours\nsteps:\n  - id: one\n    agent: brew\n');

let r = update(R2, 'plan', P, R2);
const p = r.out;
ok('plan runs', r.status === 0, r.err);
ok('plan: from and to', p.from === '0.3.0' && p.to === '0.4.0');
ok('plan: only Maestro changed a and b, so they update', paths(p.update) === [a, b].sort().join(','), paths(p.update));
ok('plan: both changed c and d, so they are asked', paths(p.ask) === [c, d].sort().join(',') && p.ask.every((x) => x.reason === 'both-changed'), paths(p.ask));
ok('plan: only the project changed e and f, so they are kept', paths(p.keep) === [e, f].sort().join(','), paths(p.keep));
ok('plan: the new file is added', paths(p.add) === '.claude/skills/brew/new.md', paths(p.add));
ok('plan: the dropped file is removed', paths(p.remove) === '.claude/skills/brew/extra.md', paths(p.remove));
ok('plan: the deleted file stays deleted', paths(p.deleted) === g, paths(p.deleted));
ok('plan: the same change on both sides needs nothing', ![...p.update, ...p.ask, ...p.keep].some((x) => x.path === h));
ok('plan: the project\'s own workflow is not listed', !JSON.stringify(p).includes('ours.yaml'));
ok('plan: notes name the file, or a folder above it', p.ask.find((x) => x.path === c).notes.some((n) => n.includes('Fix a typo')) &&
  p.ask.find((x) => x.path === d).notes.some((n) => n.includes('Clearer steps')));
ok('plan: breaking releases are listed', p.breaking.join() === '0.4.0' && p.changelog.length === 1);
ok('plan writes nothing', read(path.join(P, a)) === read(path.join(R1, 'workflows/minor-feature.yaml')));

// A running run blocks apply, and so does a missing decision. Neither writes anything.
const decisions = path.join(T, 'decisions.json');
put(path.join(P, '.maestro/runs/busy-run/state.yaml'), 'workflow: bug-fix\nstatus: running\n');
put(decisions, JSON.stringify({ [c]: 'combined', [d]: 'keep' }));
r = update(R2, 'apply', P, R2, decisions);
ok('apply refuses while a run is running', r.status !== 0 && r.err.includes('busy-run'), r.err);
fs.rmSync(path.join(P, '.maestro/runs'), { recursive: true });
put(decisions, JSON.stringify({ [c]: 'combined' }));
r = update(R2, 'apply', P, R2, decisions);
ok('apply refuses a missing decision', r.status !== 0 && r.err.includes(d), r.err);
ok('a refused apply writes nothing', read(path.join(P, a)) === read(path.join(R1, 'workflows/minor-feature.yaml')));

// Claude combines c in the project, the person keeps d, and apply does the rest.
const combined = `${read(path.join(R2, 'workflows/bug-fix.yaml'))}\n# our change c\n`;
put(path.join(P, c), combined);
put(decisions, JSON.stringify({ [c]: 'combined', [d]: 'keep' }));
r = update(R2, 'apply', P, R2, decisions, '--clone', R2, '--commit', 'abc1234');
ok('apply runs', r.status === 0, r.err);
ok('apply: a and b are the release\'s', read(path.join(P, a)) === read(path.join(R2, 'workflows/minor-feature.yaml')) &&
  read(path.join(P, b)) === read(path.join(R2, 'commands/maestro-fix.md')));
ok('apply: c keeps the combined text', read(path.join(P, c)) === combined);
ok('apply: d, e and f keep the project\'s edits', read(path.join(P, d)).includes('Our change d.') &&
  read(path.join(P, e)).includes('our change e') && read(path.join(P, f)).includes('Our change f.'));
ok('apply: added and removed', fs.existsSync(path.join(P, '.claude/skills/brew/new.md')) && !fs.existsSync(path.join(P, '.claude/skills/brew/extra.md')));
ok('apply: the deleted file stays deleted', !fs.existsSync(path.join(P, g)));
const version = read(path.join(P, '.maestro/version'));
ok('apply: the version file records the new release', version.includes('version: 0.4.0') && version.includes('commit: "abc1234"'));
const log = read(path.join(P, '.maestro/CHANGELOG.md'));
ok('apply: the project changelog records each choice', log.includes('## 0.4.0 (from 0.3.0)') && log.includes('Combined with your edits: ' + c) &&
  log.includes(`Kept yours: ${d}. Skipped: 0.4.0: Clearer steps`) && log.includes('Left deleted: ' + g));

// The new baseline: nothing is left to update or ask, and the kept edits still count as edits.
r = update(R2, 'plan', P, R2);
ok('after apply: nothing to update or ask', r.out.update.length === 0 && r.out.ask.length === 0 && r.out.add.length === 0, JSON.stringify(r.out.ask));
ok('after apply: kept files still count as edited', paths(r.out.keep) === [c, d, e, f].sort().join(','), paths(r.out.keep));

// check finds what a workflow names but the project lacks.
r = update(R2, 'check', P);
ok('check passes on a sound project', r.status === 0 && r.out.ok, JSON.stringify(r.out.problems));
put(path.join(P, '.maestro/workflows/ours.yaml'), 'name: ours\nsteps:\n  - id: one\n    agent: ghost\n    on_fail: nowhere\n    template: .maestro/templates/gone.md\n');
r = update(R2, 'check', P);
ok('check names a missing agent, step and template', r.status !== 0 && ['ghost', 'nowhere', 'gone.md'].every((w) => r.out.problems.some((x) => x.includes(w))), JSON.stringify(r.out));

// A project with no record asks about every file that differs.
fs.rmSync(path.join(P, '.maestro/version'));
r = update(R2, 'plan', P, R2);
ok('no record: every differing file is asked', !r.out.baseline && r.out.update.length === 0 && r.out.ask.length === 4 && r.out.ask.every((x) => x.reason === 'no-baseline'), paths(r.out.ask));

// A Cursor and Codex project: a command is a skill there, made from the release's command.
const Q = path.join(T, 'agents-project');
fs.mkdirSync(Q);
execFileSync('bash', [path.join(R1, 'install.sh'), Q, '--host', 'cursor,codex'], { env: ENV, stdio: 'ignore' });
const cmd = '.agents/skills/maestro-fix/SKILL.md';
r = update(R2, 'plan', Q, R2);
ok('agents: the plan keeps the hosts', r.out.hosts.join() === 'cursor,codex', JSON.stringify(r.out.hosts));
ok('agents: a changed command updates its skill', r.out.update.some((x) => x.path === cmd && x.source === 'commands/maestro-fix.md'), paths(r.out.update));
ok('agents: no .claude files', ![...r.out.update, ...r.out.add, ...r.out.ask].some((x) => x.path.startsWith('.claude/')));
put(decisions, '{}');
r = update(R2, 'apply', Q, R2, decisions);
ok('agents: apply writes the command as a skill', r.status === 0 && read(path.join(Q, cmd)).includes('Release change b.') &&
  read(path.join(Q, cmd)).includes('disable-model-invocation: true') && !read(path.join(Q, cmd)).includes('$ARGUMENTS'), r.err);
r = update(R2, 'plan', Q, R2);
ok('agents: after apply, nothing is left', r.out.update.length + r.out.ask.length + r.out.add.length === 0 && /hosts: \[cursor, codex\]/.test(read(path.join(Q, '.maestro/version'))), paths(r.out.ask));
ok('agents: check finds the skills under .agents', update(R2, 'check', Q).out?.ok);

console.log(`update.mjs: ${pass} passed, ${fail} failed`);
fs.rmSync(T, { recursive: true, force: true });
process.exit(fail ? 1 : 0);
