// The Backstage button on one of your own pages: put there by the bookmark, opens that page in Backstage.
//   node test/fab.mjs
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(repo, 'plugin', 'package.json'));
const { chromium } = require('playwright-core');
const PORT = 47926, SHOP = PORT + 1000, OTHER = PORT + 1500;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };

let demo, browser, other;
try {
  demo = spawn(process.execPath, [path.join(repo, 'test', 'demo.mjs'), String(PORT)], { stdio: 'ignore' });
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok && (await fetch(`http://127.0.0.1:${SHOP}/`)).ok) break; } catch { /* not yet */ } await sleep(500); }
  const base = `http://127.0.0.1:${PORT}`;

  console.log('== the bookmark page');
  const page = await (await fetch(`${base}/fab`)).text();
  const href = (page.match(/class="mark" href="([^"]+)"/) || [])[1]?.replace(/&quot;/g, '"').replace(/&amp;/g, '&') || '';
  check(href.startsWith('javascript:') && decodeURIComponent(href).includes(`127.0.0.1:${PORT}"+'/fab.js`), 'one bookmark, pointing at this Backstage');
  check(/Nothing is added to your project/.test(page) && !/<script/.test(page), 'it says nothing is added to the project, and has no script of its own');
  const code = decodeURIComponent(href.slice('javascript:'.length));

  console.log('\n== on a page of the app');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1200, height: 800 } }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(`http://127.0.0.1:${SHOP}/pricing?plan=2`);
  const fab = () => v.locator('#backstage-fab').count();
  check(await fab() === 0, 'nothing is on the page until the bookmark is pressed');
  const made = await (await fetch(`${base}/fab.js?host=127.0.0.1&port=${SHOP}&path=/`)).text();
  check(/\/s\/demo\?page=%2F/.test(made), 'for a page of the connected app, the button is made to open Backstage on this chat and that page');
  await v.evaluate(code); await v.waitForSelector('#backstage-fab', { state: 'attached', timeout: 5000 });
  const btn = v.locator('#backstage-fab >> role=button');
  check(await btn.getAttribute('aria-label') === 'Open this page in Backstage', 'the button has a name');
  const box = await btn.boundingBox(), vp = v.viewportSize();
  check(box && box.width >= 44 && box.height >= 44 && vp.width - box.x - box.width <= 20 && vp.height - box.y - box.height <= 20, 'it is a 44 px button at the bottom right', JSON.stringify(box));
  let reached = false;
  for (let i = 0; i < 15 && !reached; i++) { await v.keyboard.press('Tab'); reached = await v.evaluate(() => !!document.getElementById('backstage-fab').shadowRoot.activeElement); }
  check(reached, 'it can be reached with the keyboard');
  const opened = v.context().waitForEvent('page', { timeout: 8000 });
  await btn.click();
  const b = await opened; await b.waitForLoadState('domcontentloaded');
  check(new URL(b.url()).pathname === '/s/demo', 'pressing it opens Backstage on this project', b.url());
  const frame = b.frameLocator('#app');
  await frame.locator('h1, p, body').first().waitFor({ timeout: 20000 });
  await sleep(1500);
  const at = b.frames().map(f => f.url()).find(u => /\/pricing/.test(u));
  check(!!at && /plan=2/.test(at), 'with the canvas on that very page, query and all', b.frames().map(f => f.url()).join(' '));
  check(!new URL(b.url()).search, 'and the address is tidied afterwards, so a refresh does not repeat it', b.url());
  await v.evaluate(code); await sleep(200);
  check(await fab() === 0, 'pressing the bookmark again takes the button away');

  console.log('\n== where it should not');
  const elsewhere = await (await fetch(`${base}/fab.js?host=example.com&port=443&path=/`)).text();
  check(/only works on pages that run on this computer/.test(elsewhere) && !/\?page=/.test(elsewhere), 'a page that is not on this computer is told so, and given no way in');
  const unknown = await (await fetch(`${base}/fab.js?host=localhost&port=${OTHER}&path=/`)).text();
  check(/not on for the project that runs this page/.test(unknown) && !/\/s\//.test(unknown), 'a page of some other project says Backstage is not on for it, and does not open another project');
  const sneaky = await (await fetch(`${base}/fab.js?host=127.0.0.1&port=${SHOP}&path=//evil.example/x`)).text();
  check(!/evil\.example/.test(sneaky) && /\?page=%2F"/.test(sneaky), 'a path that tries to leave is turned into the first page');
  other = await browser.newPage();
  await other.goto(`http://127.0.0.1:${SHOP}/`);
  await other.setContent('<iframe id="i" src="about:blank"></iframe>');
  await other.evaluate(`(() => { const f = document.getElementById('i'); f.contentWindow.eval(${JSON.stringify(code)}); })()`).catch(() => {});
  await sleep(500);
  check(await other.locator('#backstage-fab').count() === 0 && await other.frames()[1]?.locator('#backstage-fab').count() === 0, 'inside a frame, no button (so none inside Backstage\'s own canvas)');
  const unreachable = await v.evaluate(() => new Promise(r => { const s = document.createElement('script'); s.src = 'http://127.0.0.1:9/fab.js'; s.onerror = () => r('error'); s.onload = () => r('loaded'); document.head.append(s); }));
  check(unreachable === 'error', 'a script that cannot load is an error the bookmark can say so about (it alerts in plain words)');
  check(/Backstage could not be reached from this page/.test(code), 'and the bookmark carries those words');

  const usage = await (await fetch(`${base}/api/usage`)).json();
  check(JSON.stringify(usage).includes('"fab"'), 'it is counted on the Usage page', '');
  check(!errors.length, 'no errors on the page', errors.join(' | ').slice(0, 200));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close();
  try { demo?.kill('SIGINT'); } catch { /* gone */ }
  await sleep(1500);
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
