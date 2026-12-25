// What the camera sees. A picture is of the page at rest, so a toolbar still sliding in or a spinner is never
// marked as a change. And the camera opens the page the way your canvas has it: the address your note was given
// on, and the sign-in the app keeps in the browser (cookies, and what it stores there). A paired screen is the
// only one listened to, and what it passes on is never written down. Real hooks and a real browser, in a sandbox.
//   node test/sees.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-sees-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47915;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'index.html'), notes = path.join(ws, 'notes.md');
// A made-up app with a sign-in. It shows its report only when the address says who you view as, a cookie says
// you are a member, and the browser holds your name. A round tool in the corner slides in when the page opens,
// and a spinner never stops: neither is a change. What is kept is never printed on the page, only whether it is there.
fs.writeFileSync(file, `<body style="font-family:sans-serif;margin:0;padding:60px">
<style>
@keyframes rise { from { transform: translateY(10px) scale(.86); opacity: .3 } to { transform: none; opacity: 1 } }
@keyframes turn { to { transform: rotate(360deg) } }
#tool { position: fixed; right: 16px; bottom: 16px; width: 44px; height: 44px; border-radius: 50%; background: CanvasText; animation: rise 1200ms ease-out both }
#busy { position: fixed; left: 16px; bottom: 16px; width: 28px; height: 28px; border: 4px solid GrayText; border-top-color: CanvasText; border-radius: 50%; animation: turn 900ms linear infinite }
</style>
<h1 id="title">Reports</h1>
<p id="who"></p>
<div id="page"></div>
<p><button id="signin">Sign in</button> <button id="signout">Sign out</button> <a id="list" href="/?as=admin&view=list">As a list</a></p>
<p id="seat">seat SEAT</p>
<p><input id="email" aria-label="Email"> <input id="search" aria-label="Search" value="Search"> <textarea id="memo" aria-label="Memo">Dear team</textarea> <input id="pw" type="password" aria-label="Password"> <input id="mirrored" aria-label="Name" value="Guest" oninput="this.setAttribute('value', this.value)"></p>
<div id="tool"></div><div id="busy"></div>
<script>
const as = new URLSearchParams(location.search).get('as') || 'nobody', member = /(^|; )member=yes-M/.test(document.cookie) ? 'yes' : 'no';
const name = (localStorage.getItem('who') || '').startsWith('Robin-') ? 'known' : 'nobody', tab = (sessionStorage.getItem('tab') || '').startsWith('one-') ? 'one' : 'none';
who.innerHTML = ['as ' + as, 'member ' + member, 'name ' + name, 'tab ' + tab].map(t => '<span style="display:inline-block;margin-right:24px">' + t + '</span>').join('');
page.innerHTML = as === 'admin' && member === 'yes' && name === 'known' ? '<h2 id="report" style="padding:40px;border:2px solid">The report</h2>' : '<h2 id="wall">Sign in to see the report</h2>';
signin.onclick = () => { localStorage.setItem('who', 'Robin-' + 'K' + 7); sessionStorage.setItem('tab', 'one-' + 'T' + 5); location.href = '/enter'; };
signout.onclick = () => { localStorage.clear(); sessionStorage.clear(); location.href = '/leave'; };
</script>
</body>`);
fs.writeFileSync(notes, '# Notes\n\nfirst\n');
// The app's server: one cookie the page can read and one it cannot (HttpOnly), given on the way in.
fs.writeFileSync(path.join(root, 'server.cjs'), `const http = require('http'), fs = require('fs');
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), seat = /(^|;\\s*)seat=row-Q9/.test(q.headers.cookie || '');
  if (u.pathname === '/enter') { r.writeHead(302, { 'set-cookie': ['seat=row-Q9; HttpOnly; Path=/', 'member=yes-M3; Path=/'], location: '/?as=admin' }); return r.end(); }
  if (u.pathname === '/leave') { r.writeHead(302, { 'set-cookie': ['seat=; HttpOnly; Path=/; Max-Age=0', 'member=; Path=/; Max-Age=0'], location: '/' }); return r.end(); }
  r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' });
  r.end(fs.readFileSync('index.html', 'utf8').replace('SEAT', seat ? 'taken' : 'none'));
}).listen(0, '127.0.0.1');`);
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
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
  const before = await hook('pre', p); fs.writeFileSync(target, fs.readFileSync(target, 'utf8').replace(from, to)); const after = await hook('post', p); await sleep(7500);
  return before + after;
};
const rows = () => JSON.parse(fs.readFileSync(path.join(home, 'sessions', 'one', 'rows.json'), 'utf8')).rows;
const edits = rel => rows().filter(r => r.type === 'edit' && r.files?.[0]?.rel === rel);
// What is in a picture: the names of the things on the page when it was taken.
const inPicture = f => { try { return JSON.parse(fs.readFileSync(path.join(home, 'sessions', 'one', 'frames', f.file + '.json'), 'utf8')).layers.map(l => l.name); } catch { return []; } };
const has = (names, ...want) => want.every(w => names.includes(w));
// --shots DIR keeps the camera's own pictures, to look at.
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const keep = (f, name) => { if (shots && f?.file) fs.copyFileSync(path.join(home, 'sessions', 'one', 'frames', f.file), path.join(shots, name + '.webp')); };
let browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Tidy the reports page' });

  // --- A picture is of the page at rest ---
  await edit(notes, 'first', 'second'); await edit(notes, 'second', 'third'); await edit(notes, 'third', 'fourth');
  const quiet = edits('notes.md');
  check(quiet.length === 3 && quiet.every(r => r.after), 'a file that is not a screen is still photographed, three times', String(quiet.length));
  check(quiet.every(r => r.region && r.region.changed === false), 'the tool sliding in and the spinner are not marked as a change', JSON.stringify(quiet.map(r => r.region && [r.region.changed, r.region.x, r.region.y, r.region.w, r.region.h])));
  await edit(file, '<h1 id="title">Reports</h1>', '<h1 id="title">All of the reports</h1>');
  const real = edits('index.html').at(-1)?.region;
  check(real?.changed === true, 'a real change to the page is still seen', JSON.stringify(real));
  check(real && real.y < 200 && real.x + real.w < 1200 && real.y + real.h < 400, 'and it is marked where the heading is, not in a corner', JSON.stringify(real));

  // --- The camera opens the page the way your canvas has it ---
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  const app = v.frameLocator('#app');
  await app.locator('#wall').waitFor({ timeout: 20000 }); await sleep(1500);
  check(has(inPicture(edits('index.html').at(-1).after), 'as nobody', 'member no', 'name nobody', 'seat none'), 'before you sign in, the camera sees the sign-in wall, as you do', inPicture(edits('index.html').at(-1).after).join(' | ').slice(0, 200));
  await app.locator('#signin').click();
  await app.locator('#report').waitFor({ timeout: 20000 }); await sleep(2000);
  check(await app.locator('#who').innerText().then(t => /as admin\s*member yes\s*name known\s*tab one/.test(t)) && await app.locator('#seat').innerText() === 'seat taken', 'you sign in on the canvas and see the report', await app.locator('#who').innerText());

  const stranger = await fetch(`http://127.0.0.1:${PORT}/kept`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one', local: [['who', 'Mallory']], session: [] }) });
  check(stranger.status === 403, 'a screen that is not paired cannot say who the camera is signed in as', String(stranger.status));

  await v.fill('#text', 'Make the heading say what the report is'); await v.click('#send'); await sleep(2000);
  const note = rows().findLast(r => r.type === 'note');
  check(note?.route === '/' && note?.address === '/?as=admin', 'a note keeps the whole address it was given on, for the camera', JSON.stringify([note?.route, note?.address]));
  check(note && !/admin/.test(String(note.tell)), 'and the agent is told the page alone, not what follows the "?"', String(note?.tell));
  // You move on to another view of the page while the agent works: the request is still about where the note was given.
  await app.locator('#list').click(); await sleep(2000);
  const told = await hook('steer', { hook_event_name: 'Stop' }); await sleep(1500);
  check(rows().findLast(r => r.type === 'note')?.deliveredAt > 0 && /Make the heading say/.test(told), 'the note reaches the agent as it is about to finish', told.slice(0, 160));
  check(!/as=admin/.test(told), 'and what the agent reads does not carry the address after the "?"', told.slice(0, 300));

  await edit(file, '<h1 id="title">All of the reports</h1>', '<h1 id="title">Events report</h1>');
  const seen = edits('index.html').at(-1);
  keep(edits('index.html').at(-2).after, '1-before-you-sign-in'); keep(seen.before, '2-signed-in-before-the-change'); keep(seen.after, '3-signed-in-after-the-change');
  check(/\/\?as=admin$/.test(seen.after?.url || ''), 'the change is photographed at the address the note was given on, not where you have moved to since', seen.after?.url);
  const names = inPicture(seen.after);
  check(has(names, 'as admin'), 'the picture is of the page as that address shows it', names.join(' | ').slice(0, 200));
  check(has(names, 'member yes'), 'with the cookie the app set when you signed in', names.join(' | ').slice(0, 200));
  check(has(names, 'seat taken'), 'and the cookie the page itself cannot read', names.join(' | ').slice(0, 200));
  check(has(names, 'name known', 'tab one'), 'and what the app keeps in the browser, for good and for this tab', names.join(' | ').slice(0, 200));
  check(has(names, 'The report') && !names.includes('Sign in to see the report'), 'so the picture shows the report, not the sign-in wall', names.join(' | ').slice(0, 200));
  check(has(inPicture(seen.before), 'The report', 'seat taken'), 'the picture from before the change is signed in too', inPicture(seen.before).join(' | ').slice(0, 200));
  check(seen.region?.changed === true && seen.region.y < 200 && seen.region.y + seen.region.h < 400, 'so only the heading is marked as changed', JSON.stringify(seen.region));

  // --- What you type is not written down ---
  for (const [field, words] of [['#email', 'typed-Q1'], ['#search', 'typed-Q2'], ['#memo', 'typed-Q3'], ['#pw', 'typed-Q4'], ['#mirrored', 'typed-Q5']]) await app.locator(field).fill(words);
  await sleep(4000);
  const seenDir = path.join(home, 'sessions', 'one', 'seen');
  const copies = () => fs.readdirSync(seenDir).filter(f => f.endsWith('.html')).sort().map(f => fs.readFileSync(path.join(seenDir, f), 'utf8'));
  check(copies().length > 0 && !copies().some(c => /typed-Q/.test(c)), 'a saved copy of the page holds nothing you typed into a field', String(copies().filter(c => /typed-Q/.test(c)).length));
  const latest = copies().at(-1) || '';
  check(/value="Search"/.test(latest) && />Dear team<\/textarea>/.test(latest) && /value="Guest"/.test(latest), 'and still shows what the page itself put there, also where the app copies typing into the page');
  // A Screenshot is of what you see, so it is drawn with your words in it, and the copy it is drawn from is not kept.
  let drawnFrom = '';
  v.on('request', r => { if (r.url().endsWith('/snap')) drawnFrom = r.postData() || ''; });
  const [download] = await Promise.all([v.waitForEvent('download', { timeout: 30000 }), v.click('#page')]);
  check(!!download && /typed-Q1/.test(drawnFrom) && /typed-Q5/.test(drawnFrom) && !/typed-Q4/.test(drawnFrom), 'a Screenshot has what is in the fields, but never the password');
  check(!copies().some(c => /typed-Q/.test(c)), 'and nothing typed is left on disk after it');

  // --- What was passed on is not written down ---
  const texts = [];
  const walk = dir => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const at = path.join(dir, f.name); if (f.isDirectory()) walk(at); else if (!/\.(webp|png|sock)$/.test(f.name)) texts.push([path.relative(home, at), fs.readFileSync(at, 'utf8')]); } };
  walk(home);
  const leaked = texts.filter(([, t]) => /Robin-K7|one-T5|row-Q9|yes-M3|typed-Q/.test(t)).map(([f]) => f);
  check(texts.length > 3 && leaked.length === 0, 'none of what the app keeps (names, cookies) or what you typed is in anything Backstage wrote', leaked.join(', '));

  // --- And it follows you when you sign out ---
  await app.locator('#signout').click();
  await app.locator('#wall').waitFor({ timeout: 20000 }); await sleep(2000);
  // A change made by a command has no picture from just before it, so the last picture of that page stands in.
  // Not one from when you were signed in, though: the difference would be the sign-in, not the change.
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('As a list', 'List')); await sleep(10000);
  const byCommand = rows().findLast(r => r.type === 'change');
  check(!!byCommand?.after && !byCommand.before, 'a picture from when you were signed in is not held against one from after you signed out', JSON.stringify([!!byCommand?.after, byCommand?.before?.file, byCommand?.region]));
  await edit(file, '<h1 id="title">Events report</h1>', '<h1 id="title">Events</h1>');
  keep(edits('index.html').at(-1).after, '4-after-you-sign-out');
  const out = inPicture(edits('index.html').at(-1).after);
  check(has(out, 'member no', 'name nobody', 'tab none', 'seat none', 'Sign in to see the report'), 'you sign out on the canvas, and the camera is signed out too', out.join(' | ').slice(0, 200));

  check(errors.length === 0, 'no errors on the screen', errors.join(' | '));
} catch (e) { failed++; console.log('FAIL  the test itself broke  (' + (e?.stack || e) + ')'); }
finally {
  await browser?.close().catch(() => {});
  server.kill();
  try { const d = JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')); process.kill(d.pid); } catch { /* not running */ }
  await sleep(300);
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
