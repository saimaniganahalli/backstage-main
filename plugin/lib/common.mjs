// Shared paths and small helpers. No dependencies.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

export const HOST = '127.0.0.1';            // FR-49: loopback only, never 0.0.0.0 or ::
export const DEFAULT_PORT = Number(process.env.BACKSTAGE_PORT || 47820);
export const VERSION = '0.0.78-m0.74';
// 0.0.N-m0.M: N first, then M. Anything else ('old', nothing) is older than any version that can be read.
export function compareVersions(a, b) {
  const read = v => /^0\.0\.(\d+)-m0\.(\d+)$/.exec(String(v))?.slice(1).map(Number) || [-1, -1];
  const [x, y] = [read(a), read(b)];
  return Math.sign(x[0] - y[0] || x[1] - y[1]);
}
// Every write request carries this header. A web page cannot add it without a CORS preflight,
// which the daemon never answers, so another site in the browser cannot approve or reject an edit.
export const HEADER = 'x-backstage';
export const HOLD_DEFAULT_MIN = 10, HOLD_MAX_MIN = 55; // hooks.json gives the post hook 3600 s

export function home() {
  if (process.env.BACKSTAGE_HOME) return process.env.BACKSTAGE_HOME;
  return process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Application Support', 'Backstage')
    : path.join(os.homedir(), '.local', 'share', 'backstage');
}
export const p = (...a) => path.join(home(), ...a);
// §5.8: what Backstage keeps about your work is readable by you alone. The folder is the wall: a folder
// only its owner can enter hides everything in it, whatever the files say. Files get 0600 as well, so a
// copy of the folder (a backup, a zip) does not carry open files out. A process-wide umask is not used:
// it would also reach your project's files and the dev server Backstage starts.
export const PRIVATE_DIR = 0o700, PRIVATE_FILE = 0o600;
export function ensureHome() {
  fs.mkdirSync(p('diag'), { recursive: true, mode: PRIVATE_DIR }); fs.mkdirSync(p('sessions'), { recursive: true, mode: PRIVATE_DIR });
  try { fs.chmodSync(home(), PRIVATE_DIR); } catch { /* not ours to change */ }
}
// Makes everything under the folder private to its owner, and says how much it had to change. The owner's
// bits are kept (a stored copy of a script stays runnable by you); the group's and everyone's are dropped.
export function lockdown(root = home()) {
  let changed = 0;
  const walk = (dir) => {
    let names; try { names = fs.readdirSync(dir); } catch { return; }
    for (const n of names) {
      const f = path.join(dir, n);
      let st; try { st = fs.lstatSync(f); } catch { continue; }
      if (st.isSymbolicLink()) continue;
      if (st.mode & 0o077) { try { fs.chmodSync(f, st.mode & 0o700); changed++; } catch {} }
      if (st.isDirectory()) walk(f);
    }
  };
  try {
    const st = fs.statSync(root);
    if (st.mode & 0o077) { fs.chmodSync(root, PRIVATE_DIR); changed++; }
    walk(root);
  } catch { /* no folder yet */ }
  return changed;
}

// A chat's id names one folder under sessions/, so it is one name and never a way up or down.
export function safeSid(s) { const v = String(s ?? ''); return !v || v === '.' || v === '..' || /[/\\\0]/.test(v) ? '-' : v; }
// Whether a path built from a request really ended up inside the sessions folder.
export const inSessions = f => path.resolve(f).startsWith(path.resolve(p('sessions')) + path.sep);

export function readJSON(f, dflt) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return dflt; } }
export function writeJSON(f, v) { fs.mkdirSync(path.dirname(f), { recursive: true, mode: PRIVATE_DIR }); const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(v, null, 2), { mode: PRIVATE_FILE }); fs.renameSync(t, f); }
/** A new pairing key, for one browser or one Backstage window. Only its hash is kept, and only the last five. */
export function addPairKey() {
  const key = crypto.randomBytes(32).toString('hex'), at = p('pair.json');
  writeJSON(at, { keys: [...readJSON(at, { keys: [] }).keys, crypto.createHash('sha256').update(key).digest('hex')].slice(-5) });
  return key;
}

// config.json: { workspaces: { "/abs/path": { state: "on"|"paused"|"off", url?: "http://localhost:3000" } } }
export function loadConfig() { return readJSON(p('config.json'), { workspaces: {} }); }
export function saveConfig(c) {
  ensureHome();
  writeJSON(p('config.json'), c);
  const on = Object.entries(c.workspaces).filter(([, w]) => w.state === 'on').map(([k]) => k);
  fs.writeFileSync(p('optin.list'), on.join('\n') + (on.length ? '\n' : ''), { mode: PRIVATE_FILE });
}

// A log turns over at 5 MB and keeps so many old ones: name.jsonl, then name.1.jsonl, name.2.jsonl.
export const LOG_MAX = 5 * 1024 * 1024;
export function rotate(file, keep, max = LOG_MAX) {
  try {
    if (fs.statSync(file).size <= max) return;
    const ext = path.extname(file), stem = file.slice(0, -ext.length), old = i => `${stem}.${i}${ext}`;
    for (let i = keep - 1; i >= 1; i--) if (fs.existsSync(old(i))) fs.renameSync(old(i), old(i + 1));
    fs.renameSync(file, old(1));
  } catch { /* not there yet */ }
}

export function diag(kind, obj) {
  try { ensureHome(); rotate(p('diag', 'm0.jsonl'), 2); fs.appendFileSync(p('diag', 'm0.jsonl'), JSON.stringify({ t: new Date().toISOString(), kind, ...obj }) + '\n', { mode: PRIVATE_FILE }); } catch {}
}

// §5.9: what leaves this computer for anyone but Claude is listed: when, where, what for and how it went.
// Never what was sent.
export function outbound(destination, kind, outcome) {
  try { ensureHome(); fs.appendFileSync(p('outbound.jsonl'), JSON.stringify({ t: new Date().toISOString(), destination, kind, outcome }) + '\n', { mode: PRIVATE_FILE }); } catch {}
}

export function daemonInfo() { return readJSON(p('daemon.json'), null); }
export function alive(pid) { try { process.kill(pid, 0); return true; } catch { return false; } }
export function viewerUrl(port, sessionId) { return `http://${HOST}:${port}/` + (sessionId ? `s/${encodeURIComponent(sessionId)}` : ''); }
/** A project's own id, for where there is no chat to name: a terminal, or a project no chat has started in yet. */
export const projectId = wsPath => 'ws-' + crypto.createHash('sha1').update(wsPath).digest('hex').slice(0, 8);
export function wsConfig(ws) { const w = loadConfig().workspaces[ws] || {}; return { state: w.state || 'off', url: w.url || null, hold: w.hold === true, jev: w.jev === true, wake: w.wake !== false, checks: w.checks !== false, design: w.design || null, designAuto: w.designAuto === true, trails: w.trails === true, allow: w.allow || [], release: w.release || null, holdTimeoutMin: Math.min(HOLD_MAX_MIN, Number(w.holdTimeoutMin || HOLD_DEFAULT_MIN)) }; }
export function normWs(w) { return path.resolve(String(w || '.')).replace(/\/+$/, '') || '/'; }

// A workspace is a folder on a branch: the same folder on another branch is another piece of work, with its
// own history. The branch is read from git's own files, so asking costs nothing. A worktree keeps its HEAD
// elsewhere and says where. A folder that is not a repository, or has no branch checked out, has none.
const branchSeen = new Map();
// The git folder a folder's work is recorded in, or null outside a repository.
function gitDirOf(at) {
  let d = at;
  for (let i = 0; i < 8; i++) {
    const f = path.join(d, '.git');
    if (fs.existsSync(f)) return fs.statSync(f).isDirectory() ? f : path.resolve(d, fs.readFileSync(f, 'utf8').replace(/^gitdir:\s*/, '').trim());
    if (path.dirname(d) === d) break;
    d = path.dirname(d);
  }
  return null;
}
/** Which project a folder belongs to: its repository, so its worktrees count as one. Outside a repository, the folder. */
export function repoOf(dir) {
  const at = normWs(dir);
  try {
    const g = gitDirOf(at);
    if (!g) return at;
    const common = path.join(g, 'commondir');
    return fs.existsSync(common) ? path.resolve(g, fs.readFileSync(common, 'utf8').trim()) : g;
  } catch { return at; }
}
export function branchOf(dir) {
  const at = normWs(dir), kept = branchSeen.get(at);
  if (kept && Date.now() - kept.t < 2000) return kept.name;
  let name = '';
  try {
    const gitDir = gitDirOf(at);
    if (gitDir) {
      const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
      if (head.startsWith('ref: refs/heads/')) name = head.slice('ref: refs/heads/'.length);
    }
  } catch { /* not a repository we can read */ }
  branchSeen.set(at, { t: Date.now(), name });
  return name;
}
export const wsKey = (ws, branch) => (branch ? `${ws}#${branch}` : ws);
