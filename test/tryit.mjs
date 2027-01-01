// Try it: after a change you use your app while Backstage records, then say whether it behaves how you wanted.
// Yes reaches the agent with your next message; no goes back with the recording. Real hooks and a real browser,
// on a made-up app in a sandbox.
//   node test/tryit.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-tryit-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47985, APP = PORT + 1000;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false, url: `http://127.0.0.1:${APP}/` } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');

// One field that complains when you leave it with something that is not an address.
const file = path.join(ws, 'index.html');
fs.writeFileSync(file, `<body style="margin:40px;font:16px sans-serif"><h1>Join</h1><label>Email <input id="email" style="font:inherit;padding:8px;width:260px"></label><p id="hint"></p>
<script>email.onblur = () => { hint.textContent = email.value && !email.value.includes('@') ? 'Enter a full email address' : ''; };</script></body>`);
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
const request = async (prompt, from, to) => {
  await hook('prompt', { prompt }); await sleep(2500);
  await edit(from, to);
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(2500);
};
const asked = () => hook('brief', { hook_event_name: 'UserPromptSubmit', prompt: 'Carry on' });
let browser;
try {
  await sleep(500);
  await hook('session', { hook_event_name: 'SessionStart' });
  await request('Check the email field', 'Join</h1>', 'Join us</h1>');
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  const card = v.locator('#tryit'), app = v.frameLocator('#app');
  const shot = async name => { if (shots) { if (await card.count()) await card.scrollIntoViewIfNeeded(); await v.screenshot({ path: path.join(shots, name + '.png') }); } };
  // Press Try it, use the field as a person would, and stop.
  const tryField = async (press, typed) => {
    await press.click(); await v.waitForSelector('#recBar', { timeout: 15000 }); await sleep(1000);
    await app.locator('#email').click(); await app.locator('#email').fill(''); await app.locator('#email').pressSequentially(typed, { delay: 40 });
    await sleep(700); await app.locator('#email').press('Tab'); await sleep(1200);
    await v.click('#stopRec');
    await v.waitForSelector('#tryYes', { timeout: 30000 });
  };

  console.log('== after a change, the offer');
  await card.waitFor({ timeout: 20000 });
  check(/Why don’t you try it\?/.test(await card.innerText()), 'under Done it asks you to try it');
  await shot('1-offer');

  console.log('\n== you try it, and it behaves');
  await tryField(v.locator('#tryBtn'), 'sai@');
  check(/Does it behave how you wanted\?/.test(await card.innerText()), 'stopping asks whether it behaves how you wanted');
  check(await v.locator('#clip').count() === 0, 'the recording has not opened the note box by itself');
  await shot('2-question');
  await v.click('#tryYes'); await sleep(2500);
  check(/You said it behaves how you wanted\./.test(await card.innerText()), 'yes is shown back');
  const told = await asked();
  check(/BS-[0-9A-F]+/.test(told) && /said it behaves as they wanted/.test(told) && /Email/.test(told), 'the agent hears it with your next message, with what you did', told.slice(0, 300));
  check(!/behaves as they wanted/.test(await asked()), 'and hears it once');

  console.log('\n== you try it, and it does not');
  await request('Make the hint friendlier', 'Enter a full email address', 'That address looks unfinished');
  await v.reload(); await card.waitFor({ timeout: 20000 }); await sleep(1500);
  check(/Why don’t you try it\?/.test(await card.innerText()), 'the next request is offered afresh');
  await tryField(v.locator('#tryBtn'), 'sai');
  await v.click('#tryNo'); await sleep(1500);
  const box = v.locator('#text');
  check(await box.getAttribute('placeholder') === 'What would you fix?' && await v.locator('#clip').count() === 1, 'no opens the note box with your recording, asking what you would fix', await box.getAttribute('placeholder'));
  await shot('3-fix');
  await box.fill('Show it while I am still typing'); await v.click('#send'); await sleep(2500);
  check(/Sent back, with your recording\./.test(await card.innerText()), 'and it says it was sent back');
  const heard = await hook('steer', { hook_event_name: 'Stop' });
  check(/Show it while I am still typing/.test(heard) && /does not behave as they wanted/.test(heard) && /The user recorded what happens/.test(heard), 'the agent gets your words, the verdict and the recording', heard.slice(0, 300));

  console.log('\n== Backstage tries it while you watch');
  await request('Call the field your email', '<label>Email ', '<label>Your email ');
  await v.reload(); await card.waitFor({ timeout: 20000 }); await sleep(1500);
  await v.click('#showBtn'); await v.waitForSelector('#tryYes', { timeout: 40000 });
  const done = await card.innerText();
  check(/Typed in “Your email”/.test(done) && /It said: That address looks unfinished/.test(done), 'it types into what changed and says what your page said back', done.slice(0, 300));
  await shot('4-shown');
  await v.click('#tryYes'); await sleep(2500);
  const saw = await asked();
  check(/watched Backstage try/.test(saw) && /after Backstage typed in/.test(saw) && !/tried your last change in their app/.test(saw), 'and the agent is told who did the trying', saw.slice(0, 400));

  console.log('\n== from the walk-through');
  await edit('Join us', 'Come and join us');
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(2500);
  await v.reload(); await v.waitForSelector('#logWalk', { timeout: 20000 }); await sleep(1500);
  await v.click('#logWalk');
  for (let i = 0; i < 8 && !(await v.locator('#walkTry').count()); i++) { await v.click('#walkNext'); await sleep(600); }
  check(await v.locator('#walkTry').count() === 1 && /Why don’t you try it\?/.test(await v.locator('#walkCard').innerText()), 'the walk-through ends by asking you to try it');
  await shot('5-walk');
  await tryField(v.locator('#walkTry'), 'sai@fern.co');
  check(/Does it behave how you wanted\?/.test(await card.innerText()), 'which records and asks the same question');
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
