// The timeline screen: real hooks and a real browser, in a sandbox.
//   node test/timeline.mjs [--shot FILE.png]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { turns } from '../plugin/lib/turns.mjs';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-tl-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47900;
fs.mkdirSync(home); fs.mkdirSync(path.join(ws, 'components'), { recursive: true });
// The stand-in agent here writes its files whatever a hook answers, so being sent to read first is off
// except where it is the thing being looked at. Its rules are covered in steer.mjs.
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false, trails: true } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'index.html');
fs.writeFileSync(file, '<body style="font-family:sans-serif;padding:90px"><h1>Pricing</h1></body>');
fs.writeFileSync(path.join(ws, 'DESIGN.md'), '# Rules\nBlack and white only.\n');
fs.writeFileSync(path.join(ws, 'contracts.md'), '# Contracts\n- C1 MUST stay black and white.\n');
fs.writeFileSync(path.join(ws, 'context.md'), '# Decisions\n');
fs.mkdirSync(path.join(ws, 'context', 'decisions'), { recursive: true });
// What the agent says reaches Backstage through the chat's transcript.
let line = 0;
const say = async (sid, text) => { fs.appendFileSync(path.join(root, sid + '.jsonl'), JSON.stringify({ type: 'assistant', uuid: 'u' + line++, timestamp: new Date().toISOString(), message: { id: 'm' + line, content: [{ type: 'text', text }] } }) + '\n'); await new Promise(r => setTimeout(r, 1500)); };
// A stand-in for Claude: it keeps what it was sent and answers with a trail.
const fake = path.join(root, 'claude'), sentFile = path.join(root, 'sent');
const answer = { title: 'Add a button', looked_for: 'a button — in the design rules', found: 'a plain button', chose: 'one plain button', why: 'nothing richer exists', not_checked: 'the other screens', corrects_previous: '', patterns: [{ pattern: 'It reads the rules before it builds.', seen: 1 }] };
fs.writeFileSync(path.join(root, 'answer.json'), JSON.stringify({ result: JSON.stringify(answer), total_cost_usd: 0.02 }));
fs.writeFileSync(fake, `#!/bin/sh\ncat >> "${sentFile}"\ncat "${path.join(root, 'answer.json')}"\n`, { mode: 0o755 });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws, BACKSTAGE_CLAUDE: fake, BACKSTAGE_TRAIL_WAIT: '800' };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, ['-e', "const s=require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html','x-frame-options':'DENY'});r.end(require('fs').readFileSync('index.html'))});s.on('upgrade',(q,so)=>{so.write('HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\n\\r\\n');so.on('data',d=>so.write(d))});s.listen(0,'127.0.0.1')"], { cwd: ws, stdio: 'ignore' });
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (sid, mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: sid, transcript_path: path.join(root, sid + '.jsonl'), ...payload }));
});
const read = (sid, f) => hook(sid, 'tool', { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_use_id: 'r' + f, tool_input: { file_path: path.join(ws, f) } });
const edit = async (sid, id, from, to) => {
  const p = { tool_name: 'Edit', tool_use_id: id, tool_input: { file_path: file, old_string: from, new_string: to } };
  await hook(sid, 'pre', p); fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to)); await hook(sid, 'post', p);
};
let browser;
try {
  await hook('first', 'session', { hook_event_name: 'SessionStart' });
  await hook('first', 'prompt', { prompt: 'Build me a pricing screen' });
  await read('first', 'DESIGN.md');
  await read('first', 'contracts.md');
  {
    const long = path.join(ws, 'context', 'decisions', '2026-12-08-05-the-pricing-page-keeps-one-plain-button-until-more-exist.md');
    const p = { tool_name: 'Write', tool_use_id: 'long1', tool_input: { file_path: long, content: '# One button for now\n' } };
    await hook('first', 'pre', p); fs.writeFileSync(long, '# One button for now\n'); await hook('first', 'post', p); await sleep(1500);
  }
  await say('first', 'Plan:\n1. Add the heading\n2. Add the button\n3. Record the choice');
  await say('first', 'Step 2: the button.\nDecision: a plain button, because nothing richer exists here.');
  {
    const p = { tool_name: 'Edit', tool_use_id: 'd1', tool_input: { file_path: path.join(ws, 'context.md'), old_string: '# Decisions', new_string: '# Decisions\n- 8 Dec: pricing uses one plain button' } };
    await hook('first', 'pre', p); fs.appendFileSync(path.join(ws, 'context.md'), '- 8 Dec: pricing uses one plain button\n'); await hook('first', 'post', p); await sleep(1500);
  }
  await edit('first', 'e1', '</h1>', '</h1><button>Get started</button>'); await sleep(5000);
  await hook('first', 'prompt', { prompt: 'Add a second plan' });
  await edit('first', 'e2', 'Get started', 'Start free'); await sleep(5000);
  await hook('first', 'stop', { hook_event_name: 'Stop' });
  // A newer chat in the same project must not hide the first one.
  await hook('second', 'session', { hook_event_name: 'SessionStart' });
  await hook('second', 'prompt', { prompt: 'Something else entirely' });
  await fetch(`http://127.0.0.1:${PORT}/pair`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'first' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = [];
  // This suite is about the track of every moment, so it asks for it: a finished request otherwise shows as its steps.
  await v.addInitScript(() => { try { localStorage.setItem('backstage-moments', '1'); } catch { /* a saved page in its sandbox has no storage */ } });
  v.on('pageerror', e => errors.push(e.message)); v.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${PORT}/t/first`); await sleep(2000);
  const doing = () => v.textContent('#doing'), detail = () => v.textContent('#detail');
  const lines = () => v.$$eval('#activity li', l => l.map(x => x.querySelector('.what').textContent));
  // The strip has no stage names to press: the ends of the track are reached from the keyboard.
  const toEnd = async () => { await v.focus('#track input'); await v.keyboard.press('End'); }, toStart = async () => { await v.focus('#track input'); await v.keyboard.press('Home'); };
  // The working is folded under the lead once a request is finished.
  const summary = async page => { await page.click('#tabSummary'); await page.waitForSelector('#howBtn'); if (await page.getAttribute('#howBtn', 'aria-expanded') !== 'true') await page.click('#howBtn'); await page.waitForSelector('#plan'); };
  check(await v.getAttribute('#tabActivity', 'aria-selected') === 'true' && await v.isVisible('#activity'), 'the activity log is what you see first');
  check(await doing() === 'Done', 'an earlier chat opens even when a newer one exists', await doing());
  const requestList = async () => { await v.click('#req'); await v.waitForSelector('[role=option]'); const all = await v.$$eval('[role=option]', o => o.map(x => x.textContent)); await v.keyboard.press('Escape'); await sleep(300); return all; };
  const options = await requestList();
  check(options.join('|') === 'REQ-2 · Add a second plan|REQ-1 · Build me a pricing screen', 'each request has its own numbered timeline, newest first', options.join('|'));
  await v.click('#req'); await v.click('[role=option]:has-text("Build me a pricing screen")'); await sleep(600);
  check(await detail() === 'You asked' && (await v.textContent('#req')).includes('pricing screen'), 'an earlier request starts at what you asked', await detail());
  await v.keyboard.press('Tab'); await v.focus('#track input'); await v.keyboard.press('ArrowRight'); await sleep(300);
  check(await doing() === 'Reading' && await detail() === 'Reading your design rules', 'the pill names the stage, and the step is still said in plain words', `${await doing()} / ${await detail()}`);
  check(!(await v.textContent('#canvas')).includes('Black and white only') && await v.locator('#peekName').count() === 0, 'no code or file contents over the screen');
  check(await v.locator('#labels').count() === 0 && await v.locator('#track .dot.mine').count() === 0 && await v.locator('#track .dot').count() > 0, 'the strip marks changes to the screen and nothing else: no stage names, no note marks');
  await toEnd(); await sleep(600);
  const log = await lines(), said = log.join(' / ');
  const heads = await v.$$eval('#activity h3', h => h.map(x => x.textContent));
  check(heads.join(' > ') === 'Reading > Planning > Building > Done', 'the log is headed by four plain stages, in order', heads.join(' > '));
  await v.click('#activity h3 button:text-is("Planning")'); await sleep(500);
  check(await doing() === 'Planning', 'pressing a stage heading in the log takes the timeline there', await doing());
  await toEnd(); await sleep(600);
  check(await v.locator('#activity .chip-design', { hasText: 'DESIGN.md' }).count() === 1 && await v.locator('#activity .chip-contracts', { hasText: 'contracts.md' }).count() === 1, 'it shows that the design rules and contracts were read', said);
  check(said.includes('You asked') && said.includes('Claude made a plan') && said.includes('Claude decided') && said.includes('Claude added to yourdecision log'), 'and what was planned, decided and written down', said);
  check(await v.locator('#activity .chip', { hasText: 'index.html' }).count() === 0, 'changes are named by screen and kind, not by file', said);
  await v.click('#activity .jump:has-text("made a plan")'); await sleep(500);
  check(await doing() !== 'Done' && !(await lines()).join(' ').includes('changed'), 'clicking a line goes to that moment, and the log rewinds with it', await doing());
  await toEnd(); await sleep(400);
  await summary(v);
  const plan = await v.textContent('#plan'), decided = await v.textContent('#decisions'), knewText = await v.textContent('#knew [data-area=contracts]');
  check(['Add the heading', 'Add the button', 'Record the choice'].every(t => plan.includes(t)) && (await v.locator('#plan li.plan-done').count()) === 3 && (await v.textContent('#planN')).startsWith('3 of 3'), 'the plan is listed, with what is done ticked', plan);
  check(decided.includes('a plain button, because nothing richer exists here') && decided.includes('pricing uses one plain button') && decided.includes('context.md'), 'decisions said and written down are both listed', decided);
  const card = v.locator('#decisions .doc', { hasText: 'context.md' });
  check(await card.count() === 1 && (await card.textContent()).includes('pricing uses one plain button'), 'a written decision is a card naming its document');
  await card.click(); await v.waitForSelector('.doc-dialog');
  const open = await v.textContent('.doc-dialog');
  check(open.includes('Written to context.md') && open.includes('pricing uses one plain button'), 'the card opens what was written', open.slice(0, 200));
  const at = await v.getAttribute('#track [type=range]', 'aria-valuenow').catch(() => null);
  await v.keyboard.press('ArrowLeft'); await sleep(300);
  check(await v.getAttribute('#track [type=range]', 'aria-valuenow').catch(() => null) === at && await v.locator('.doc-dialog').count() === 1, 'arrow keys do not move the timeline behind it');
  await v.keyboard.press('Escape'); await sleep(500);
  check(await v.locator('.doc-dialog').count() === 0, 'and Escape closes it');
  check(knewText.includes('Looked up before changing') && knewText.includes('contracts.md'), 'what it knew: contracts were looked up before changing', knewText);
  check((await v.textContent('#knew [data-area=design]')).includes('DESIGN.md'), 'and the design rules');
  await toStart(); await sleep(300);
  check((await v.textContent('#plan')).includes('No plan written yet') && (await v.textContent('#decisions')).includes('None yet'), 'scrubbing back takes them away again');
  {
    // Ticks come from what happened, not from the agent announcing it.
    await hook('bare', 'session', { hook_event_name: 'SessionStart' });
    await hook('bare', 'prompt', { prompt: 'Tidy the page' });
    await say('bare', 'Plan:\n1. Read the page and its rules.\n2. Add a footer to the page.\n3. Check it in the browser and log it.');
    const tick = await browser.newPage(); await tick.goto(`http://127.0.0.1:${PORT}/s/bare`); await sleep(1800); await summary(tick);
    const states = () => tick.$$eval('#plan li', li => li.map(x => x.className.replace('plan-', '')).join(' '));
    check(await states() === 'current todo todo', 'before anything happens, the first step is in progress', await states());
    await edit('bare', 'b1', '<h1>', '<h1 data-x>'); await sleep(2500);
    check(await states() === 'done current todo', 'changing a file ticks the reading and starts the building', await states());
    await hook('bare', 'stop', { hook_event_name: 'Stop' }); await sleep(2500);
    check(await states() === 'done done missed', 'when it finishes without checking or logging, that step is not ticked', await states());
    check((await tick.textContent('#plan')).includes('Nothing shows this was done'), 'and says so');
    await tick.close();
  }
  await toEnd(); await sleep(600);
  const wide = await v.evaluate(() => { const rec = document.querySelector('#record').getBoundingClientRect(); const all = [...document.querySelectorAll('#record .words, #record .doc, #record .doc-file, #record .doc-title')]; return { long: all.some(e => e.textContent.includes('2026-12-08-05')), over: all.map(e => Math.round(e.getBoundingClientRect().right - rec.right)).filter(x => x > 1) }; });
  check(wide.long && wide.over.length === 0, 'long file names do not push the lists off the edge', JSON.stringify(wide));
  // Looking back shows the before and after unless you choose the picture with its changed regions; that choice is kept.
  check(await v.isVisible('#both') && (await v.getAttribute('#modeBoth', 'aria-pressed')) === 'true', 'looking back at a finished request shows its before and after');
  await v.click('#modeShot'); await sleep(400);
  const box = await v.locator('#shot').boundingBox();
  const j = await (await fetch(`http://127.0.0.1:${PORT}/frames/first/${(await v.getAttribute('#shot', 'src')).split('/').pop()}.json`)).json();
  const b = j.layers.find(l => l.tag === 'button');
  await v.mouse.click(box.x + (b.x + b.w / 2) / 1440 * box.width, box.y + (b.y + b.h / 2) / 900 * box.height); await sleep(600);
  check((await v.textContent('#about')).includes('“Get started” button'), 'clicking a thing in the picture starts a comment about it', await v.textContent('#about'));
  await v.fill('#text', 'make it bigger');
  if (process.argv.includes('--shot')) await v.screenshot({ path: process.argv[process.argv.indexOf('--shot') + 1] });
  await v.press('#text', 'Meta+Enter'); await sleep(1800);
  check((await v.textContent('#sent')).includes('make it bigger'), 'the comment is listed with where it has got to', await v.textContent('#sent'));
  const got = await hook('first', 'steer', { hook_event_name: 'PostToolUse', tool_name: 'Read' });
  check(got.includes('make it bigger') && got.includes('Get started'), 'the agent is told what you clicked');
  // A comment that wakes an idle chat comes back as a system message, not as something you typed.
  await hook('first', 'prompt', { prompt: '<task-notification>\n<summary>Stop hook feedback</summary>\n</task-notification>' });
  await sleep(1800);
  await v.keyboard.press('Escape');
  const after = await requestList();
  check(after[0] === 'REQ-3 · make it bigger' && !after.some(x => x.includes('<')), 'a comment that woke the chat is named by what you said', after.join('|'));
  // A waiting comment also goes in with whatever is typed next, and that can be a Backstage command.
  {
    const pair = { id: 4, t: 9000, type: 'prompt', text: '/aloi-backstage:backstage pair' }, edit = { id: 5, t: 9100, type: 'change' };
    const mine = { id: 2, t: 8000, type: 'note', text: 'hide this button', deliveredAt: 9000 };
    const typed = { id: 1, t: 1000, type: 'prompt', text: 'build it' }, resumed = { id: 3, t: 8500, type: 'session' };
    const named = rows => turns(rows).map(q => `${q.text}:${q.rows.filter(r => r.type === 'change').length}`).join('|');
    check(named([typed, mine, resumed, pair, edit]) === 'build it:0|hide this button:1', 'a comment sent in with a Backstage command keeps its change', named([typed, mine, resumed, pair, edit]));
    const woke = [typed, { ...pair, t: 2000 }, mine, { id: 6, t: 9000, type: 'prompt', text: '<task-notification></task-notification>' }, edit];
    check(named(woke) === 'build it:0|hide this button:1', 'and so does one that wakes the chat after a Backstage command', named(woke));
    check(named([typed, pair]) === 'build it:0', 'a Backstage command on its own is still left out', named([typed, pair]));
  }
  // Sai, 2026-12-19: "Ditch drafts, we've never used this before." The screen no longer has a Draft button, so
  // nothing on it saves a version; what Backstage already kept is left alone.
  console.log('\n== no Draft button');
  await v.keyboard.press('Escape'); await v.goto(`http://127.0.0.1:${PORT}/s/first`); await sleep(1800);
  check(await v.locator('#histBtn').count() === 0 && await v.locator('#history').count() === 0, 'the header has no Draft button, and no history panel');
  await v.keyboard.press('Shift+D'); await sleep(500);
  check(await v.locator('#history').count() === 0, 'and Shift D opens nothing');
  // The change from another chat that later sections build on ("Plans and pricing").
  await edit('second', 'e3', 'Pricing', 'Plans and pricing'); await sleep(5500);

  console.log('\n== approve and undo, on the same screen');
  fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: true, checks: false, trails: true } } }));
  const before = fs.readFileSync(file, 'utf8');
  const p = { tool_name: 'Edit', tool_use_id: 'h1', tool_input: { file_path: file, old_string: 'Start free', new_string: 'Buy now' } };
  await hook('second', 'pre', p); fs.writeFileSync(file, before.replace('Start free', 'Buy now'));
  const held = hook('second', 'post', p);
  await v.goto(`http://127.0.0.1:${PORT}/s/second`); await v.waitForSelector('#bar [data-d="reject"]', { timeout: 20000 });
  await v.click('#bar [data-d="reject"]');
  check((await held).includes('"decision":"block"') && fs.readFileSync(file, 'utf8') === before, 'Undo it puts the file back and tells the agent');
  console.log('\n== a contract changes');
  fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', checks: false, trails: true } } }));
  await hook('second', 'prompt', { prompt: 'Add the rule about buttons' });
  const c = { tool_name: 'Edit', tool_use_id: 'c1', tool_input: { file_path: path.join(ws, 'contracts.md'), old_string: 'black and white.', new_string: 'black and white.\n- C2 MUST use one button style.' } };
  await hook('second', 'pre', c); fs.appendFileSync(path.join(ws, 'contracts.md'), '- C2 MUST use one button style.\n'); await hook('second', 'post', c); await sleep(1500);
  await hook('second', 'stop', { hook_event_name: 'Stop' });
  // The edit is photographed after its hook has returned: wait until it is known whether the picture changed.
  for (let i = 0; i < 100; i++) {
    const { rows } = await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=second&pin=1&full=1`)).json();
    if (rows.findLast(r => r.type === 'edit')?.region) break;
    await sleep(200);
  }
  await v.goto(`http://127.0.0.1:${PORT}/s/second`); await sleep(1800);
  const changed = await v.textContent('#contracts');
  check(changed.includes('C2 MUST use one button style') && changed.includes('contracts.md') && await v.locator('#contracts .doc').count() === 1, 'the new clause is shown under Contracts', changed);
  console.log('\n== your app, live on the canvas');
  // With no changed regions the canvas has no switch: going one step back is how a picture is reached.
  const stepBack = async () => { await v.evaluate(() => document.activeElement?.blur()); await v.keyboard.press('ArrowLeft'); await sleep(400); };
  // The picture with the boxes: inside Before and after when there are two pictures, and already showing when there is one.
  const picture = async () => { if (await v.locator('#modeShot[aria-pressed="false"]').count()) await v.click('#modeShot'); };
  await v.goto(`http://127.0.0.1:${PORT}/s/second`);
  await v.waitForSelector('#app:not([hidden])', { timeout: 20000 });
  const app = v.frameLocator('#app');
  await app.locator('button').waitFor({ timeout: 20000 });
  check(await v.isHidden('#shot') && await v.locator('#modeShot').count() === 0 && await v.locator('#modeLive').count() === 0, 'at "now" the canvas is the running app, not a picture, and with no changed regions there is nothing to switch to');
  check((await app.locator('button').textContent()) === (fs.readFileSync(file, 'utf8').match(/<button>([^<]*)</) || [])[1], 'it shows what is in the files right now');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('<h1>', '<h1 id="t">'));
  await v.click('#text'); await v.click('#point');
  check(await v.isVisible('#pickHint'), 'Point at something asks you to click in your app');
  await app.locator('button').click(); await sleep(700);
  check((await v.textContent('#about')).includes('button'), 'clicking in the app starts a comment about that element', await v.textContent('#about'));
  await v.fill('#text', 'rounder please'); await v.press('#text', 'Meta+Enter'); await sleep(1500);
  const told = await hook('second', 'steer', { hook_event_name: 'PostToolUse', tool_name: 'Read' });
  check(told.includes('rounder please') && told.includes('<button>') && told.includes('path /'), 'the agent is told the element and the page', told.slice(0, 300));
  const frame = v.frames().find(f => f !== v.mainFrame());
  await frame.evaluate(() => history.pushState({}, '', '/settings?role=admin')); await sleep(900);
  check((await v.getAttribute('#full', 'href')).endsWith('/settings?role=admin') && (await v.inputValue('#address')).endsWith('/settings?role=admin'), 'it follows where you go in your app, and the address says so', await v.inputValue('#address'));
  await v.reload(); await v.waitForSelector('#app:not([hidden])', { timeout: 20000 }); await sleep(1500);
  check(String(await v.getAttribute('#app', 'src')).endsWith('/settings?role=admin'), 'refreshing Backstage leaves your app on the page you were on', String(await v.getAttribute('#app', 'src')));
  const fresh = await browser.newPage();
  await fresh.goto(`http://127.0.0.1:${PORT}/s/second`); await fresh.waitForSelector('#app:not([hidden])', { timeout: 20000 }); await sleep(1500);
  check(!String(await fresh.getAttribute('#app', 'src')).includes('/settings'), 'a browser that was not there before starts on the page being changed', String(await fresh.getAttribute('#app', 'src')));
  await fresh.close();
  // The address is a field: type a page of your app, or pick one on offer, and the canvas goes there.
  const appAt = async () => String(await v.getAttribute('#app', 'src')), appHost = (await v.inputValue('#address')).split('/')[0];
  await v.click('#address'); await v.keyboard.type('proto/dashboard'); await v.keyboard.press('Enter'); await sleep(1500);
  check((await appAt()).endsWith('/proto/dashboard') && (await v.inputValue('#address')) === appHost + '/proto/dashboard', 'typing a page and pressing Enter takes the canvas there', `${await appAt()} ${await v.inputValue('#address')}`);
  await stepBack(); await picture(); await sleep(400); await v.click('#modeLive'); await sleep(1200);
  check((await appAt()).endsWith('/proto/dashboard'), 'and it stays there, though the work is on another page', await appAt());
  await say('second', `The three versions are live at http://${appHost}//proto/labs. I did not change the real page.`); await sleep(2500);
  await v.click('#address'); await sleep(500);
  const offered = await v.$$eval('.address-pages [role=option]', o => o.map(x => x.textContent));
  check(offered.some(x => x === '/proto/labsClaude mentioned') && offered.some(x => x.startsWith('/settings?role=admin') && x.endsWith('you were here')), 'pages Claude named and pages you were on are offered under it', offered.join(' | '));
  await v.click('.address-pages [role=option]:has-text("/proto/labs")'); await sleep(1500);
  check((await appAt()).endsWith('/proto/labs'), 'choosing one goes there', await appAt());
  await v.click('#address'); await v.keyboard.type('https://example.com/elsewhere'); await v.keyboard.press('Enter'); await sleep(500);
  check((await appAt()).endsWith('/proto/labs') && (await v.textContent('#addressHint')) === 'Only pages of your app open here.', 'a link to another site is not opened, and it says why', await appAt());
  await v.fill('#address', `http://${appHost}/settings?role=admin`); await v.keyboard.press('Enter'); await sleep(1500);
  check((await appAt()).endsWith('/settings?role=admin') && await v.locator('#addressHint').count() === 0, 'a pasted link to your own app is taken as it is', await appAt());
  await stepBack(); await picture(); await sleep(400);
  check(await v.isHidden('#app') && (await v.isVisible('#shot') || await v.isVisible('#past')), 'you can switch back to the picture');
  console.log('\n== the picture is what you saw, including places you click to');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('</body>', '<div style="height:80px;overflow:auto;width:300px" id="box"><button type="button" id="more" onclick="document.getElementById(\'two\').hidden=false">Next step</button><div id="two" hidden><input id="n"><label><input type="checkbox" id="c">Systematic</label><p style="margin-top:120px">Step two reached</p></div></div></body>'));
  await v.click('#modeLive'); await sleep(2500);
  const inApp = v.frames().find(f => f.parentFrame() === v.mainFrame() && f.url().startsWith('http://127.0.0.1') && !f.url().includes('/seen/'));
  await inApp.evaluate(() => location.reload()); await sleep(2500);
  await app.locator('#more').click(); await app.locator('#n').fill('Bird survey'); await app.locator('#c').check();
  await app.locator('#box').evaluate(el => { el.scrollTop = 60; });
  await sleep(2500);
  // The agent goes on with another edit, so what you saw is the picture of the step before it.
  await edit('second', 'e9', 'Plans and pricing', 'Plans and pricing'); await sleep(2000);
  await stepBack(); await picture(); await sleep(1500);
  const past = v.frameLocator('#past');
  check(await v.isVisible('#past') && await v.isHidden('#shot'), 'Picture at this step shows your own view, not the hidden browser');
  await past.locator('#two').waitFor({ timeout: 10000 });
  const kept = { shown: await past.locator('#two').isVisible(), typed: await past.locator('#n').inputValue(), ticked: await past.locator('#c').isChecked(), scrolled: await past.locator('#box').evaluate(el => el.scrollTop) };
  check(kept.shown && kept.typed === '' && kept.ticked, 'the step you clicked to, as you had it ticked, without what you typed (it is not saved)', JSON.stringify(kept));
  check(kept.scrolled > 30, 'and where you had scrolled', String(kept.scrolled));
  const html = await (await fetch(new URL(await v.getAttribute('#past', 'src'), `http://127.0.0.1:${PORT}`))).text();
  const policy = (await fetch(new URL(await v.getAttribute('#past', 'src'), `http://127.0.0.1:${PORT}`))).headers.get('content-security-policy') || '';
  check(!/onclick=/.test(html) && policy.includes('sandbox') && policy.includes("default-src 'none'"), 'the copy is sealed: no app scripts, no network', policy);
  await v.click('#modeLive'); await sleep(800);
  const proxy = new URL(await v.getAttribute('#app', 'src'));
  const echoed = await new Promise(res => {
    const so = net.connect(Number(proxy.port), '127.0.0.1', () => so.write(`GET /hmr HTTP/1.1\r\nHost: ${proxy.host}\r\nOrigin: ${proxy.origin}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n`));
    let got = '', sent = false;
    so.on('data', d => { got += d; if (!sent && got.includes('101')) { sent = true; so.write('ping-through'); } if (got.includes('ping-through')) { so.destroy(); res(true); } });
    setTimeout(() => { so.destroy(); res(false); }, 4000);
  });
  check(echoed, 'hot reload connections pass through');
  const outside = await new Promise(res => http.get({ host: '127.0.0.1', port: Number(proxy.port), path: '/', headers: { host: 'evil.example' } }, r => res(r.statusCode)));
  check(outside === 403, 'another site cannot reach your app through it', String(outside));
  console.log('\n== helpers working side by side');
  await hook('helped', 'session', { hook_event_name: 'SessionStart' });
  await hook('helped', 'prompt', { prompt: 'Check the buttons with two helpers' });
  await read('helped', 'contracts.md');
  // What Claude Code keeps for each helper, beside the chat's transcript.
  const subs = path.join(root, 'helped', 'subagents'); fs.mkdirSync(subs, { recursive: true });
  const own = (id, entry) => fs.appendFileSync(path.join(subs, `agent-${id}.jsonl`), JSON.stringify({ timestamp: new Date().toISOString(), ...entry }) + '\n');
  const meta = (id, task, finished) => fs.writeFileSync(path.join(subs, `agent-${id}.meta.json`), JSON.stringify({ agentType: 'general-purpose', description: task, toolUseId: 'spawn-' + id, ...(finished ? { finished } : {}) }));
  const helperStep = async (id, call, file) => {
    own(id, { type: 'assistant', message: { id: 'm-' + call, stop_reason: 'tool_use', content: [{ type: 'tool_use', id: call, name: 'Read' }] } });
    await hook('helped', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_use_id: call, agent_id: id, agent_type: 'general-purpose', tool_input: { file_path: path.join(ws, file) } });
    await sleep(300);
  };
  for (const [id, task] of [['a1', 'Check the rules'], ['a2', 'Check the copy']]) { meta(id, task); own(id, { type: 'user', message: { content: task } }); }
  await sleep(300);
  await helperStep('a1', 'sub1', 'DESIGN.md');
  await helperStep('a2', 'sub2', 'context.md');
  await hook('helped', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'mid', tool_input: { command: 'cat index.html', description: 'Read the page meanwhile' } }); await sleep(300);
  await helperStep('a1', 'sub3', 'index.html');
  const log2 = () => v.$$eval('#activity li', l => l.map(x => x.dataset.lane + ' ' + x.querySelector('.what').textContent));
  const threads = () => v.$$eval('#activity .trace > svg path', p => p.map(x => x.getAttribute('d')).filter(d => d.includes('C')).map(d => d.split('C').length - 1));
  await v.goto(`http://127.0.0.1:${PORT}/s/helped`); await sleep(1800);
  await v.click('#tabActivity'); await sleep(600);
  let lanes = await log2();
  check(lanes.filter(x => x.includes('handed work to')).length === 1 && lanes.some(x => x.includes('handed work to 2 helpersCheck the rulesCheck the copy')), 'work handed to two helpers is one line naming both', lanes.join(' / '));
  check(lanes.some(x => x.startsWith('1 Helper 1 read')) && lanes.some(x => x.startsWith('2 Helper 2 read')) && lanes.some(x => x.startsWith('0 Claude looked things up')), 'each helper has its own thread, beside what Claude does meanwhile', lanes.join(' / '));
  check((await threads()).join() === '1,1', 'while they work, two threads split off and stay open', (await threads()).join());
  check(!lanes.some(x => x.includes('read the page meanwhile')) && lanes.some(x => x.includes('Claude readcontracts.md')) && (await v.textContent('#workingBtn')) === 'Show the working', 'the agent reading code is folded to one line, and reading your rules is not', lanes.join(' / '));
  await v.click('#workingBtn'); await sleep(400);
  check((await log2()).some(x => x.startsWith('0 Claude read the page meanwhile')) && (await v.textContent('#workingBtn')) === 'Hide the working', 'Show the working unfolds it', (await log2()).join(' / '));
  await v.click('#workingBtn'); await sleep(400);
  check(lanes.at(-1) === '0 Backstage is handling it' &&await v.locator('#activity .blocks i').count() === 9 && await v.locator('#activity .trace > svg circle').count() === lanes.length - 1, 'while the agent works the log ends by saying so, with nine blocks in place of a dot', lanes.at(-1));
  for (const [id, task, said] of [['a1', 'Check the rules', 'The rules allow one button style.'], ['a2', 'Check the copy', 'The copy matches the decision log.']]) {
    own(id, { type: 'assistant', message: { id: 'end-' + id, stop_reason: 'end_turn', content: [{ type: 'text', text: said }] } }); meta(id, task, true); await sleep(300);
    await hook('helped', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'Agent', tool_use_id: 'spawn-' + id, tool_input: { description: task } });
  }
  await hook('helped', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'f1', tool_input: { command: 'npm test', description: 'Run the checks' } });
  await hook('helped', 'tool', { hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_use_id: 'f2', tool_input: { command: 'npm run lint', description: 'Lint the page' }, error: 'Exit code 1' });
  await hook('helped', 'stop', { hook_event_name: 'Stop' });
  await v.reload(); await sleep(1800);
  lanes = await log2();
  const back = lanes.findIndex(x => x.includes('used what the 2 helpers found'));
  check(back > 0 && lanes.slice(0, back).filter(x => x.includes('reported back')).length === 2 && !lanes.some(x => x.includes('had a helper')), 'both report back, then one line takes it in', lanes.join(' / '));
  check((await v.textContent('#activity')).includes('The rules allow one button style.'), 'with what each one found');
  check(await v.locator('#activity .blocks').count() === 0 && !lanes.some(x => x.includes('is handling it')), 'and when it has finished, the working line is gone', lanes.at(-1));
  check((await threads()).join() === '2,2', 'both threads split once and rejoin once', (await threads()).join());
  const steps = await v.$$eval('#activity li', l => l.map(x => [Number(x.dataset.lane), Math.round(x.querySelector('.line').getBoundingClientRect().left), Math.round(x.querySelector('time').getBoundingClientRect().right)]));
  const leftOf = lane => [...new Set(steps.filter(x => x[0] === lane).map(x => x[1]))];
  check([0, 1, 2].every(n => leftOf(n).length === 1) && leftOf(1)[0] > leftOf(0)[0] && leftOf(2)[0] === leftOf(1)[0] && new Set(steps.map(x => x[2])).size === 1, 'helpers\' lines share one edge, stepped in from Claude\'s, with times lined up', JSON.stringify(steps));
  // Each dot sits level with the first row of its line, whether the line has chips, wraps, or neither.
  const level = await v.evaluate(() => { const top = document.querySelector('#activity .trace ol').getBoundingClientRect().top; const dots = [...document.querySelectorAll('#activity .trace > svg circle')].map(c => Number(c.getAttribute('cy'))); return [...document.querySelectorAll('#activity li')].map((li, i) => { const b = li.querySelector('.jump b, .doing b')?.getBoundingClientRect(); return b && dots[i] !== undefined ? Math.abs((b.top + b.bottom) / 2 - top - dots[i]) : 0; }); });
  check(level.length > 4 && level.every(d => d <= 1.5), 'each dot sits level with the first row of its line', JSON.stringify(level));
  check(await v.locator('#activity li.bad .chip-failed').count() === 1 && await v.locator('#activity .trace > svg circle.bad').count() === 1, 'something that failed is marked red', lanes.join(' / '));
  await v.setViewportSize({ width: 720, height: 850 }); await sleep(800);
  const shown = () => v.evaluate(() => { const h = q => Math.round(document.querySelector(q)?.getBoundingClientRect().height || 0); return { log: h('#activity'), canvas: h('#canvas'), note: h('#composer') }; });
  const first = await shown();
  check(first.canvas > 300 && first.log === 0 && first.note > 0, 'in a window too small for both, the screen has the room and the note box stays', JSON.stringify(first));
  await v.click('#tabActivity'); await sleep(500);
  const then = await shown();
  check(then.log > 300 && then.canvas === 0 && then.note > 0, 'and Activity gives the log that room instead', JSON.stringify(then));
  await v.click('#tabScreen'); await sleep(500);
  await v.setViewportSize({ width: 820, height: 1106 }); await sleep(800);
  const placed = await v.evaluate(() => { const a = document.querySelector('#activity').getBoundingClientRect(), c = document.querySelector('#canvas').getBoundingClientRect(); return { log: Math.round(a.height), canvas: Math.round(c.height), under: a.top >= c.bottom }; });
  check(placed.under && placed.log > 150 && placed.canvas > 300, 'on an upright tablet the log sits under the screen, both in view', JSON.stringify(placed));
  await v.setViewportSize({ width: 1280, height: 800 });
  console.log('\n== a comment that waits its turn');
  await hook('waits', 'session', { hook_event_name: 'SessionStart' });
  await hook('waits', 'prompt', { prompt: 'Make the heading bigger' });
  await read('waits', 'contracts.md');
  const waitsKey = await v.evaluate(() => localStorage.getItem('backstage-key'));
  const waited = await (await fetch(`http://127.0.0.1:${PORT}/note`, { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': waitsKey }, body: JSON.stringify({ sid: 'waits', text: 'Then make it blue', screen: 'Home' }) })).json();
  await v.goto(`http://127.0.0.1:${PORT}/s/waits`); await sleep(1800);
  await v.click('#tabActivity'); await sleep(600);
  lanes = await log2();
  check(waited.waits && !lanes.some(x => x.includes('queued')) && !(await v.textContent('#activity .trace')).includes('Then make it blue') && lanes.at(-1) === '0 Backstage is handling it', 'a comment waiting its turn is not a line in the log while the agent works', lanes.join(' / '));
  const upNext = await v.getAttribute('#queueBtn', 'title');
  await v.click('#queueBtn'); await v.waitForSelector('#waiting', { timeout: 8000 });
  check(upNext.startsWith('Up next: REQ-') && (await v.textContent('#waiting')).includes('Then make it blue'), 'the Queue button still names what is next when pointed at, and Up next has its words', upNext);
  await v.keyboard.press('Escape'); await sleep(300);
  console.log('\n== git chores stay out of the request menu');
  await hook('chores', 'session', { hook_event_name: 'SessionStart' });
  await hook('chores', 'prompt', { prompt: 'Push the button to the right' });
  await edit('chores', 'k1', '<h1', '<h1 data-k'); await sleep(1500);
  await hook('chores', 'prompt', { prompt: 'Push all changes to the work branch and merge to main' });
  await hook('chores', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'g1', tool_input: { command: 'git push origin work' } });
  await hook('chores', 'prompt', { prompt: 'we need that on the other remote as well, thank you' });
  await hook('chores', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'g2', tool_input: { command: 'git push mirror main && gh pr create --fill' } });
  await hook('chores', 'prompt', { prompt: 'Create a PR' });
  await sleep(500);
  await v.goto(`http://127.0.0.1:${PORT}/s/chores`); await sleep(2000);
  const menu = await requestList();
  check(menu.join('|') === 'REQ-1 · Push the button to the right', 'pushing, merging and pull requests are not listed; a design change that says "push" is', menu.join('|'));
  check((await doing()).startsWith('Done'), 'and the screen rests on the last real work, finished', await doing());
  console.log('\n== tags under the timeline');
  await v.setViewportSize({ width: 1280, height: 800 });
  await hook('tags', 'session', { hook_event_name: 'SessionStart' });
  await hook('tags', 'prompt', { prompt: 'Restyle the heading' });
  // What Claude Code writes beside each reply: how many tokens it used. It writes a reply once per part, so twice here.
  for (let i = 0; i < 2; i++) fs.appendFileSync(path.join(root, 'tags.jsonl'), JSON.stringify({ type: 'assistant', timestamp: new Date().toISOString(), message: { id: 'spent-1', model: 'claude-sonnet-5-5', content: [], usage: { input_tokens: 10, output_tokens: 1000, cache_creation_input_tokens: 2000, cache_read_input_tokens: 100000, cache_creation: { ephemeral_1h_input_tokens: 2000, ephemeral_5m_input_tokens: 0 }, output_tokens_details: { thinking_tokens: 400 } } } }) + '\n');
  await read('tags', 'DESIGN.md');
  // Something the framework adds while you develop, sitting in a corner: Backstage must not take it for your app.
  await edit('tags', 't0', '</body>', '<nextjs-portal style="position:fixed;right:8px;bottom:8px;width:40px;height:40px;background:#000;display:block"></nextjs-portal></body>'); await sleep(2000);
  await edit('tags', 't1', '<h1', '<h1 class="text-xl text-gray-700 mt-4"'); await sleep(2000);
  await edit('tags', 't2', 'Plans and pricing', 'Plans that fit'); await sleep(2000);
  // The work is still going on: the strip says so in words, and its end beats.
  await v.goto(`http://127.0.0.1:${PORT}/s/tags`); await sleep(2200);
  check(await v.locator('.player.working').count() === 1 && (await v.innerText('#says')).startsWith('Editing now · Change 1 · Content on Home') && await v.locator('#live').count() === 0, 'while the agent works the strip leads with "Editing now" and the change it is on', (await v.innerText('#says')) + ' working=' + await v.locator('.player.working').count() + ' live=' + await v.locator('#live').count());
  await hook('tags', 'stop', { hook_event_name: 'Stop' }); await sleep(1500);
  await v.goto(`http://127.0.0.1:${PORT}/s/tags`); await sleep(2200);
  const says = () => v.innerText('#says');
  // Two edits were made, and one of them changed what is on screen: that one is a stop on the track.
  const end = await says();
  check(await v.locator('.player.working').count() === 0 && await v.locator('#nowDoing').count() === 0, 'and it stops saying so once the work is done');
  check(/^\d+:\d\d [AP]M · after the change$/.test(end) && (await doing()).startsWith('Done') && await v.locator('#tags, #tagsBtn').count() === 0, 'the strip says where you are in words and leaves "Done" to the foot, with nothing to switch on', end);
  await v.click('#prevChange'); await sleep(500);
  const stop = await says();
  check(/^Change 1 of 1 · \d+:\d\d [AP]M · Content on Home: “Plans that fit”$/.test(stop) && !(await doing()).startsWith('Done'), 'Previous change goes to the last thing that changed, and says what and when', stop);
  check((await v.getAttribute('#track .dot.here', 'aria-label') || '').startsWith('Go to moment: Change 1 of 1: Content on Home: “Plans that fit”'), 'and its marker on the track says the same', await v.getAttribute('#track .dot.here', 'aria-label'));
  check(await v.isDisabled('#prevChange') && await v.isEnabled('#nextChange') === false, 'with one change there is nowhere else to step to');
  await v.keyboard.press('ArrowLeft'); await sleep(400);
  check(/ · before the first change$/.test(await says()) && await v.isEnabled('#nextChange'), 'between changes it says what the agent was doing and how far along the changes are', await says());
  await v.click('#nextChange'); await sleep(500);
  check((await says()).startsWith('Change 1 of 1'), 'and Next change takes you to it', await says());
  const badge = (await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=tags&pin=1&full=1`)).json()).rows.find(r => JSON.stringify(r.files || r.diff || '').includes('nextjs-portal'));
  check(badge?.region?.changed === false, 'a development badge appearing in a corner is not counted as a change to your app', JSON.stringify(badge?.region));

  console.log('\n== before and after');
  let asked; for (let i = 0; i < 20 && !asked?.ended; i++) { await sleep(500); asked = (await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=tags&pin=1&full=1`)).json()).rows.findLast(r => r.type === 'prompt'); }
  check(!!asked?.began && !!asked?.ended && asked.overall?.changed === true && asked.began.file !== asked.ended.file, 'a picture is kept of the page when a request starts and when it finishes', JSON.stringify(asked?.overall));
  await toEnd(); await v.waitForSelector('#modeBoth', { timeout: 8000 }).catch(() => {});
  check(await v.isVisible('#modeBoth') && await v.locator('#seeBoth').count() === 0, 'once it is done, the canvas offers the before and after, in one place');
  // It opens as the walk-through; skipping it leaves the two pictures.
  await v.click('#modeBoth'); await sleep(500);
  check(await v.isVisible('#walkCard') && (await v.textContent('#walkN')) === 'You asked', 'Before and after opens with what you asked', String(await v.textContent('#walkN').catch(() => null)));
  await v.click('#walkSkip'); await sleep(500);
  const pair = await v.$$eval('#both img', i => i.map(x => x.getAttribute('src')));
  check(pair.length === 2 && pair[0] !== pair[1] && (await v.getAttribute('#modeBoth', 'aria-pressed')) === 'true' && (await v.textContent('#syncNow')).includes('Drag the line'), 'Before and after shows the two pictures with a line to drag between them', pair.join(' '));
  const stepWas = await v.getAttribute('#track [type=range]', 'aria-valuenow');
  await v.focus('#bothCut'); await v.keyboard.press('ArrowLeft'); await v.keyboard.press('ArrowLeft'); await sleep(200);
  check((await v.inputValue('#bothCut')) === '31' && (await v.getAttribute('#track [type=range]', 'aria-valuenow')) === stepWas, 'the line moves with the arrow keys, and the timeline stays where it is', await v.inputValue('#bothCut'));
  await v.click('#modeShot'); await sleep(300);
  check(await v.locator('#both').count() === 0, 'and Where it changed puts the picture of the step back');

  console.log('\n== what it cost');
  const spent = (await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=tags&pin=1&full=1`)).json()).spend || [];
  check(spent.length === 1 && !!spent[0].usd && Math.abs(spent[0].usd.wrote + spent[0].usd.fresh + spent[0].usd.reread - 0.02802) < 1e-6, 'the tokens Claude Code recorded for a reply are kept once, and priced', JSON.stringify(spent).slice(0, 300));
  check((await v.textContent('#costBtn')) === 'about 3¢', 'a finished request says what it cost, under the canvas', await v.textContent('#costBtn'));
  await v.click('#costBtn'); await v.waitForSelector('#cost', { timeout: 8000 });
  const bill = await v.innerText('#cost');
  check(bill.includes('Writing') && bill.includes('1,000 tokens') && bill.includes('about 750 words') && bill.includes('about a third of it thinking') && bill.includes('New reading') && bill.includes('2,000 tokens') && bill.includes('Re-reading') && bill.includes('100,000 tokens') && bill.includes('It changed what is on screen'), 'and each part is explained in plain words, with what the request did', bill.replace(/\n+/g, ' | ').slice(0, 400));
  check(/Today in this chat: 3¢ over 1 request\./.test(bill) && bill.includes('Sonnet 5.5'), 'with the day so far, and which prices were used', bill.replace(/\n+/g, ' | ').slice(-330));
  await v.keyboard.press('Escape'); await sleep(300);
  // The same detail opens from the log, under Done, after the walk-through.
  const nexts = await v.$$eval('#doneNext button', l => l.map(x => x.textContent.trim()));
  check(nexts.join(' | ') === 'Show me | Try it | View a walk-through of the changes | Track usage', 'under Done, the log says what to do next: show me, try it, a walk-through of the changes, then Track usage', nexts.join(' | '));
  await v.click('#logCost'); await v.waitForSelector('#cost', { timeout: 8000 }).catch(() => {});
  check(((await v.innerText('#cost').catch(() => '')) || '').includes('Today in this chat'), 'and Track usage opens what this request cost, with the day so far');
  await v.keyboard.press('Escape'); await sleep(300);
  // A helper keeps a transcript of its own beside the chat's. What it used belongs to the same request.
  fs.mkdirSync(path.join(root, 'tags', 'subagents'), { recursive: true });
  for (let i = 0; i < 2; i++) fs.appendFileSync(path.join(root, 'tags', 'subagents', 'agent-h1.jsonl'), JSON.stringify({ type: 'assistant', isSidechain: true, agentId: 'h1', timestamp: new Date().toISOString(), message: { id: 'helped-1', model: 'claude-sonnet-5-5', content: [], usage: { input_tokens: 5000, output_tokens: 1000 } } }) + '\n');
  await sleep(5000);
  const both = (await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=tags&pin=1&full=1`)).json()).spend || [];
  check(both.length === 2 && both.filter(r => r.helper === 'h1').length === 1 && Math.abs(both.find(r => r.helper).usd.wrote + both.find(r => r.helper).usd.fresh - 0.02) < 1e-6, 'what a helper used is counted once, with the request it worked for', JSON.stringify(both).slice(0, 300));
  await v.waitForFunction(() => document.querySelector('#costBtn')?.textContent === 'about 5¢', null, { timeout: 8000 }).catch(() => {});
  await v.click('#costBtn'); await v.waitForSelector('#cost', { timeout: 8000 });
  check((await v.textContent('#costBtn')) === 'about 5¢' && (await v.textContent('#costHelpers')).includes('including about 2¢ for a helper it sent off'), 'and the cost says how much of it went on helpers', `${await v.textContent('#costBtn')} | ${await v.textContent('#costSum')}`);
  await v.keyboard.press('Escape'); await sleep(300);
  console.log('\n== agents');
  check(await v.locator('#open').count() === 0 && (await v.textContent('#agentsBtn')).startsWith('Agents'), 'the top right has Agents where Comment was: the comment box has its own place');
  await v.click('#agentsBtn'); await v.waitForSelector('#agents .agent', { timeout: 8000 });
  const mine = await v.locator('#agents .agent[aria-current="true"]').innerText();
  check(mine.includes('On stage') && mine.includes('Restyle the heading') && /Finished \d+:\d\d/.test(mine) && await v.locator('#agents section[data-state="completed"] .agent').count() >= 2, 'it lists every chat with what it was asked and where it has got to, and marks the one on screen', mine.replace(/\n+/g, ' | '));
  check(await v.locator('#agentsBtn .blocks').count() === (await v.locator('#agents section[data-state="running"]').count() ? 1 : 0), 'the button shows the moving blocks only while something is running');
  await v.keyboard.press('Escape'); await sleep(300);
  check(await v.locator('#agents').count() === 0, 'Esc closes it');

  console.log('\n== a chat that has gone quiet');
  // Nothing is listening for this chat (no Claude Code process is waiting on it), so a comment cannot wake it.
  check((await v.textContent('#asleep')).includes('This chat has gone quiet') && (await v.textContent('#send')) === 'Save for the chat' && await v.locator('#wakeLink').count() === 0, 'the comment box says the chat has gone quiet and that the comment will be kept', await v.textContent('#hint'));
  {
    const home = '11111111-2222-4333-8444-555555555555', chat = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    for (const [mode, payload] of [['session', { hook_event_name: 'SessionStart' }], ['prompt', { prompt: 'Tidy the heading' }], ['stop', { hook_event_name: 'Stop' }]]) await new Promise(res => { const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env: { ...env, CONDUCTOR_WORKSPACE_ID: home, CONDUCTOR_SESSION_ID: chat }, cwd: ws, stdio: ['pipe', 'ignore', 'ignore'] }); c.on('close', res); c.stdin.end(JSON.stringify({ cwd: ws, session_id: chat, transcript_path: path.join(root, chat + '.jsonl'), ...payload })); });
    await v.goto(`http://127.0.0.1:${PORT}/s/${chat}`); await v.waitForSelector('#asleep', { timeout: 15000 });
    check((await v.textContent('#asleep')).includes('gone quiet in Conductor') && (await v.getAttribute('#wakeLink', 'href')) === `conductor://workspace?id=${home}&session=${chat}`, 'for a chat in Conductor, it links straight to that chat', await v.getAttribute('#wakeLink', 'href').catch(() => 'no link'));
  }

  console.log('\n== what it knew, how it decided, which screens');
  await v.setViewportSize({ width: 1280, height: 800 });
  // Rules Claude Code loads by itself are in the chat's transcript, not in any tool call.
  fs.appendFileSync(path.join(root, 'knew.jsonl'), JSON.stringify({ type: 'attachment', timestamp: new Date().toISOString(), attachment: { type: 'instructions', files: [{ path: path.join(ws, '.claude/rules/contracts-core.md') }, { path: path.join(ws, 'CLAUDE.md') }] } }) + '\n');
  fs.rmSync(sentFile, { force: true });
  await hook('knew', 'session', { hook_event_name: 'SessionStart' });
  await hook('knew', 'prompt', { prompt: 'Add a buy button' });
  await hook('knew', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'k0', tool_input: { command: 'grep -rn "buy button" components/ && cat context.md' } });
  await say('knew', 'I will reuse the plain button.');
  await edit('knew', 'k1b', 'Plans that fit', 'Plans that fit you'); await sleep(2500);
  await hook('knew', 'stop', { hook_event_name: 'Stop' }); await sleep(3500);
  await v.goto(`http://127.0.0.1:${PORT}/s/knew`); await sleep(2500); await summary(v);
  const knows = async a => v.textContent(`#knew [data-area=${a}]`);
  check((await knows('contracts')).includes('Loaded automatically') && (await knows('contracts')).includes('contracts-core.md'), 'rules loaded by themselves are not reported as unread', await knows('contracts'));
  check((await knows('design')).includes('Looked up before changing') && (await knows('log')).includes('context.md'), 'searches made with commands count', await knows('design'));
  const trail = await v.textContent('#trail');
  check(trail.includes('one plain button') && trail.includes('Did not check') && !trail.includes('—'), 'the trail is written when the request finishes', trail.slice(0, 200));
  const sent = fs.readFileSync(sentFile, 'utf8');
  check(sent.includes('Add a buy button') && sent.includes('I will reuse the plain button') && sent.includes('contracts-core.md'), 'it is given the request, the record and what was loaded', sent.slice(0, 200));
  const patternsAt = fs.readdirSync(path.join(home, 'projects')).map(d => path.join(home, 'projects', d, 'agent-patterns.md')).find(f => fs.existsSync(f));
  const patternsMd = fs.readFileSync(patternsAt, 'utf8');
  check(patternsMd.includes('It reads the rules before it builds.') && patternsMd.includes('Add a button') && patternsMd.includes('Chose: one plain button') && !patternsMd.includes('—'), 'the project keeps the patterns file', patternsMd.slice(0, 300));
  await v.click('#patternsBtn'); await sleep(600);
  check((await v.textContent('#patterns')).includes('It reads the rules before it builds.'), 'patterns open from the screen');
  await v.keyboard.press('Escape'); await sleep(400);
  check((await v.textContent('#screens')).toLowerCase().includes('home') || await v.locator('#screens li').count() >= 1, 'the screens it changed are listed', await v.textContent('#screens'));
  const calls = fs.statSync(sentFile).size;
  await hook('knew', 'stop', { hook_event_name: 'Stop' }); await sleep(2500);
  check(fs.statSync(sentFile).size === calls, 'the same request is not summarised twice');
  check((await (await fetch(`http://127.0.0.1:${PORT}/trail`, { method: 'POST', headers: { 'x-backstage': '1' }, body: '{"sid":"knew","id":1}' })).status) === 403, 'no program can make it call Claude');

  console.log('\n== read first');
  fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', trails: true, design: 'https://www.figma.com/design/AbCdEf123456/Shop-system' } } }));
  await hook('gated', 'session', { hook_event_name: 'SessionStart' });
  await hook('gated', 'prompt', { prompt: 'Make the heading bolder' });
  await read('gated', 'DESIGN.md');
  const sentBack = await hook('gated', 'pre', { tool_name: 'Edit', tool_use_id: 'g1', tool_input: { file_path: file, old_string: 'Plans', new_string: 'Our plans' } });
  await hook('gated', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'mcp__figma__get_design_context', tool_use_id: 'g2', tool_input: { fileKey: 'AbCdEf123456', nodeId: '1:2' } });
  await hook('gated', 'tool', { hook_event_name: 'PostToolUse', tool_name: 'mcp__figma__get_variable_defs', tool_use_id: 'g3', tool_input: { fileKey: 'AbCdEf123456', nodeId: '1:2' } });
  fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', checks: false, trails: true } } }));
  await v.goto(`http://127.0.0.1:${PORT}/s/gated`); await sleep(2500); await v.click('#tabActivity'); await sleep(400);
  const gatedLog = await v.$$eval('#activity li', l => l.map(x => x.querySelector('.what').textContent));
  check(sentBack.includes('"deny"') && gatedLog.some(x => x.startsWith('Backstage sent Claude to read first') && x.includes('contracts.md') && x.includes('context.md') && !x.includes('DESIGN.md')), 'an edit sent back to read first is one plain line in the log, naming only what was unread', gatedLog.join(' / ') || sentBack.slice(0, 160));
  check(gatedLog.some(x => x.startsWith('Backstage sent Claude to read first') && x.includes('your Figma file') && !x.includes('figma.com')) && gatedLog.filter(x => /^Claude read\s*your Figma file$/.test(x)).length === 1, 'a design system kept in Figma is named in that line, and reading it is one line that stays in the log', gatedLog.join(' / '));
  // The link can be given on the screen, beside "Connected".
  const linkKept = () => JSON.parse(fs.readFileSync(path.join(home, 'config.json'), 'utf8')).workspaces[ws].design;
  const chipBefore = await v.innerText('#designChip');
  await v.click('#designChip'); await v.fill('#designUrl', 'design.example.com/tokens'); await v.click('#designSave'); await sleep(900);
  check(chipBefore === 'add design system' && await v.innerText('#designChip') === 'design system' && linkKept() === 'https://design.example.com/tokens' && (await v.innerText('#designSays')).includes('design.example.com'), 'a design system link is added from the screen, and the chip says it is there', `${chipBefore} / ${await v.innerText('#designChip')} / ${linkKept()}`);
  await v.click('#designRemove'); await sleep(900);
  check(await v.innerText('#designChip') === 'add design system' && !linkKept(), 'and removed from there too', String(linkKept()));
  // A page on this computer, typed the way it is copied from the address bar, with no http:// and a # route.
  await v.fill('#designUrl', 'localhost:5173/#/ux/design-system'); await v.click('#designSave'); await sleep(900);
  check(linkKept() === 'http://localhost:5173/#/ux/design-system' && await v.innerText('#designChip') === 'design system', 'a link to this computer, typed without http:// and with a # route, is kept as http', String(linkKept()));
  check((await v.innerText('#designResult')).includes('the app has to be running') && !(await v.innerText('#designResult')).includes('public'), 'and the note says the app has to be running, not that it has to be public', await v.innerText('#designResult'));
  const refused = errors.length; // the browser logs each refused save as a 400, which is the answer wanted here
  await v.fill('#designUrl', 'design'); await v.click('#designSave'); await sleep(600);
  check((await v.innerText('#designResult')).includes('not a link Backstage can use') && linkKept() === 'http://localhost:5173/#/ux/design-system', 'a bare word is still refused, and the link already kept stays', String(linkKept()));
  await v.fill('#designUrl', 'javascript:alert(1)'); await v.click('#designSave'); await sleep(600);
  check((await v.innerText('#designResult')).includes('not a link Backstage can use') && linkKept() === 'http://localhost:5173/#/ux/design-system', 'and so is a link that is not a web address', String(linkKept()));
  errors.splice(refused, 2);
  await v.click('#designRemove'); await sleep(900);
  await v.keyboard.press('Escape'); await sleep(300);
  await v.setViewportSize({ width: 390, height: 760 }); await sleep(600);
  check(await v.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollHeight <= innerHeight + 1), 'fits a phone-width window');
  check(errors.length === 0, 'no errors on the page', errors.join(' | '));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close(); server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
  await sleep(300); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
