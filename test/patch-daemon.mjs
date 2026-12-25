// An older Backstage never replaces a newer one, a held edit outlives a restart, and Undo never writes over what
// you changed by hand. No model: real daemons and hooks in a sandbox.
//   node test/patch-daemon.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-daemon-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair-url'), PORT = 47994;
fs.mkdirSync(home); fs.mkdirSync(ws);
execFileSync('git', ['init', '-q'], { cwd: ws });
const config = minutes => fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: true, checks: false, wake: false, holdTimeoutMin: minutes } } }));
config(5); fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT; delete env.BACKSTAGE_PREVIEW;

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { try { const v = await fn(); if (v) return v; } catch {} await sleep(100); } return null; };
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
const health = async (port = PORT) => (await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(800) })).json();
const running = () => json(path.join(home, 'daemon.json'));
const stop = async () => { const { pid } = running(); process.kill(pid); await until(() => !alive(pid)); };
const start = async (dir = plugin) => { spawn(process.execPath, [path.join(dir, 'lib/daemon.mjs')], { env, stdio: 'ignore', detached: true }).unref(); await until(() => health()); };

const hook = (mode, payload) => new Promise(res => {
  const h = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let out = '';
  h.stdout.on('data', d => out += d); h.on('close', () => res(out));
  h.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const feed = async () => (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=one&pin=1`)).json();
let key = '';
const post = async (at, body) => { const r = await fetch(`http://127.0.0.1:${PORT}${at}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...(key ? { 'x-backstage-key': key } : {}) }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => null) }; };
const pair = async () => { fs.rmSync(pairFile, { force: true }); await post('/pair', { sid: 'one' }); key = (await (await fetch(fs.readFileSync(pairFile, 'utf8'))).text()).match(/"([0-9a-f]{64})"/)?.[1]; };

const kept = id => path.join(home, 'holds', id + '.json');
const file = name => path.join(ws, name);
const read = name => { try { return fs.readFileSync(file(name), 'utf8'); } catch { return null; } };
// One held edit: the file as it was, Claude's change, then a hook that waits for your answer.
const hold = async (id, name, before, after) => {
  if (before === null) fs.rmSync(file(name), { force: true }); else fs.writeFileSync(file(name), before);
  const input = { tool_name: 'Write', tool_use_id: id, tool_input: { file_path: file(name), content: after } };
  await hook('pre', input);
  fs.writeFileSync(file(name), after);
  let done = false;
  const said = hook('post', input).then(o => { done = true; return o; });
  const up = await until(async () => (await feed()).held?.includes(id), 20000);
  return { said, up: !!up, done: () => done };
};
const rowOf = async id => (await feed()).changes.find(c => c.toolUseId === id);

try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Change the pages' });
  await pair();

  console.log('== a held edit outlives a restart');
  let h = await hold('t-keep', 'a.html', '<h1>Old</h1>', '<h1>New</h1>');
  check(h.up, 'the edit is held');
  const mode = f => (fs.statSync(f).mode & 0o777).toString(8);
  check(fs.existsSync(kept('t-keep')) && mode(kept('t-keep')) === '600' && mode(path.join(home, 'holds')) === '700', 'it is written down, for you alone');
  await stop(); await sleep(1500);
  check(!h.done(), 'the agent keeps waiting while Backstage is away');
  await start();
  check(!!await until(async () => (await feed()).held?.includes('t-keep')), 'after a restart it is still held');
  check((await rowOf('t-keep'))?.state === 'held', 'and its row still says so');
  await post('/hold/t-keep', { decision: 'approve' });
  check(/The user approved this edit/.test(await h.said) && read('a.html') === '<h1>New</h1>', 'keeping it from the screen reaches the agent');
  check(!fs.existsSync(kept('t-keep')), 'and the note of it is removed');

  h = await hold('t-undo', 'a.html', '<h1>Old</h1>', '<h1>New</h1>');
  await stop(); await start();
  await until(async () => (await feed()).held?.includes('t-undo'));
  const undone = await post('/hold/t-undo', { decision: 'reject' });
  check(undone.j?.state === 'rejected' && read('a.html') === '<h1>Old</h1>' && (await rowOf('t-undo'))?.revertVerified === true, 'undoing it after a restart puts the file back, and checks it', JSON.stringify(undone.j));
  check(/NOT in the file/.test(await h.said) && !fs.existsSync(kept('t-undo')), 'the agent is told, and nothing is left behind');

  console.log('\n== the time runs out while Backstage is away');
  config(0.1);
  h = await hold('t-late', 'b.html', 'before', 'after');
  await stop(); await sleep(8000); await start();
  check(!!await until(() => read('b.html') === 'before'), 'at start the file is put back', read('b.html'));
  check((await rowOf('t-late'))?.revertVerified === true && !fs.existsSync(kept('t-late')), 'and that is checked');
  check(/within 0\.1 minutes/.test(await h.said), 'the agent is told nobody answered');

  console.log('\n== Undo never writes over your own change');
  config(5);
  h = await hold('t-mine', 'c.html', 'one', 'two');
  fs.writeFileSync(file('c.html'), 'two, and my own line');
  const clash = await post('/hold/t-mine', { decision: 'reject' });
  check(clash.j?.state === 'conflict' && read('c.html') === 'two, and my own line', 'the file keeps your change', `${clash.j?.state}: ${read('c.html')}`);
  check((await rowOf('t-mine'))?.note === 'The file changed while this edit was held, so Undo was not applied.', 'the screen says why');
  check(/rejected in Backstage, but the file changed while it was held, so it was not reverted\. Read the file and ask before changing it\./.test(await h.said), 'and the agent is told to read it and ask');

  h = await hold('t-gone', 'd.html', 'one', 'two');
  await stop(); fs.writeFileSync(file('d.html'), 'changed while you were away'); await start();
  await until(async () => (await feed()).held?.includes('t-gone'));
  check((await post('/hold/t-gone', { decision: 'reject' })).j?.state === 'conflict' && read('d.html') === 'changed while you were away', 'the same holds after a restart');
  await h.said;

  config(0.1);
  h = await hold('t-new', 'new.html', null, 'made by Claude');
  fs.writeFileSync(file('new.html'), 'made by Claude, finished by me');
  check(!!await until(async () => (await rowOf('t-new'))?.state === 'conflict', 20000) && read('new.html') === 'made by Claude, finished by me', 'a new file you edited is not deleted when time runs out');
  check(/did not answer|Nobody approved/.test(await h.said), 'and the agent is told why it stayed');

  console.log('\n== only safe names are written');
  config(5);
  h = await hold('../escape', 'e.html', 'one', 'two');
  check(h.up && !fs.existsSync(path.join(home, 'escape.json')) && fs.readdirSync(path.join(home, 'holds')).length === 0, 'an id that is not a file name is held but never written');
  await post('/hold/' + encodeURIComponent('../escape'), { decision: 'approve' }); await h.said;

  console.log('\n== erasing a chat takes its held edits');
  h = await hold('t-erase', 'f.html', 'one', 'two');
  await post('/erase', { scope: 'chat', sid: 'one' });
  check(!fs.existsSync(kept('t-erase')), 'the copy of the file is gone too');
  await h.said;

  console.log('\n== an older Backstage never replaces a newer one');
  const copy = (name, version) => {
    const to = path.join(root, name);
    fs.cpSync(plugin, to, { recursive: true, filter: f => path.basename(f) !== 'node_modules' });
    fs.symlinkSync(path.join(plugin, 'node_modules'), path.join(to, 'node_modules'));
    const common = path.join(to, 'lib/common.mjs');
    fs.writeFileSync(common, fs.readFileSync(common, 'utf8').replace(/export const VERSION = '[^']+'/, `export const VERSION = '${version}'`));
    return to;
  };
  const older = copy('older', '0.0.1-m0.1'), newer = copy('newer', '0.0.999-m0.1');
  const ensure = dir => execFileSync(process.execPath, ['--input-type=module', '-e', `await (await import(${JSON.stringify(path.join(dir, 'lib/cli.mjs'))})).ensureDaemon(); process.exit(0);`], { env, cwd: ws });
  const first = running().pid;
  ensure(older);
  check(running().pid === first && alive(first), 'an older copy leaves the running one alone');
  ensure(newer);
  // The one replaced was started by this test, so it is only gone once this test has had a turn to collect it.
  await until(() => !alive(first), 3000);
  const second = running();
  check(second.pid !== first && second.version === '0.0.999-m0.1' && !alive(first), 'a newer copy replaces it', JSON.stringify(second));
  ensure(plugin);
  check(running().pid === second.pid && alive(second.pid), 'and this one then leaves the newer one alone');
  check(/"daemon_newer"/.test(fs.readFileSync(path.join(home, 'diag/m0.jsonl'), 'utf8')), 'saying so in the record');
  spawn(process.execPath, [path.join(older, 'lib/daemon.mjs')], { env, stdio: 'ignore', detached: true }).unref();
  await sleep(2500);
  check(alive(second.pid) && running().pid === second.pid, 'an older one started by hand steps aside');
  const { compareVersions } = await import(path.join(plugin, 'lib/common.mjs'));
  check(compareVersions('0.0.70-m0.1', '0.0.69-m0.65') === 1 && compareVersions('0.0.69-m0.9', '0.0.69-m0.65') === -1 && compareVersions('old', '0.0.1-m0.1') === -1 && compareVersions('0.0.5-m0.4', '0.0.5-m0.4') === 0, 'versions are read as numbers, not as words');
} catch (e) { check(false, 'the run finished', String(e?.stack || e)); }
finally {
  try { process.kill(running().pid); } catch {}
  await sleep(300);
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
