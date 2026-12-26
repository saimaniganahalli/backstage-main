// The screen opens and works with nothing thrown and nothing in the console, the privacy shield says only what
// is so, and one panel under the header is open at a time. Real daemon and browser, sandbox.
//   node test/guard-smoke.mjs [--shots DIR]
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { check, done, plugin, sandbox, sleep } from './sandbox.mjs';

const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
// A stand-in for Claude lets decision trails count as switched on here; nothing is run.
const box = sandbox(47963, { env: { BACKSTAGE_CLAUDE: '/usr/bin/false' } });
const file = path.join(box.ws, 'index.html');
fs.writeFileSync(file, '<!doctype html><h1>Pricing</h1><button>Go</button>\n');
execFileSync('git', ['init', '-q'], { cwd: box.ws });
const app = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: box.ws, stdio: 'ignore' });
let browser;
try {
  await box.start();
  const input = { file_path: file, old_string: 'Go', new_string: 'Start' };
  await box.hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: 'Call the button Start' });
  await box.hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_use_id: 'e1', tool_input: input });
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Go', 'Start'));
  await box.hook('post', { hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_use_id: 'e1', tool_input: input });
  await sleep(4000);
  await box.hook('stop', { hook_event_name: 'Stop' });
  await box.post('/pair', { sid: 'chat-a' });

  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' })).newPage();
  const errors = [];
  v.on('pageerror', e => errors.push('page: ' + e.message));
  v.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()} ${m.location().url}`); });
  await v.goto(fs.readFileSync(path.join(box.root, 'pair-url'), 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${box.env.BACKSTAGE_PORT}/s/chat-a`);
  await v.frameLocator('#app').locator('h1').waitFor({ timeout: 20000 });
  await v.locator('#send').waitFor({ timeout: 20000 });
  await sleep(1500);
  check(true, 'the screen, your app and the note box are up');
  const sync = await v.locator('#syncChip').boundingBox(), top = await v.locator('.top').boundingBox();
  check(sync.y >= top.y && sync.y + sync.height <= top.y + top.height && (await v.locator('#syncChip').innerText()) === 'Connected' && sync.width > 60,
    'the top bar says Connected in words, over nothing of yours', JSON.stringify(sync));

  await v.keyboard.press('Shift+?');
  await v.locator('#keys').waitFor({ timeout: 5000 });
  await v.keyboard.press('Escape');
  check(await v.locator('#keys').waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false), 'the list of keys opens and Escape closes it');
  if (shots) { fs.mkdirSync(shots, { recursive: true }); await v.screenshot({ path: path.join(shots, 'smoke.png') }); }
  // ---- a button that is only an icon has the same space on every side ----
  const uneven = () => v.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.querySelector('svg') && b.getBoundingClientRect().width).flatMap(b => {
    const r = b.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
    const words = [b, ...b.querySelectorAll('*')].some(e => !e.closest('.sr, svg') && e.getBoundingClientRect().width > 1 && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
    return words || w === h ? [] : [`${b.id || b.getAttribute('aria-label')} ${w}x${h}`];
  }));
  for (const size of [{ width: 1280, height: 800 }, { width: 820, height: 1180 }]) {
    await v.setViewportSize(size); await sleep(900);
    const odd = await uneven();
    check(!odd.length, `every icon button is a square at ${size.width}px`, odd.join(', '));
  }
  await v.setViewportSize({ width: 1280, height: 800 }); await sleep(900);
  // ---- the privacy shield ----
  const told = (await box.get('/api/privacy?posture=1&s=chat-a')).j;
  check(told && Object.keys(told).sort().join() === 'days,jev,trails', 'the shield is told flags and days only', JSON.stringify(told));
  const badge = v.locator('#privacyBadge'), card = v.locator('#privacyCard');
  const gone = l => l.waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false);
  const named = want => v.locator(`#privacyBadge[aria-label="${want}"]`).waitFor({ timeout: 15000 }).then(() => true, () => false);
  check(await named('Privacy: local only'), 'the shield is named Privacy: local only');
  const at = await badge.boundingBox(), mid = [at.x + at.width / 2, at.y + at.height / 2];
  const reach = await v.evaluate(([x, y]) => [[-19, 0], [19, 0], [0, -19], [0, 19]].every(([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.closest('#privacyBadge')), mid);
  check(reach, 'a press 40px across reaches the shield');

  await badge.focus(); await v.keyboard.press('Enter');
  await card.waitFor({ timeout: 5000 });
  const says = await card.innerText();
  check(/Local only\./.test(says) && /127\.0\.0\.1 only and deletes kept data after 30 days\./.test(says) && /Outbound\s*none/.test(says) && /Decision trails\s*off/.test(says), 'Enter opens it, and it says what is so', says.replace(/\s+/g, ' '));
  check((await badge.getAttribute('aria-expanded')) === 'true' && (await badge.getAttribute('aria-controls')) === 'privacyCard', 'it is marked open and tied to its card');
  const ink = await card.evaluate(c => ({ scheme: getComputedStyle(document.documentElement).colorScheme, title: getComputedStyle(c.querySelector('.ui-title')).color, words: getComputedStyle(c.querySelector('p')).color }));
  check(ink.scheme === 'light dark' && ink.title !== ink.words, 'a popover knows it is dark, and its words are quieter than its title', JSON.stringify(ink));
  if (shots) { await sleep(600); await v.screenshot({ path: path.join(shots, 'shield-local.png') }); }
  await v.keyboard.press('Escape');
  check(await gone(card) && await v.evaluate(() => document.activeElement?.id === 'privacyBadge'), 'Escape closes it and focus goes back to the shield');

  await badge.hover();
  check(await card.waitFor({ timeout: 3000 }).then(() => true, () => false), 'resting on it opens it');
  await card.hover(); await sleep(500);
  check(await card.isVisible(), 'the pointer can cross to the card');
  await v.mouse.move(640, 600);
  check(await gone(card), 'and moving away closes it');

  await badge.click();
  await v.locator('#privacyMore').click();
  await v.locator('#privacy').waitFor({ timeout: 5000 });
  await v.keyboard.press('Escape');
  await gone(v.locator('#privacy')); await sleep(300);
  check(await v.evaluate(() => document.activeElement?.id === 'privacyBadge'), 'Privacy and erase opens the Privacy box, and focus comes back after it');

  // ---- one panel under the header at a time ----
  await v.mouse.move(640, 600);
  await v.locator('#agentsBtn').click(); await v.locator('#agents').waitFor({ timeout: 5000 });
  await badge.click(); await card.waitFor({ timeout: 5000 });
  check(await gone(v.locator('#agents')), 'opening the shield closes Agents');
  await v.locator('#agentsBtn').click(); await v.locator('#agents').waitFor({ timeout: 5000 });
  check(await gone(card), 'opening Agents closes the shield');
  await v.keyboard.press('Escape'); await gone(v.locator('#agents'));
  await sleep(1000);
  check(!errors.length, 'nothing thrown and nothing in the console', errors.slice(0, 3).join(' | '));

  // ---- what it says when it must not say "local only" ----
  const set = flags => { const f = path.join(box.home, 'config.json'), c = JSON.parse(fs.readFileSync(f, 'utf8')); Object.assign(c.workspaces[box.ws], flags); fs.writeFileSync(f, JSON.stringify(c)); };
  set({ trails: true });
  await badge.click(); await card.waitFor({ timeout: 5000 });
  check(await named('Privacy: local, trails on') && !/Local only/.test(await card.innerText()), 'with trails on it does not claim local only');
  await v.keyboard.press('Escape'); await gone(card);
  set({ trails: false, jev: true });
  await badge.click(); await card.waitFor({ timeout: 5000 });
  check(await named('Privacy: Jev is on') && /Jev is on\./.test(await card.innerText()) && (await badge.getAttribute('class')).includes('amber'), 'with Jev on it says so, in amber');
  if (shots) { await sleep(600); await v.screenshot({ path: path.join(shots, 'shield-jev.png') }); }
  await v.keyboard.press('Escape'); await gone(card);

  let answer;
  await v.route('**/api/privacy*', async route => { await new Promise(r => { answer = r; }); await route.abort(); });
  await v.reload(); await v.locator('#privacyBadge').click(); await card.waitFor({ timeout: 10000 });
  check(/Checking privacy status/.test(await card.innerText()), 'before the answer it says it is checking');
  answer();
  const lost = await card.getByText('Cannot reach Backstage daemon.').waitFor({ timeout: 8000 }).then(() => true, () => false);
  check(lost && !/Local only|Outbound/.test(await card.innerText()), 'with no answer it claims nothing');
} finally {
  await browser?.close();
  app.kill();
  await box.stop();
}
done();
