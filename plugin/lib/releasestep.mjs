// A project's release step: a command you set with `/backstage release`, run once Ship has added your work to
// the project. It lives in Backstage's own config, never in the project's files, so a cloned repository cannot
// make Ship run anything. It runs on its own, apart from the daemon, because a release may restart the daemon.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { p, wsConfig, readJSON, writeJSON, alive, outbound, PRIVATE_DIR, PRIVATE_FILE } from './common.mjs';

const id = ws => crypto.createHash('sha1').update(ws).digest('hex').slice(0, 16);
const at = (ws, kind) => p('release', `${id(ws)}.${kind}`);

/** The command this project releases with, or null. */
export const releaseCommand = ws => wsConfig(ws).release;

/** Run it in the project. `env` says what was just added. */
export function startRelease(ws, root, env) {
  const cmd = releaseCommand(ws);
  if (!cmd) return null;
  fs.mkdirSync(p('release'), { recursive: true, mode: PRIVATE_DIR });
  fs.rmSync(at(ws, 'exit'), { force: true });
  const log = fs.openSync(at(ws, 'log'), 'w', PRIVATE_FILE);
  // The outer shell outlives the daemon and leaves the result behind for whichever daemon asks next.
  const child = spawn('sh', ['-c', 'sh -c "$1"; echo $? > "$2"', 'release-step', cmd, at(ws, 'exit')], { cwd: root, env: { ...process.env, ...env }, detached: true, stdio: ['ignore', log, log] });
  child.on('error', () => {});
  child.unref();
  fs.closeSync(log);
  writeJSON(at(ws, 'json'), { pid: child.pid, t: Date.now() });
  // It is your command, and it may send things off this computer: the Privacy box says it ran.
  outbound('your release step', 'release step', 'done');
  return releaseState(ws);
}

/** How the last one went: running, done or failed. Null when there has been none. */
export function releaseState(ws) {
  const run = readJSON(at(ws, 'json'), null);
  if (!run) return null;
  let code = null; try { code = Number(fs.readFileSync(at(ws, 'exit'), 'utf8').trim()); } catch { /* not finished */ }
  const state = code === 0 ? 'done' : code !== null || !run.pid || !alive(run.pid) ? 'failed' : 'running';
  return { state, t: run.t, log: path.resolve(at(ws, 'log')) };
}
