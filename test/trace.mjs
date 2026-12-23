// The walk-through lights the places that really changed, not one box round them all. One edit that changes the
// heading and the footer, far apart: two windows in the dim, and the page between them stays dim.
// Real hooks and a real browser, in a sandbox.
//   node test/trace.mjs [--shots DIR]
//   node test/walk.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-trace-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47993;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'index.html');
// Three things far apart on the page, so each change has its own place.
fs.writeFileSync(file, `<body style="font-family:sans-serif;margin:0;padding:60px">
<h1 id="title">Garden</h1>
<p style="margin-top:200px"><button id="add" style="font-size:20px;padding:12px 20px">Add</button></p>
<p id="foot" style="margin-top:260px">Made by hand</p>
${Array.from({ length: 20 }, (_, i) => `<i class="sq" style="position:absolute;left:${420 + (i % 5) * 170}px;top:${200 + Math.floor(i / 5) * 120}px;width:40px;height:40px;background:#ccc"></i>`).join("")}
</body>`);
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => res(o));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
let n = 0, line = 0;
const edit = async (from, to) => {
  const p = { tool_name: 'Edit', tool_use_id: 'e' + n++, tool_input: { file_path: file, old_string: from, new_string: to } };
  await hook('pre', p); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to)); await hook('post', p); await sleep(5000);
};
// What the agent says in the chat, as Claude Code writes it down.
const say = async text => { fs.appendFileSync(path.join(root, 'one.jsonl'), JSON.stringify({ type: 'assistant', uuid: 'u' + line++, timestamp: new Date().toISOString(), message: { id: 'm' + line, content: [{ type: 'text', text }] } }) + '\n'); await sleep(1500); };
let browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a garden page' });
  await edit('<h1 id="title">Garden</h1>', '<h1 id="title">My garden</h1>');
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  await v.frameLocator('#app').locator('h1').waitFor({ timeout: 20000 }); await sleep(1500);
  // One edit, two places: the heading goes green and the footer grows, in the same write.
  await hook('prompt', { prompt: 'Make the heading green and the footer longer' }); await sleep(2500);
  const both = { tool_name: 'Edit', tool_use_id: 'both', tool_input: { file_path: file, old_string: '<h1 id="title">', new_string: '<h1 id="title" style="color:green">' } };
  await hook('pre', both);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('<h1 id="title">', '<h1 id="title" style="color:green">').replace('Made by hand', 'Made by hand, in the shed, with care'));
  await hook('post', both); await sleep(5000);
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(4000);
  if (shots) await v.screenshot({ path: path.join(shots, 'before-click.png') });
  await v.click('#modeBoth', { timeout: 8000 }); await sleep(800);
  // What you asked, then the one change.
  await v.click('#walkNext'); await sleep(900);
  const rings = await v.$$eval('#walkLit .ring', l => l.map(r => { const b = r.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }));
  const canvas = await v.evaluate(() => { const b = document.querySelector('#walk').getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; });
  if (shots) await v.screenshot({ path: path.join(shots, 'trace.png') });
  check(rings.length === 2, 'the change that happened in two places is lit in two places', String(rings.length));
  const gap = rings.length === 2 ? Math.max(rings[1].t - rings[0].b, rings[0].t - rings[1].b) : -1;
  check(gap > 40, 'the page between the two places is not lit', String(gap));
  const area = r => (r.r - r.l) * (r.b - r.t), room = area(canvas);
  check(rings.length === 2 && rings.every(r => area(r) < room * 0.25), 'each window is small, not one big box over both', rings.map(r => (area(r) / room).toFixed(2)).join(' '));
  check(await v.evaluate(() => getComputedStyle(document.querySelector('#walkLit .dim')).fill !== 'none' && !!document.querySelector('#walkLit mask')), 'the rest of the page is dimmed with the windows cut out');
  const text = rings.length === 2 ? rings.slice().sort((p, q) => q.t - p.t)[0] : null;
  check(!!text && text.l < canvas.l + 70, 'a window takes in the whole of its words, it does not start in the middle of one', JSON.stringify({ text, canvas }));
  await v.keyboard.press('Escape'); await sleep(500);

  console.log('== twenty small changes at once');
  await hook('prompt', { prompt: 'Make every square red' }); await sleep(2500);
  const many = { tool_name: 'Edit', tool_use_id: 'many', tool_input: { file_path: file, old_string: '#ccc', new_string: '#d33' } };
  await hook('pre', many);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('#ccc', '#d33'));
  await hook('post', many); await sleep(5000);
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(4000);
  await v.click('#modeBoth', { timeout: 8000 }); await sleep(800);
  await v.click('#walkNext'); await sleep(900);
  const lots = await v.$$eval('#walkLit .ring', l => l.map(r => { const b = r.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }));
  const stage = await v.evaluate(() => { const b = document.querySelector('#walk').getBoundingClientRect(); return { l: b.left, t: b.top, k: b.width / 1440 }; });
  if (shots) await v.screenshot({ path: path.join(shots, 'many.png') });
  const covered = [...Array(20).keys()].filter(i => {
    const cx = stage.l + (420 + (i % 5) * 170 + 20) * stage.k, cy = stage.t + (200 + Math.floor(i / 5) * 120 + 20) * stage.k;
    return lots.some(r => cx >= r.l && cx <= r.r && cy >= r.t && cy <= r.b);
  }).length;
  check(lots.length > 0 && lots.length <= 16, 'no more than sixteen windows, however many places changed', String(lots.length));
  check(covered === 20, 'and none of the twenty changes is left under the dim', `${covered} of 20 in ${lots.length} windows`);
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} finally {
  await browser?.close();
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
