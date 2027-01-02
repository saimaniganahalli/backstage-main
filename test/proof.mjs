// Proof for a note: a note that points at a spot is shown that spot before and after, and says plainly when it
// looks the same. Real hooks and a real browser, on a made-up app in a sandbox.
//   node test/proof.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { boxFrom, spotChanged } from '../plugin/lib/proof.mjs';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-proof-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47983, APP = PORT + 1000;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false, url: `http://127.0.0.1:${APP}/` } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');

// A button far down the page (so the note is given scrolled), and a footer well away from it.
const file = path.join(ws, 'index.html');
fs.writeFileSync(file, '<body style="margin:0;font:16px sans-serif;height:2000px"><button style="position:absolute;left:200px;top:700px;width:220px;height:60px;background:#ddd;border:0">Add a record</button><footer style="position:absolute;left:900px;top:1000px">Version one</footer></body>');
fs.writeFileSync(path.join(ws, 'serve.js'), `const fs = require('fs');
require('http').createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); r.end(fs.readFileSync('index.html')); }).listen(${APP}, '127.0.0.1');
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
const edit = async (from, to) => {
  const p = { tool_name: 'Edit', tool_use_id: 'e' + n++, tool_input: { file_path: file, old_string: from, new_string: to } };
  await hook('pre', p); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to)); await hook('post', p); await sleep(3000);
};
const rows = async () => (await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=one&pin=1&full=1`)).json()).rows || [];
const until = async find => { let r; for (let i = 0; i < 80 && !(r = find(await rows())); i++) await sleep(500); return r || null; };
// The button as the screen sends it: its place in the view, with the page scrolled down 400.
const button = { tag: 'button', name: 'Add a record', x: 200, y: 300, w: 220, h: 60, vw: 1440, vh: 900, sx: 0, sy: 400 };
let browser;
try {
  console.log('== the box, and what counts as a change to it');
  check(!boxFrom({ ...button, sy: undefined }) && !boxFrom({ ...button, vw: 390 }) && !boxFrom(null), 'no box without the scroll, at a phone width, or with nothing pointed at');
  const box = boxFrom(button);
  check(!spotChanged({ changed: true, spots: [{ x: 900, y: 600, w: 100, h: 20 }] }, box), 'a change elsewhere on the page is not a change to the spot');
  check(spotChanged({ changed: true, spots: [{ x: 210, y: 310, w: 40, h: 20 }] }, box), 'a change inside it is');

  await sleep(500);
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Set up' }); await sleep(2500);
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(1500);
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`); await sleep(1500);
  const send = text => v.evaluate(([text, el]) => fetch('/note', { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', 'x-backstage-key': localStorage.getItem('backstage-key') }, body: JSON.stringify({ sid: 'one', text, live: { path: '/', el } }) }).then(r => r.status), [text, button]);
  // One request: the note is read, the agent makes its edit, and finishes.
  const request = async (text, from, to) => {
    check(await send(text) === 200, `sent: ${text}`);
    await sleep(3000);
    await hook('steer', { hook_event_name: 'Stop' }); await sleep(2500); // the agent is kept going for it
    await edit(from, to);
    await hook('stop', { hook_event_name: 'Stop' });
    return until(r => r.find(x => x.type === 'note' && x.text === text && x.proof?.after));
  };

  console.log('\n== a note whose spot the edit changes');
  const fixed = await request('Make this button white', '#ddd', '#fff');
  check(!!fixed && fixed.proof.changed === true, 'its spot is reported as changed', JSON.stringify(fixed?.proof));
  console.log('\n== a note whose change is pale: white to off-white');
  const pale = await request('Make this button off-white', '#fff', '#f5f5f5');
  check(!!pale && pale.proof.changed === true, 'its spot is reported as changed', JSON.stringify(pale?.proof));
  const exact = fs.readdirSync(path.join(home, 'sessions', 'one', 'frames')).filter(f => f.endsWith('.png'));
  check(!exact.length, 'the exact pictures used to compare are gone once compared', exact.join(' '));
  console.log('\n== a note whose spot the edit leaves alone');
  const missed = await request('Make this button bigger', 'Version one', 'Version two');
  check(!!missed && missed.proof.changed === false, 'its spot is reported as the same, though the page changed', JSON.stringify(missed?.proof));

  console.log('\n== on the screen');
  await v.reload(); await v.waitForSelector('#proofs', { timeout: 20000 }); await sleep(1500);
  const card = v.locator('#proofs li').last();
  const words = await card.innerText();
  check(/Make this button bigger/.test(words) && /This spot looks the same\./.test(words) && /Send it back/.test(words), 'it shows your words, says it looks the same and offers to send it back', words.replace(/\s+/g, ' '));
  check(await v.evaluate(() => [...document.querySelectorAll('#proofs img')].every(i => i.complete && i.naturalWidth === 1440)), 'both pictures load');
  await card.scrollIntoViewIfNeeded();
  if (shots) await v.screenshot({ path: path.join(shots, 'proof-same.png') });
  await card.getByRole('button', { name: 'Send it back' }).click(); await sleep(3000);
  const again = (await rows()).findLast(r => r.type === 'note');
  check(again.text === 'This spot still looks the same: Make this button bigger' && !!again.proof?.before, 'sending it back makes a new note with the same spot, pictured again', again.text);
  const answered = (await rows()).find(r => r.id === missed.id);
  check(answered.proof.said === 'again', 'and the first one is marked as answered, so it cannot be sent twice', answered.proof.said);

  console.log('\n== a note about a part you snapped, sent from the screen');
  await v.reload(); await v.frameLocator('#app').locator('button').waitFor({ timeout: 20000 }); await sleep(1500);
  const at = async (x, y) => { const c = await v.locator('#canvas').boundingBox(); return [c.x + x / 1440 * c.width, c.y + y / 900 * c.height]; };
  await v.click('#text'); await v.click('#snap'); await sleep(300);
  await v.mouse.move(...await at(190, 690)); await v.mouse.down(); await v.mouse.move(...await at(430, 770), { steps: 8 }); await v.mouse.up();
  await v.waitForSelector('#attached img', { timeout: 20000 });
  await v.fill('#text', 'Snapped: this one'); await sleep(600); await v.click('#send');
  const snapped = await until(r => r.find(x => x.type === 'note' && x.text === 'Snapped: this one' && x.proof?.before));
  check(!!snapped, 'its spot is pictured as it is sent');
  await hook('steer', { hook_event_name: 'Stop' }); await sleep(2500);
  await edit('#f5f5f5', '#000000');
  await hook('stop', { hook_event_name: 'Stop' });
  const done = await until(r => r.find(x => x.type === 'note' && x.text === 'Snapped: this one' && x.proof?.after));
  check(!!done && done.proof.changed === true, 'once the agent finishes, the snapped part is pictured again and reads as changed', JSON.stringify(done?.proof));
  await v.reload(); await v.waitForSelector('#proofs', { timeout: 20000 }); await sleep(1500);
  const snapCard = v.locator('#proofs li', { hasText: 'Snapped: this one' });
  check(/This spot changed\./.test(await snapCard.innerText()), 'and the screen shows it under Done', await snapCard.count() + ' cards');
  await snapCard.scrollIntoViewIfNeeded();
  if (shots) await v.screenshot({ path: path.join(shots, 'proof-snapped.png') });

  console.log('\n== the result reaches the chat');
  const prompt = async () => JSON.parse(await hook('brief', { hook_event_name: 'UserPromptSubmit', prompt: 'carry on' }) || '{}').hookSpecificOutput?.additionalContext || '';
  const heard = await prompt();
  check(heard.includes(`REQ-${done.req} looks different now.`), 'with your next message the agent is told the spot changed', heard.slice(0, 300));
  check(!(await prompt()).includes('the spot the user marked'), 'and it is told only once');
  const still = await request('Leave this button alone', 'Version two', 'Version three');
  const same = await prompt();
  check(!!still && same.includes(`REQ-${still.req} looks the same as before.`) && same.includes('Change nothing for this unless they ask.'), 'a spot that looks the same is told too, as news and not as an order', same.slice(0, 300));
  check(!errors.length, 'no errors on the page', errors.join(' | ').slice(0, 200));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close();
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch { /* gone */ }
  await sleep(300); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
