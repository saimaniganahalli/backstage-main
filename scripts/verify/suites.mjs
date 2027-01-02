// Every suite that does not call a model, side by side. `sh scripts/verify/all.sh` runs this.
// Two that use the same port never run together. When the same code has already passed, they are not run
// again (--again runs them anyway): a release after a passing run takes a minute, not another full run.
//   JOBS=1 sh scripts/verify/all.sh   one at a time, when a failure looks like the machine being busy
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';

const SUITES = ['any-project', 'design-find', 'hash-pages', 'snap', 'steer', 'timeline', 'jev', 'jev-design', 'models', 'usage', 'fab', 'ui-sdk', 'keys',
  'resize-working', 'walk', 'trace', 'sees', 'private', 'stand', 'pictures', 'proof', 'ship', 'devtools', 'spread', 'words', 'error-line', 'tokens', 'start',
  'patch-auth', 'patch-proxy', 'patch-privacy', 'patch-retain', 'patch-feed', 'patch-daemon', 'patch-dialog', 'patch-states', 'terminal',
  'guard-security-headers', 'guard-local-only', 'guard-labels', 'guard-smoke', 'browser', 'states', 'act', 'saved', 'tryit', 'moving'];
// Longest first, so a slow one is not left running alone at the end.
const SLOW = ['timeline', 'snap', 'keys', 'any-project', 'steer', 'sees', 'walk', 'resize-working', 'hash-pages', 'error-line', 'pictures', 'ship', 'proof', 'states', 'moving'];

const root = path.resolve(import.meta.dirname, '..', '..');
const logs = path.join(root, '.context', 'tmp', 'verify');
const jobs = Number(process.env.JOBS) || Math.max(2, Math.min(6, Math.floor(os.cpus().length / 3)));
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });

/** What the suites judge: the code, whatever its version number says. Null outside a git checkout. */
function fingerprint() {
  try {
    const files = git('ls-files', '-co', '--exclude-standard', '-z', '--', 'plugin', 'screen', 'test', 'scripts', '.claude-plugin').split('\0').filter(Boolean).sort();
    const hash = crypto.createHash('sha256');
    for (const file of files) {
      let text = ''; try { text = fs.readFileSync(path.join(root, file), 'latin1'); } catch { /* deleted */ }
      hash.update(file).update(text.replace(/0\.0\.\d+-m0\.\d+/g, 'VERSION'));
    }
    return hash.digest('hex');
  } catch { return null; }
}
// Kept in the repository's shared git folder, so a release worktree sees what this folder proved.
const stamp = () => { try { return path.resolve(root, git('rev-parse', '--git-common-dir').trim(), 'backstage-suites-passed'); } catch { return null; } };

const ports = t => {
  const src = fs.readFileSync(path.join(root, 'test', `${t}.mjs`), 'utf8');
  const found = new Set((src.match(/\b4[789]\d{3}\b/g) || []).map(Number));
  const base = Number(src.match(/PORT = (\d+)/)?.[1] || src.match(/sandbox\((\d+)/)?.[1] || 0);
  if (base) for (const m of src.matchAll(/PORT \+ (\d+)/g)) found.add(base + Number(m[1]));
  return { base, all: found };
};
const holder = port => { try { return execFileSync('lsof', ['-nP', '-t', `-iTCP:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n')[0]; } catch { return ''; } };

const before = fingerprint(), at = stamp();
if (before && at && !process.argv.includes('--again')) {
  try {
    const last = JSON.parse(fs.readFileSync(at, 'utf8'));
    if (last.fingerprint === before && Date.now() - last.t < 86400000) {
      console.log(`PASS  suites  (all ${SUITES.length} already passed on this code at ${new Date(last.t).toLocaleTimeString()}; --again runs them)`);
      process.exit(0);
    }
  } catch { /* nothing proved yet */ }
}

fs.mkdirSync(logs, { recursive: true });
const failed = [], running = new Map(), waiting = [...SUITES].sort((a, b) => ((SLOW.indexOf(a) + 1) || 99) - ((SLOW.indexOf(b) + 1) || 99)), from = Date.now();
const fail = (t, why) => { failed.push(t); console.log(`FAIL  ${t}  (${why})`); };
const run = t => new Promise(done => {
  const log = fs.openSync(path.join(logs, `${t}.log`), 'w');
  // any-project runs from outside the repository, or a running preview makes it fail.
  const away = t === 'any-project';
  const child = spawn(process.execPath, [away ? path.join(root, 'test', `${t}.mjs`) : `test/${t}.mjs`], { cwd: away ? os.tmpdir() : root, stdio: ['ignore', log, log] });
  child.on('close', code => {
    fs.closeSync(log);
    // A suite that could not run says SKIP, and that is not a pass.
    const skip = !code && /^SKIP +(.*)/m.exec(fs.readFileSync(path.join(logs, `${t}.log`), 'utf8'));
    if (code) fail(t, `.context/tmp/verify/${t}.log`); else console.log(skip ? `SKIP  ${t}  (${skip[1]})` : `PASS  ${t}`);
    done();
  });
});

while (waiting.length || running.size) {
  const used = new Set([...running.values()].flatMap(r => [...r.ports]));
  const i = running.size < jobs ? waiting.findIndex(t => ![...ports(t).all].some(p => used.has(p))) : -1;
  if (i < 0) { await Promise.race([...running.values()].map(r => r.done)); continue; }
  const [t] = waiting.splice(i, 1), { base, all } = ports(t);
  // A suite whose port is taken would talk to someone else's daemon. any-project clears its own.
  const pid = base && t !== 'any-project' ? holder(base) : '';
  if (pid) { fail(t, `port ${base} is held by process ${pid}: ps -o lstart,command -p ${pid}`); continue; }
  const entry = { ports: all };
  running.set(t, entry);
  entry.done = run(t).then(() => running.delete(t));
}

console.log(`${SUITES.length} suites in ${Math.round((Date.now() - from) / 1000)}s, ${jobs} side by side.`);
if (failed.length) { console.log(`Failed: ${failed.join(' ')}`); process.exit(1); }
// Only if nothing changed while they ran is it this code that passed.
if (before && at && fingerprint() === before) fs.writeFileSync(at, JSON.stringify({ fingerprint: before, t: Date.now() }));
