// A note you save can be used again with "/", and only a note you save is kept.
//   node test/saved.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-saved-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47873;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => res(o));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const file = path.join(home, 'saved-notes.json');
const kept = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')).notes.map(n => n.text); } catch { return []; } };
const api = `http://127.0.0.1:${PORT}`;
const post = (at, body, headers = {}) => fetch(api + at, { method: 'POST', headers: { 'x-backstage': '1', ...headers }, body: JSON.stringify(body) });
let browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Tidy the page' }); await hook('stop', { hook_event_name: 'Stop' }); await sleep(800);
  check((await post('/saved', { text: 'from a page that never paired' })).status === 403 && !kept().length, 'a browser that is not paired cannot save anything');

  await post('/pair', { sid: 'one' });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`${api}/s/one`);
  const box = v.locator('#text'), save = v.locator('#saveNote');
  await box.waitFor({ timeout: 20000 }); await sleep(1000);
  const shot = async name => { if (shots) await v.screenshot({ path: path.join(shots, name + '.png') }); };
  check(await save.count() === 0, 'an empty box offers nothing to save');
  await box.pressSequentially('Use our spacing, not new numbers', { delay: 10 });
  check(!kept().length, 'typing keeps nothing');
  await shot('1-save');
  await save.click(); await sleep(700);
  check(kept().join() === 'Use our spacing, not new numbers', 'pressing Save to reuse keeps it', kept().join());
  check((fs.statSync(file).mode & 0o077) === 0, 'readable by its owner alone');
  check(/Saved\. Type \/ to use it again\./.test(await v.locator('#hint').innerText()) && await save.innerText() === 'Forget note', 'and says how to use it');

  await v.reload(); await box.waitFor({ timeout: 20000 }); await sleep(1500);
  await box.click(); await box.fill(''); await box.pressSequentially('/spac', { delay: 40 }); await sleep(800);
  const option = v.getByRole('option').first();
  check(/Use our spacing, not new numbers/.test(await option.innerText()) && /Your saved note/.test(await option.innerText()), '"/" lists it, above the skills');
  await shot('2-list');
  await box.press('Enter'); await sleep(500);
  check(await box.inputValue() === 'Use our spacing, not new numbers', 'choosing it puts it in the box, to send or change', await box.inputValue());

  await save.click(); await sleep(700);
  check(!kept().length && await save.innerText() === 'Save to reuse', 'Forget note removes it', kept().join());

  await save.click(); await sleep(700);
  const key = await v.evaluate(() => localStorage.getItem('backstage-key'));
  await post('/erase', { scope: 'project', sid: 'one' }, { 'x-backstage-key': key });
  check(kept().length === 1, 'erasing one project leaves your saved notes');
  await post('/erase', { scope: 'all', sid: 'one' }, { 'x-backstage-key': key });
  check(!kept().length && !fs.existsSync(file), 'erasing everything removes them');
  check(!errors.length, 'no errors on the page', errors.join(' | ').slice(0, 200));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch { /* gone */ }
  await sleep(300); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
