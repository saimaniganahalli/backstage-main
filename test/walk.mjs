// The walk-through: how a finished request's before and after opens, from the canvas switch, Play on the timeline
// or the line under Done in the log. What you asked, then each change on screen with a cursor on it, what changed
// lit and its own before, then the whole before and after. Nothing moves unless you press, and it can be skipped.
// Real hooks and a real browser, in a sandbox.
//   node test/walk.mjs [--shots DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-walk-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47945;
const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'index.html');
// Three things far apart on the page, so each change has its own place.
fs.writeFileSync(file, `<body style="font-family:sans-serif;margin:0;padding:60px">
<h1 id="title">Garden</h1>
<p style="margin-top:200px"><button id="add" style="font-size:20px;padding:12px 20px">Add</button></p>
<p id="foot" style="margin-top:260px">Made by hand</p>
</body>`);
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => res(o));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
let n = 0, line = 0;
const edit = async (from, to) => {
  const p = { tool_name: 'Edit', tool_use_id: 'e' + n++, tool_input: { file_path: file, old_string: from, new_string: to } };
  await hook('pre', p); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to)); await hook('post', p); await sleep(5000);
};
// What the agent says in the chat, as Claude Code writes it down.
const say = async text => { fs.appendFileSync(path.join(root, 'one.jsonl'), JSON.stringify({ type: 'assistant', uuid: 'u' + line++, timestamp: new Date().toISOString(), message: { id: 'm' + line, content: [{ type: 'text', text }] } }) + '\n'); await sleep(1500); };
let browser;
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a garden page' });
  await edit('<h1 id="title">Garden</h1>', '<h1 id="title">My garden</h1>');
  await hook('stop', { hook_event_name: 'Stop' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'one' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/s/one`);
  await v.frameLocator('#app').locator('h1').waitFor({ timeout: 20000 }); await sleep(1500);

  // One request, three changes on screen. The agent says what the first two are; the third it makes without a word.
  await hook('prompt', { prompt: 'Make the heading green, say what the button adds, and tidy the footer' }); await sleep(2500);
  await say('Step 1: the heading goes green.');
  await edit('<h1 id="title">', '<h1 id="title" style="color:green">');
  await say('Done: 1\nStep 2: the button says what it does.');
  await edit('>Add</button>', '>Add a plant</button>');
  await edit('Made by hand', 'Made by hand, in the shed');
  await hook('stop', { hook_event_name: 'Stop' });
  await sleep(4000);

  const text = async q => (await v.locator(q).count()) ? (await v.innerText(q)).replace(/\s+/g, ' ').trim() : null;
  const has = async q => (await v.locator(q).count()) > 0;
  const segs = () => v.$$eval('#walkBar .seg', l => l.map(x => (x.classList.contains('here') ? 'here' : x.classList.contains('seen') ? 'seen' : 'todo')).join(' '));
  const rect = q => v.evaluate(q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; }, q);
  const apart = (a, b) => !!a && !!b && (a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t);
  const inside = (a, b) => !!a && !!b && a.l >= b.l - 1 && a.t >= b.t - 1 && a.r <= b.r + 1 && a.b <= b.b + 1;
  const appShown = () => v.evaluate(() => getComputedStyle(document.querySelector('#app')).visibility === 'visible');
  const picture = () => v.getAttribute('#walkShot', 'src');
  const snap = async name => { if (shots) await v.screenshot({ path: path.join(shots, name + '.png') }); };

  const cursor = () => v.evaluate(() => { const c = document.querySelector('#walkCursor'); if (!c) return null; const r = c.getBoundingClientRect(), s = getComputedStyle(c); return { x: r.left, y: r.top, on: c.classList.contains('on'), moves: s.transitionProperty, takes: s.transitionDuration }; });
  const pressed = q => v.getAttribute(q, 'aria-pressed');

  console.log('== one way in, and skipping');
  check(await has('#modeBoth') && !(await has('#seeBoth')) && (await v.locator('text=See before and after').count()) === 0, 'the before and after is offered once, in the canvas switch, and not again under the canvas');
  await v.click('#modeBoth'); await sleep(600);
  check((await text('#walkN')) === 'You asked' && (await pressed('#modeBoth')) === 'true' && !(await has('#both')), 'Before and after opens as the walk-through, starting with what you asked', String(await text('#walkN')));
  check((await text('#walkSkip')) === 'Skip' && (await v.getAttribute('#walkLeave', 'aria-label')) === 'Skip the walk-through', 'and it can be skipped, in a word beside the way in and from the cross');
  check((await cursor())?.on === false, 'no cursor yet: there is nothing to point at');
  await v.click('#walkSkip'); await sleep(600);
  check(!(await has('#walkCard')) && await has('#both') && (await pressed('#modeBoth')) === 'true' && (await text('#syncNow') || '').includes('the whole request'), 'Skip leaves the whole before and after, with the line to drag', String(await text('#syncNow')));
  await snap('0-skipped');
  await v.click('#modeLive'); await sleep(600);
  check(await appShown() && !(await has('#both')), 'and Live is one press back to your app');

  console.log('== starting');
  check(await appShown() && !(await has('#walkCard')) && await has('#walkBar') && !(await has('#track')) && (await v.getAttribute('#play', 'aria-label')) === 'Walk through the changes' && await v.isEnabled('#play'), 'before you press, the canvas is your app, the strip shows the request as its steps and Play offers a walk through them');
  await v.click('#play'); await sleep(600);
  check((await text('#walkN')) === 'You asked' && (await text('#walkWhat')) === 'Make the heading green, say what the button adds, and tidy the footer', 'Play starts with what you asked', `${await text('#walkN')}: ${await text('#walkWhat')}`);
  check((await text('#walkNext')) === 'See the 3 changes' && !(await has('#walkBack')), 'and says how many changes there are to see', String(await text('#walkNext')));
  check((await segs()) === 'here todo todo todo todo' && !(await has('#track')), 'the strip is one piece for each step: what you asked, the three changes, the before and after', await segs());
  const first = await picture();
  check(!!first && !(await appShown()) && !(await has('#walkLit')), 'the canvas shows the page as it was before the first change');
  check(inside(await rect('#walkCard'), await rect('#canvas')), 'the card is on the canvas');
  await snap('1-you-asked');
  await sleep(2600);
  check((await text('#walkN')) === 'You asked', 'nothing moves until you press');

  console.log('== each change');
  await v.click('#walkNext'); await sleep(600);
  check((await text('#walkWho')) === 'I did' && (await text('#walkN')) === '1 of 3' && /on Home/.test(await text('#walkTitle') || '') && (await text('#walkWhat')) === 'The heading goes green.', 'the first change answers "You asked" with "I did": which it is, what it was, and what the agent said of it', `${await text('#walkWho')} | ${await text('#walkN')} | ${await text('#walkTitle')} | ${await text('#walkWhat')}`);
  check((await segs()) === 'seen here todo todo todo', 'and the first change’s piece of the strip is lit', await segs());
  const lit1 = await rect('#walkLit .ring'), card1 = await rect('#walkCard');
  check(!!lit1 && lit1.t < 300 && apart(card1, lit1) && inside(card1, await rect('#canvas')), 'what changed is lit, and the card sits beside it without covering it', JSON.stringify({ lit1, card1 }));
  check(await v.evaluate(() => !!document.querySelector('#walkLit mask') && getComputedStyle(document.querySelector('#walkLit .dim')).fillOpacity !== '0'), 'the rest of the page is dimmed');
  const tip1 = await cursor();
  check(!!tip1?.on && tip1.x >= lit1.l && tip1.x <= lit1.r && tip1.y >= lit1.t && tip1.y <= lit1.b, 'a cursor has travelled to what changed: its tip rests on it', JSON.stringify({ tip1, lit1 }));
  check(/transform/.test(tip1.moves) && parseFloat(tip1.takes) > 0, 'a press on Next lets it travel there', JSON.stringify(tip1));
  check((await v.locator('.lights').count()) === 3 && (await v.locator('.lights.on').count()) === 1, 'every change has its light, and only this one is up');
  await snap('2-first-change');
  const after1 = await picture();
  check(!!after1 && after1 !== first && (await v.getAttribute('#walkAfter', 'aria-pressed')) === 'true', 'it opens on the page after that change');
  await v.click('#walkBefore'); await sleep(400);
  check((await picture()) === first && (await v.getAttribute('#walkBefore', 'aria-pressed')) === 'true' && await has('#walkLit') && (await text('#walkN')) === '1 of 3', 'Before shows that same change before it was made, in the same place');
  await snap('3-first-change-before');
  await v.click('#walkAfter'); await sleep(300);
  check((await picture()) === after1, 'and After brings it back');
  await v.focus('#walkBefore'); await v.keyboard.press('ArrowRight'); await sleep(400);
  check((await text('#walkN')) === '1 of 3', 'on Before and After the arrow keys belong to that pair, and do not move the walk', String(await text('#walkN')));

  await v.evaluate(() => document.activeElement?.blur());
  await v.keyboard.press('ArrowRight'); await sleep(600);
  const lit2 = await rect('#walkLit .ring');
  check((await text('#walkN')) === '2 of 3' && (await text('#walkWhat')) === 'The button says what it does.' && (await segs()) === 'seen seen here todo todo', 'the right arrow goes to the next change', `${await text('#walkN')} | ${await text('#walkWhat')} | ${await segs()}`);
  check(!!lit2 && lit2.t > lit1.b && (await picture()) !== after1 && (await v.getAttribute('#walkAfter', 'aria-pressed')) === 'true', 'and the light moves to what that one changed', JSON.stringify({ lit1, lit2 }));
  const tip2 = await cursor();
  check(!!tip2?.on && tip2.y >= lit2.t && tip2.y <= lit2.b && tip2.x >= lit2.l && tip2.x <= lit2.r && tip2.takes.split(',').every(t => parseFloat(t) === 0), 'the cursor is on it too, and a move made with the arrow keys lands at once', JSON.stringify({ tip2, lit2 }));
  await v.emulateMedia({ reducedMotion: 'reduce' });
  await v.click('#walkBack'); await sleep(300);
  check((await cursor())?.moves === 'opacity' && (await cursor())?.on, 'with motion turned down the cursor does not travel: it is simply there', JSON.stringify(await cursor()));
  await v.emulateMedia({ reducedMotion: 'no-preference' });
  await v.click('#walkNext');
  // With --shots: the cursor on its way from the first change to the second, a frame at a time.
  if (shots) for (let k = 0; k < 6; k++) await v.screenshot({ path: path.join(shots, `glide-${k}.png`), clip: { x: 22, y: 106, width: 520, height: 340 } });
  await sleep(500);
  await snap('4-second-change');
  await v.evaluate(() => document.activeElement?.blur());
  await v.keyboard.press('ArrowLeft'); await sleep(500);
  check((await text('#walkN')) === '1 of 3', 'the left arrow goes back');
  await v.locator('#walkBar .seg').nth(3).click(); await sleep(600);
  check((await text('#walkN')) === '3 of 3' && !(await has('#walkWhat')) && (await segs()) === 'seen seen seen here todo', 'a piece of the strip goes straight to its change, and a change the agent said nothing about has no made-up words', `${await text('#walkN')} | ${await text('#walkWhat')} | ${await segs()}`);
  check((await text('#walkBack')) === 'Back' && (await text('#walkNext')) === 'Next', 'each change has Back and Next');

  console.log('== the end');
  await v.click('#walkNext'); await sleep(700);
  check(/^That’s everything( for REQ-\d+)?$/.test(await text('#walkTitle') || '') && /^3 changes( in .+?)?\.( Why don’t you try it\?)?$/.test(await text('#walkWhat') || ''), 'after the last change it says that is everything, for which request, and how much', `${await text('#walkTitle')} | ${await text('#walkWhat')}`);
  check(await has('#both') && (await v.getAttribute('#bothBefore', 'src')) !== (await v.getAttribute('#bothAfter', 'src')) && (await text('#syncNow') || '').includes('the whole request'), 'with the whole request’s before and after, and the line to drag');
  check((await segs()) === 'seen seen seen seen here' && (await text('#walkNext')) === 'Done' && await v.isDisabled('#nextChange'), 'every piece is seen, and there is nowhere further to go', await segs());
  check(!(await has('#walkLeave')) && (await cursor())?.on === false, 'at the end there is Done and no second way out, and the cursor has gone');
  check(inside(await rect('#walkCard'), await rect('#canvas')), 'the card is still on the canvas');
  await snap('5-the-end');
  await v.click('#walkNext'); await sleep(700);
  check(!(await has('#walkCard')) && await has('#walkBar') && (await segs()) === 'todo todo todo todo todo' && await has('#both') && (await pressed('#modeBoth')) === 'true', 'Done leaves the steps in the strip, none lit, and you on the whole before and after', await segs());
  await v.click('#modeLive'); await sleep(500);
  check(await appShown(), 'with Live one press away');

  console.log('== leaving');
  await v.evaluate(() => document.activeElement?.blur());
  await v.keyboard.press('Space'); await sleep(500);
  check((await text('#walkN')) === 'You asked' && (await v.getAttribute('#play', 'aria-label')) === 'Skip the walk-through', 'Space starts it, and Play becomes the way out');
  await v.keyboard.press('Escape'); await sleep(500);
  check(!(await has('#walkCard')) && await has('#both'), 'Escape skips it, to the same before and after');
  await v.click('#play'); await sleep(400); await v.click('#walkNext'); await sleep(400);
  await v.click('#walkLeave'); await sleep(500);
  check(!(await has('#walkCard')) && await has('#walkBar') && await has('#both'), 'so does the card’s own cross');
  await v.click('#play'); await sleep(400); await v.click('#walkNext'); await sleep(400);
  await v.click('#walkLeave'); await sleep(500); await v.click('#modeShot'); await sleep(500);
  check(!(await has('#walkCard')) && !(await has('#both')) && await has('#shot') && (await pressed('#modeShot')) === 'true', 'left, Where it changed is offered inside Before and after, and shows the picture of that step');
  await v.click('#play'); await sleep(400); await v.click('#walkNext'); await sleep(400);
  await v.locator('#activity li button').first().click(); await sleep(500);
  check(!(await has('#walkCard')) && await has('#walkBar'), 'and so does going somewhere else by hand, such as a line in the log');
  await v.keyboard.press('Escape'); await sleep(200);

  console.log('== from the log');
  await v.click('#modeLive'); await sleep(600);
  check((await text('#doneNext #logWalk')) === 'View a walk-through of the changes', 'under Done, the log offers a walk-through of the changes', String(await text('#doneNext')));
  await snap('7-under-done');
  await v.click('#logWalk'); await sleep(600);
  check((await text('#walkN')) === 'You asked' && (await pressed('#modeBoth')) === 'true', 'and it starts the same walk-through');
  await v.keyboard.press('Escape'); await sleep(400);
  await v.click('#modeLive'); await sleep(500);

  console.log('== on demand');
  const names = () => v.$$eval('#walkBar .name', l => l.map(x => x.textContent).join('|'));
  check(await has('#walkBar') && !(await has('#track')) && (await names()) === 'You asked|1|2|3|Before and after' && (await segs()) === 'todo todo todo todo todo', 'at rest the strip is the request in steps, each with its name', `${await names()} | ${await segs()}`);
  await snap('8-steps-at-rest');
  await v.locator('#walkBar .seg').nth(2).click(); await sleep(600);
  check((await text('#walkN')) === '2 of 3' && (await segs()) === 'seen seen here todo todo', 'a piece of the strip opens the walk-through at that change', `${await text('#walkN')} | ${await segs()}`);
  await v.keyboard.press('Escape'); await sleep(500);
  check(!(await has('#walkCard')) && await has('#both') && (await pressed('#modeBoth')) === 'true', 'and skipping it leaves the two pictures, as before');
  await v.click('#modeBoth'); await sleep(600);
  check((await text('#walkN')) === 'You asked', 'pressed again on the two pictures, Before and after opens the walk-through again', String(await text('#walkN')));
  await v.keyboard.press('Escape'); await sleep(500);
  await v.click('#modeBoth'); await sleep(600);
  check((await text('#walkN')) === 'You asked', 'and again: it is there as often as you ask');
  await v.keyboard.press('Escape'); await sleep(500);
  await v.locator('#walkBar .seg').last().click(); await sleep(600);
  check((await text('#walkNext')) === 'Done' && await has('#both') && (await segs()) === 'seen seen seen seen here', 'the last piece opens it at the whole before and after', await segs());
  await v.click('#walkNext'); await sleep(500);
  await v.click('#prevChange'); await sleep(600);
  check((await text('#walkN')) === '3 of 3', 'the arrow beside Play opens it at the change before where you are', String(await text('#walkN')));
  await v.keyboard.press('Escape'); await sleep(500);

  console.log('== every moment');
  check((await text('#everyMoment')) === 'Full timeline' && (await pressed('#everyMoment')) === 'false', 'the track of every moment is one press away, by name');
  const stripTall = () => v.evaluate(() => Math.round(document.querySelector('.player').getBoundingClientRect().height)), canvasTall = () => v.evaluate(() => Math.round(document.querySelector('#canvas').getBoundingClientRect().height));
  const tallSteps = [await stripTall(), await canvasTall()];
  await v.click('#everyMoment'); await sleep(500);
  check((await stripTall()) === tallSteps[0] && (await canvasTall()) === tallSteps[1], 'the strip is as tall either way, so the canvas does not move', `${tallSteps} -> ${await stripTall()},${await canvasTall()}`);
  check(await has('#track') && !(await has('#walkBar')) && (await pressed('#everyMoment')) === 'true' && (await v.evaluate(() => localStorage.getItem('backstage-moments'))) === '1', 'Every moment puts the track back, and the choice is kept');
  await snap('9-every-moment');
  await v.focus('#track input'); await v.keyboard.press('Home'); await sleep(700);
  check((await text('#doneNext #logWalk')) === 'View a walk-through of the changes', 'looking back at an earlier moment, the log still offers the walk-through', String(await text('#doneNext')));
  await v.click('#logWalk'); await sleep(600);
  check((await text('#walkN')) === 'You asked' && await has('#walkBar') && !(await has('#doneNext')), 'and opens it from there; while it is open the log does not offer it again');
  await v.keyboard.press('Escape'); await sleep(500);
  check(await has('#track') && await has('#both'), 'leaving it puts the track back, on the whole before and after');
  await v.click('#everyMoment'); await sleep(500);
  check(await has('#walkBar') && !(await has('#track')) && (await pressed('#everyMoment')) === 'false' && (await v.evaluate(() => localStorage.getItem('backstage-moments'))) === '0', 'pressed again, the steps are back');
  await v.click('#modeLive'); await sleep(500);

  console.log('== other sizes');
  for (const [w, h] of [[768, 900], [320, 700]]) {
    await v.setViewportSize({ width: w, height: h }); await sleep(600);
    await v.evaluate(() => document.querySelector('#play').click()); await sleep(500);
    await v.evaluate(() => document.querySelector('#walkNext').click()); await sleep(600);
    const card = await rect('#walkCard'), canvas = await rect('#canvas');
    check((await text('#walkN')) === '1 of 3' && inside(card, canvas) && card.r - card.l <= canvas.r - canvas.l, `at ${w} wide the card stays on the canvas`, JSON.stringify({ card, canvas }));
    if (w === 320) check(await v.evaluate(() => getComputedStyle(document.querySelector('#walkBar .name')).display) === 'none' && (await v.locator('#walkBar .seg').count()) === 5, 'on a narrow strip the pieces lose their names and keep their places');
    await snap(`6-at-${w}`);
    await v.keyboard.press('Escape'); await sleep(300);
  }
  await v.setViewportSize({ width: 1440, height: 900 }); await sleep(400);

  console.log('== a request that changed nothing on screen');
  await hook('prompt', { prompt: 'What does the footer say?' }); await sleep(2500);
  await hook('stop', { hook_event_name: 'Stop' }); await sleep(3000);
  check(await v.isDisabled('#play') && /nothing to walk through/.test(await v.getAttribute('#play', 'title') || ''), 'Play is off, and says why', String(await v.getAttribute('#play', 'title')));
  check(await has('#track') && !(await has('#walkBar')) && !(await has('#everyMoment')), 'with no steps to show, the strip is the plain track and there is nothing to switch');

  console.log('== an earlier request');
  await v.click('#req'); await v.locator('[role=option]:has-text("Make the heading green")').first().click(); await sleep(1200);
  check(await has('#walkBar') && await has('#modeBoth'), 'an earlier request shows its steps, and Before and after is offered straight away');
  await v.click('#modeBoth'); await sleep(600);
  check((await text('#walkN')) === 'You asked', 'and opens its walk-through', String(await text('#walkN')));
  await v.keyboard.press('Escape'); await sleep(400);

  check(errors.length === 0, 'no errors in the screen', errors.join(' | '));
} finally {
  await browser?.close(); server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
  await sleep(300); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
