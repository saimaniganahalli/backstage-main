// An app that keeps its pages after a "#" ("/#/pricing"): the before and after are of the page the request
// is about, not of "/". Real hooks and a real browser, in a sandbox.
//   node test/hash-pages.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { pageOf, pageName, routeOfPage } from '../plugin/lib/page.mjs';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-hash-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47985;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'index.html');
// One file, three pages, each behind a "#": what a Vite app with a hash router looks like from outside.
fs.writeFileSync(file, `<body style="font-family:sans-serif;padding:60px">
<nav><a href="#/">Home</a> <a href="#/pricing">Pricing</a> <a href="#/about">About</a> <a href="#top">Top</a></nav>
<main id="page"></main>
<script>
const pages = {
  '/': '<h1>Welcome</h1>',
  '/pricing': '<h1>Pricing</h1><p id="price">Ten a month</p>',
  '/about': '<h1>About us</h1>',
};
const show = () => { const at = location.hash.startsWith('#/') ? location.hash.slice(1) : '/'; document.getElementById('page').innerHTML = pages[at] || '<h1>Not found</h1>'; };
addEventListener('hashchange', show); show();
</script>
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
let n = 0;
const edit = async (from, to) => {
  const p = { tool_name: 'Edit', tool_use_id: 'e' + n++, tool_input: { file_path: file, old_string: from, new_string: to } };
  await hook('pre', p); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to)); await hook('post', p); await sleep(5000);
};
const rows = async () => (await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=one&pin=1&full=1`)).json()).rows;
const until = async find => { let r; for (let i = 0; i < 30 && !(r = find(await rows())); i++) await sleep(500); return r || null; };
const on = (f, page) => !!f?.url && f.url.endsWith(page);
let browser;
try {
  // What a page is, whatever kind of app it is in.
  check(pageOf('/#/pricing') === '/#/pricing' && pageOf('http://localhost:5173/#/ux/tokens?x=1') === '/#/ux/tokens?x=1', 'a "#" page is a page of its own');
  check(pageOf('/#/') === '/' && pageOf('/') === '/' && pageOf('/#') === '/', '"/" and "/#/" are the same page');
  check(pageOf('/pricing#plans') === '/pricing' && pageOf('/pricing?tab=2') === '/pricing', 'a "#" that names a place on a page, or a "?", is not another page');
  check(pageName('/#/ux/design-system') === 'ux/design-system' && pageName('/') === 'Home' && pageName('/pricing') === 'pricing' && routeOfPage('/#!/old') === '/old', 'a "#" page is named by the part after the "#"');

  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a shop' });
  await edit('<h1>Welcome</h1>', '<h1>Welcome in</h1>');
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }), errors = [];
  // Stepping from change to change along the track of every moment: a finished request otherwise shows as its steps.
  await v.addInitScript(() => { try { localStorage.setItem('backstage-moments', '1'); } catch { /* a saved page in its sandbox has no storage */ } });
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  const app = v.frameLocator('#app');
  await app.locator('h1').waitFor({ timeout: 20000 }); await sleep(1500);

  // You open Pricing in your app, on the canvas.
  await app.locator('a[href="#/pricing"]').click(); await sleep(1200);
  check((await v.inputValue('#address')).endsWith('/#/pricing'), 'the canvas knows you are on the "#" page', await v.inputValue('#address'));

  // 1. You ask in the chat while Pricing is on the canvas.
  await hook('prompt', { prompt: 'Make the price bigger' }); await sleep(2500);
  await edit('<p id="price">', '<p id="price" style="font-size:60px">');
  await hook('stop', { hook_event_name: 'Stop' });
  const asked = await until(all => { const r = all.findLast(x => x.type === 'prompt' && /bigger/.test(x.text)); return r?.ended ? r : null; });
  check(on(asked?.began, '/#/pricing') && on(asked?.ended, '/#/pricing'), 'a request from the chat is photographed on the page on your canvas', `${asked?.began?.url} > ${asked?.ended?.url}`);
  check(asked?.overall?.changed === true, 'and its before and after differ, because the change is on that page');
  const first = (await rows()).findLast(x => x.type === 'edit');
  check(on(first?.before, '/#/pricing') && on(first?.after, '/#/pricing') && first?.region?.changed === true, 'the change itself is seen on that page', `${first?.before?.url} > ${first?.after?.url}`);

  // 2. A note from Backstage about Pricing, sent while the agent is busy. Then you look at another page.
  await hook('prompt', { prompt: 'Tidy the footer' }); await sleep(2500);
  await v.fill('#text', 'underline the price'); await v.click('#send'); await sleep(1000);
  await app.locator('a[href="#/about"]').click(); await sleep(1200);
  check((await v.inputValue('#address')).endsWith('/#/about'), 'you have moved to another page since', await v.inputValue('#address'));
  const handed = await hook('steer', { hook_event_name: 'Stop' });
  check(handed.includes('underline the price') && handed.includes('(path /#/pricing)'), 'the agent is told the note and the "#" page it is about', handed.slice(0, 400));
  await sleep(2500);
  await edit('style="font-size:60px"', 'style="font-size:60px;text-decoration:underline"');
  await hook('stop', { hook_event_name: 'Stop' });
  const note = await until(all => { const r = all.findLast(x => x.type === 'note' && /underline/.test(x.text)); return r?.ended ? r : null; });
  check(note?.route === '/#/pricing', 'the note keeps the page it was made on', String(note?.route));
  check(on(note?.began, '/#/pricing') && on(note?.ended, '/#/pricing'), 'its before and after are of that page, not of "/" and not of the page you moved to', `${note?.began?.url} > ${note?.ended?.url}`);
  check(note?.overall?.changed === true, 'and they differ, because the change is on that page');
  const second = (await rows()).findLast(x => x.type === 'edit');
  check(on(second?.before, '/#/pricing') && on(second?.after, '/#/pricing') && second?.region?.changed === true, 'the change it led to is seen on that page too', `${second?.before?.url} > ${second?.after?.url}`);

  // 3. Pointing at something on a "#" page.
  await app.locator('a[href="#/pricing"]').click(); await sleep(1200);
  await v.click('#text'); await v.click('#point'); await sleep(300);
  await app.locator('#price').click(); await sleep(700);
  await v.fill('#text', 'rounder please'); await v.click('#send'); await sleep(1500);
  const pointed = (await rows()).findLast(x => x.type === 'note' && /rounder/.test(x.text));
  check(pointed?.route === '/#/pricing', 'a note about something you pointed at keeps its "#" page', String(pointed?.route));

  // 4. A "#" that only names a place on the page is still the same page.
  await app.locator('a[href="#top"]').click(); await sleep(1200);
  await v.fill('#text', 'and tidy the top'); await v.click('#send'); await sleep(1500);
  const placed = (await rows()).findLast(x => x.type === 'note' && /tidy the top/.test(x.text));
  check(placed?.route === '/', 'a "#" that names a place on the page is not taken for a page', String(placed?.route));

  // 5. The screen names the page.
  await v.goto(`http://127.0.0.1:${PORT}/s/one`); await sleep(2500);
  await v.click('#prevChange'); await sleep(600);
  const says = await v.textContent('#says');
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, 'hash-page.png') }); }
  check(/ on pricing/.test(says) && !/ on Home/.test(says), 'the timeline names the "#" page a change was on', says);

  // 6. One request that changed two screens: Where it changed offers a chip for each, and each shows its own boxes.
  // The edits are to the route files of a Next-style app, so each belongs to its own screen.
  const editScreen = async (rel, id, from, to) => {
    const f = path.join(ws, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, 'a');
    const p = { tool_name: 'Edit', tool_use_id: id, tool_input: { file_path: f, old_string: 'a', new_string: 'b' } };
    await hook('pre', p); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to)); fs.writeFileSync(f, 'b'); await hook('post', p);
  };
  await v.goto(`http://127.0.0.1:${PORT}/s/one`); await sleep(2500);
  await hook('prompt', { prompt: 'Polish two screens' }); await sleep(2500);
  await editScreen('app/page.tsx', 's1', 'Ten a month', 'Ten a month!'); await sleep(2500);
  await editScreen('app/about/page.tsx', 's2', '<h1>Welcome in</h1>', '<h1>Welcome in!</h1>'); await sleep(2500);
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(1500);
  const lastEdits = (await rows()).filter(x => x.type === 'edit').slice(-2);
  console.log('edits', JSON.stringify(lastEdits.map(x => [x.before?.url, x.after?.url, x.region?.changed])));
  await v.goto(`http://127.0.0.1:${PORT}/s/one`); await sleep(2500);
  // "Where it changed" is inside Before and after: get there the way a person does, leaving the walk-through if it opens.
  if (!(await v.locator('#modeShot').count())) { await v.click('#modeBoth'); await sleep(700); if (await v.locator('#walkCard').count()) { await v.keyboard.press('Escape'); await sleep(700); } }
  check(await v.locator('#modeShot').count() === 1, 'Where it changed is offered inside Before and after when a request changed something');
  if (await v.locator('#modeShot[aria-pressed="false"]').count()) await v.click('#modeShot');
  await sleep(1500);
  const chips = await v.locator('#changedScreens button').allInnerTexts();
  check(chips.length === 2, 'two screens changed, so there is a chip for each', chips.join());
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, 'screens.png') }); }
  await v.click('#modeLive'); await sleep(800);
  check(await v.locator('#changedScreens').count() === 0, 'back on Live the chips are gone');
  check(!errors.length, 'no errors on the screen', errors.join(' | ').slice(0, 300));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close(); server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
  await sleep(300); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
