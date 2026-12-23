// The bar between the columns while an agent is running, in a wide window.
//   node test/resize-working.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-resize-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47989;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const page = '<!doctype html><h1>Pricing</h1><p>Plans for everyone.</p><button>Buy</button>';
fs.writeFileSync(path.join(ws, 'index.html'), page);
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
let browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  // Many requests in one chat, as a long-running chat has: twelve quick ones, then the two the rest of this test uses.
  for (let i = 1; i <= 12; i++) {
    await hook('prompt', { prompt: `Earlier request ${i}` });
    const look = { tool_name: 'Read', tool_use_id: `r${i}`, tool_input: { file_path: path.join(ws, 'index.html') } };
    await hook('pre', look); await hook('post', look);
    await hook('stop', { hook_event_name: 'Stop' });
  }
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  const p = { tool_name: 'Edit', tool_use_id: 'e1', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Pricing', new_string: 'Plans' } };
  await hook('pre', p); fs.writeFileSync(path.join(ws, 'index.html'), page.replace('Pricing', 'Plans')); await hook('post', p); await sleep(4000);
  await hook('stop', { hook_event_name: 'Stop' });
  // A second request in the same chat, so the strip has more than one to show.
  await hook('prompt', { prompt: 'Make the buy button friendlier' });
  const p2 = { tool_name: 'Edit', tool_use_id: 'e2', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Buy', new_string: 'Get started' } };
  await hook('pre', p2); fs.writeFileSync(path.join(ws, 'index.html'), fs.readFileSync(path.join(ws, 'index.html'), 'utf8').replace('Buy', 'Get started')); await hook('post', p2); await sleep(4000);
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: +(process.env.W || 1720), height: +(process.env.H || 1040) }, deviceScaleFactor: 2, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const v = await context.newPage(), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  const shot = async n => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, n + '.png') }); } };
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  await v.frameLocator('#app').locator('h1').waitFor({ timeout: 20000 });
  await v.waitForSelector('#measure', { timeout: 20000 }); await sleep(800);
  const dims = () => v.evaluate(() => { const r = q => Math.round(document.querySelector(q)?.getBoundingClientRect().width || 0); return { stage: r('.stage'), card: r('.frame'), panel: r('.record') }; });
  const drag = async dx => {
    const g = await v.locator('#splitter').boundingBox(), m = { x: g.x + g.width / 2, y: g.y + g.height / 2 };
    await v.mouse.move(m.x, m.y); await v.mouse.down(); await v.mouse.move(m.x + dx, m.y, { steps: 8 }); await v.mouse.up(); await sleep(300);
    return dims();
  };
  // The agent is running on a long request: no Stop yet.
  await hook('prompt', { prompt: 'Semantic colours to be replaced with this set. One for text, and one for background and one for the stroke, for pills. '.repeat(3).trim() });
  await v.waitForSelector('#queue', { timeout: 20000 }); await sleep(800);
  const start = await dims();
  console.log('working, before any drag', JSON.stringify(start));
  await shot('working-start');
  if (shots) await v.locator('.notebox').screenshot({ path: path.join(shots, 'foot-shot.png') });
  const left = await drag(-150), right = await drag(+300), right2 = await drag(+300);
  console.log('after 150 left', JSON.stringify(left), '\nafter 300 right', JSON.stringify(right), '\nafter 300 more right', JSON.stringify(right2));
  await shot('working-after');
  check(left.panel > start.panel + 100, 'dragging the bar left makes the panel wider while the agent works', `${start.panel} -> ${left.panel}`);
  check(right.panel < left.panel - 100 && right2.panel <= right.panel, 'dragging it right makes the panel narrower, down to what the card leaves over, while the agent works', `${left.panel} -> ${right.panel} -> ${right2.panel}`);
  check(right2.card > start.card, 'and the canvas gets the room', `${start.card} -> ${right2.card}`);
  await v.fill('#text', 'When'); await sleep(400);
  if (shots) await v.locator('.notebox').screenshot({ path: path.join(shots, 'foot-typed.png') });
  // Words typed while the agent works are still there when it finishes: the card changes shape, the box does not start over.
  await v.fill('#text', 'keep these words'); await sleep(300);
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(3500);
  check(await v.inputValue('#text') === 'keep these words', 'what you typed is still in the box when the agent finishes', await v.inputValue('#text'));
  // A long note is not cut: the box takes it and the stored note is as long as what was typed.
  const long = Array.from({ length: 700 }, (_, i) => `word${i}`).join(' ').slice(0, 4000);
  await v.fill('#text', long);
  check(await v.inputValue('#text') === long, 'the box takes a note of 4000 characters', String((await v.inputValue('#text')).length));
  await v.click('#send'); await sleep(2000);
  const kept = JSON.parse(fs.readFileSync(path.join(home, 'sessions', 'one', 'rows.json'), 'utf8')).rows.filter(r => r.type === 'note').map(r => r.text.length);
  check(kept.includes(4000), 'and it is kept whole, not cut', JSON.stringify(kept));
  await v.evaluate(() => localStorage.removeItem('backstage.panel'));
  await hook('stop', { hook_event_name: 'Stop' });
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} finally {
  await browser?.close();
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
