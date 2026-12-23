// QA mode points your Backstage at the screen under test, so notes written there go to your chat.
// A real daemon, hooks and browser in a sandbox; the screen under test is the real QA run from this tree.
//   node test/qa-point.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), plugin = path.join(repo, 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-qapoint-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47924, QA = 47925, INNER = QA + 1;
fs.mkdirSync(home); fs.mkdirSync(ws);
const OLD = 'http://localhost:3999/';
const cfgFile = path.join(home, 'config.json');
const writeCfg = w => fs.writeFileSync(cfgFile, JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, ...w } } }));
const urlNow = () => JSON.parse(fs.readFileSync(cfgFile, 'utf8')).workspaces[ws]?.url;
writeCfg({ url: OLD });
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
fs.writeFileSync(path.join(ws, 'index.html'), '<!doctype html><h1>Pricing</h1>');
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const startQA = () => {
  const c = spawn(process.execPath, [path.join(repo, 'screen', 'qa.mjs'), String(QA)], { cwd: path.join(repo, 'screen'), env: { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_QA_WORKSPACE: ws, BACKSTAGE_QA_OUT: path.join(root, 'qa-out') }, stdio: ['ignore', 'pipe', 'pipe'] });
  c.said = ''; c.stdout.on('data', d => c.said += d); c.stderr.on('data', d => c.said += d);
  return c;
};
const ready = async c => { for (let i = 0; i < 120 && !c.said.includes('QA mode is on'); i++) await sleep(500); return c.said.includes('QA mode is on'); };
// What a killed QA leaves behind: the two rehearsals and the daemons they started. Only these two ports.
const clearRehearsals = () => {
  for (const port of [QA, INNER]) {
    try { execFileSync('pkill', ['-f', `demo.mjs ${port}`]); } catch { /* none */ }
    try { for (const pid of execFileSync('lsof', ['-ti', `tcp:${port}`], { encoding: 'utf8' }).split('\n').filter(Boolean)) process.kill(Number(pid)); } catch { /* none */ }
  }
};
let qa, browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Make the note box calmer' });
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });

  qa = startQA();
  check(await ready(qa), 'QA starts', qa.said.slice(-200));
  check(urlNow() === `http://127.0.0.1:${INNER}/s/demo`, 'your project\'s app address is the screen under test while QA runs', String(urlNow()));
  check(qa.said.includes(`127.0.0.1:${PORT}/s/one`), 'and it prints the link to this chat in your Backstage', qa.said.slice(0, 400));

  // The installed daemon shows it on the canvas, and a note written there goes to the chat.
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1400, height: 900 } }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  await v.waitForSelector('#app', { state: 'attached', timeout: 40000 });
  const inner = v.frameLocator('#app');
  await inner.locator('#text').waitFor({ timeout: 60000 }).catch(() => {});
  check(await inner.locator('#text').count() === 1, 'the canvas of your Backstage shows the screen under test, with its note box');
  await v.screenshot({ path: path.join(repo, '.context', 'qa-test', 'point.png') }).catch(() => {});
  await v.fill('#text', 'Make the Send button calmer');
  await v.click('#send');
  let got = '';
  for (let i = 0; i < 20 && !/Send button calmer/.test(got); i++) { await sleep(500); got = await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=one`)).text(); }
  check(/Send button calmer/.test(got), 'a note written there reaches the chat', got.slice(-200));

  // Stopping puts the old address back, and only if it is still the one QA set.
  qa.kill('SIGINT'); await sleep(2500);
  check(urlNow() === OLD, 'stopping QA puts the old address back', String(urlNow()));
  check(!fs.existsSync(path.join(repo, '.context', 'qa', 'pointed.json')), 'and the note of it is gone');

  // A run that was killed is put right the next time.
  qa = startQA(); await ready(qa);
  qa.kill('SIGKILL'); await sleep(1500);
  check(urlNow() === `http://127.0.0.1:${INNER}/s/demo`, 'a QA run that is killed leaves the address as it was', String(urlNow()));
  // A killed QA leaves its two rehearsals running, as any killed parent would: clear them for the next run.
  clearRehearsals();
  await sleep(1500);
  qa = startQA(); await ready(qa);
  qa.kill('SIGINT'); await sleep(2500);
  check(urlNow() === OLD, 'and the next run puts the old one back, not the killed run\'s', String(urlNow()));

  // One you changed yourself while QA ran is yours.
  qa = startQA(); await ready(qa);
  writeCfg({ url: 'http://localhost:4000/' });
  qa.kill('SIGINT'); await sleep(2500);
  check(urlNow() === 'http://localhost:4000/', 'an address you changed yourself meanwhile is left alone', String(urlNow()));

  // Backstage not on for the folder: nothing is touched.
  writeCfg({ state: 'off', url: OLD });
  qa = startQA(); await ready(qa);
  check(urlNow() === OLD && !/Your Backstage for this project/.test(qa.said) && /Critique here/.test(qa.said), 'with Backstage off for the folder, nothing is changed and the rehearsal is the place to critique');
  qa.kill('SIGINT'); await sleep(2500);
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close();
  try { qa?.kill('SIGINT'); } catch {}
  await sleep(1500);
  clearRehearsals();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
