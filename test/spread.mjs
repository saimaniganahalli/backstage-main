// A change to a shared part reaches pages nobody asked about. Backstage pictures them before the edit and after
// the request, and names the ones that changed. Real hooks and a real browser, on a made-up app in a sandbox.
//   node test/spread.mjs [--shots DIR] [--keep]   (--keep leaves it running to look at, until Ctrl+C)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { others, OTHERS_MAX } from '../plugin/lib/spread.mjs';
import { reachOf, screenFor } from '../plugin/lib/route.mjs';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-spread-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47984, APP = PORT + 1000;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(ws, f)), { recursive: true }); fs.writeFileSync(path.join(ws, f), text); };
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false, url: `http://127.0.0.1:${APP}/` } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');

// Four pages use one table. A fifth has none, and one has an id in its address.
const PAGES = ['datasets', 'sites', 'visits', 'people'];
for (const n of PAGES) put(`app/${n}/page.tsx`, `import { Table } from '../../components/table';\nexport default function Page() { return <Table title="${n}" />; }\n`);
put('app/about/page.tsx', 'export default function Page() { return <h1>About</h1>; }\n');
put('app/sites/[id]/page.tsx', "import { Table } from '../../../components/table';\nexport default function Page() { return <Table title=\"one site\" />; }\n");
put('components/table.tsx', 'export const Table = ({ title }) => <table><caption>{title}</caption></table>;\nexport const PAGER = true;\n');
put('app/globals.css', 'body { font-family: sans-serif; }\n');
// The "app": it reads the shared part each time, so an edit shows. Sites has one row and no pager either way.
put('serve.js', `const fs = require('fs');
require('http').createServer((q, r) => {
  const name = q.url.split('?')[0].slice(1) || 'datasets', pager = /PAGER = true/.test(fs.readFileSync('components/table.tsx', 'utf8')) && name !== 'sites';
  r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' });
  r.end('<body style="font:16px sans-serif;padding:60px"><h1>' + name + '</h1><table style="width:600px"><tr><td>One row</td></tr></table>' + (pager ? '<nav style="margin-top:24px"><button>Previous</button> <button>Next</button></nav>' : '') + '</body>');
}).listen(${APP}, '127.0.0.1');
`);
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, ['serve.js'], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => res(o));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
let n = 0;
const edit = async (file, from, to) => {
  const at = path.join(ws, file), p = { tool_name: 'Edit', tool_use_id: 'e' + n++, tool_input: { file_path: at, old_string: from, new_string: to } };
  const t0 = Date.now(); await hook('pre', p); const held = Date.now() - t0;
  fs.writeFileSync(at, fs.readFileSync(at, 'utf8').replace(from, to)); await hook('post', p); await sleep(3000);
  return held;
};
const rows = async () => (await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=one&pin=1&full=1`)).json()).rows || [];
const until = async find => { let r; for (let i = 0; i < 60 && !(r = find(await rows())); i++) await sleep(500); return r || null; };
let browser;
try {
  console.log('== which pages');
  const table = path.join(ws, 'components/table.tsx');
  const reach = reachOf(ws, table, screenFor(ws, table));
  check(PAGES.every(p => reach.includes('/' + p)) && !reach.includes('/about'), 'a shared part reaches every page that imports it, and no other', reach.join(' '));
  const css = path.join(ws, 'app/globals.css');
  check(reachOf(ws, css, screenFor(ws, css)).length === 6, 'global styles reach every page', reachOf(ws, css, screenFor(ws, css)).join(' '));
  const many = others(Array.from({ length: 9 }, (_, i) => '/p' + i).concat('/a/[id]', '/proto/x'), '/p0');
  check(many.look.length === OTHERS_MAX && many.missed.some(m => m.route === '/a/[id]') && many.missed.length === 4 && !many.look.includes('/proto/x'), `at most ${OTHERS_MAX} are looked at, and the rest are named with why`, JSON.stringify(many));

  console.log('\n== one request that edits the shared table');
  await sleep(500);
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'On datasets, hide the pager when there is one page' });
  await sleep(2500);
  const held = await edit('components/table.tsx', 'PAGER = true', 'PAGER = false');
  check(held < 20000, 'the edit is held only while the pictures are taken', `${held} ms`);
  await hook('stop', { hook_event_name: 'Stop' });
  const head = await until(r => r.find(x => x.type === 'prompt' && x.spread?.changed));
  const changed = (head?.spread.changed || []).map(c => c.route).sort();
  check(!!head, 'when the request is done the other pages are looked at again');
  check(changed.join() === '/people,/visits', 'the pages that lost their pager are named', changed.join());
  check(head?.spread.same.join() === '/sites', 'the page that looks the same is counted as the same', head?.spread.same.join());
  check(head?.spread.missed.some(m => m.route === '/sites/[id]'), 'the page that needs an id is named as not looked at', JSON.stringify(head?.spread.missed));
  check(!changed.includes('/datasets'), 'the page the request was about is not reported again');

  console.log('\n== on the screen');
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  await v.waitForSelector('#spread', { timeout: 20000 });
  const note = await v.locator('#spread').innerText();
  check(/2 other pages changed too\./.test(note) && /1 other page looks the same\./.test(note) && /Not looked at: \/sites\/\[id\]/.test(note), 'it says what changed, what did not, and what was not looked at', note.replace(/\s+/g, ' '));
  await sleep(1500);
  if (shots) await v.screenshot({ path: path.join(shots, 'spread-1-note.png') });
  check(/changed 3 screens/.test(await v.locator('#gist').innerText()), 'the headline counts the other pages too, so it agrees with the note', await v.locator('#gist').innerText());
  const left = await v.evaluate(() => { const x = s => document.querySelector(s).getBoundingClientRect().left; const r = document.createRange(); r.selectNodeContents(document.querySelector('#spread p')); return { words: r.getBoundingClientRect().left, button: x('.spread-page'), headline: x('#gist') }; });
  check(Math.abs(left.button - left.words) <= 1 && Math.abs(left.words - left.headline) <= 1, 'the words, the buttons and the headline start on one line', JSON.stringify(left));
  const visits = v.locator('.spread-page', { hasText: '/visits' });
  await visits.click();
  await v.waitForSelector('#both', { timeout: 10000 });
  const srcs = await v.evaluate(() => [document.getElementById('bothBefore').src, document.getElementById('bothAfter').src]);
  const files = head.spread.changed.find(c => c.route === '/visits');
  check(srcs[0].endsWith(files.before.file) && srcs[1].endsWith(files.after.file), 'pressing a page shows its own before and after on the canvas', srcs.join(' '));
  check(await visits.getAttribute('aria-pressed') === 'true', 'and the button says which page you are looking at');
  const loads = await v.evaluate(() => [...document.querySelectorAll('#both img')].every(i => i.complete && i.naturalWidth === 1440));
  check(loads, 'both pictures load');
  await sleep(800);
  if (shots) await v.screenshot({ path: path.join(shots, 'spread-2-visits.png') });
  await visits.click(); await sleep(500);
  check(await visits.getAttribute('aria-pressed') === 'false', 'pressing it again goes back');
  await visits.focus(); await v.keyboard.press('Enter'); await sleep(500);
  check(await visits.getAttribute('aria-pressed') === 'true', 'it works from the keyboard');
  await v.emulateMedia({ colorScheme: 'dark' }); await sleep(500);
  if (shots) await v.screenshot({ path: path.join(shots, 'spread-3-dark.png') });
  check(!errors.length, 'no errors on the page', errors.join(' | ').slice(0, 200));

  if (process.argv.includes('--keep')) { console.log(`\nLeft running: http://127.0.0.1:${PORT}/s/one`); await new Promise(() => {}); }

  console.log('\n== a request that reaches nobody else');
  await hook('prompt', { prompt: 'Change the about page' }); await sleep(1500);
  await edit('app/about/page.tsx', 'About', 'About us');
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(5000);
  const last = (await rows()).findLast(r => r.type === 'prompt');
  check(!last.spread, 'a page used by nobody else is not reported on', JSON.stringify(last.spread));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close();
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch { /* gone */ }
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
