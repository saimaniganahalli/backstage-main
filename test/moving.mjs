// What moves by itself is not a change. A page with a video playing, a drawing that never stops (driven by script,
// not CSS) and an intro that fades in after every load is photographed around edits that change nothing on it, and
// then around one that does. Real hooks, a real browser, a made-up app in a sandbox.
//   node test/moving.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-moving-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), PORT = 47917, APP = 47918;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false, url: `http://127.0.0.1:${APP}/` } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');

// A two-second film of bars sweeping across, recorded here so nothing has to be downloaded or committed.
const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
const maker = await chromium.launch(), tab = await maker.newPage();
const film = await tab.evaluate(async () => {
  const c = Object.assign(document.createElement('canvas'), { width: 320, height: 180 }), g = c.getContext('2d');
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' }), parts = [];
  rec.ondataavailable = e => parts.push(e.data);
  const done = new Promise(r => { rec.onstop = r; });
  rec.start();
  const t0 = performance.now();
  await new Promise(res => (function draw() { const t = performance.now() - t0; g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 180); g.fillStyle = '#000'; g.fillRect((t / 5) % 320, 0, 60, 180); if (t < 2000) requestAnimationFrame(draw); else res(); })());
  rec.stop(); await done;
  return Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));
});
await maker.close();
fs.writeFileSync(path.join(ws, 'film.webm'), Buffer.from(film));

const file = path.join(ws, 'index.html'), notes = path.join(ws, 'notes.md');
fs.writeFileSync(file, `<body style="font-family:sans-serif;margin:0;height:900px">
<h1 id="title" style="position:absolute;left:60px;top:40px;margin:0">Reports</h1>
<video src="film.webm" autoplay muted loop playsinline style="position:absolute;left:60px;top:160px;width:480px;height:270px"></video>
<canvas id="spin" width="200" height="200" style="position:absolute;left:700px;top:160px"></canvas>
<p id="intro" style="position:absolute;left:60px;top:520px;font-size:60px;opacity:0">Welcome, come in</p>
<script>
const g = spin.getContext('2d'), t0 = performance.now();
(function frame(now) {
  g.clearRect(0, 0, 200, 200); g.fillRect(100 + 70 * Math.cos(now / 300) - 20, 100 + 70 * Math.sin(now / 300) - 20, 40, 40);
  intro.style.opacity = Math.min(1, Math.max(0, (now - t0 - 300) / 1500));
  requestAnimationFrame(frame);
})(t0);
</script>
</body>`);
fs.writeFileSync(notes, '# Notes\n\nfirst\n');
fs.writeFileSync(path.join(root, 'server.cjs'), `const http = require('http'), fs = require('fs');
http.createServer((q, r) => {
  if (q.url.startsWith('/film.webm')) {
    const all = fs.readFileSync('film.webm'), m = /bytes=(\\d+)-(\\d*)/.exec(q.headers.range || ''), a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : all.length - 1;
    r.writeHead(m ? 206 : 200, { 'content-type': 'video/webm', 'accept-ranges': 'bytes', 'content-length': b - a + 1, ...(m ? { 'content-range': 'bytes ' + a + '-' + b + '/' + all.length } : {}) });
    return r.end(all.subarray(a, b + 1));
  }
  r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); r.end(fs.readFileSync('index.html'));
}).listen(${APP}, '127.0.0.1');`);
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, [path.join(root, 'server.cjs')], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => res(o));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
let n = 0;
const edit = async (target, from, to) => {
  const p = { tool_name: 'Edit', tool_use_id: 'e' + n++, tool_input: { file_path: target, old_string: from, new_string: to } };
  await hook('pre', p); fs.writeFileSync(target, fs.readFileSync(target, 'utf8').replace(from, to)); await hook('post', p); await sleep(12000);
};
const rows = () => JSON.parse(fs.readFileSync(path.join(home, 'sessions', 'one', 'rows.json'), 'utf8')).rows;
const edits = rel => rows().filter(r => r.type === 'edit' && r.files?.[0]?.rel === rel);
const keep = (f, name) => { if (shots && f?.file) fs.copyFileSync(path.join(home, 'sessions', 'one', 'frames', f.file), path.join(shots, name + '.webp')); };
const where = r => JSON.stringify(r && [r.changed, r.x, r.y, r.w, r.h]);
try {
  await sleep(500);
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Tidy the reports page' }); await sleep(3000);

  console.log('== nothing on the page was changed');
  await edit(notes, 'first', 'second'); await edit(notes, 'second', 'third'); await edit(notes, 'third', 'fourth');
  const quiet = edits('notes.md');
  quiet.forEach((r, i) => { keep(r.before, `quiet-${i}-before`); keep(r.after, `quiet-${i}-after`); });
  check(quiet.length === 3 && quiet.every(r => r.after), 'three edits that touch nothing on screen are photographed', String(quiet.length));
  check(quiet.every(r => r.region?.changed === false), 'the video, the drawing and the intro are not marked as a change', quiet.map(r => where(r.region)).join(' '));

  console.log('\n== something on the page was changed');
  await edit(file, '>Reports</h1>', '>All of the reports</h1>');
  const real = edits('index.html').at(-1);
  keep(real.before, 'real-before'); keep(real.after, 'real-after');
  check(real.region?.changed === true, 'a real change beside the moving parts is still seen', where(real.region));
  check(!!real.region && real.region.y < 120 && real.region.y + real.region.h < 150, 'and it is marked on the heading alone', where(real.region));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch { /* gone */ }
  await sleep(300); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
