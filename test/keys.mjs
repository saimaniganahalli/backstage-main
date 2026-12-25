// Keyboard shortcuts for the screen's actions. Real daemon, proxy and browser, in a sandbox.
//   node test/keys.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-keys-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47979;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const page = '<!doctype html><h1>Pricing</h1><p>Plans for everyone.</p><button>Buy</button>';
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
  // Many requests in one chat, as a long-running chat has: twelve quick ones, then the two the rest of this test uses.
  for (let i = 1; i <= 12; i++) {
    await hook('prompt', { prompt: `Earlier request ${i}` });
    const look = { tool_name: 'Read', tool_use_id: `r${i}`, tool_input: { file_path: path.join(ws, 'index.html') } };
    await hook('pre', look); await hook('post', look);
    await hook('stop', { hook_event_name: 'Stop' });
  }
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  const p = { tool_name: 'Edit', tool_use_id: 'e1', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Pricing', new_string: 'Plans' } };
  await hook('pre', p); fs.writeFileSync(path.join(ws, 'index.html'), page.replace('Pricing', 'Plans')); await hook('post', p); await sleep(4000);
  await hook('stop', { hook_event_name: 'Stop' });
  // A second request in the same chat, so the strip has more than one to show.
  await hook('prompt', { prompt: 'Make the buy button friendlier' });
  const p2 = { tool_name: 'Edit', tool_use_id: 'e2', tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Buy', new_string: 'Get started' } };
  await hook('pre', p2); fs.writeFileSync(path.join(ws, 'index.html'), fs.readFileSync(path.join(ws, 'index.html'), 'utf8').replace('Buy', 'Get started')); await hook('post', p2); await sleep(4000);
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const v = await context.newPage(), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  const shot = async n => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, n + '.png') }); } };
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  await v.frameLocator('#app').locator('h1').waitFor({ timeout: 20000 });
  await v.waitForSelector('#measure', { timeout: 20000 }); await sleep(800);
  const pressed = id => v.getAttribute('#' + id, 'aria-pressed');
  const used = () => { try { return Object.values(JSON.parse(fs.readFileSync(path.join(home, 'usage.json'), 'utf8')).days).reduce((n, d) => n + (d.shortcut || 0), 0); } catch { return 0; } };

  console.log('== the list');
  await v.keyboard.press('Shift+?'); await v.waitForSelector('#keys', { timeout: 5000 });
  // Each key is a keycap with its words in a label (Shift is an icon): the list reads as the label, then what it does.
  const listed = await v.evaluate(() => [...document.querySelectorAll('#keys p.item')].map(p => (p.querySelector('[role=img]')?.getAttribute('aria-label') || '') + ' ' + p.textContent).join('\n')).then(t => 'Keyboard shortcuts\n' + t);
  check(/Keyboard shortcuts/.test(listed) && /\bM\b[\s\S]*Measure/.test(listed) && /Shift plus S[\s\S]*Ship/.test(listed) && /Spotlight/.test(listed) && /Snap a section/.test(listed) && /Record/.test(listed) && /Command plus Shift plus C/.test(listed) && /Keep or undo an edit/.test(listed), 'a question mark lists the keys, with the ones that were already there', listed.replace(/\s+/g, ' ').slice(0, 200));
  await sleep(700); // the dialog fades in
  await shot('list');
  // The list is longer than a short window: the last key has to be reachable by scrolling, not cut off.
  const last = await v.evaluate(() => {
    const body = document.querySelector('#keys .doc-body'), end = [...document.querySelectorAll('#keys p.item')].at(-1);
    if (!body || !end) return null;
    const before = end.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom;
    body.scrollTop = body.scrollHeight;
    const after = end.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 1;
    return { before, after, overflow: getComputedStyle(body).overflowY, text: end.textContent };
  });
  check(!!last && (last.before || (last.after && /auto|scroll/.test(last.overflow))), 'every key in the list can be reached: it scrolls if the window is short', JSON.stringify(last));
  await v.evaluate(() => { const b = document.querySelector('#keys .doc-body'); if (b) b.scrollTop = 0; });
  await v.keyboard.press('Escape'); await sleep(400);
  check(await v.locator('#keys').count() === 0, 'and Escape puts it away');

  console.log('\n== tools');
  await v.keyboard.press('m'); await sleep(500);
  check(await pressed('measure') === 'true', 'M turns Measure on', String(await pressed('measure')));
  await v.keyboard.press('m'); await sleep(500);
  check(await pressed('measure') === 'false', 'and pressing it again turns it off');
  await v.keyboard.press('x'); await sleep(500);
  check(await pressed('xray') === 'true', 'X turns X-ray on');
  await v.keyboard.press('x'); await sleep(300);
  await v.keyboard.press('t'); await sleep(500);
  check(await pressed('tokens') === 'true', 'T opens Tokens');
  await v.keyboard.press('t'); await sleep(300);
  check(await v.getAttribute('#measure', 'aria-keyshortcuts') === 'M' && await v.getAttribute('#shipBtn', 'aria-keyshortcuts') === 'Shift+S', 'each button says its key to a screen reader');
  const tips = await Promise.all(['measure', 'xray', 'tokens', 'shipBtn'].map(id => v.getAttribute('#' + id, 'title')));
  check(/\(M\)$/.test(tips[0] || '') && /\(X\)$/.test(tips[1] || '') && /\(T\)$/.test(tips[2] || '') && /\(Shift S\)$/.test(tips[3] || ''), 'and its hover text shows the key, once', tips.join(' | '));

  console.log('\n== panels and views');
  await v.keyboard.press('Shift+S'); await v.waitForSelector('#ship', { timeout: 5000 });
  check(await v.locator('#ship').count() > 0, 'Shift S opens Ship');
  await v.keyboard.press('m'); await sleep(400);
  check(await pressed('measure') === 'false', 'a letter on its own waits while a panel is open, since the tools are behind it');
  await v.keyboard.press('Shift+S'); await sleep(600);
  check(await v.locator('#ship').count() === 0, 'and Shift S closes it again');
  await v.keyboard.press('Shift+M'); await v.waitForSelector('#models', { timeout: 5000 });
  check(true, 'Shift M opens Models');
  await v.keyboard.press('Shift+M'); await sleep(500);
  await v.keyboard.press('2'); await sleep(600);
  if (await v.locator('#walkCard').count()) { await v.keyboard.press('Escape'); await sleep(600); }
  check(await pressed('modeBoth') === 'true', '2 shows before and after', String(await pressed('modeBoth')));
  await v.keyboard.press('3'); await sleep(600);
  check(await pressed('modeShot') === 'true', 'and 3, inside it, shows where it changed', String(await pressed('modeShot')));
  await v.keyboard.press('1'); await sleep(600);
  check(await pressed('modeLive') === 'true', 'and 1 goes back to live');

  console.log('\n== the strip under the canvas');
  const marks = await v.locator('.track-mark, #walkBar .seg').count();
  check(marks > 0, 'the strip is never empty: a finished request shows as its steps, and work that did not change the screen as marks on the track', String(marks));
  check(await v.locator('#requests, .requests, .req').count() === 0, 'there are no request bubbles in the strip: the picker above the log is where a request is chosen');
  await v.click('#req'); await sleep(500);
  const rowsOf = await v.evaluate(() => [...document.querySelectorAll('[role="option"]')].map(o => ({ lead: o.querySelector('.opt-lead')?.textContent, h: Math.round(o.getBoundingClientRect().height), tip: o.getAttribute('title') })));
  check(rowsOf.filter(r => r.lead).length === 10 && rowsOf.length === 11 && rowsOf.every(r => !r.lead || (/^REQ-\d+$/.test(r.lead) && r.h <= 56)), 'the list shows ten requests and a way to the rest, each a tag and at most two lines of words', JSON.stringify(rowsOf.slice(0, 2)) + ' max ' + Math.max(...rowsOf.map(r => r.h)));
  await shot('picker');
  await v.click('[role="option"]:has-text("4 older")'); await sleep(500);
  check(await v.locator('[role="option"] .opt-lead').count() === 4, 'turning to the older ones keeps the list open and shows the rest');
  await v.click('[role="option"]:has-text("REQ-3")'); await sleep(900);
  check(/Earlier request 3/.test(await v.innerText('#req')), 'choosing a row goes to that request', await v.innerText('#req'));
  await v.click('#req'); await sleep(400); await v.click('[role="option"]:has-text("Newer")'); await sleep(400); await v.click('[role="option"]:has-text("REQ-14")'); await sleep(900);
  await shot('strip');
  const cols = await v.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(); const f = r('.frame'), a = r('.record'), p = r('.player'); return { frame: [f.top, f.bottom, f.width], record: [a.top, a.bottom, a.width], player: p.top }; });
  check(Math.abs(cols.frame[0] - cols.record[0]) <= 2 && Math.abs(cols.frame[1] - cols.record[1]) <= 2, 'the canvas card and the activity panel start and end on the same lines', JSON.stringify(cols));
  check(cols.record[2] >= 360 && cols.record[2] <= 400, 'the activity panel is 360 to 400 wide, so the canvas gets the rest', JSON.stringify(cols.record));
  check(cols.player - cols.frame[1] < 40, 'and little is left empty between them and the timeline', String(cols.player - cols.frame[1]));

  console.log('\n== the header and the canvas bar');
  const header = await v.evaluate(() => [...document.querySelectorAll('header .brand, header .right button, header .right a')].map(b => b.id || b.textContent));
  check(!header.includes('histBtn') && header.includes('shipBtn') && header.includes('agentsBtn') && header.includes('moreBtn') && !header.includes('modelsBtn') && !header.includes('usageBtn'), 'the header keeps Ship and Agents, has no Draft, and Models and Usage are behind the Backstage name', header.join(' '));
  await shot('header');
  await v.click('#moreBtn'); await v.waitForSelector('#moreMenu', { timeout: 5000 }); await sleep(500);
  await shot('menu');
  const rows = await v.evaluate(() => [...document.querySelectorAll('#moreMenu [role=menuitem]')].map(r => ({ text: r.textContent, keys: r.querySelector('[role=img]')?.getAttribute('aria-label') || '', icon: !!r.querySelector('.keycap svg'), pill: r.querySelector('.version')?.textContent || '' })));
  check(rows.length === 4 && /Privacy/.test(rows[3].text) && !rows[3].keys && /Models/.test(rows[0].text) && rows[0].keys === 'Shift plus M' && rows[0].icon && /Usage/.test(rows[1].text) && rows[1].keys === 'Shift plus U' && /Keyboard shortcuts/.test(rows[2].text), 'the menu lists Models, Usage and the keyboard shortcuts with their keys as keycaps (Shift is an icon), then Privacy', JSON.stringify(rows));
  const foot = await v.textContent('#versionNow');
  check(/Backstage v\d+\.\d+\.\d+.*up to date/.test(foot), 'and a quiet last line says which Backstage this is', foot);
  const mono = await v.evaluate(() => getComputedStyle(document.querySelector('#moreMenu .keycap')).fontFamily + ' | ' + getComputedStyle(document.querySelector('#versionPill')).fontFamily);
  check(/Geist Mono/.test(mono.split(' | ')[0]) && /Geist Mono/.test(mono.split(' | ')[1]), 'keys and the version are set in Geist Mono', mono);
  await v.click('#keysBtn'); await v.waitForSelector('.key-groups', { timeout: 5000 });
  check(true, 'its Keyboard shortcuts row opens the list');
  await v.keyboard.press('Escape'); await sleep(400);
  await v.keyboard.press('Shift+M'); await v.waitForSelector('#models', { timeout: 5000 });
  const under = await v.evaluate(() => { const a = document.getElementById('moreBtn').getBoundingClientRect(), b = document.getElementById('models').getBoundingClientRect(); return b.top >= a.bottom - 1 && Math.abs(b.left - a.left) < 40; });
  check(under, 'Shift M opens Models under the Backstage name, with the menu closed');
  await v.keyboard.press('Shift+M'); await sleep(500);
  await v.keyboard.press('Shift+D'); await sleep(400);
  check(await v.locator('#history').count() === 0, 'Shift D, the old Draft key, opens nothing');
  const bar = await v.evaluate(() => ({ tools: [...document.querySelectorAll('.frame-bar .tools button')].map(b => ({ id: b.id, label: getComputedStyle(b.querySelector('.label') || b).display, name: b.getAttribute('aria-label') })), menu: !!document.querySelector('.frame-bar [aria-haspopup="menu"]'), foot: [...document.querySelectorAll('#foot .page-tools > *')].map(b => b.id), pill: ['.device', '.tools'].map(q => { const e = document.querySelector('.frame-bar ' + q); return !!e && getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'; }) }));
  check(bar.tools.length === 4 && bar.tools.every(t => t.label === 'none' && t.name) && !bar.menu, 'the canvas bar has its four tools as named icons, and nothing folded behind a menu', JSON.stringify(bar));
  check(bar.foot.join() === 'full,page' && bar.pill.every(Boolean), 'the page actions are at the foot, and the sizes and the tools are each one joined group', JSON.stringify(bar));

  console.log('\n== Spotlight, Snap and Record: C, P and R, with the note box closed');
  await v.keyboard.press('c'); await v.waitForSelector('#pickHint', { timeout: 5000 });
  check(true, 'C starts Spotlight, opening the note box first to press its button');
  await v.keyboard.press('Escape'); await sleep(500);
  check(await v.locator('#pickHint').count() === 0, 'and Escape ends it');
  await v.keyboard.press('p'); await v.waitForSelector('#snapLayer', { timeout: 5000 });
  check(true, 'P starts Snap, ready to drag a box');
  await v.keyboard.press('Escape'); await sleep(500);
  check(await v.locator('#snapLayer').count() === 0, 'and Escape ends it');
  await v.keyboard.press('Escape'); await sleep(400); // the note box comes back after a snap, and Escape puts it away
  await v.keyboard.press('r'); await v.waitForSelector('#recBar', { timeout: 5000 });
  check(true, 'R starts a recording');
  await v.keyboard.press('Escape'); await sleep(1500);

  console.log('\n== a picture of the page on the clipboard');
  await v.evaluate(() => navigator.clipboard.writeText('before'));
  await v.keyboard.press('Control+Shift+C');
  const toasted = () => v.evaluate(() => [...document.querySelectorAll('[data-sonner-toast]')].map(t => t.textContent).join(' / '));
  for (let i = 0; i < 60 && !/Copied|Could not|cannot/.test(await toasted()); i++) await sleep(500);
  check(/Copied a picture of the page/.test(await toasted()), 'and says so', await toasted());
  const copied = await v.evaluate(async () => { try { const [i] = await navigator.clipboard.read(); const t = i.types.find(x => x === 'image/png'); return t ? (await i.getType(t)).size : 0; } catch (e) { return String(e); } });
  check(typeof copied === 'number' && copied > 2000, 'Cmd or Ctrl Shift C puts a picture of the page on the clipboard', String(copied));

  console.log('\n== typing and the note box');
  await v.keyboard.press('Escape'); await sleep(400);
  await v.focus('#text');
  await v.keyboard.type('mxs? 123');
  check(await v.inputValue('#text') === 'mxs? 123' && await pressed('measure') === 'false' && await v.locator('#keys').count() === 0, 'what you type is only text: no tool, panel or list opens', await v.inputValue('#text'));
  await v.keyboard.press('Escape'); await sleep(300);
  await v.evaluate(() => document.activeElement?.blur());
  await v.keyboard.press('Control+m'); await sleep(300);
  check(await pressed('measure') === 'false', 'with Control held, the key is the browser\'s, not Backstage\'s');
  check(used() >= 8, 'each use is counted as a shortcut', String(used()));

  console.log('\n== the bar between the two columns');
  await v.keyboard.press('Escape'); await sleep(300);
  const wide = () => v.evaluate(() => Math.round(document.querySelector('.record')?.getBoundingClientRect().width || 0));
  const w0 = await wide();
  const grip = await v.locator('#splitter').boundingBox();
  const mid = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 };
  await v.mouse.move(mid.x, mid.y); await v.mouse.down(); await v.mouse.move(mid.x - 60, mid.y, { steps: 6 }); await v.mouse.up(); await sleep(300);
  const w1 = await wide();
  check(Math.abs(w1 - (w0 + 60)) <= 2, 'dragging the bar left makes the activity panel wider by as far as it went', `${w0} -> ${w1}`);
  await v.focus('#splitter'); await v.keyboard.press('ArrowRight'); await sleep(200);
  const w2 = await wide();
  check(w2 === w1 - 16 && await v.getAttribute('#splitter', 'aria-valuenow') === String(w2), 'the arrow keys move it by a step, and say how wide it is', `${w1} -> ${w2}`);
  await v.keyboard.press('Home'); await sleep(200);
  // The card keeps its shape and the columns run edge to edge, so the narrowest is what the window leaves over, never under 320.
  const edge = () => v.evaluate(() => { const r = q => document.querySelector(q)?.getBoundingClientRect(); const s = r('.stage'), f = r('.frame'), a = r('.record'); return Math.abs(f.left - s.left) <= 2 && Math.abs(a.right - s.right) <= 2; });
  check(await wide() >= 320 && await edge(), 'Home is the narrowest the window allows, and both columns still run edge to edge', String(await wide()));
  const head = await v.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), a = r('.record-head .request'), t = r('.record-head [role=tablist]'); return { sameRow: Math.abs((a.top + a.bottom) / 2 - (t.top + t.bottom) / 2) < 6, apart: t.left >= a.right - 1, picker: Math.round(a.width) }; });
  check(head.sameRow && head.apart && head.picker >= 120, 'at the narrowest, the request list and Activity/Summary are still on one row, the tabs not pushed under it', JSON.stringify(head));
  const aligned = () => v.evaluate(() => { const r = q => document.querySelector(q)?.getBoundingClientRect(); const f = r('.frame'), a = r('.record'); return [Math.abs(f.top - a.top) <= 2, Math.abs(f.bottom - a.bottom) <= 2]; });
  check((await aligned()).every(Boolean), 'at any width the two columns still start and end on the same lines', JSON.stringify(await aligned()));
  await v.keyboard.press('Enter'); await sleep(400);
  check(await v.locator('.record').isHidden() && await v.locator('#splitter').isVisible() && await v.getAttribute('#splitter', 'aria-valuetext') === 'Hidden', 'Enter hides the activity panel and the bar stays to bring it back');
  await v.dblclick('#splitter'); await sleep(400);
  check(await v.locator('.record').isVisible() && await wide() >= 320 && await edge(), 'a double press brings it back as it was', String(await wide()));
  await v.focus('#splitter'); await v.keyboard.press('End'); await sleep(200);
  check(await wide() <= 720 && await wide() > 320, 'End is the widest, and it never takes more than 720 or 60 percent of the room', String(await wide()));
  await v.focus('#splitter'); await v.keyboard.press('Home'); await v.keyboard.press('ArrowLeft'); await v.keyboard.press('ArrowLeft'); await v.keyboard.press('ArrowLeft'); await v.keyboard.press('ArrowLeft'); await v.keyboard.press('ArrowLeft'); await sleep(200);
  check(await v.evaluate(() => localStorage.getItem('backstage.panel')) === String(await wide()), 'the width is remembered', String(await wide()));
  // Snapping: a drag that ends near one of the set widths rests on it.
  await v.focus('#splitter'); await v.keyboard.press('End'); await sleep(200);
  const g2 = await v.locator('#splitter').boundingBox(), m2 = { x: g2.x + g2.width / 2, y: g2.y + g2.height / 2 };
  const before = await wide();
  await v.mouse.move(m2.x, m2.y); await v.mouse.down(); await v.mouse.move(m2.x + (before - 485), m2.y, { steps: 6 }); await v.mouse.up(); await sleep(300);
  check(await wide() === 480, 'a drag that ends near a set width (here 485) settles on it (480)', String(await wide()));
  const level = await v.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), a = r('.record'), f = r('.frame'); return { panel: [a.top, a.bottom], card: [f.top, f.bottom] }; });
  check(Math.abs(level.card[0] - level.panel[0]) <= 2 && Math.abs(level.card[1] - level.panel[1]) <= 2, 'with a wide panel the card and the panel still start and end on the same lines', JSON.stringify(level));
  await v.focus('#splitter'); await v.keyboard.press('Home');
  await v.evaluate(() => document.activeElement?.blur()); await v.keyboard.press('e'); await sleep(400);
  check(await v.locator('.record').isHidden() && await v.locator('#expand').count() === 0, 'the key E hides the activity panel, and there is no Expand button any more');
  await v.keyboard.press('e'); await sleep(400);
  check(await v.locator('.record').isVisible(), 'and shows it again');
  await v.evaluate(() => { localStorage.removeItem('backstage.panel'); }); await v.reload(); await v.frameLocator('#app').locator('h1').waitFor({ timeout: 20000 }); await sleep(800);

  console.log('\n== panels close the same way');
  const closes = async (name, open, panel) => {
    await open(); await v.waitForSelector(panel, { timeout: 5000 });
    await v.mouse.click(700, 20); await sleep(500);
    check(await v.locator(panel).count() === 0, `${name}: a press outside closes it`);
    await open(); await v.waitForSelector(panel, { timeout: 5000 });
    await v.keyboard.press('Escape'); await sleep(500);
    check(await v.locator(panel).count() === 0, `${name}: Escape closes it`);
  };
  for (const [name, id, panel] of [['Agents', '#agentsBtn', '#agents'], ['Ship', '#shipBtn', '#ship']]) {
    await closes(name, () => v.click(id), panel);
    await v.click(id); await v.waitForSelector(panel, { timeout: 5000 });
    await v.click(id); await sleep(700);
    check(await v.locator(panel).count() === 0, `${name}: pressing its button again closes it (it used to open again straight away)`);
  }
  await closes('Models', () => v.keyboard.press('Shift+M'), '#models');

  console.log('\n== hints on hover and focus');
  await v.mouse.move(5, 400); await sleep(300);
  const tip = () => v.evaluate(() => { const t = document.querySelector('.moment-tip'); return t && t.getBoundingClientRect().width > 0 ? t.textContent : null; });
  await v.hover('#measure');
  for (let i = 0; i < 20 && !(await tip()); i++) await sleep(150);
  check(await tip() === await v.evaluate(() => 'Check sizes and spacing (M)'), 'resting on Measure shows a themed hint with its key', String(await tip()));
  check(await v.getAttribute('#measure', 'title') === null && !!(await v.getAttribute('#measure', 'aria-describedby')), 'the browser\'s own hint is held back and the control points at the hint');
  await v.mouse.move(5, 400); await sleep(500);
  check(await tip() === null && await v.getAttribute('#measure', 'title') === 'Check sizes and spacing (M)' && await v.getAttribute('#measure', 'aria-describedby') === null, 'moving away hides it and puts everything back');
  await v.focus('#measure'); await v.keyboard.press('Tab');
  for (let i = 0; i < 20 && !(await tip()); i++) await sleep(150);
  check(/spacing and type of anything \(X\)/.test(String(await tip())), 'keyboard focus shows it at once', String(await tip()));
  await v.keyboard.press('Escape'); await sleep(400);
  check(await tip() === null, 'Escape closes it');
  // The note box at its narrowest shows its tools as icons: each says what it is when you rest on it.
  await v.focus('#splitter'); await v.keyboard.press('Home'); await sleep(400);
  await v.hover('#snap');
  for (let i = 0; i < 20 && !(await tip()); i++) await sleep(150);
  check(/picture of one section \(P\)/.test(String(await tip())), 'at the narrowest the note box tools are icons, and resting on one says what it is', String(await tip()));
  await shot('hint');
  await v.mouse.move(5, 400); await sleep(300); await v.focus('#splitter'); await v.keyboard.press('End'); await v.keyboard.press('Home'); await v.evaluate(() => localStorage.removeItem('backstage.panel'));
  // The audit: a control with only an icon is named by a hint. Anything without one is listed here.
  const bare = await v.evaluate(() => [...document.querySelectorAll('button, a[href], [role="button"], [role="switch"]')]
    .filter(e => e.getBoundingClientRect().width > 0 && !e.closest('[data-no-hint]') && !e.classList.contains('dot') && !(e.textContent || '').trim() && !e.getAttribute('title'))
    .map(e => e.id || e.getAttribute('aria-label') || e.className));
  check(bare.length === 0, 'every control that is only an icon has a hint', bare.join(', '));
  // While the agent works, a line under the log names the request it is on. However long the request is, that
  // line is cut to fit: it does not widen the panel, and the bar still moves it both ways.
  const idleW = await wide();
  await hook('prompt', { prompt: 'Semantic colours to be replaced with this set. One for text, and one for background and one for the stroke, for pills. '.repeat(3).trim() });
  await v.waitForSelector('#queue', { timeout: 20000 }); await sleep(800);
  const busyW = await wide(), half = await v.evaluate(() => document.querySelector('.stage').getBoundingClientRect().width / 2);
  check(Math.abs(busyW - idleW) <= 2 && busyW < half && await edge(), 'while the agent works on a long request the activity panel is as wide as it was, under half the window', `${idleW} -> ${busyW}, half is ${Math.round(half)}`);
  check(await v.evaluate(() => { const w = document.querySelector('#queue .what'); return !!w && w.scrollWidth > w.clientWidth && w.getBoundingClientRect().right <= document.querySelector('.record').getBoundingClientRect().right + 1; }), 'the line that names the request is cut short to fit the card');
  const g3 = await v.locator('#splitter').boundingBox(), m3 = { x: g3.x + g3.width / 2, y: g3.y + g3.height / 2 };
  await v.mouse.move(m3.x, m3.y); await v.mouse.down(); await v.mouse.move(m3.x - 100, m3.y, { steps: 8 }); await v.mouse.up(); await sleep(300);
  const wider = await wide();
  await v.mouse.move(m3.x - 100, m3.y); await v.mouse.down(); await v.mouse.move(m3.x - 40, m3.y, { steps: 8 }); await v.mouse.up(); await sleep(300);
  const narrower = await wide();
  // A drag settles on a set width when it comes within 14 of one, so "as far as it went" is to within that.
  check(Math.abs(wider - (busyW + 100)) <= 15 && Math.abs(narrower - (wider - 60)) <= 30 && narrower < wider && (await aligned()).every(Boolean), 'and the bar still drags it wider and narrower while the agent works', `${busyW} -> ${wider} -> ${narrower}`);
  await v.evaluate(() => localStorage.removeItem('backstage.panel'));
  await hook('stop', { hook_event_name: 'Stop' });
  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} finally {
  await browser?.close();
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
