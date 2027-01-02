// Backstage as a browser: it shows the release's own screen, and it updates itself when the plugin does.
// Runs from a throwaway copy of the plugin, with its own daemon and Backstage folder, so the real install is not touched.
//   node test/browser.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-browser-')));
const plugin = path.join(root, 'plugin'), home = path.join(root, 'home'), ws = path.join(root, 'ws'), PORT = 47967, CDP = 47966;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
// A copy of the plugin to run from, so a "new version" can be made without touching the real one.
execFileSync('cp', ['-R', path.join(repo, 'plugin'), plugin]);
// The copy says one version in both places, whatever state the real plugin folder is in while another chat bumps it.
{
  const ver = /VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(plugin, 'lib/common.mjs'), 'utf8'))[1], pj = path.join(plugin, '.claude-plugin/plugin.json');
  fs.writeFileSync(pj, fs.readFileSync(pj, 'utf8').replace(/("version":\s*")[^"]+/, '$1' + ver));
}
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
fs.writeFileSync(path.join(ws, 'index.html'), '<!doctype html><h1>Pricing</h1><p>Plans for everyone.</p>');
execFileSync('git', ['init', '-q'], { cwd: ws });
// A pairing link would be written here instead of opening in your own browser. In the app none should be made.
const pairLink = path.join(root, 'pair-link');
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), CLAUDE_PROJECT_DIR: ws, BACKSTAGE_BROWSER_WATCH_MS: '1000', BACKSTAGE_PAIR_FILE: pairLink };
delete env.CONDUCTOR_PORT; delete env.ELECTRON_RUN_AS_NODE;
const server = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const health = () => fetch(`http://127.0.0.1:${PORT}/health`).then(r => r.json(), () => null);
const versionOf = () => JSON.parse(fs.readFileSync(path.join(plugin, '.claude-plugin/plugin.json'), 'utf8')).version;
const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');

// Electron: the spike's copy, or the one Backstage downloaded for itself.
const electron = (() => {
  const tries = [path.join(repo, 'spike/browser/node_modules/electron'), path.join(home, '../../Library/x'), path.join(os.homedir(), 'Library/Application Support/Backstage/browser/node_modules/electron')];
  for (const d of tries) { try { const rel = fs.readFileSync(path.join(d, 'path.txt'), 'utf8').trim(); const bin = path.join(d, 'dist', rel); if (fs.existsSync(bin)) return bin; } catch {} }
  return null;
})();

let browser, app;
async function attach() {
  for (let i = 0; i < 60; i++) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${CDP}`); const pg = browser.contexts()[0]?.pages()[0]; if (pg) return pg; } catch {}
    await sleep(500);
  }
  return null;
}
try {
  if (!electron) { console.log('SKIP  Electron is not on this Mac (run /backstage browser once, or npm install in spike/browser)'); process.exit(0); }
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Make the pricing page friendlier' });
  const e = { tool_name: 'Edit', tool_use_id: 'e1', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Pricing', new_string: 'Plans' } };
  await hook('pre', e); fs.writeFileSync(path.join(ws, 'index.html'), fs.readFileSync(path.join(ws, 'index.html'), 'utf8').replace('Pricing', 'Plans')); await hook('post', e); await sleep(3000);
  await hook('stop', { hook_event_name: 'Stop' });
  const v1 = versionOf();
  check((await health())?.version === v1, 'the daemon is running the plugin copy', JSON.stringify(await health()));

  console.log('== it shows the release');
  // Its own settings folder: a Backstage window you have open would otherwise swallow this one.
  app = spawn(electron, [`--remote-debugging-port=${CDP}`, `--user-data-dir=${path.join(root, 'electron')}`, path.join(plugin, 'browser/main.js'), 'one'], { env, stdio: 'ignore' });
  let page = await attach();
  check(!!page, 'the browser opens a window');
  await page.waitForSelector('#app', { state: 'attached', timeout: 40000 });
  await page.frameLocator('#app').locator('h1').waitFor({ timeout: 30000 });
  check(page.url() === `http://127.0.0.1:${PORT}/s/one`, 'it opens the chat on the daemon\'s own screen', page.url());
  check(await page.title() === 'Backstage', 'the window is called Backstage', await page.title());
  // The same files the daemon serves from the plugin folder, byte for byte.
  const served = async () => page.evaluate(async () => {
    const urls = [...document.querySelectorAll('script[src], link[rel=stylesheet]')].map(n => n.src || n.href);
    const out = {}; for (const u of urls) out[new URL(u).pathname] = await (await fetch(u)).text(); return out;
  });
  const mine = await served();
  const same = Object.entries(mine).every(([p, text]) => { try { return text === fs.readFileSync(path.join(plugin, 'lib/screen', path.basename(p)), 'utf8'); } catch { return false; } });
  check(Object.keys(mine).length >= 2 && same, 'its script and styles are the plugin\'s own built screen, byte for byte', Object.keys(mine).join(','));
  // And it is the same picture as the viewer in an ordinary browser, at the same size.
  const win = await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]);
  const other = await chromium.launch();
  const tab = await other.newPage({ viewport: { width: win[0], height: win[1] }, deviceScaleFactor: win[2] });
  await tab.goto(`http://127.0.0.1:${PORT}/s/one`); await tab.frameLocator('#app').locator('h1').waitFor({ timeout: 30000 }); await sleep(1200);
  const a = await page.screenshot(), b = await tab.screenshot();
  if (shots) { fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, 'browser-app.png'), a); fs.writeFileSync(path.join(shots, 'browser-viewer.png'), b); }
  const diff = await tab.evaluate(async ([x, y]) => {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
    const [p, q] = await Promise.all([load(x), load(y)]);
    const c = n => { const k = document.createElement('canvas'); k.width = n.width; k.height = n.height; const g = k.getContext('2d'); g.drawImage(n, 0, 0); return g.getImageData(0, 0, n.width, n.height).data; };
    if (p.width !== q.width || p.height !== q.height) return { size: [p.width, p.height, q.width, q.height] };
    const u = c(p), v = c(q); let n = 0; for (let i = 0; i < u.length; i += 4) if (Math.abs(u[i] - v[i]) + Math.abs(u[i + 1] - v[i + 1]) + Math.abs(u[i + 2] - v[i + 2]) > 24) n++;
    return { pixels: n / (u.length / 4) };
  }, [a.toString('base64'), b.toString('base64')]);
  await other.close();
  check(typeof diff.pixels === 'number' && diff.pixels < 0.02, 'it looks like the viewer in an ordinary browser (under 2 percent of pixels differ)', JSON.stringify(diff));

  console.log('== pairing happens in this window');
  const note = () => page.evaluate(async () => (await fetch('/note', { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', 'x-backstage-key': localStorage.getItem('backstage-key') || '' }, body: JSON.stringify({ sid: 'one', text: 'Warmer headline' }) })).status);
  check(await note() === 403, 'before pairing, a note from the window is refused');
  // Your app, in its frame, must not be able to ask for a key.
  const yours = page.frames().find(f => f !== page.mainFrame());
  const reach = await yours.evaluate(() => { let up; try { up = typeof parent.backstageWindow; } catch { up = 'blocked'; } return [typeof window.backstageWindow, up]; });
  check(reach[0] === 'undefined' && reach[1] !== 'object', 'your app, shown inside it, has no way to pair', reach.join(','));
  await page.getByRole('button', { name: 'Pair this screen' }).first().click();
  await page.getByRole('button', { name: 'Pair this screen' }).first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
  check(await page.getByRole('button', { name: 'Pair this screen' }).count() === 0, 'one press and the window is paired');
  check(!fs.existsSync(pairLink), 'no link was sent to another browser');
  check(await note() === 200, 'and a note from the window is accepted');
  if (shots) { await sleep(1500); fs.writeFileSync(path.join(shots, 'browser-paired.png'), await page.screenshot()); }

  console.log('== asked from another project');
  // What /backstage browser does while the window is already open: a second start, naming its own chat.
  const ask = async chat => {
    spawn(electron, [`--user-data-dir=${path.join(root, 'electron')}`, path.join(plugin, 'browser/main.js'), chat], { env, stdio: 'ignore' });
    await page.waitForURL(`**/s/${chat}`, { timeout: 15000 }).catch(() => {});
    return page.url();
  };
  const moved = await ask('ws-0a1b2c3d');
  check(moved === `http://127.0.0.1:${PORT}/s/ws-0a1b2c3d`, 'the open window goes to the project it was asked from', moved);
  const back = await ask('one');
  check(back === `http://127.0.0.1:${PORT}/s/one`, 'and back again', back);
  await page.frameLocator('#app').locator('h1').waitFor({ timeout: 30000 });

  console.log('== it updates when the plugin does');
  const css = path.join(plugin, 'lib/screen/screen.css');
  fs.appendFileSync(css, '\n/* the next release */\n');
  const v2 = v1.replace(/\d+$/, n => String(Number(n) + 1));
  for (const f of [path.join(plugin, '.claude-plugin/plugin.json'), path.join(plugin, 'lib/common.mjs')]) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split(v1).join(v2));
  await browser.close().catch(() => {});
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) { await sleep(1000); ok = (await health())?.version === v2; }
  check(ok, 'after the plugin is updated, the daemon is the new version', JSON.stringify(await health()));
  page = await attach();
  check(!!page, 'the browser is open again after the update');
  await page.waitForSelector('#app', { state: 'attached', timeout: 40000 });
  await page.frameLocator('#app').locator('h1').waitFor({ timeout: 30000 });
  const after = await served();
  check(Object.values(after).some(t => t.includes('the next release')), 'and it shows the new release\'s screen', Object.keys(after).join(','));
  check(page.url() === `http://127.0.0.1:${PORT}/s/one`, 'on the same chat', page.url());
  await sleep(1500);
  check(await page.getByRole('button', { name: 'Pair this screen' }).count() === 0, 'and still paired');
} finally {
  await browser?.close().catch(() => {});
  // The browser starts itself again after an update, so stop it twice, a moment apart.
  for (let i = 0; i < 2; i++) { try { execFileSync('pkill', ['-f', root]); } catch {} await sleep(1500); }
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
