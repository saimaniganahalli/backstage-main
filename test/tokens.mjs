// Try other values for your app's tokens, live in the canvas, and ask about them. Real daemon, proxy and browser, in a sandbox.
//   node test/tokens.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-tokens-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47964;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
// An app with design tokens on its root: a few it uses, and a long run of palette colours so the list has to stay short.
const palette = Array.from({ length: 30 }, (_, i) => `--shade-${i + 1}: hsl(${i * 12}, 60%, 50%);`).join(' ');
const page = `<!doctype html><style>:root { --brand: #ff0000; --gap: 20px; --radius: 8px; --leading: 1.5; ${palette} --font: Georgia, serif; }
body { margin: 0; font-family: sans-serif; line-height: var(--leading); } #box { width: 200px; height: 100px; background: var(--brand); border-radius: var(--radius); margin: var(--gap); }</style>
<div id="box"></div><h1>Pricing</h1><a id="next" href="/next">Next page</a>`;
fs.writeFileSync(path.join(ws, 'index.html'), page);
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
let browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  const p = { tool_name: 'Edit', tool_use_id: 'e1', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Pricing', new_string: 'Plans' } };
  await hook('pre', p); fs.writeFileSync(path.join(ws, 'index.html'), page.replace('Pricing', 'Plans')); await hook('post', p); await sleep(4000);
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  const shot = async n => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, n + '.png') }); } };
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  const mine = v.frameLocator('#app');
  await mine.locator('#box').waitFor({ timeout: 20000 }); await sleep(1200);
  const style = (prop) => mine.locator('#box').evaluate((el, p) => getComputedStyle(el)[p], prop);
  const row = name => v.locator(`#tokensPanel li[data-token="${name}"]`);
  const field = name => row(name).locator('input');
  // One kind of token shows at a time: go to the tab a token is on.
  const tab = async kind => { await v.click(`#tokensPanel [role=tab][data-kind="${kind}"]`); await sleep(250); };
  const open = async () => { if (!await v.locator('#tokensPanel').count()) { await v.click('#tokens'); await v.waitForSelector('#tokensPanel li', { timeout: 10000 }); await sleep(300); } };

  console.log('== the list');
  await open();
  const names = [];
  for (const kind of ['color', 'size', 'number']) { await tab(kind); names.push(...await v.locator('#tokensPanel li').evaluateAll(l => l.map(x => x.dataset.token))); }
  await tab('color');
  check(names.includes('--brand') && names.includes('--gap') && names.includes('--radius') && names.includes('--leading'), 'it lists the variables the app sets on its root, whatever the project', names.join(' '));
  check(!names.includes('--font') && await v.locator('#tokensPanel ul[data-kind="color"] li').count() === 31 && await v.locator('#tokensPanel ul').count() === 1, 'only colours, sizes and numbers, one kind at a time with all of it there', String(await v.locator('#tokensPanel ul[data-kind="color"] li').count()));
  check((await v.textContent('#tokensPanel [role=tab][data-kind="color"]')).includes('31') && await v.getByRole('button', { name: /^Show all/ }).count() === 0, 'each tab says how many it has, and nothing is held back behind a "show all"');
  const fits = await v.evaluate(() => { const p = document.querySelector('#tokensPanel').getBoundingClientRect(), l = document.querySelector('#tokensPanel .list .ui-scroll-viewport'); return { inside: p.bottom <= innerHeight && p.height <= 600, scrolls: l.scrollHeight > l.clientHeight, cut: [...document.querySelectorAll('#tokensPanel .name')].filter(n => n.scrollWidth > n.clientWidth).length }; });
  check(fits.inside && fits.scrolls && fits.cut === 0, 'a long list scrolls inside the panel, which stays on the screen, and no name is cut short', JSON.stringify(fits));
  const asHex = await field('--shade-3').inputValue();
  check(/^#[0-9a-f]{6}$/.test(asHex) && asHex !== '#ff0000', 'a colour written another way is shown as hex', asHex);
  await field('--shade-3').fill(asHex.toUpperCase()); await sleep(400);
  check(await v.locator('#triedN').count() === 0, 'and typing the colour it already is changes nothing');
  await v.fill('#tokenFind', 'shade-2'); await sleep(200);
  check(await v.locator('#tokensPanel li').count() >= 2 && await row('--shade-2').count() === 1 && await row('--brand').count() === 0, 'a search finds the one you mean', String(await v.locator('#tokensPanel li').count()));
  await v.fill('#tokenFind', 'gap'); await sleep(300);
  check(await row('--gap').count() === 1 && await v.locator('#tokensPanel [role=tab][aria-selected=true]').getAttribute('data-kind') === 'size', 'and takes you to the kind that has it', await v.locator('#tokensPanel [role=tab][aria-selected=true]').innerText());
  await v.fill('#tokenFind', ''); await sleep(200);
  check(await v.locator('#triedN').count() === 0, 'nothing is marked until you try something');

  console.log('\n== try values');
  await tab('size');
  await field('--gap').focus();
  for (let i = 0; i < 3; i++) await v.keyboard.press('ArrowUp');
  await sleep(500);
  check(await style('marginLeft') === '23px' && await field('--gap').inputValue() === '23px', 'Up steps a size, and your app shows it at once', await style('marginLeft'));
  await tab('color');
  await field('--brand').fill('#00ff00'); await sleep(500);
  check(await style('backgroundColor') === 'rgb(0, 255, 0)', 'a colour typed in shows in your app', await style('backgroundColor'));
  await tab('size');
  await field('--radius').fill('12p'); await sleep(500);
  check(await style('borderRadius') === '8px', 'a half-typed value changes nothing', await style('borderRadius'));
  await field('--radius').fill('url(x)'); await sleep(500);
  check(await style('borderRadius') === '8px', 'and a value of the wrong kind is left alone', await style('borderRadius'));
  await field('--radius').fill('8px'); await sleep(500);
  check((await v.textContent('#triedN')) === '2' && (await row('--gap').innerText()).includes('was 20px') && (await row('--radius').getAttribute('data-tried')) === null, 'the button counts what is tried, and a row says what it was', await v.textContent('#triedN'));
  await shot('tokens');
  const files = fs.readFileSync(path.join(ws, 'index.html'), 'utf8');
  check(files.includes('--gap: 20px') && files.includes('--brand: #ff0000'), 'nothing is written to your project');

  console.log('\n== take it back');
  await tab('color');
  await row('--brand').hover(); await v.getByRole('button', { name: 'Put --brand back' }).click(); await sleep(500);
  check(await style('backgroundColor') === 'rgb(255, 0, 0)' && (await v.textContent('#triedN')) === '1', 'one goes back to what it was', await style('backgroundColor'));

  console.log('\n== it survives a page change');
  await v.keyboard.press('Escape'); await sleep(300);
  await mine.locator('#next').click(); await sleep(2500);
  await mine.locator('#box').waitFor();
  check(await style('marginLeft') === '23px', 'a new page of your app gets the values you were trying', await style('marginLeft'));

  console.log('\n== ask');
  await open(); await tab('size');
  await row('--gap').hover(); await v.getByRole('button', { name: 'Ask about --gap' }).click(); await sleep(600);
  const typed = () => v.inputValue('#text');
  check(await typed() === 'About --gap (20px → 23px): ' && await v.evaluate(() => document.activeElement?.id) === 'text' && await v.locator('#tokensPanel').count() === 0, 'one token goes to the comment box as plain words, ready to finish, and the panel steps aside', JSON.stringify(await typed()));
  await v.keyboard.type('can this be 24?');
  await shot('ask-one');
  await v.click('#send'); await sleep(1500);
  const note = JSON.parse(await hook('steer', { hook_event_name: 'PostToolUse', tool_name: 'Read' }) || '{}').hookSpecificOutput?.additionalContext || '';
  check(note.includes('About --gap (20px → 23px): can this be 24?'), 'and reaches the agent as your own words', note.slice(0, 300));
  await open(); await tab('color');
  await field('--brand').fill('#0000ff'); await sleep(500);
  await v.click('#tokensAsk'); await sleep(500);
  const all = await typed();
  check(all.includes('Please change these tokens') && all.includes('--gap: 20px → 23px') && all.includes('--brand: #ff0000 → #0000ff') && await v.locator('#tokensPanel').count() === 0, 'Ask for these puts everything you tried in the box, with what each was', all);
  check(await mine.locator('html').evaluate(h => h.getAttribute('style') || '').then(s => s.includes('--gap') && s.includes('--brand')), 'and the values are still in your app, to look at while you write');

  console.log('\n== put them all back');
  await open();
  await v.click('#tokensReset'); await sleep(600);
  check(await style('marginLeft') === '20px' && await style('backgroundColor') === 'rgb(255, 0, 0)' && await v.locator('#triedN').count() === 0, 'Put all back leaves your app as it was', await style('marginLeft'));
  check(await mine.locator('html').evaluate(h => h.getAttribute('style') || '') === '', 'and leaves nothing behind in it');
  await shot('tokens-clean');
  await v.click('#tokens'); await sleep(500);
  check(await v.locator('#tokensPanel').count() === 0 && await v.getAttribute('#tokens', 'aria-pressed') === 'false', 'the Tokens button that opened it closes it again');

  console.log('\n== a token on the held X-ray card');
  await v.click('#xray'); await sleep(400);
  await mine.locator('#box').click({ position: { x: 20, y: 20 } }); await sleep(600);
  const asks = () => mine.locator('[data-ask]').evaluateAll(l => l.map(x => x.getAttribute('data-ask')));
  const pressable = await asks();
  check(['--brand', '--radius', '--gap'].every(t => pressable.includes(t)) && !(await mine.locator('[data-ask]').allInnerTexts()).includes('no token'), 'each token on the held card can be pressed, and "no token" is not one', pressable.join(' '));
  await shot('xray-ask');
  await mine.locator('[data-ask="--brand"]').click(); await sleep(600);
  check((await typed()).includes('About --brand (background #ff0000, on ') && await v.evaluate(() => document.activeElement?.id) === 'text', 'pressing one puts it in the comment box with the row and value it was on', await typed());
  check(await v.locator('#xrayedN').count() === 1, 'and the thing stays held');
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} finally {
  await browser?.close();
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
