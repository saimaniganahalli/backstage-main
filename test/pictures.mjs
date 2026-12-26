// Pictures that can be believed (N4). A request released from the queue is photographed from its start, as one you
// type is, so its before and after is of its own work (backlog 18: found already true, kept so). The browser's own error page, shown when the
// app is down, is never a change, and never the "before" of one (backlog 20). Real hooks, a real browser.
//   node test/pictures.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-pictures-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47992, APP = 47993;
fs.mkdirSync(home); fs.mkdirSync(ws);
const config = extra => fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false, ...extra } } }));
config({});
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'index.html');
fs.writeFileSync(file, '<body style="margin:0;font-family:sans-serif"><h1 style="padding:60px">Pricing</h1></body>');
fs.writeFileSync(path.join(root, 'server.cjs'), `require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); r.end(require('fs').readFileSync('index.html')); }).listen(${APP}, '127.0.0.1');`);
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
let server = spawn(process.execPath, [path.join(root, 'server.cjs')], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => res(o));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const url = p => `http://127.0.0.1:${PORT}${p}`;
const post = async (p, body, headers = {}) => { const r = await fetch(url(p), { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...headers }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
const rows = () => { try { return JSON.parse(fs.readFileSync(path.join(home, 'sessions', 'one', 'rows.json'), 'utf8')).rows; } catch { return []; } };
let n = 0;
const edit = async (from, to) => {
  const p = { tool_name: 'Edit', tool_use_id: 'e' + n++, tool_input: { file_path: file, old_string: from, new_string: to } };
  const before = await hook('pre', p); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to)); const after = await hook('post', p); await sleep(7000);
  return before + after;
};
const until = async (fn, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(300); } return fn(); };
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  const typed = await until(() => rows().find(r => r.type === 'prompt')?.began);
  check(!!typed, 'a request you type has a picture from its start (as it always did)');

  console.log('\n== a request released from the queue (backlog 18, already true: kept so)');
  const asked = await post('/pair', { sid: 'one' });
  const key = (await (await fetch(fs.readFileSync(pairFile, 'utf8'))).text()).match(/"([0-9a-f]{64})"/)?.[1];
  const k = { 'x-backstage-key': key };
  check(asked.status === 200 && !!key, 'a screen can be paired');
  const sent = await post('/note', { sid: 'one', text: 'Then make the heading teal' }, k);
  check(sent.status === 200 && sent.j.waits === true, 'a note sent while the agent works waits its turn', JSON.stringify(sent.j));
  // The agent tries to finish and is handed the next request instead.
  const handed = await hook('steer', { hook_event_name: 'Stop' });
  check(/Then make the heading teal/.test(handed), 'finishing hands it over as the next request', handed.slice(0, 120));
  const note = await until(() => rows().find(r => r.type === 'note' && r.text === 'Then make the heading teal' && r.began));
  check(note?.via === 'Next' && !!note.began && !!note.began.file, 'and it has a picture from its start', JSON.stringify(rows().find(r => r.type === 'note')?.began || null));
  check(fs.existsSync(path.join(home, 'sessions', 'one', 'frames', note?.began?.file || '-')), 'the picture is kept');

  console.log('\n== the browser\'s error page is not a change (backlog 20)');
  // An address you gave is believed without looking; then the app stops.
  config({ url: `http://127.0.0.1:${APP}/` });
  await hook('prompt', { prompt: 'Change the heading' });
  await sleep(2500);
  const good = await edit('Pricing', 'Plans');
  const fine = rows().filter(r => r.type === 'edit').at(-1);
  check(!!fine?.after && !fine.after.down && fine.region?.changed === true, 'with the app up, an edit is a change with a picture', JSON.stringify({ after: !!fine?.after, region: fine?.region }));
  server.kill(); await sleep(800);
  await edit('Plans', 'Tiers');
  const down = rows().filter(r => r.type === 'edit').at(-1);
  check(down && !down.after && down.region === undefined, 'with the app down, the edit has no picture and no region', JSON.stringify({ after: down?.after?.url, region: down?.region }));
  check(/not running/.test(down?.note || ''), 'and it says so in words', down?.note);
  const frames = fs.readdirSync(path.join(home, 'sessions', 'one', 'frames')).filter(f => f.endsWith('.webp'));
  const diag = fs.readFileSync(path.join(home, 'diag', 'm0.jsonl'), 'utf8');
  check(/"kind":"frame"[^\n]*chrome-error/.test(diag), 'the error page was in fact photographed (this test reached the case it is about)');
  // The app comes back: the next change is compared with the last picture of the app, not the error page.
  server = spawn(process.execPath, [path.join(root, 'server.cjs')], { cwd: ws, stdio: 'ignore' }); await sleep(800);
  await edit('Tiers', 'Pricing again');
  const back = rows().filter(r => r.type === 'edit').at(-1);
  check(!!back?.after && !/chrome-error/.test(back.after.url) && !/chrome-error/.test(back.before?.url || ''), 'once it is back, the next change is a picture of the app and its before is not the error page', JSON.stringify({ after: back?.after?.url, before: back?.before?.url }));

  console.log('\n== a screen that asks while an edit is being photographed (backlog 22)');
  // The edit shows nothing. No answer on the way may hold the after picture without saying so.
  let done = false; const early = [], seen = new Set();
  const ask = async () => {
    while (!done) {
      const r = (await (await fetch(url('/api/feed?s=one&full=1'))).json()).rows?.filter(x => x.type === 'edit').at(-1);
      if (r?.after && r.before && !r.region) early.push(r.id);
      if (r?.after) seen.add(r.id);
      await sleep(10);
    }
  };
  const asking = ask();
  await edit('Pricing again</h1>', 'Pricing again</h1><!-- nothing to see -->');
  done = true; await asking;
  const quietly = rows().filter(r => r.type === 'edit').at(-1);
  check(quietly?.region?.changed === false && seen.has(quietly.id), 'the edit shows nothing, and the screen saw its pictures', JSON.stringify(quietly?.region));
  check(!early.length, 'it was never offered as a change before it was compared', `${early.length} answers`);

  console.log('\n== no hot reload, and a clock that never stops (backlog 21)');
  fs.writeFileSync(file, '<body style="margin:0;font-family:sans-serif"><h1 style="padding:60px">Clocked</h1><p id="clock" style="position:fixed;bottom:0;left:0;margin:0"></p><script>setInterval(() => { clock.textContent = Date.now(); }, 200)</script></body>');
  // Loaded into Backstage's page first, and left ticking.
  await edit('Clocked</h1>', 'Clocked in</h1>');
  await edit('Clocked in</h1>', 'A heading that is new</h1>');
  const ticked = rows().filter(r => r.type === 'edit').at(-1);
  check(ticked?.region?.changed === true && ticked.region.spots.some(x => x.y < 250), 'the picture after the edit shows the edit, not the page from before it', JSON.stringify(ticked?.region?.spots));
} finally {
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
fs.rmSync(root, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
