// The Privacy box: what it shows, erase with one confirm press, unpair, and where focus goes. No model: a real
// daemon, proxy and browser in a sandbox.
//   node test/patch-dialog.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-dialog-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47993;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const at = hours => new Date(Date.now() - hours * 3600000).toISOString();
fs.writeFileSync(path.join(home, 'outbound.jsonl'), [
  { t: at(30), destination: 'github', kind: 'ship pr', outcome: 'done' },
  { t: at(2), destination: 'jev', kind: 'jev design check', outcome: 'no answer' },
].map(x => JSON.stringify(x) + '\n').join(''));
fs.writeFileSync(path.join(ws, 'index.html'), '<!doctype html><h1>Pricing</h1>');
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT; delete env.BACKSTAGE_PREVIEW;

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws });
  c.stdout.resume(); c.on('close', res); c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
let browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const v = await context.newPage(), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  const shot = async n => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, n + '.png') }); } };
  const focused = () => v.evaluate(() => document.activeElement?.id || document.activeElement?.textContent || '');
  const box = () => v.textContent('#privacy');
  const openBox = async () => { await v.click('#moreBtn'); await v.click('#privacyBtn'); await v.waitForSelector('#privacy #sent', { timeout: 5000 }); await sleep(600); };
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  await v.waitForSelector('#moreBtn', { timeout: 20000 }); await sleep(1500);

  console.log('== what it shows');
  await openBox();
  const text = await box();
  check(/Privacy/.test(text) && /Kept for 30 days/.test(text) && text.includes('In ' + home.replace(/^\/(Users|home)\/[^/]+/, '~')), 'it says where what is kept lives, and for how long', text.slice(0, 200));
  const sent = await v.$$eval('#sent p span', els => els.map(e => e.textContent));
  check(sent.length === 2 && /design check, sent to TypeSafe \(did not work\)/.test(sent[0]) && /GitHub for review$/.test(sent[1]), 'and what left this computer, newest first, in plain words', sent.join(' | '));
  const buttons = await v.$$eval('#privacy .doc-foot button', els => els.map(e => e.textContent));
  check(buttons.join() === 'Erase this chat,Erase this project,Erase everything,Unpair this screen', 'with the three erases and unpair', buttons.join());
  await shot('privacy-1440');
  await v.setViewportSize({ width: 768, height: 900 }); await sleep(500); await shot('privacy-768');
  await v.setViewportSize({ width: 320, height: 700 }); await sleep(500); await shot('privacy-320');
  const fits = await v.evaluate(() => [...document.querySelectorAll('#privacy .doc-foot button, #privacy .doc-close')].every(b => { const r = b.getBoundingClientRect(), d = document.getElementById('privacy').getBoundingClientRect(); return r.left >= d.left - 1 && r.right <= d.right + 1 && r.bottom <= innerHeight + 1; }));
  check(fits, 'every button is inside the box at 320 wide');
  await v.setViewportSize({ width: 1440, height: 900 }); await sleep(300);
  await v.emulateMedia({ colorScheme: 'light' }); await sleep(500); await shot('privacy-light'); await v.emulateMedia({ colorScheme: 'dark' });

  console.log('\n== erase asks once');
  await v.focus('#erase-chat'); await v.keyboard.press('Enter');
  await v.waitForSelector('[role=alertdialog]', { timeout: 5000 }); await sleep(500);
  await shot('confirm');
  await v.keyboard.press('m'); await v.keyboard.press('r'); await sleep(300);
  check(await v.locator('#recBar').count() === 0, 'a letter pressed in the confirm box does nothing behind it');
  await v.keyboard.press('Escape'); await sleep(600);
  check(await v.locator('[role=alertdialog]').count() === 0 && await v.locator('#privacy').count() === 1 && fs.existsSync(path.join(home, 'sessions/one/rows.json')), 'Escape keeps everything and leaves the box open');
  check(await focused() === 'erase-chat', 'and focus is back on the button', await focused());
  await v.keyboard.press('Enter'); await v.waitForSelector('[role=alertdialog]', { timeout: 5000 }); await sleep(400);
  await v.click('[role=alertdialog] button:has-text("Erase")'); await sleep(2500);
  check(!fs.existsSync(path.join(home, 'sessions/one')), 'one press erases the chat');
  check(/Erased\./.test(await box()), 'and the box says so');
  await shot('erased');
  await v.keyboard.press('Escape'); await sleep(1200);
  check(await v.locator('#privacy').count() === 0 && await focused() === 'moreBtn', 'closing returns focus to the Backstage menu button', await focused());
  await shot('after-erase');
  const after = await v.textContent('body');
  check(!/Build me a pricing screen/.test(after), 'and the screen no longer shows what was erased');

  console.log('\n== unpair');
  await openBox();
  await v.click('#unpair'); await v.waitForSelector('#pairAgain', { timeout: 5000 }); await sleep(400);
  check(await v.evaluate(() => !localStorage.getItem('backstage-key')), 'unpairing forgets the key in this browser');
  check(JSON.parse(fs.readFileSync(path.join(home, 'pair.json'), 'utf8')).keys?.length === 0, 'and in Backstage');
  check(await v.locator('#erase-all[disabled]').count() === 1 && /Pair this screen to erase\./.test(await box()), 'an unpaired screen cannot erase, and says why');
  await shot('unpaired');
  await v.keyboard.press('Escape'); await sleep(600);

  console.log('\n== an Undo that was not applied');
  fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: true, checks: false, wake: false, holdTimeoutMin: 0.1 } } }));
  const page = path.join(ws, 'index.html'), input = { tool_name: 'Write', tool_use_id: 'e1', tool_input: { file_path: page, content: '<!doctype html><h1>Plans</h1>' } };
  await hook('prompt', { prompt: 'Rename the heading' });
  await hook('pre', input); fs.writeFileSync(page, input.tool_input.content);
  const said = hook('post', input);
  await sleep(2000); fs.appendFileSync(page, '<p>my own line</p>');
  await said;
  await v.waitForSelector('#showFile', { timeout: 15000 });
  const bar = await v.$$eval('#bar button', els => els.map(e => e.textContent));
  check(/file changed while this edit was held, so Undo was not applied/.test(await v.textContent('#bar')) && bar.join() === 'Show the file', 'the bar says so, and only offers to show the file', bar.join());
  await shot('conflict');
  await v.click('#showFile'); await v.waitForSelector('#clash', { timeout: 5000 }); await sleep(600);
  check(/index\.html/.test(await v.textContent('#clash')) && /Plans/.test(await v.textContent('#clash pre')), 'which shows the file and what Claude changed');
  await shot('conflict-file');
  check(/my own line/.test(fs.readFileSync(page, 'utf8')), 'and your line is still there');
  check(!errors.length, 'nothing threw in the page', errors.join(' | '));
} catch (e) {
  check(false, 'the run finished', String(e.stack || e).slice(0, 400));
} finally {
  await browser?.close();
  try { const pid = JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid; process.kill(pid); } catch { /* already gone */ }
  await sleep(300);
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
