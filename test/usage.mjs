// What is used and what is not: the counts, what they hold, and the page that shows them.
// The store on its own, then the daemon, then the page in a real browser, in a sandbox.
//   node test/usage.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createUsage, FEATURES, dayOf, usageLines } from '../plugin/lib/usage.mjs';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-usage-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47975;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DAY = 86400000;

// ---- the store, with a clock we hold ----
console.log('\n== the counts');
{
  const dir = path.join(root, 'unit'); fs.mkdirSync(dir);
  const p = (...a) => path.join(dir, ...a);
  const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
  const writeJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v));
  let t = new Date(2026, 11, 1, 12).getTime();
  const u = createUsage({ p, readJSON, writeJSON, now: () => t });
  check(u.hit('snap') && u.hit('snap') && u.hit('measure'), 'a feature on the list is counted');
  check(!u.hit('nonsense') && !u.hit('') && !u.hit(undefined) && !u.hit({ toString: () => 'snap' }) && !u.hit('__proto__') && !u.hit('constructor'), 'anything else is ignored, including names that are not strings');
  const kept = JSON.parse(fs.readFileSync(u.file(), 'utf8'));
  check(Object.keys(kept).sort().join() === 'days,since' && Object.values(kept.days).every(day => Object.keys(day).every(k => Object.hasOwn(FEATURES, k)) && Object.values(day).every(n => Number.isInteger(n))), 'the file holds only the day it began, and for each day feature names from the list with whole-number counts');
  t += 3 * DAY; u.hit('snap');
  t += 10 * DAY; u.hit('measure'); u.hit('screenshot');
  let r = u.report(), by = id => r.features.find(f => f.id === id);
  check(by('snap').total === 3 && by('snap').last7 === 0 && by('snap').last30 === 3 && by('snap').daysUsed === 2, 'each feature is counted over the last week, the last month and all of the time', JSON.stringify(by('snap')));
  check(by('measure').last7 === 1 && by('measure').total === 2 && by('screenshot').last7 === 1, 'a week is this day and the six before it');
  check(by('snap').lastUsed === dayOf(new Date(2026, 11, 4).getTime()) && by('record').lastUsed === null && by('record').total === 0, 'it says when each was last used, and which never were');
  check(r.features.length === Object.keys(FEATURES).length && r.features.every(f => f.group && f.label), 'every feature on the list is in the report, named and grouped, used or not');
  check(by('snap').share + by('measure').share + by('screenshot').share >= 98 && by('snap').share + by('measure').share + by('screenshot').share <= 100, 'shares of the last month add up to the whole', String(r.features.map(f => f.share)));
  check(r.counted === 14 && r.enough === true, 'it says how many days it has been counting, and when that is enough to judge by', `${r.counted} ${r.enough}`);
  const fresh = createUsage({ p: (...a) => path.join(dir, 'fresh', ...a), readJSON, writeJSON, now: () => t });
  check(fresh.report().counted === 1 && fresh.report().enough === false && fresh.report().features.every(f => f.total === 0), 'a first day is too few to judge by, and every feature is unused');
  t += 500 * DAY; u.hit('snap');
  const old = JSON.parse(fs.readFileSync(u.file(), 'utf8'));
  check(Object.keys(old.days).length === 1, 'days older than 400 are let go');
  check(/Counting since/.test(usageLines(u.report())) && /not used yet/.test(usageLines(u.report())), '/backstage usage reads it out as plain lines');
}

// ---- the daemon ----
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'index.html');
fs.writeFileSync(file, '<body style="margin:0;font-family:sans-serif"><h1 style="padding:60px">Pricing</h1></body>');
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: ws, stdio: 'ignore' });
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => res(o));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const url = p => `http://127.0.0.1:${PORT}${p}`;
const post = async (p, body, headers = {}) => { const r = await fetch(url(p), { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...headers }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
const counts = async () => Object.fromEntries((await (await fetch(url('/api/usage'))).json()).features.map(f => [f.id, f.total]));
// A 1 by 1 picture: enough to be a picture.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
let browser;
try {
  console.log('\n== what the daemon counts');
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  await sleep(1500);
  const asked = await post('/pair', { sid: 'one' });
  const pairUrl = fs.readFileSync(pairFile, 'utf8'), key = (await (await fetch(pairUrl)).text()).match(/"([0-9a-f]{64})"/)?.[1];
  check(asked.status === 200 && !!key, 'a screen can be paired');
  const k = { 'x-backstage-key': key };
  check(Object.values(await counts()).every(n => n === 0), 'nothing has been used yet');
  check((await post('/usage', { feature: 'snap' })).status === 403 && (await counts()).snap === 0, 'a press reported by a screen that is not paired is refused');
  check((await post('/usage', { feature: 'secret words' }, k)).status === 400 && (await post('/usage', {}, k)).status === 400, 'a name that is not on the list is refused');
  check((await post('/usage', { feature: 'measure' }, k)).status === 200 && (await post('/usage', { feature: 'measure' }, k)).status === 200 && (await counts()).measure === 2, 'a paired screen can report a press, and it is counted', JSON.stringify(await counts()));
  const read = await fetch(url('/api/usage'));
  check(read.status === 200 && (await read.json()).features.length === Object.keys(FEATURES).length, 'the counts can be read from this computer');
  const WORDS = 'SECRET-WORDS-7731 make the price bigger';
  const a = await post('/note', { sid: 'one', text: WORDS, screen: 'Pricing' }, k), b = await post('/note', { sid: 'one', text: 'second note', image: PNG }, k), c = await post('/note', { sid: 'one', text: 'third note' }, k);
  let n = await counts();
  check(a.j.ok && n.note === 3 && n.note_picture === 1 && n.note_pointed === 0, 'a note is counted, and one with a picture is counted as that too', JSON.stringify(n));
  check((await post('/note', { sid: 'one', text: '   ' }, k)).status === 400 && (await counts()).note === 3, 'a note that was refused is not counted');
  check((await post('/note/combine', { sid: 'one', ids: [b.j.id] }, k)).status === 409 && (await counts()).combine === 0, 'an action that did not happen is not counted');
  const moved = await post('/note/move', { sid: 'one', id: c.j.id, to: 'up' }, k);
  check(moved.status === 200 && (await counts()).move === 1, 'moving a waiting request is counted');
  check((await post('/note/combine', { sid: 'one', ids: [a.j.id, c.j.id] }, k)).status === 200 && (await counts()).combine === 1, 'combining is counted');
  check((await post('/note/split', { sid: 'one', id: b.j.id }, k)).status === 409 && (await counts()).uncombine === 0, 'taking apart something that was not combined is not counted');
  check((await post('/note/split', { sid: 'one', id: a.j.id }, k)).status === 200 && (await counts()).uncombine === 1, 'taking a combined request apart is counted');
  check((await post('/usage', { feature: 'usage' }, k)).status === 200 && (await counts()).usage === 1, 'opening the Usage page from the screen is counted');
  check((await post('/note/release', { sid: 'one', id: b.j.id }, k)).status === 200 && (await counts()).release === 1, 'releasing is counted');
  const onDisk = fs.readFileSync(path.join(home, 'usage.json'), 'utf8');
  check(!/SECRET|second note|third note|Pricing|\bone\b/.test(onDisk.replace(/"since"[^,]*,?/, '')) && !onDisk.includes(key), 'what was written in a note, the screen it was about, the chat and the key are not in what is kept', onDisk.slice(0, 300));
  const parsed = JSON.parse(onDisk);
  check(Object.values(parsed.days).every(day => Object.keys(day).every(f => Object.hasOwn(FEATURES, f))), 'only names on the list are in it');

  console.log('\n== the page');
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  const v = await ctx.newPage(), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(url('/usage')); await v.waitForSelector('#usageTop', { timeout: 20000 });
  check((await v.title()).length > 0 && (await v.textContent('h1')) === 'Usage' && (await v.locator('tbody tr').count()) === Object.keys(FEATURES).length, 'the page lists every feature', String(await v.locator('tbody tr').count()));
  const top = await v.textContent('#usageTop');
  const never = await v.textContent('#usageNever');
  check(/Most used in the last 30 days: .*A note sent/.test(top) && new RegExp(`Never used: \\d+ of ${Object.keys(FEATURES).length} features`).test(never) && !never.includes('A note sent'), 'it says what is used most, and how much has never been used', top + ' | ' + never);
  check((await v.locator('#usageFew').count()) === 1 && (await v.textContent('#usageFew')).includes('two weeks'), 'on the first days it says there are too few to judge by');
  check((await v.textContent('#usageAbout')).includes('on this computer only') && (await v.locator('tr[data-feature="measure"] td').nth(1).textContent()).trim() === '2', 'it says where the counts are kept, and the numbers are the ones counted');
  check((await v.locator('tr[data-feature="screenshot"]').getAttribute('data-state')) === 'never' && (await v.locator('tr[data-feature="note"]').getAttribute('data-state')) === 'used', 'a feature never used reads differently from one that is');
  for (const w of [1280, 390]) {
    await v.setViewportSize({ width: w, height: 900 }); await sleep(300);
    const sideways = await v.evaluate(() => { const m = document.querySelector('main'); return m.scrollWidth > m.clientWidth; });
    check(!sideways, `it does not scroll sideways at ${w} wide`);
    if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, `usage-${w}.png`) }); }
  }
  // The page asks for no key and keeps nothing in the browser.
  check((await v.evaluate(() => localStorage.length)) === 0, 'the page itself keeps nothing in the browser');
  const light = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'light' });
  await light.goto(url('/usage')); await light.waitForSelector('#usageTop');
  if (shots) await light.screenshot({ path: path.join(shots, 'usage-1280-light.png') });
  check(errors.length === 0, 'no errors on the page', errors.join(' | '));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close().catch(() => {});
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
  await sleep(300); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
