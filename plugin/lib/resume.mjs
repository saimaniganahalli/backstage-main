// A chat that has gone quiet. Conductor ends a chat's Claude Code process when the chat has been quiet for
// a while, and a comment cannot wake a process that is not there. So Backstage runs that chat itself, in the
// background: the same chat (Claude Code's own "resume"), in the same folder, allowed to do exactly what it
// was allowed to do before and nothing more.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { shotsDir } from './snap.mjs';

// What the chat is told. The comment itself arrives beside it through the note hook, carrying its code.
export const WOKEN = 'Backstage: a comment from the user is waiting for you. It arrives with this message, as a Backstage note. Do what it asks, then say in one line what changed.';
// The ways of working in which Claude Code never stops to ask, so a run with nobody at the keyboard can finish.
const UNATTENDED = new Set(['bypassPermissions', 'acceptEdits', 'dontAsk', 'auto']);
const MODEL = /^claude-[a-z0-9.-]{3,40}$/;

// How the chat last ran, from its own transcript: for a chat Backstage last saw before it kept this itself.
const read = new Map(); // transcript -> what it said at a given size, so the screen's polling does not re-read it
export function lastRun(transcriptPath) {
  const out = { mode: null, model: null, version: null };
  let fd; try { fd = fs.openSync(transcriptPath, 'r'); } catch { return out; }
  try {
    const size = fs.fstatSync(fd).size, known = read.get(transcriptPath);
    if (known?.size === size) return known.out;
    read.set(transcriptPath, { size, out });
    const from = Math.max(0, size - 4 * 1024 * 1024), b = Buffer.alloc(size - from);
    fs.readSync(fd, b, 0, b.length, from);
    for (const line of b.toString('utf8').split('\n').slice(from ? 1 : 0)) {
      let j; try { j = JSON.parse(line); } catch { continue; }
      if (typeof j.permissionMode === 'string') out.mode = j.permissionMode;
      if (/^\d+\.\d+\.\d+$/.test(j.version || '')) out.version = j.version;
      if (j.type === 'assistant' && MODEL.test(j.message?.model || '')) out.model = j.message.model;
    }
  } catch { /* an unreadable transcript says nothing */ } finally { fs.closeSync(fd); }
  return out;
}

// Claude Code itself. First the copy that wrote this chat, when Conductor keeps it by version; then, for a chat
// that lives in Conductor, the copy Conductor runs now; then your own. Never a path a hook handed over: only
// places Claude Code is installed.
const CONDUCTOR = path.join(os.homedir(), 'Library/Application Support/com.conductor.app');
const claude = (inConductor, version) => [
  process.env.BACKSTAGE_CLAUDE,
  version && path.join(CONDUCTOR, 'agent-binaries/claude', version, 'claude'),
  inConductor && path.join(CONDUCTOR, 'bin/claude'),
  ...String(process.env.PATH || '').split(':').filter(Boolean).map(d => path.join(d, 'claude')),
  path.join(os.homedir(), '.claude/local/claude'),
].find(f => { try { return !!f && fs.statSync(f).isFile(); } catch { return false; } });

export function createResume({ diag, changed, enabled, ended }) {
  const running = new Map(); // sid -> { at, child, stopped }
  const failed = new Map();  // sid -> why the last try did not work

  // Whether Backstage may run this chat, and if not, why, in words for the screen.
  function can(s) {
    if (!enabled(s.ws)) return { ok: false, why: 'Running quiet chats is switched off for this project (/backstage wake on).' };
    const last = lastRun(s.transcriptPath || '');
    const mode = s.mode || last.mode, model = MODEL.test(s.model || '') ? s.model : last.model;
    if (!mode) return { ok: false, why: null };
    if (!UNATTENDED.has(mode)) return { ok: false, why: 'This chat asks you before it changes things, so Backstage will not run it with nobody there to answer.' };
    const bin = claude(!!s.home, last.version);
    if (!bin) return { ok: false, why: 'Backstage could not find Claude Code on this computer.' };
    return { ok: true, bin, mode, model };
  }

  function start(s) {
    if (running.has(s.sid)) return { ok: true };
    const how = can(s);
    if (!how.ok) return how;
    // The run must not think it is inside whichever chat happened to start Backstage.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|CONDUCTOR_)/.test(k)));
    // The pictures on your notes are kept outside the project, and Claude Code will not read there unasked. This
    // run is given this chat's picture folder and nothing else; its permission mode stays the chat's (§5.5).
    const shots = shotsDir(s.sid);
    try { fs.mkdirSync(shots, { recursive: true, mode: 0o700 }); } catch { /* without it, pictures cannot be opened */ }
    const args = ['--resume', s.sid, '-p', WOKEN, '--permission-mode', how.mode, ...(how.model ? ['--model', how.model] : []), '--add-dir', shots, '--output-format', 'json'];
    let c;
    try { c = spawn(how.bin, args, { cwd: s.ws, env, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { failed.set(s.sid, String(e.message || e).slice(0, 160)); return { ok: false, why: failed.get(s.sid) }; }
    const run = { at: Date.now(), child: c, stopped: false };
    running.set(s.sid, run); failed.delete(s.sid);
    diag('resume', { sid: s.sid, mode: how.mode, model: how.model || null });
    let out = '', err = '';
    c.stdout.on('data', d => { if (out.length < 200000) out += d; });
    c.stderr.on('data', d => { if (err.length < 4000) err += d; });
    const over = (code, why) => {
      if (!running.delete(s.sid)) return;
      let said = null; try { said = JSON.parse(out); } catch { /* not every ending is tidy */ }
      // Stopped by you is not a failure.
      const bad = !run.stopped && (code !== 0 || said?.is_error);
      if (bad) failed.set(s.sid, String(why || said?.result || err.trim().split('\n').pop() || `Claude Code stopped (${code}).`).replace(/\s+/g, ' ').slice(0, 160));
      diag('resume_over', { sid: s.sid, code, stopped: run.stopped, failed: bad ? failed.get(s.sid) : null });
      ended(s.sid, run.stopped, bad);
      changed(s);
    };
    c.on('error', e => over(-1, e.message));
    c.on('close', code => over(code));
    c.unref();
    changed(s);
    return { ok: true };
  }

  const state = s => { const how = can(s); return { can: how.ok, why: how.ok ? null : how.why, running: running.has(s.sid), failed: failed.get(s.sid) || null }; };
  /** When Backstage's own run of this chat began, or 0 when there is none. */
  const since = sid => running.get(sid)?.at || 0;
  // You asked for it to stop.
  function stop(sid) {
    const run = running.get(sid);
    if (!run) return false;
    run.stopped = true;
    try { run.child.kill('SIGTERM'); } catch { /* already gone */ }
    setTimeout(() => { if (running.get(sid) === run) { try { run.child.kill('SIGKILL'); } catch { /* gone */ } } }, 4000).unref();
    return true;
  }
  /** Say why a run did not do its job, so the screen can. */
  const fail = (sid, why) => { failed.set(sid, why); };
  return { start, state, since, stop, fail };
}
