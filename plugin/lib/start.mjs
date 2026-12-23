// Start your app when it is not running: the project's own dev command, run in the project's folder, the way
// you would type it. Only on a press from the screen, never on Backstage's own initiative.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { p, alive } from './common.mjs';

// The scripts a project starts its app with, most likely first, and the lock file each package manager leaves.
const SCRIPTS = ['dev', 'start', 'serve'];
const MANAGERS = [['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lockb', 'bun'], ['bun.lock', 'bun']];
const WAIT = Number(process.env.BACKSTAGE_START_WAIT) || 20000;

/** How this project starts its app, or null when Backstage cannot tell. Every word of it is one of the fixed
 *  names above: nothing is taken from the screen, and the script's own text is never read out or run by us. */
export function startHow(wsPath) {
  let scripts;
  try { scripts = JSON.parse(fs.readFileSync(path.join(wsPath, 'package.json'), 'utf8')).scripts; } catch { return null; }
  const script = SCRIPTS.find(s => typeof scripts?.[s] === 'string' && scripts[s].trim());
  if (!script) return null;
  const bin = MANAGERS.find(([lock]) => fs.existsSync(path.join(wsPath, lock)))?.[1] || 'npm';
  return { bin, args: ['run', script], says: `${bin} run ${script}` };
}

// The screen asks often whether this project can be started; the answer changes rarely.
const said = new Map();
export function startSays(wsPath) {
  const was = said.get(wsPath);
  if (was && Date.now() - was.at < 5000) return was.says;
  const says = startHow(wsPath)?.says || null;
  said.set(wsPath, { says, at: Date.now() });
  return says;
}

const started = new Map();
function launch(wsPath, how, port) {
  const dir = p('started');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  // What the app prints is kept, one file a project, so a start that fails can be looked into.
  const log = fs.openSync(path.join(dir, crypto.createHash('sha1').update(wsPath).digest('hex').slice(0, 12) + '.log'), 'w', 0o600);
  // The app gets what a terminal in this folder would have, without Backstage's own settings.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('BACKSTAGE_')));
  env.PATH = [env.PATH, path.dirname(process.execPath)].filter(Boolean).join(path.delimiter);
  if (port) env.PORT = String(port);
  const run = { pid: null, at: Date.now(), ended: null };
  try {
    // Its own process group, so it outlives a restart of Backstage: an update must not stop your app.
    const c = spawn(how.bin, how.args, { cwd: wsPath, env, detached: true, stdio: ['ignore', log, log], shell: process.platform === 'win32' });
    run.pid = c.pid;
    c.on('error', e => { run.ended = e.code === 'ENOENT' ? 'missing' : 'failed'; });
    c.on('exit', () => { run.ended = run.ended || 'stopped'; });
    c.unref();
  } catch { run.ended = 'failed'; }
  fs.closeSync(log);
  return run;
}

/** Start this project's app and wait for it to answer.
 *  `seen` looks for the app the way Connect does and gives its address; `elsewhere` gives the address of a
 *  server of this project's that answers somewhere other than the address you saved. */
export async function startApp(wsPath, { port, seen, elsewhere }) {
  const host = u => new URL(u).host;
  let url = await seen();
  if (url) return { ok: true, up: true, already: true, host: host(url) };
  const how = startHow(wsPath);
  if (!how) return { ok: false, code: 400, error: 'Backstage cannot tell how to start this app. Start it yourself, then press Connect.' };
  let run = started.get(wsPath);
  // A second press while the first start is still coming up waits for that one.
  if (!run || run.ended || !alive(run.pid)) { run = launch(wsPath, how, port); started.set(wsPath, run); }
  for (const until = Date.now() + WAIT; Date.now() < until && !run.ended;) {
    await new Promise(r => setTimeout(r, 500));
    if ((url = await seen())) return { ok: true, up: true, host: host(url), says: how.says };
  }
  if (run.ended === 'missing') return { ok: false, code: 500, error: `Backstage could not find ${how.bin} on this computer. Start your app yourself, then press Connect.` };
  if (run.ended) return { ok: false, code: 500, error: `Your app stopped as soon as it started. Run ${how.says} yourself to see why.` };
  const other = await elsewhere();
  return { ok: true, up: false, says: how.says, at: other ? host(other) : null };
}
