// An error showing on the page after an edit is said in plain words, with the message, not as "the page broke".
//   node test/error-line.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-error-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47991;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const page = '<!doctype html><h1>Pricing</h1><p>Plans for everyone.</p><button>Buy</button>';
const broken = page + '<script>const o = document.createElement("vite-error-overlay"); o.attachShadow({ mode: "open" }).innerHTML = \'<style>.window{color:red}.backdrop{position:fixed}</style><pre class="message"><span class="message-body">Failed to resolve import "./Missing" from "src/App.tsx"</span></pre><pre class="file">/src/App.tsx:3</pre>\'; document.body.append(o);</script>';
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
  const first = { tool_name: 'Edit', tool_use_id: 'e1', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Pricing', new_string: 'Plans' } };
  await hook('pre', first); fs.writeFileSync(path.join(ws, 'index.html'), page.replace('Pricing', 'Plans')); await hook('post', first); await sleep(4000);
  await hook('stop', { hook_event_name: 'Stop' });
  // A second request in the same chat, so the strip has more than one to show.
  await hook('prompt', { prompt: 'Make the buy button friendlier' });
  const p2 = { tool_name: 'Edit', tool_use_id: 'e2', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Buy', new_string: 'Get started' } };
  await hook('pre', p2); fs.writeFileSync(path.join(ws, 'index.html'), fs.readFileSync(path.join(ws, 'index.html'), 'utf8').replace('Buy', 'Get started')); await hook('post', p2); await sleep(4000);
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const v = await context.newPage(), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  const shot = async n => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, n + '.png') }); } };
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  await v.frameLocator('#app').locator('h1').waitFor({ timeout: 20000 });
  await v.waitForSelector('#measure', { timeout: 20000 }); await sleep(800);
  // An edit that leaves the framework's error screen up.
  await hook('prompt', { prompt: 'Rename the heading' });
  const errEdit = { tool_name: 'Edit', tool_use_id: 'e3', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Pricing', new_string: 'Plans' } };
  await hook('pre', errEdit); fs.writeFileSync(path.join(ws, 'index.html'), broken.replace('Pricing', 'Plans')); await hook('post', errEdit); await sleep(4500);
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(1500);
  const log = (await v.locator('#activity').innerText()).replace(/\s+/g, ' ');
  await shot('error');
  check(/left an error on the page/.test(log), 'the log says an error was left on the page', log.slice(0, 300));
  check(log.includes('Failed to resolve import'), 'and says what the error was, from the overlay\'s message', log.slice(0, 300));
  check(!/broke/.test(log) && !log.includes('window{color'), 'it does not say the page broke, and shows no stylesheet text');
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} finally {
  await browser?.close();
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
