// /backstage [stop|pause|resume|status|diag|usage|hold on|hold off|hold-timeout N|jev on|jev off|checks on|checks off|design LINK|design off|url URL]. Also used by hooks to start the daemon.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createUsage, usageLines } from './usage.mjs';
import { p, readJSON, writeJSON, ensureHome, loadConfig, saveConfig, daemonInfo, alive, viewerUrl, projectId, DEFAULT_PORT, diag, VERSION, compareVersions, HOLD_DEFAULT_MIN, HOLD_MAX_MIN, normWs, wsConfig, rotate } from './common.mjs';
import { leftInProject } from './retain.mjs';
import { releaseState } from './releasestep.mjs';
import { launchBrowser, installBrowser } from './browser.mjs';
import { docsOf, designLink, designAddress } from './gate.mjs';
import { jevKey } from './jev.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

async function ping(port) {
  try { const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(800) }); if (!r.ok) return false; const j = await r.json(); return j.version || 'old'; } catch { return false; }
}

export async function ensureDaemon() {
  ensureHome();
  let d = daemonInfo();
  if (d && alive(d.pid)) {
    const v = await ping(d.port);
    if (v === VERSION) return d;
    // An older cached copy of the plugin leaves a newer daemon alone, or the two would replace each other for ever.
    if (v && compareVersions(v, VERSION) > 0) { diag('daemon_newer', { running: v, mine: VERSION }); return d; }
    if (v) { // an older daemon from the previous plugin version is still running: replace it
      try { process.kill(d.pid, 'SIGTERM'); } catch {}
      for (let i = 0; i < 30 && alive(d.pid); i++) await new Promise(r => setTimeout(r, 100));
      diag('daemon_replaced', { oldVersion: v, newVersion: VERSION });
    }
  }
  rotate(p('diag', 'daemon.log'), 1);
  const out = fs.openSync(p('diag', 'daemon.log'), 'a', 0o600);
  const child = spawn(process.execPath, [path.join(here, 'daemon.mjs')], { detached: true, stdio: ['ignore', out, out], env: process.env, cwd: p() });
  child.unref();
  for (let i = 0; i < 50; i++) {
    await new Promise(r => setTimeout(r, 100));
    d = daemonInfo();
    // When two hooks start at once, only one daemon survives, so accept whichever is serving.
    if (d && alive(d.pid) && (await ping(d.port)) === VERSION) return d;
  }
  return { pid: child.pid, port: DEFAULT_PORT, starting: true };
}

// A plugin's command is always spelled with the plugin's name in front: /aloi-backstage:backstage. This puts a
// plain /backstage beside it, as a personal skill that runs the same thing from wherever this plugin lives.
// It is written when missing, and kept up to date when it is ours. A skill of that name that somebody else
// wrote is left alone.
const OURS = '<!-- Written by the Backstage plugin so that /backstage works. Changes here are replaced. -->';
export function shortcut(skills = process.env.BACKSTAGE_SKILLS_DIR || path.join(os.homedir(), '.claude', 'skills')) {
  const root = path.resolve(here, '..'), file = path.join(skills, 'backstage', 'SKILL.md');
  let source; try { source = fs.readFileSync(path.join(root, 'skills', 'backstage', 'SKILL.md'), 'utf8'); } catch { return false; }
  const text = source.replaceAll('${CLAUDE_PLUGIN_ROOT}', root).trimEnd() + '\n\n' + OURS + '\n';
  let had = null; try { had = fs.readFileSync(file, 'utf8'); } catch {}
  if (had === text) return true;
  if (had !== null && !had.includes(OURS)) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return true;
}

// `backstage` typed in a terminal: a small script on the PATH that runs this plugin, so setting up needs no
// chat. It goes in the first of these folders that is on the PATH and can be written to. A file of that name
// that somebody else wrote is left alone. A sandbox (BACKSTAGE_HOME) writes none unless it names a folder.
const MADE = '# Written by the Backstage plugin so that `backstage` works in a terminal. Changes here are replaced.';
function binDirs() {
  if (process.env.BACKSTAGE_BIN_DIR) return [process.env.BACKSTAGE_BIN_DIR];
  if (process.env.BACKSTAGE_HOME) return [];
  const on = (process.env.PATH || '').split(':');
  return ['/opt/homebrew/bin', '/usr/local/bin', path.join(os.homedir(), '.local', 'bin')].filter(d => on.includes(d));
}
export function command(dirs = binDirs()) {
  const script = path.resolve(here, '..', 'scripts', 'backstage').replaceAll("'", "'\\''");
  const text = `#!/bin/sh\n${MADE}\nexec sh '${script}' terminal "$@"\n`;
  for (const dir of dirs) {
    const file = path.join(dir, 'backstage');
    let had = null; try { had = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') return null; }
    if (had === text) return file;
    if (had !== null && !had.includes(MADE)) return null;
    try { fs.writeFileSync(file, text, { mode: 0o755 }); return file; } catch {}
  }
  return null;
}

function openPage(url) {
  if (process.env.BACKSTAGE_PAIR_FILE) return fs.writeFileSync(process.env.BACKSTAGE_PAIR_FILE, url, { mode: 0o600 });
  spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

const COMMANDS = ['start', 'resume', 'pair', 'status', 'pause', 'stop', 'url', 'allow', 'release', 'hold', 'hold-timeout', 'jev', 'browser', 'trails', 'design', 'checks', 'wake', 'diag', 'usage', 'hooks'];
const HELP = `Run this in the folder where you start claude.
  backstage          turn Backstage on here and open its screen, paired the first time
  backstage pair     pair another browser
  backstage status   check the setup
  backstage release  run a script after Ship adds your work (release off to stop)
  backstage pause    stop capturing here for now (stop turns it off)`;

// The skill passes --project and --session from Claude Code's string substitutions.
// Fall back to env (hooks) and the current directory.
let argProject = null, argSession = null;
function workspace() { return normWs(argProject || process.env.CLAUDE_PROJECT_DIR || process.cwd()); }

async function main() {
  const args = process.argv.slice(2);
  // Run as the command in a chat: see that the short name is there too. Never in a test's sandbox, unless
  // the test says where to put it.
  if (args[0] === 'skill' && (process.env.BACKSTAGE_SKILLS_DIR || !process.env.BACKSTAGE_HOME)) { try { shortcut(); } catch {} }
  let made = null;
  if (args[0] === 'skill') { args.shift(); try { made = command(); } catch {} }
  const terminal = args[0] === 'terminal';
  if (terminal) {
    args.shift();
    // The same words serve both places: in a terminal the command has no slash.
    const log = console.log;
    console.log = (t = '') => log(String(t).replace(/(^|\s)\/backstage\b/g, '$1backstage'));
  }
  for (let i = 0; i < args.length; ) {
    if (args[i] === '--project') { argProject = args[i + 1] || null; args.splice(i, 2); }
    else if (args[i] === '--session') { argSession = args[i + 1] || null; args.splice(i, 2); }
    else i++;
  }
  const cmd = (args[0] || 'start').toLowerCase();
  // A mistyped word must not turn capture on.
  if (terminal && !COMMANDS.includes(cmd)) { console.log(HELP); return; }
  const ws = workspace();
  const c = loadConfig();
  const w = c.workspaces[ws] || (c.workspaces[ws] = { state: 'off' });
  const session = argSession || process.env.CLAUDE_SESSION_ID || null;
  // What a link opens on: this chat, else this project. The bare address follows whichever project was busy last.
  const here = () => session || (w.state === 'off' ? null : projectId(ws));

  if (cmd === 'stop') {
    w.state = 'off'; saveConfig(c); diag('command', { cmd, ws });
    console.log(`Backstage stopped for ${ws}. Nothing more is captured here until you run /backstage again. Frames already captured stay in ${p('sessions')}.`);
    return;
  }
  if (cmd === 'pause') {
    w.state = 'paused'; saveConfig(c); diag('command', { cmd, ws });
    const d = daemonInfo();
    console.log(`Backstage paused for ${ws}. Run /backstage resume to carry on.` + (d && alive(d.pid) ? ` The viewer is still at ${viewerUrl(d.port, here())}` : ''));
    return;
  }
  if (cmd === 'url') {
    const u = args[1];
    if (!u || !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|[\w-]+\.localhost)(:\d+)?(\/|$)/.test(u)) { console.log('Usage: /backstage url http://localhost:PORT/  (local addresses only)'); return; }
    w.url = u; saveConfig(c); diag('command', { cmd, ws, url: u });
    console.log(`Backstage will screenshot ${u} for ${ws}.`);
    return;
  }
  if (cmd === 'allow') {
    const h = (args[1] || '').toLowerCase();
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)) { console.log(`Allowed outside hosts for ${ws}: ${(w.allow || []).join(', ') || 'none'}. Use /backstage allow fonts.gstatic.com to add one.`); return; }
    w.allow = [...new Set([...(w.allow || []), h])]; saveConfig(c); diag('command', { cmd, ws, host: h });
    console.log(`The screenshot browser may now load from ${h} for ${ws}.`);
    return;
  }
  if (cmd === 'release') {
    const step = args.slice(1).join(' ').trim();
    if (!step) {
      const last = releaseState(ws);
      console.log(w.release ? `After Ship adds your work, ${ws} runs: ${w.release}` : 'No release step. Use /backstage release <script> to run one after Ship adds your work.');
      if (last) console.log(`The last run ${last.state === 'running' ? 'is still going' : last.state === 'done' ? 'finished' : 'failed'}. Its log: ${last.log}`);
      return;
    }
    if (step === 'off') delete w.release; else w.release = step;
    saveConfig(c); diag('command', { cmd, ws, on: !!w.release });
    console.log(w.release ? `From now on, adding to the project in Ship also runs: ${w.release}` : `Ship no longer runs a release step for ${ws}.`);
    return;
  }
  if (cmd === 'hold') {
    const v = (args[1] || '').toLowerCase();
    if (v !== 'on' && v !== 'off') { console.log(`Hold is ${w.hold === true ? 'on' : 'off'} for ${ws}. Use /backstage hold on or /backstage hold off.`); return; }
    w.hold = v === 'on'; saveConfig(c); diag('command', { cmd, ws, hold: w.hold });
    console.log(w.hold ? `Hold is on: each Edit or Write by Claude waits for your OK in the viewer (timeout ${w.holdTimeoutMin || HOLD_DEFAULT_MIN} min, then it is reverted).` : 'Hold is off: edits are recorded with before and after, but not held.');
    return;
  }
  if (cmd === 'jev') {
    const v = (args[1] || '').toLowerCase();
    const word = `A request that may be hard to undo (a release, a merge, a push, a delete) waits for your go before it reaches Claude. Only the words of each request are sent to TypeSafe's Jev model, 500 characters at most: no files, pictures or page text.`;
    const key = jevKey() ? 'A key is set.' : `No key is set: put it in ${p('jev.key')}, or in TYPESAFE_API_KEY. Until then, plain local rules decide.`;
    if (v !== 'on' && v !== 'off') { console.log(`Jev is ${w.jev === true ? 'on' : 'off'} for ${ws}. ${key} Use /backstage jev on or /backstage jev off.`); return; }
    w.jev = v === 'on'; saveConfig(c); diag('command', { cmd, ws, jev: w.jev });
    console.log(w.jev ? `Jev is on. ${word} ${key}` : 'Jev is off. Nothing is sent to TypeSafe, and no request is held back for being hard to undo.');
    return;
  }
  if (cmd === 'hold-timeout') {
    const n = Number(args[1]);
    if (!(n > 0)) { console.log(`Hold timeout is ${w.holdTimeoutMin || HOLD_DEFAULT_MIN} min. Use /backstage hold-timeout N (minutes, up to ${HOLD_MAX_MIN}).`); return; }
    w.holdTimeoutMin = Math.min(HOLD_MAX_MIN, n); saveConfig(c); diag('command', { cmd, ws, holdTimeoutMin: w.holdTimeoutMin });
    console.log(`Hold timeout set to ${w.holdTimeoutMin} min. An edit nobody approves by then is reverted, and Claude is told.`);
    return;
  }
  if (cmd === 'browser') {
    const { openBrowser } = await import('../browser/launch.mjs');
    const r = openBrowser(here() || ''); diag('command', { cmd, ws, ok: r.ok });
    console.log(r.line);
    return;
  }
  if (cmd === 'pair') {
    if (w.state !== 'on' && !terminal) { console.log('Backstage is not on for this project. Type /backstage first.'); return; }
    const d = await ensureDaemon();
    const r = await api(d.port, '/pair', { sid: here() });
    console.log(r?.ok ? 'Opened Backstage in your browser. Notes can now be sent from that browser.' : 'The viewer did not answer. Type /backstage, then /backstage pair again.');
    return;
  }
  if (cmd === 'trails') {
    const v = (args[1] || '').toLowerCase();
    if (v !== 'on' && v !== 'off') { console.log(`Decision trails are ${w.trails === true ? 'on' : 'off'} for ${ws}. Use /backstage trails on or /backstage trails off.`); return; }
    w.trails = v === 'on'; saveConfig(c); diag('command', { cmd, ws, trails: w.trails });
    console.log(w.trails ? 'Decision trails are on: after each request that changes a screen, Claude summarises how the agent reached it (a few cents) and updates the agent patterns file in Backstage\'s folder.' : 'Decision trails are off: nothing is sent to Claude for them, and the patterns file is left as it is.');
    return;
  }
  if (cmd === 'design') {
    const now = designLink(w.design), link = designAddress(args[1]);
    if ((args[1] || '').toLowerCase() === 'off') { delete w.design; delete w.designAuto; saveConfig(c); diag('command', { cmd, ws, design: false }); console.log(`Claude is no longer pointed at a design system link for ${ws}.`); return; }
    if (!link) { console.log((args[1] ? 'That is not a link Backstage can use. It needs a plain web address that starts with https://, for a Figma file or a web page. ' : '') + (now ? `Claude reads your design system at ${now.href} before it changes the screen in ${ws}. /backstage design off stops that.` : 'Usage: /backstage design https://…  (a link to your design system: a Figma file or a web page)')); return; }
    w.design = link.href; delete w.designAuto; saveConfig(c); diag('command', { cmd, ws, design: true });
    console.log(`Claude will read your design system at ${link.href} before it changes the screen in ${ws}. Backstage does not open the link itself: Claude does, with its own web or Figma tools, so it has to be a page Claude can reach.${w.checks === false ? ' Checks are off for this project, so Claude is told the link but an edit is not sent back for it.' : ''}`);
    return;
  }
  if (cmd === 'checks') {
    const v = (args[1] || '').toLowerCase();
    if (v !== 'on' && v !== 'off') { console.log(`Checks are ${w.checks === false ? 'off' : 'on'} for ${ws}. Use /backstage checks on or /backstage checks off.`); return; }
    w.checks = v === 'on'; saveConfig(c); diag('command', { cmd, ws, checks: w.checks });
    console.log(w.checks ? "Checks are on: before Claude changes anything it reads this project's contracts, decision log and, for the screen's own files, design system. An edit made before that is sent back, and Claude is told what to read. A project that keeps none of these is left alone." : 'Checks are off: Claude is not sent to read anything first, and new colours are not flagged.');
    return;
  }
  if (cmd === 'wake') {
    const v = (args[1] || '').toLowerCase();
    if (v !== 'on' && v !== 'off') { console.log(`Running quiet chats is ${w.wake === false ? 'off' : 'on'} for ${ws}. Use /backstage wake on or /backstage wake off.`); return; }
    w.wake = v === 'on'; saveConfig(c); diag('command', { cmd, ws, wake: w.wake });
    console.log(w.wake ? 'On: when you give a note to a chat that has gone quiet, Backstage runs that chat itself in the background, with the permissions it already had.' : 'Off: a note for a chat that has gone quiet is kept until you message that chat yourself.');
    return;
  }
  if (cmd === 'diag') { console.log(await diagReport()); return; }
  // How much each part of Backstage is used on this computer: names and counts only.
  if (cmd === 'usage') {
    const d = daemonInfo();
    console.log(usageLines(createUsage({ p, readJSON, writeJSON }).report()) + `\n\nThe same, as a page: ${viewerUrl(d && alive(d.pid) ? d.port : DEFAULT_PORT)}usage`);
    return;
  }
  if (cmd === 'hooks') { console.log(await hooksReport(ws, session)); return; }
  if (cmd === 'status') {
    const d = daemonInfo(), up = d && alive(d.pid);
    const wc = wsConfig(ws);
    console.log(`Workspace ${ws}: ${w.state}. Hold: ${wc.hold ? 'on, reverts after ' + wc.holdTimeoutMin + ' min' : 'off'}. Daemon: ${up ? 'running at ' + viewerUrl(d.port, here()) : 'not running'}.`);
    if (w.state !== 'on') { console.log(`Backstage is ${w.state} for this project. Type /backstage to turn it on.`); return; }
    if (!up) { console.log('The viewer is not running. Type /backstage to start it.'); return; }
    const left = leftInProject(ws);
    if (left.length) console.log(`An earlier version left ${left.join(' and ')} in this project. Backstage no longer writes there; erasing this project in the viewer removes the .backstage folder.`);
    const r = await setupLines(ws, session, d.port, await browserLine());
    console.log(r.lines.join('\n') + '\n' + HOOKS_MARK);
    return;
  }
  // start, resume, or no argument: opt in, make sure the daemon runs, check the setup, show the link.
  const was = w.state;
  w.state = 'on'; saveConfig(c);
  const d = await ensureDaemon();
  diag('command', { cmd, ws, was });
  const r = await setupLines(ws, session, d.port, await browserLine());
  if (terminal) {
    // A browser is paired once. Pairing again on every run would push the older ones out.
    const known = readJSON(p('pair.json'), { keys: [] }).keys.length > 0;
    if (known) openPage(viewerUrl(d.port, here()));
    else await api(d.port, '/pair', { sid: here() });
    console.log([
      ...r.lines,
      `Backstage is open in your browser (${viewerUrl(d.port, here())}).${known ? ' If it asks you to pair, run /backstage pair.' : ''}`,
      'Now start claude in this folder.',
    ].join('\n'));
    return;
  }
  console.log([
    `Backstage is capturing, watch at ${viewerUrl(d.port, session)}`,
    ...(was === 'on' ? [] : ['Turned on for this project only. /backstage pause or stop halts it. /backstage hold on makes each edit wait for your OK.', ...(made ? ['In a terminal, `backstage` in a project folder does this without opening a chat.'] : [])]),
    ...(fs.existsSync(p('pair.json')) ? [] : ['To send notes from the viewer, type /backstage pair once.']),
    ...r.lines,
    HOOKS_MARK,
  ].join('\n'));
}

// ---------------- setup check ----------------
// The skill runs the hooks step when it sees this line, because only a real tool call can prove hooks fire.
const HOOKS_MARK = 'Checking hooks...';
const ok = t => `  \u2713 ${t}`, no = t => `  \u2717 ${t}`;
async function api(port, pathname, body, ms = 3000) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}${pathname}`, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-backstage': '1' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) });
    return await r.json();
  } catch { return null; }
}
async function browserLine() {
  try { await (await launchBrowser()).browser.close(); return { ok: true, line: ok('Screenshot browser works.') }; }
  catch (e) {
    diag('no_browser', { errors: e.errors || [String(e)] });
    return { ok: false, line: no(installBrowser()
      ? `No screenshot browser on this Mac yet, so it is downloading now (about 100 MB, once, shared by every project). Type /backstage again in a minute. Log: ${p('diag', 'browser-install.log')}`
      : 'No screenshot browser found, and Playwright is missing from the plugin. Reinstall Backstage.') };
  }
}
// The command that starts this project's dev server, if package.json names one.
function devCommand(ws) {
  try {
    const scripts = JSON.parse(fs.readFileSync(path.join(ws, 'package.json'), 'utf8')).scripts || {};
    const name = ['dev', 'start', 'serve'].find(k => scripts[k]);
    if (!name) return null;
    const has = f => fs.existsSync(path.join(ws, f));
    return `${has('pnpm-lock.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : has('bun.lock') || has('bun.lockb') ? 'bun' : 'npm'} run ${name}`;
  } catch { return null; }
}
const howWords = how => how === 'config.url' ? 'set with /backstage url' : String(how).startsWith('workspace server') ? 'running from this project' : String(how).startsWith('CONDUCTOR_PORT') ? "on Conductor's port" : 'guessed from a common port';
function serverLines(ws, r, browserOk) {
  const lines = []; let problems = 0;
  if (!r) return { lines: [no('The viewer did not answer. Type /backstage again.')], problems: 1 };
  if (!r.server) {
    const run = devCommand(ws);
    lines.push(no(`No dev server is running from this project. Start it${run ? ` (${run})` : ''}, then type /backstage again. If it runs somewhere else, type /backstage url http://localhost:PORT/`)); problems++;
  } else {
    lines.push(ok(`Dev server found at ${r.server.url} (${howWords(r.server.how)}).`));
    if (!browserOk) { /* the browser line already says why there is no screenshot */ }
    else if (r.frame && r.frame.overlay) lines.push(ok(`Test screenshot taken, but the page shows a build error: ${r.frame.overlay}`));
    else if (r.frame) lines.push(ok(`Test screenshot taken${r.frame.title ? ` of "${r.frame.title}"` : ''} (${r.frame.url}).`));
    else if (r.pending) lines.push(ok('The first screenshot is still loading. It will appear in the viewer.'));
    else { lines.push(no(r.problem || 'The test screenshot failed. Type /backstage again.')); problems++; }
  }
  return { lines, problems };
}
// Said only for a project that keeps something to read.
function readFirstLine(ws, wc) {
  const docs = docsOf(ws);
  if (!docs.length) return [];
  // A file is called by its name, a link by where it is.
  const called = d => (d.link ? `your design system at ${d.link}` : d.name);
  const always = docs.filter(d => d.area !== 'design').map(called), design = docs.filter(d => d.area === 'design').map(called);
  const reads = [always.length ? `${always.join(' and ')} before its first change` : '', design.length ? `${design.join(' and ')} before changing the screen's own files` : ''].filter(Boolean).join(', and ');
  return [wc.checks ? ok(`Claude reads ${reads}. /backstage checks off stops that.`) : `  - Checks are off, so Claude is not sent to read ${docs.map(called).join(', ')} first. /backstage checks on brings that back.`];
}
async function setupLines(ws, session, port, browser) {
  const wc = wsConfig(ws);
  const hold = wc.hold ? `Hold is on: Claude's edits wait for your OK (A to approve, R to reject; reverted after ${wc.holdTimeoutMin} min).` : 'Claude carries on as you watch. /backstage hold on makes each edit wait for your OK.';
  const r = await api(port, '/setup', { ws, session, quick: !browser.ok, env: { CONDUCTOR_PORT: process.env.CONDUCTOR_PORT ?? null } }, 20000);
  const sv = serverLines(ws, r, browser.ok);
  return { lines: [`Setup check for ${path.basename(ws)}:`, ok(`Capture is on for this project. ${hold}`), ...readFirstLine(ws, wc), browser.line, ...sv.lines], problems: sv.problems + (browser.ok ? 0 : 1) };
}
// Run by Claude as a tool call, so Claude Code fires its Bash hooks for this chat just before it.
async function hooksReport(ws, session) {
  const d = daemonInfo();
  if (wsConfig(ws).state !== 'on') return no('Backstage is not on for this project. Type /backstage.');
  if (!d || !alive(d.pid)) return no('The viewer is not running. Type /backstage.');
  let seen = false;
  for (let i = 0; i < 25 && !seen; i++) {
    const h = await api(d.port, `/api/hooks?s=${encodeURIComponent(session || '')}`);
    seen = !!h && !!h.at && h.now - h.at < 60000;
    if (!seen) await new Promise(r => setTimeout(r, 200));
  }
  diag('command', { cmd: 'hooks', ws, seen });
  const r = await api(d.port, '/setup', { ws, session, quick: true, env: {} }, 8000);
  let browserOk = true; try { await (await launchBrowser()).browser.close(); } catch { browserOk = false; }
  const problems = serverLines(ws, r, browserOk).problems + (browserOk ? 0 : 1) + (seen ? 0 : 1);
  const hold = wsConfig(ws).hold;
  return [
    seen ? ok("Backstage's hooks are running in this chat.") : no("Backstage's hooks are not running in this chat. Plugins load when a chat starts, so start a new chat in this project and type /backstage."),
    problems === 0
      ? `Ready. Ask Claude for a visible change. It shows in the viewer with before and after${hold ? ', and waits for your OK' : ''}.`
      : `Not ready yet: ${problems} thing${problems > 1 ? 's' : ''} to fix, marked \u2717 above.`,
  ].join('\n');
}

function tryConnect(host, port) {
  return new Promise(res => {
    const so = net.connect({ host, port, timeout: 800 });
    so.on('connect', () => { so.destroy(); res('open'); });
    so.on('timeout', () => { so.destroy(); res('timeout'); });
    so.on('error', e => res(e.code));
  });
}

// One-screen answer sheet for the M0 questions, from diag/m0.jsonl.
export async function diagReport() {
  let lines = [];
  const logs = ['m0.2.jsonl', 'm0.1.jsonl', 'm0.jsonl'].map(n => { try { return fs.readFileSync(p('diag', n), 'utf8'); } catch { return ''; } }).join('\n');
  lines = logs.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const k = kind => lines.filter(l => l.kind === kind);
  const fired = k('hook_fired');
  const post = fired.filter(l => l.event === 'PostToolUse' && /^(Edit|Write|MultiEdit)$/.test(l.tool || '')), ss = fired.filter(l => l.event === 'SessionStart');
  const other = fired.filter(l => l.event !== 'SessionStart' && !post.includes(l));
  const dec = k('decision'), holds = k('hold'), changes = k('change'), watch = k('watcher').at(-1);
  const cnt = st => dec.filter(x => x.state === st).length;
  const ports = [...new Set(fired.map(l => l.env?.CONDUCTOR_PORT).filter(Boolean))];
  const ws = [...new Set(fired.map(l => l.env?.CONDUCTOR_WORKSPACE_NAME).filter(Boolean))];
  const targets = k('target');
  const viaPort = targets.filter(t => String(t.how).startsWith('CONDUCTOR_PORT'));
  const th = k('thinking').at(-1);
  const frames = k('frame');
  const sizes = frames.map(f => f.bytes).sort((a, b) => a - b);
  const samp = k('sampling').map(x => x.inPageMs).sort((a, b) => a - b);
  const q = (a, f) => a.length ? a[Math.min(a.length - 1, Math.floor(f * a.length))] : null;
  const d = daemonInfo();
  let bind = 'daemon not running';
  if (d && alive(d.pid)) {
    const loop = await tryConnect('127.0.0.1', d.port);
    const others = Object.values(os.networkInterfaces()).flat().filter(a => a && !a.internal).map(a => a.address);
    const open = [];
    for (const a of [...others, '::1']) if ((await tryConnect(a, d.port)) === 'open') open.push(a);
    bind = loop === 'open' && open.length === 0 ? `PASS: 127.0.0.1:${d.port} accepts; refused on ${others.length + 1} other addresses` : `FAIL: open on ${open.join(', ') || 'none'}; loopback ${loop}`;
  }
  const yn = b => (b ? 'yes' : 'no');
  return [
    'Backstage M0.1 diagnostics (from ' + p('diag', 'm0.jsonl') + ')',
    `1. Hook fires: ${yn(fired.length)} (${post.length} Claude edits, ${other.length} other steps, ${ss.length} session starts). Last payload keys: ${(post.at(-1)?.payloadKeys || []).join(', ') || 'none yet'}`,
    `2. CONDUCTOR_PORT reaches the hook: ${yn(ports.length)}${ports.length ? ' (' + ports.join(', ') + ')' : ''}. Conductor workspace: ${ws.join(', ') || 'not seen'}. Dev server found via CONDUCTOR_PORT: ${viaPort.length}/${targets.length}${targets.at(-1) ? ', last: ' + targets.at(-1).how + ' ' + (targets.at(-1).url || '') : ''}`,
    `3. Thinking text: ${th ? (th.blocks === 0 ? 'no thinking blocks seen' : th.empty === th.blocks ? `hidden (${th.blocks} blocks, all empty)` : `present (${th.blocks - th.empty} of ${th.blocks} blocks have text)`) : 'no transcript read yet'}. Claude Code version: ${th?.claudeCodeVersion || 'unknown'}. Narration joined: ${k('join_ok').length}, missed: ${k('join_miss').length}`,
    `4. Frames: ${frames.length}${sizes.length ? `, ${(sizes[0] / 1024).toFixed(0)} to ${(sizes.at(-1) / 1024).toFixed(0)} KB` : ''}`,
    `5. Sampling: ${samp.length ? `p50 ${q(samp, 0.5)} ms, p95 ${q(samp, 0.95)} ms in page` : 'no samples yet'}`,
    `6. Bound to 127.0.0.1 only: ${bind}`,
    `7. Holds: ${holds.length} held; approved ${cnt('approved')}, rejected ${cnt('rejected')}, timed out ${cnt('timeout')}, abandoned ${cnt('abandoned')}; reverts checked byte for byte ${dec.filter(x => x.verified === true).length}, failed ${dec.filter(x => x.verified === false).length}`,
    `8. File watcher: ${watch ? 'running' : 'not started'}; changes recorded ${changes.length} (You ${changes.filter(c => c.source === 'You').length}, Claude via command ${changes.filter(c => c.source === 'Claude via command').length})${k('watcher_error').length ? ', errors: ' + String(k('watcher_error').at(-1).error).slice(0, 100) : ''}`,
    `Problems: ${[...k('no_browser').slice(-1).map(x => 'no browser (' + x.fix + ')'), ...k('no_node').slice(-1).map(() => 'hook could not find Node 20+'), ...k('no_target').slice(-1).map(() => 'no dev server found; use /backstage url http://localhost:PORT/'), ...k('capture_failed').slice(-1).map(x => 'capture failed: ' + String(x.error).slice(0, 120))].join('; ') || 'none'}`,
  ].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
