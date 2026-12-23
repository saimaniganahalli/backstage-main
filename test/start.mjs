// "Start my app": when your app is not running, Backstage starts it with the project's own dev command.
// Real daemon and browser, and a real dev script, in a sandbox.
//   node test/start.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-start-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47980;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');

// A project with a dev script. Its server notes, outside the project, which process it is, where it listens,
// which folder it was started in, and what of Backstage's own settings reached it.
const project = (dir, note, dev = 'node serve.js') => {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'shop', scripts: { dev } }));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><h1>Pricing</h1>');
  fs.writeFileSync(path.join(dir, 'serve.js'), `const fs = require('fs');
const s = require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync('index.html')); });
s.listen(Number(process.env.PORT) || 0, '127.0.0.1', () => fs.writeFileSync(${JSON.stringify(note)}, JSON.stringify({ pid: process.pid, port: s.address().port, cwd: process.cwd(), backstage: Object.keys(process.env).filter(k => k.startsWith('BACKSTAGE_')) })));
`);
};
const noted = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const appNote = path.join(root, 'app.json');
project(ws, appNote);
execFileSync('git', ['init', '-q'], { cwd: ws });

const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT; delete env.PORT;
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload, e = env) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env: e, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const answers = async url => { try { return (await fetch(url, { signal: AbortSignal.timeout(800) })).ok; } catch { return false; } };
const freePort = () => new Promise(res => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
const stopApps = [appNote];
let browser;
try {
  console.log('== which command');
  process.env.BACKSTAGE_HOME = home; process.env.BACKSTAGE_START_WAIT = '10000';
  const { startHow, startApp } = await import(pathToFileURL(path.join(plugin, 'lib/start.mjs')).href);
  const kind = (files, scripts) => { const d = fs.mkdtempSync(path.join(root, 'kind-')); if (scripts !== undefined) fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ scripts })); for (const f of files) fs.writeFileSync(path.join(d, f), ''); return startHow(d)?.says ?? null; };
  check(kind([], { dev: 'vite' }) === 'npm run dev', 'a project with a dev script is started with npm run dev');
  check(kind(['pnpm-lock.yaml'], { dev: 'vite' }) === 'pnpm run dev' && kind(['yarn.lock'], { dev: 'vite' }) === 'yarn run dev' && kind(['bun.lock'], { dev: 'vite' }) === 'bun run dev', 'a pnpm, yarn or bun project is started with its own package manager');
  check(kind([], { start: 'react-scripts start' }) === 'npm run start' && kind([], { serve: 'vue-cli-service serve' }) === 'npm run serve' && kind([], { start: 'x', dev: 'y' }) === 'npm run dev', 'with no dev script it is start, then serve; dev comes first');
  check(kind([], { build: 'tsc' }) === null && kind([], undefined) === null && kind([], { dev: { not: 'a command' } }) === null, 'a project with no such script, or no package.json, is not offered a start');

  console.log('\n== starting, without the screen');
  const none = async () => null;
  const off = await startApp(fs.mkdtempSync(path.join(root, 'bare-')), { port: null, seen: none, elsewhere: none });
  check(off.ok === false && off.error === 'Backstage cannot tell how to start this app. Start it yourself, then press Connect.', 'a project it cannot start is told so, in plain words', JSON.stringify(off));
  const broken = path.join(root, 'broken'); project(broken, path.join(root, 'broken.json'), 'node -e "process.exit(1)"');
  const fell = await startApp(broken, { port: null, seen: none, elsewhere: none });
  check(fell.ok === false && fell.error === 'Your app stopped as soon as it started. Run npm run dev yourself to see why.', 'an app that stops straight away is reported, not waited for', JSON.stringify(fell));
  const there = path.join(root, 'there'), thereNote = path.join(root, 'there.json'), wanted = await freePort();
  project(there, thereNote); stopApps.push(thereNote);
  const at = `http://127.0.0.1:${wanted}/`;
  const came = await startApp(there, { port: wanted, seen: async () => await answers(at) ? at : null, elsewhere: none });
  check(came.ok && came.up && came.host === `127.0.0.1:${wanted}` && noted(thereNote)?.port === wanted, 'the app is asked to run where it is expected, and is found there', JSON.stringify(came));

  console.log('\n== from the screen');
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  const p = { tool_name: 'Edit', tool_use_id: 'e1', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Pricing', new_string: 'Plans' } };
  await hook('pre', p); fs.writeFileSync(path.join(ws, 'index.html'), '<!doctype html><h1>Plans</h1>'); await hook('post', p); await sleep(1500);
  await hook('stop', { hook_event_name: 'Stop' });
  const base = `http://127.0.0.1:${PORT}`;
  const ask = (headers = {}) => fetch(`${base}/app/start`, { method: 'POST', headers, body: JSON.stringify({ sid: 'one' }) });
  const bare = await ask(), unpaired = await ask({ 'x-backstage': '1' });
  check(bare.status === 403 && unpaired.status === 403 && (await unpaired.json()).error === 'Pair this screen first.' && !noted(appNote), 'a screen that is not paired cannot start anything');

  await fetch(`${base}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  const shot = async n => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, n + '.png') }); } };
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`${base}/s/one`);
  await v.waitForSelector('#syncChip', { timeout: 20000 }); await sleep(1200);
  check((await v.textContent('#syncChip')) === 'Not connected', 'with the app not running the screen says Not connected');
  await v.click('#syncChip'); await v.waitForSelector('#connect'); await sleep(400);
  check(await v.isVisible('#appStart') && (await v.textContent('#appStart')) === 'Start my app' && (await v.textContent('#appStartHow')) === 'Runs npm run dev in this project.', 'the panel offers Start my app, and says what that runs', await v.textContent('#connect'));
  await shot('start-offered');
  await v.click('#appStart'); await sleep(150);
  check((await v.textContent('#appStart').catch(() => '')) === 'Starting your app…' && await v.isDisabled('#appStart'), 'while it starts the button says so and cannot be pressed twice');
  await shot('start-starting');
  await v.waitForSelector('#connectResult', { timeout: 30000 }); await sleep(1500);
  const app = noted(appNote), result = await v.textContent('#connectResult');
  check(!!app && result === `Started. Connected to localhost:${app.port}.`, 'one press starts the app and connects to it', result);
  check((await v.textContent('#syncChip')) === 'Connected' && await v.locator('#appStart').count() === 0, 'the screen is connected, and the start is no longer offered');
  check(app?.cwd === ws && app?.backstage.length === 0, 'the app runs in the project\'s folder, without Backstage\'s own settings', JSON.stringify(app));
  await v.keyboard.press('Escape'); await sleep(300);
  check(await v.frameLocator('#app').locator('h1').innerText({ timeout: 20000 }).catch(() => '') === 'Plans', 'and the canvas shows it');
  await shot('start-connected');

  const again = await v.evaluate(async () => (await fetch('/app/start', { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', 'x-backstage-key': localStorage.getItem('backstage-key') || '' }, body: JSON.stringify({ sid: 'one' }) })).json());
  check(again.up === true && again.already === true && noted(appNote)?.pid === app?.pid, 'asked again while it runs, nothing is started a second time', JSON.stringify(again));
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));

  console.log('\n== what it must not do');
  // A preview shows real projects on a copy of their data, with no pairing: it must start nothing.
  const home2 = path.join(root, 'home2'); fs.cpSync(home, home2, { recursive: true }); fs.rmSync(path.join(home2, 'daemon.json'), { force: true });
  const env2 = { ...env, BACKSTAGE_HOME: home2, BACKSTAGE_PORT: String(PORT + 1), BACKSTAGE_PREVIEW: '1' };
  await hook('session', { hook_event_name: 'SessionStart' }, env2); await sleep(500);
  const pre = await fetch(`http://127.0.0.1:${PORT + 1}/app/start`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const feed = await (await fetch(`http://127.0.0.1:${PORT + 1}/api/feed?s=one&pin=1&full=1`)).json();
  check(pre.status === 409 && (await pre.json()).error === 'This is a rehearsal, so nothing is started from here.' && feed.setup?.start === null, 'a preview of real projects neither offers the start nor runs it', `${pre.status} ${JSON.stringify(feed.setup)}`);
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home2, 'daemon.json'), 'utf8')).pid); } catch {}

  // Backstage restarts when it is updated: your app must not go down with it.
  process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); await sleep(1500);
  check(await answers(`http://127.0.0.1:${app?.port}/`), 'the app keeps running when Backstage stops');
} finally {
  await browser?.close();
  for (const f of stopApps) { try { process.kill(noted(f).pid); } catch {} }
  for (const h of [home, path.join(root, 'home2')]) { try { process.kill(JSON.parse(fs.readFileSync(path.join(h, 'daemon.json'), 'utf8')).pid); } catch {} }
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
