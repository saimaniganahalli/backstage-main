// Which model does the work best: the figures from saved chats, and the card that shows them. Real daemon and browser, in a sandbox.
//   node test/models.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const { summarise, compare } = await import(path.join(plugin, 'lib/models.mjs'));
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-models-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47960;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
fs.writeFileSync(path.join(ws, 'index.html'), '<body style="margin:0;font-family:sans-serif"><h1 style="padding:60px">Pricing</h1></body>');
execFileSync('git', ['init', '-q'], { cwd: ws });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MIN = 60000, DAY = 86400000, now = Date.now();

// A saved chat: `n` requests, each followed by a comment from the screen when its index is in `fixes`.
// Every reply is the given model's, and each request takes `took` minutes.
function chat(project, model, n, fixes, took, out = 500, begin = now - 3 * DAY) {
  const rows = [], spend = []; let id = 0, t = begin;
  const work = (at, mins) => {
    rows.push({ type: 'tool', t: at + 5000, id: ++id, tool: 'Read', label: 'Read index.html' }, { type: 'edit', t: at + mins * MIN, id: ++id, tool: 'Edit', label: 'Edit index.html', files: [{ rel: 'index.html' }] });
    spend.push({ id: 'm' + id, t: at + 10000, model, in: 2000, w5: 0, w1: 0, read: 20000, out, think: 0 });
  };
  for (let i = 0; i < n; i++) {
    rows.push({ type: 'prompt', t, id: ++id, text: `Request ${i + 1}` });
    work(t, took);
    if (fixes.includes(i)) {
      const c = t + (took + 5) * MIN;
      rows.push({ type: 'note', t: c, id: ++id, text: 'make it calmer', state: 'changed', via: 'Next', deliveredAt: c, req: 100 + i });
      work(c, 1);
    }
    t += 60 * MIN;
  }
  // A reply with no real model is not counted.
  spend.push({ id: 'syn', t: begin + 1000, model: '<synthetic>', in: 0, w5: 0, w1: 0, read: 0, out: 0, think: 0 });
  return { project, rows, spend };
}

console.log('== the figures');
const a = chat('/p/a', 'claude-sonnet-5-5', 8, [0, 2, 3, 5, 6, 7], 1), b = chat('/p/a', 'claude-fable-5-2', 6, [4], 9, 2000);
const all = [a, b].flatMap(c => summarise(c.rows, c.spend.map(r => ({ ...r, usd: { wrote: r.out * 1e-5, fresh: 0.001, reread: 0.001 } })), c.project));
const m = compare(all, now), son = m.models.find(x => x.model === 'claude-sonnet-5-5'), fab = m.models.find(x => x.model === 'claude-fable-5-2');
check(m.models.length === 2 && m.models[0].model === 'claude-sonnet-5-5', 'each real model gets a line, the busiest first, and a reply with no model is left out', JSON.stringify(m.models.map(x => x.model)));
check(son.requests === 14 && fab.requests === 7, 'a comment is a request of its own, credited to the model that answered it', `${son.requests} and ${fab.requests}`);
check(son.judged === 14 && Math.abs(son.firstTry - 8 / 14) < 1e-9 && Math.abs(fab.firstTry - 6 / 7) < 1e-9, 'right the first time is the share you did not come back to with a comment', `${son.firstTry} and ${fab.firstTry}`);
check(Math.abs(son.took - 1 * MIN) < 6000 && Math.abs(fab.took - 9 * MIN) < 6000, 'the typical time is the middle request, from asked to its last change', `${son.took} and ${fab.took}`);
check(son.usd > 0 && fab.usd > son.usd && m.shared === 1, 'the typical cost is priced, and the projects both did work in are counted', `${son.usd} ${fab.usd} shared ${m.shared}`);
const late = chat('/p/a', 'claude-sonnet-5-5', 1, [], 1, 500, now - 5 * MIN), quiet = chat('/p/b', 'claude-sonnet-5-5', 3, [], 1);
check(compare(summarise(late.rows, late.spend, '/p/a'), now).models[0].judged === 0, 'a request that finished minutes ago is not judged yet: you have had no time to come back');
check(compare(summarise(quiet.rows, quiet.spend, '/p/b'), now).models[0].judged === 0, 'in a chat where you never comment from the screen, "no comment" says nothing, so nothing is judged');
check(compare(all, now + 200 * DAY).models.length === 0, 'requests older than the window are left out');

console.log('\n== the card');
// Saved chats on disk, as the daemon keeps them, then a live chat to look at them from.
chat.save = (sid, c) => { const dir = path.join(home, 'sessions', sid); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'rows.json'), JSON.stringify({ sid, ws: c.project, rows: c.rows, spend: c.spend, seq: c.rows.length, beat: 0, since: now - 3 * DAY })); };
chat.save('saved-a', a); chat.save('saved-b', b);
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
let browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  await hook('stop', { hook_event_name: 'Stop' });
  await sleep(1500);
  const served = await (await fetch(`http://127.0.0.1:${PORT}/api/models`)).json();
  check(served.models?.length === 2 && served.chats === 2 && served.models[0].requests === 14, 'the daemon reads every saved chat and answers with the same figures', JSON.stringify(served).slice(0, 300));
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  const shot = async n => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, n + '.png') }); } };
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`); await v.waitForSelector('#moreBtn', { timeout: 20000 }); await sleep(800);
  await v.click('#moreBtn'); await v.click('#modelsBtn'); await v.waitForSelector('#models li', { timeout: 10000 }); await sleep(600);
  const card = name => v.locator(`#models li[data-model="${name}"]`).innerText();
  const sonnet = await card('claude-sonnet-5-5'), fable = await card('claude-fable-5-2');
  const grade = (name, key) => v.locator(`#models li[data-model="${name}"] [data-subject="${key}"] .grade`).getAttribute('aria-label');
  const overall = name => v.locator(`#models li[data-model="${name}"] .grade.big`).getAttribute('aria-label');
  check(sonnet.includes('Sonnet 5.5') && sonnet.includes('Report card · 14 requests') && sonnet.includes('57% · 8 of 14') && sonnet.includes('Teacher’s comment'), 'a report card for the busiest model, in plain words', sonnet);
  check(fable.includes('Fable 5.2') && fable.includes('Report card · 7 requests') && fable.includes('86% · 6 of 7') && /Speed\s+9 min/.test(fable), 'and one for the other, with its typical time', fable);
  check(await grade('claude-sonnet-5-5', 'first') === 'Grade D' && await grade('claude-sonnet-5-5', 'speed') === 'Grade A' && await grade('claude-fable-5-2', 'first') === 'Grade B' && await grade('claude-fable-5-2', 'speed') === 'Grade C', 'each subject is graded on fixed bands: 57% right the first time is a D, 86% a B, a minute an A, nine a C');
  check(await overall('claude-sonnet-5-5') === 'Overall grade B' && await overall('claude-fable-5-2') === 'Overall grade B', 'the overall grade counts the first time double: an A and an A beside a D is still a B');
  check(sonnet.includes('Quick off the mark, but often needs a second go.'), 'the teacher’s comment says what it is best and worst at', sonnet);
  check(await v.locator('#models .grade').count() === 8 && (await v.locator('#models li').allInnerTexts()).every(t => /¢|\$/.test(t)), 'four marks on each card, and what it typically cost');
  const said = await v.textContent('#modelsVerdict');
  check(said.includes('Fable 5.2 needed a fix less often') && said.includes('86%') && said.includes('57%') && said.includes('A hint, not a verdict') && /took about \d+(\.\d)?× as long/.test(said), 'it says which needed a fix less often, with what it cost in time, and that it is a hint', said);
  check((await v.textContent('#modelsAbout')).includes('21 requests across 2 chats'), 'and how much it is going on', await v.textContent('#modelsAbout'));
  await shot('models');
  const box = await v.locator('#models').boundingBox();
  check(box.x >= 0 && box.x + box.width <= 1280 && box.y + box.height <= 800, 'the card fits on the screen');
  await v.keyboard.press('Escape'); await sleep(300);
  check(await v.locator('#models').count() === 0, 'Escape closes it');

  // What it will not say: each case is the same card fed other figures.
  const line = (model, requests, judged, firstTry, took = 60000, usd = 0.1) => ({ model, requests, judged, firstTry, took, usd });
  const feed = async (body, name) => {
    await v.route('**/api/models', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ now, chats: 2, days: 90, enough: 5, priced: '2026-11-03', ...body }) }));
    await v.click('#moreBtn'); await v.click('#modelsBtn'); await v.waitForSelector('#models', { timeout: 5000 }); await sleep(600);
    const text = await v.locator('#models').innerText(); if (name) await shot(name);
    await v.keyboard.press('Escape'); await sleep(300); await v.unroute('**/api/models');
    return text;
  };
  const early = await feed({ models: [line('claude-sonnet-5-5', 9, 8, 0.5), line('claude-fable-5-2', 3, 2, 1)], requests: 12, shared: 1 }, 'models-early');
  check(early.includes('Too early to compare') && early.includes('each needs 5') && !early.includes('needed a fix less often'), 'with too few on one model, it says it is too early and does not pick a winner', early);
  check(early.includes('It needs 3 more finished requests first.') && early.includes('?') && /Fable 5\.2[\s\S]*Teacher’s comment\s+Still being marked/.test(early), 'a model with too little to judge it on is Incomplete, and says how much more it needs', early);
  const apart = await feed({ models: [line('claude-sonnet-5-5', 9, 8, 0.5), line('claude-fable-5-2', 7, 6, 1)], requests: 16, shared: 0 });
  check(apart.includes('not a like-for-like comparison') && !apart.includes('needed a fix less often'), 'when the two never worked on the same project, it says the comparison is not like for like', apart);
  const level = await feed({ models: [line('claude-sonnet-5-5', 9, 8, 0.8), line('claude-fable-5-2', 7, 6, 0.83)], requests: 16, shared: 1 });
  check(level.includes('level on getting it right the first time (80% and 83%)'), 'when they are close, it says they are level', level);
  const solo = await feed({ models: [line('claude-sonnet-5-5', 4, 3, 0.67)], requests: 4, shared: 0 });
  check(solo.includes('Only Sonnet 5.5 has done any work so far') && solo.includes('side by side'), 'with one model, it says how to get a comparison', solo);
  const none = await feed({ models: [], requests: 0, shared: 0 });
  check(none.includes('No finished request yet'), 'with nothing yet, it says what would fill it', none);
  const odd = await feed({ models: [line('claude-sonnet-5-5', 9, 8, 0.5, null, null), line('claude-fable-5-2', 7, 0, null, null, null)], requests: 16, shared: 1 });
  check(odd.includes('not judged yet') && odd.includes('not timed') && odd.includes('not priced'), 'a figure it does not have is said not to be there, not shown as zero', odd);
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} finally {
  await browser?.close();
  try { await fetch(`http://127.0.0.1:${PORT}/quit`, { method: 'POST', headers: { 'x-backstage': '1' } }); } catch {}
  try { const pid = JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid; process.kill(pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
