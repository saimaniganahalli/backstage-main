// How controls look after you use them, and the states you can get stuck in: run against the demo.
//   node test/states.mjs
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(here, '..', 'plugin', 'node_modules', 'x.js'))('playwright-core');
const PORT = 47955, screen = `http://127.0.0.1:${PORT}/s/demo`;
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const demo = spawn(process.execPath, [path.join(here, 'demo.mjs'), String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] });
let browser;
try {
  await new Promise((resolve, reject) => { let out = ''; demo.stdout.on('data', d => { out += d; if (out.includes('demo is ready')) resolve(); }); demo.on('exit', () => reject(new Error('the demo did not start:\n' + out))); });
  await sleep(3000);
  browser = await chromium.launch();
  const errors = [];
  const fresh = async (before) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('pageerror', e => errors.push(e.message));
    await before?.(page);
    await page.goto(screen); await page.locator('#composer').waitFor(); await sleep(1500);
    return page;
  };
  const fill = (page, at) => page.locator(at).first().evaluate(e => getComputedStyle(e).backgroundColor);
  const ring = (page, at) => page.locator(at).first().evaluate(e => { const s = getComputedStyle(e); return s.outlineStyle === 'none' ? '' : `${s.outlineWidth} ${s.outlineOffset}`; });

  console.log('== a control you have used looks and answers as before');
  let page = await fresh();
  const rest = await fill(page, '#agentsBtn');
  await page.hover('#agentsBtn'); await sleep(350); const hover = await fill(page, '#agentsBtn');
  check(hover !== rest, 'a button answers the pointer', `${rest} ${hover}`);
  await page.click('#agentsBtn'); await page.keyboard.press('Escape'); await page.mouse.move(5, 890); await sleep(500);
  check(await fill(page, '#agentsBtn') === rest, 'clicked, it does not stay lit once the pointer leaves', await fill(page, '#agentsBtn'));
  await page.hover('#agentsBtn'); await sleep(350);
  check(await fill(page, '#agentsBtn') === hover, 'and it answers the pointer again', await fill(page, '#agentsBtn'));
  await page.mouse.move(5, 890);
  await page.locator('#agentsBtn').evaluate(e => e.focus({ focusVisible: true }));
  const system = await ring(page, '#agentsBtn');
  await page.locator('.trace .jump').first().evaluate(e => e.focus({ focusVisible: true }));
  check(!!system && await ring(page, '.trace .jump') === system, 'a line in the log has the same focus ring as a button', `${system} / ${await ring(page, '.trace .jump')}`);
  await page.close();

  console.log('== what you typed is yours');
  page = await fresh();
  await page.fill('#text', 'Warmer headline'); await page.reload(); await page.locator('#text').waitFor(); await sleep(1500);
  check(await page.inputValue('#text') === 'Warmer headline', 'a typed note lasts through a reload', await page.inputValue('#text'));
  await page.route('**/note', async route => { await sleep(1200); await route.fulfill({ json: { ok: true } }); });
  await page.click('#send'); await sleep(300); await page.fill('#text', 'And a bigger button'); await sleep(1800);
  check(await page.inputValue('#text') === 'And a bigger button', 'words typed while a note is going are not erased', await page.inputValue('#text'));
  await page.fill('#text', '');
  await page.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'brief.pdf', { type: 'application/pdf' })); document.querySelector('#box').dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })); });
  await sleep(300);
  check((await page.locator('#composer').innerText()).includes('Only pictures can go with a note.'), 'dropping a file that is not a picture says so');
  await page.close();

  console.log('== nothing fails without a word');
  page = await fresh(p => p.route('**/ship/pr', route => route.fulfill({ status: 409, json: { error: 'GitHub said no to that.' } })));
  await page.click('#shipBtn'); await page.locator('#createBtn:not([disabled])').click();
  await sleep(8000); // past the panel's own next look
  check(await page.getByText('GitHub said no to that.').isVisible(), 'why Ship refused is still there after it looks again');
  await page.close();

  page = await fresh();
  await page.route('**/note', route => route.fulfill({ status: 403, json: { error: 'not paired', unpaired: true } }));
  await page.route('**/api/paired', route => route.fulfill({ json: { ok: false } }));
  await page.fill('#text', 'Warmer headline'); await page.click('#send');
  check(await page.locator('#pairBtn, #pairHere').first().waitFor({ timeout: 4000 }).then(() => true, () => false), 'a screen whose pairing was dropped offers to pair again');
  await page.route('**/pair', route => route.fulfill({ json: { ok: true } }));
  await page.click('#privacyBadge'); await page.click('#privacyMore'); await page.click('#pairAgain'); await sleep(400);
  check(await page.getByRole('dialog').getByText('Pairing opened in your browser.', { exact: false }).isVisible(), 'pairing from Privacy says where it went');
  await page.close();

  console.log('== a chat that is gone');
  page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/s/erased-long-ago`);
  check(await page.locator('#missing').waitFor({ timeout: 8000 }).then(() => true, () => false), 'its link says nothing is kept, and offers the way back');
  await page.close();
  check(!errors.length, 'no errors in the screen', errors.slice(0, 3).join(' | '));
} catch (e) {
  failed++; console.log('FAIL  the checks did not finish  (' + e.message.split('\n')[0] + ')');
} finally {
  await browser?.close().catch(() => {});
  demo.kill('SIGINT'); await sleep(2000);
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
