// Dev tools (the Next.js badge, Agentation's toolbar) are left out of the pictures, and the preview can hide them.
//   node test/devtools.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-devtools-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47993;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const badge = `<script>
  const shadowBadge = (tag, text, where) => { const h = document.createElement(tag); h.attachShadow({ mode: 'open' }).innerHTML = '<style>.b{position:fixed;' + where + ';width:140px;height:60px;background:#f0f;color:#fff;font:20px sans-serif;z-index:100000}</style><div class="b">' + text + '</div>'; return h; };
  const next = shadowBadge('nextjs-portal', 'N', 'bottom:20px;left:20px');
  const host = document.createElement('div'); host.setAttribute('data-agentation-portal', ''); host.style.display = 'contents';
  host.append(shadowBadge('agentation-toolbar', 'A', 'bottom:20px;right:20px'));
  // Agentation 3 as it renders: a wrapper with its own inline display, and the round button fixed inside it.
  const three = document.createElement('div'); three.setAttribute('data-agentation-root', ''); three.style.display = 'contents';
  three.innerHTML = '<div data-feedback-toolbar data-agentation-toolbar style="position:fixed;right:20px;bottom:120px;width:44px;height:44px;border-radius:22px;background:#111;color:#fff">A3</div>';
  document.body.append(next, host, three);
  // Different on every load, so the pictures would call it a change if they showed it.
  three.firstChild.textContent = 'A' + (Date.now() % 1000);
  setInterval(() => { const t = document.querySelector('nextjs-portal').shadowRoot.querySelector('.b'); t.textContent = 'N' + (Date.now() % 7); }, 300);
</script>`;
const page = '<!doctype html><body style="margin:0"><h1>Pricing</h1><p>Plans for everyone.</p><button>Buy</button>' + badge;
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
  await hook('prompt', { prompt: 'Rename the heading' });
  const edit = { tool_name: 'Edit', tool_use_id: 'e1', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Pricing', new_string: 'Plans' } };
  await hook('pre', edit); fs.writeFileSync(path.join(ws, 'index.html'), page.replace('Pricing', 'Plans')); await hook('post', edit); await sleep(4500);
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const v = await context.newPage(), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  const app = v.frameLocator('#app');
  await app.locator('h1').waitFor({ timeout: 20000 });
  await v.waitForSelector('#devtools', { timeout: 20000 }); await sleep(800);
  const shown = () => app.locator('body').evaluate(() => ['nextjs-portal', '[data-agentation-portal]', '[data-agentation-root]'].map(s => getComputedStyle(document.querySelector(s)).display));
  check((await shown())[1] === 'contents' && (await shown())[2] === 'contents', 'the preview shows the dev tools by default', (await shown()).join());
  check((await v.getAttribute('#devtools', 'aria-pressed')) === 'false', 'and the Dev tools button is not pressed');
  await v.click('#devtools'); await sleep(700);
  check((await shown()).join() === 'none,none,none' && (await v.getAttribute('#devtools', 'aria-pressed')) === 'true', 'pressing Dev tools hides all of them', (await shown()).join());
  await v.reload(); await app.locator('h1').waitFor({ timeout: 20000 }); await sleep(2500);
  check((await shown()).join() === 'none,none,none', 'and a reloaded page stays hidden (kept in this browser)', (await shown()).join());
  // An error Next shows is never hidden.
  await app.locator('body').evaluate(() => { const o = document.querySelector('nextjs-portal'); o.shadowRoot.innerHTML += '<div data-nextjs-dialog>Unhandled Runtime Error</div>'; });
  await sleep(1500);
  check((await shown())[0] !== 'none', 'a Next.js error screen stays in view while the badge is hidden', (await shown()).join());
  await v.click('#devtools'); await sleep(700);
  check((await shown())[0] !== 'none' && (await shown())[1] === 'contents' && (await shown())[2] === 'contents' && (await v.getAttribute('#devtools', 'aria-pressed')) === 'false', 'pressing it again brings them back', (await shown()).join());
  // The picture: the badges change on their own (the Next one ticks every 0.3 s) yet only the heading counts as changed.
  // "Where it changed" is inside Before and after: get there the way a person does, leaving the walk-through if it opens.
  if (!(await v.locator('#modeShot').count())) { await v.click('#modeBoth'); await sleep(700); if (await v.locator('#walkCard').count()) { await v.keyboard.press('Escape'); await sleep(700); } }
  if (await v.locator('#modeShot[aria-pressed="false"]').count()) await v.click('#modeShot');
  await sleep(1500);
  const n = await v.evaluate(() => document.querySelectorAll('#canvas .changed').length);
  const box = await v.evaluate(() => { const c = document.querySelector('#canvas').getBoundingClientRect(), b = document.querySelector('#canvas .changed.now')?.getBoundingClientRect(); return b ? { top: (b.top - c.top) / c.height, left: (b.left - c.left) / c.width } : null; });
  check(n === 1 && !!box && box.top < 0.25 && box.left < 0.4, 'the pictures name only the heading as changed, not the badges in the corners', `${n} ${JSON.stringify(box)}`);
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} finally {
  await browser?.close();
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
