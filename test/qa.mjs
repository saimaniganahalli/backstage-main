// QA mode (npm run qa): the Backstage screen is shown inside a Backstage, and an edit to its source reloads it by itself.
// Starts the real thing and edits screen/src/Comment.tsx for a moment (put back when it ends), so run it from a
// copy of the repository when others are working in the same folder.
//   node test/qa.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(repo, 'plugin', 'package.json'));
const { chromium } = require('playwright-core');
const PORT = 47922, INNER = PORT + 1;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };

const file = path.join(repo, 'screen', 'src', 'Comment.tsx');
const original = fs.readFileSync(file, 'utf8');
const dfile = path.join(repo, 'screen', 'design', 'pages', 'system.tsx');
const doriginal = fs.readFileSync(dfile, 'utf8');
const DMARK = 'Switch Light and Dark in the sidebar to compare.';
const MARK = 'What needs fixing? Type / to pick a skill.';
const hash = dir => crypto.createHash('sha1').update(['screen.js', 'screen.css', 'index.html'].map(f => fs.readFileSync(path.join(dir, f))).join('')).digest('hex');
const shipped = path.join(repo, 'plugin', 'lib', 'screen'), shippedBefore = hash(shipped);
let qa, browser;
const down = async () => { try { qa?.kill('SIGINT'); } catch { /* gone */ } await sleep(1500); };
try {
  // npm run qa lives in screen/. A repository that also has a package.json at its top forwards to it.
  const top = path.join(repo, 'package.json');
  const scripts = [JSON.parse(fs.readFileSync(path.join(repo, 'screen', 'package.json'), 'utf8')).scripts, ...(fs.existsSync(top) ? [JSON.parse(fs.readFileSync(top, 'utf8')).scripts] : [])];
  check(scripts.every(s => /qa/.test(s?.qa || '')), 'npm run qa is a script in screen/, and at the top of the repository where there is a package.json there', JSON.stringify(scripts.map(s => s?.qa)));

  const out = path.join(repo, '.context', 'qa-test', 'screen');
  qa = spawn(process.execPath, [path.join(repo, 'screen', 'qa.mjs'), String(PORT)], { cwd: path.join(repo, 'screen'), env: { ...process.env, BACKSTAGE_QA_OUT: out, BACKSTAGE_HOME: path.join(repo, '.context', 'qa-test', 'home') }, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = ''; qa.stdout.on('data', d => said += d); qa.stderr.on('data', d => said += d);
  for (let i = 0; i < 90 && !said.includes('QA mode is on'); i++) await sleep(500);
  check(said.includes('QA mode is on') && said.includes(`127.0.0.1:${PORT}/s/demo`) && said.includes(`127.0.0.1:${INNER}/s/demo`), 'it starts both instances and prints the two links', said.slice(-200));

  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1400, height: 900 } }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(`http://127.0.0.1:${PORT}/s/demo`);
  await v.waitForSelector('#app', { state: 'attached', timeout: 30000 });
  const shell = v.frameLocator('#app');
  await shell.locator('#text').waitFor({ timeout: 30000 });
  check(await shell.locator('#text').getAttribute('placeholder') === MARK, 'the canvas of the first shows the shell itself, with its note box', await shell.locator('#text').getAttribute('placeholder'));
  check(await shell.locator('.canvas, #app, header').count() > 0 && await shell.locator('#send').count() === 1, 'a screen with its own canvas and Send, inside the canvas');
  await v.screenshot({ path: path.join(repo, '.context', 'qa-test', 'nested.png') }).catch(() => {});

  const alone = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await alone.goto(`http://127.0.0.1:${INNER}/s/demo`); await alone.waitForSelector('#text');
  const marks = { outer: () => shell.locator('#text').getAttribute('placeholder'), alone: () => alone.locator('#text').getAttribute('placeholder') };
  const when = async (get, want, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if ((await get()) === want) return Date.now() - t0; } catch { /* reloading */ } await sleep(150); } return -1; };

  // An edit to the source, with nobody touching either page.
  fs.writeFileSync(file, original.replace(MARK, MARK + ' QA'));
  const a = await when(marks.alone, MARK + ' QA'), b = await when(marks.outer, MARK + ' QA');
  check(a >= 0 && b >= 0, 'an edit to the source shows on the shell alone, and on the shell inside the canvas, with no refresh', `${a} ms, ${b} ms`);
  check(a >= 0 && a < 8000, 'and quickly', `${a} ms`);

  // A build that fails leaves what was there, and says so.
  fs.writeFileSync(file, original.replace(MARK, MARK + ' QA') + '\nthis is not code {{{\n');
  await sleep(2500);
  const bar = await alone.locator('[role="status"]:has-text("did not build")').count();
  check(bar === 1 && (await marks.alone()) === MARK + ' QA', 'a build that fails keeps the last good screen and says so in plain words', `${bar} ${await marks.alone()}`);
  fs.writeFileSync(file, original.replace(MARK, MARK + ' QA again'));
  const c = await when(marks.alone, MARK + ' QA again');
  check(c >= 0 && await alone.locator('[role="status"]:has-text("did not build")').count() === 0, 'mended, the page reloads and the notice goes', `${c} ms`);

  // The design system can be critiqued the same way: in the canvas of the first, and alone, and it reloads on a save too.
  await v.fill('#address', '/design-system/'); await v.press('#address', 'Enter');
  const dframe = () => v.frames().find(f => /\/design-system\//.test(f.url()));
  const dsays = () => dframe()?.evaluate(() => document.body.innerText).then(t => t.includes('QA edit') ? 'edited' : /Colours/.test(t) ? 'plain' : 'none').catch(() => 'none');
  const dwhen = async (want, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await dsays()) === want) return Date.now() - t0; await sleep(150); } return -1; };
  check(await dwhen('plain') >= 0, 'the design system opens in the canvas of the first, from its address bar');
  const dalone = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await dalone.goto(`http://127.0.0.1:${INNER}/design-system/`); await dalone.waitForSelector('h1');
  fs.writeFileSync(dfile, doriginal.replace(DMARK, DMARK + ' QA edit'));
  const d1 = await dwhen('edited'), d2 = await (async () => { const t0 = Date.now(); while (Date.now() - t0 < 15000) { if ((await dalone.evaluate(() => document.body.innerText).catch(() => '')).includes('QA edit')) return Date.now() - t0; await sleep(150); } return -1; })();
  check(d1 >= 0 && d2 >= 0, 'an edit to a design-system page shows inside the canvas and on its own page, with no refresh', `${d1} ms, ${d2} ms`);

  check(!errors.length, 'no errors on the page', errors.join(' | ').slice(0, 200));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  fs.writeFileSync(file, original); fs.writeFileSync(dfile, doriginal);
  await browser?.close();
  await down();
  fs.rmSync(path.join(repo, '.context', 'qa-test', 'screen'), { recursive: true, force: true });
  check(hash(shipped) === shippedBefore, 'the screen that ships (plugin/lib/screen) was not touched');
  const open = await Promise.all([PORT, INNER].map(p => fetch(`http://127.0.0.1:${p}/health`).then(() => true, () => false)));
  check(!open.some(Boolean), 'stopping it stops both instances', JSON.stringify(open));
  check(fs.readFileSync(file, 'utf8') === original && fs.readFileSync(dfile, 'utf8') === doriginal, 'the sources are back as they were');
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
