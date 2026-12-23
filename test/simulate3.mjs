// M0.2 end-to-end on the box (replaces simulate2.mjs, which drove the M0.1 viewer). We play Claude Code: transcript JSONL, real file edits on a real
// Next.js app, and the plugin's hook.sh invoked the way Claude Code does (stdin JSON, env vars).
// Sai's side is played by a real browser driving the Backstage viewer (keys and clicks).
// Usage: node simulate2.mjs <next-app-dir> <plugin-root>   (HOME, PLAYWRIGHT_BROWSERS_PATH, BACKSTAGE_BROWSER from env)
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const [APP, ROOT] = process.argv.slice(2).map(x => path.resolve(x));
const { chromium } = createRequire(path.join(ROOT, 'lib', 'x.js'))('playwright-core');
const CONDUCTOR_PORT = 4100, DEV_PORT = 4102;
const SID = 'm02-' + Date.now().toString(36), SID2 = SID + '-b';
const slug = APP.replace(/[^A-Za-z0-9]/g, '-');
const TP = sid => path.join(process.env.HOME, '.claude', 'projects', slug, sid + '.jsonl');
fs.mkdirSync(path.dirname(TP(SID)), { recursive: true });
const env = { ...process.env, CLAUDE_PROJECT_DIR: APP, CLAUDE_PLUGIN_ROOT: ROOT, CONDUCTOR_PORT: String(CONDUCTOR_PORT), CLAUDE_SESSION_ID: SID };
const log = (...a) => console.log('[sim2]', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = { sessionId: SID, checks: [] };
const SHOTS = path.resolve(process.env.SHOTS || path.join(path.dirname(new URL(import.meta.url).pathname), '../../screens/live'));
fs.mkdirSync(SHOTS, { recursive: true });
import http from 'node:http';
const rawReq = (opts, body) => new Promise(res => { const r = http.request({ host: '127.0.0.1', port: port(), ...opts }, x => { let b = ''; x.on('data', d => b += d); x.on('end', () => res({ code: x.statusCode, type: x.headers['content-type'], body: b })); }); r.on('error', e => res({ code: 0, error: String(e) })); r.end(body); });
const check = (name, ok, info = '') => { R.checks.push({ name, ok: !!ok, info }); log(ok ? 'PASS' : 'FAIL', name, info ? '- ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''); };

function hookAsync(mode, payload, sid = SID) {
  return new Promise(res => {
    const t0 = Date.now();
    const c = spawn('sh', [path.join(ROOT, 'scripts', 'hook.sh'), mode], { env: { ...env, CLAUDE_SESSION_ID: sid }, cwd: APP });
    let out = '', err = ''; c.stdout.on('data', d => out += d); c.stderr.on('data', d => err += d);
    c.on('close', code => res({ ms: Date.now() - t0, out, err, code }));
    c.stdin.end(JSON.stringify({ session_id: sid, transcript_path: TP(sid), cwd: APP, permission_mode: 'default', ...payload }));
  });
}
const hook = (m, p, sid) => hookAsync(m, p, sid);
function cli(...args) { return spawnSync('sh', [path.join(ROOT, 'scripts', 'backstage'), 'skill', '--project', APP, '--session', SID, ...args], { env, cwd: APP, encoding: 'utf8' }).stdout.trim(); }
let uuid = 0;
const tr = (sid, e) => fs.appendFileSync(TP(sid), JSON.stringify({ uuid: 'u' + (++uuid), sessionId: sid, cwd: APP, timestamp: new Date().toISOString(), ...e }) + '\n');
const assistant = (blocks, sid = SID) => tr(sid, { type: 'assistant', message: { role: 'assistant', model: 'sim', content: blocks } });
const port = () => JSON.parse(fs.readFileSync(path.join(process.env.HOME, '.local/share/backstage/daemon.json'), 'utf8')).port;
const feed = async (s = SID) => (await fetch(`http://127.0.0.1:${port()}/api/feed?s=${s}&rev=-1&full=1`)).json();
async function waitFor(fn, ms = 30000, step = 250) { const t = Date.now() + ms; while (Date.now() < t) { const v = await fn().catch(() => null); if (v) return v; await sleep(step); } return null; }

// One Claude Edit/Write step: PreToolUse (sync), the tool applies, PostToolUse (sync; may hold).
async function claudeEdit({ id, tool, file, input, apply, said }) {
  assistant([...(said ? [{ type: 'text', text: said }] : []), { type: 'tool_use', id, name: tool, input }]);
  const pre = await hook('pre', { hook_event_name: 'PreToolUse', tool_name: tool, tool_input: input, tool_use_id: id });
  apply();
  const postP = hook('post', { hook_event_name: 'PostToolUse', tool_name: tool, tool_input: input, tool_response: { filePath: file, success: true }, tool_use_id: id });
  return { preMs: pre.ms, postP, t0: Date.now() };
}
const heldRow = id => async () => { const f = await feed(); return f.rows.find(r => r.toolUseId === id && r.state === 'held' && r.after) || null; };

// ---------- 0. dev server ----------
const page = path.join(APP, 'app', 'page.tsx'), css = path.join(APP, 'app', 'globals.css');
const ORIG = { page: fs.readFileSync(page), css: fs.readFileSync(css) };
const promoDir = path.join(APP, 'app', 'promo'), promo = path.join(promoDir, 'page.tsx');
fs.rmSync(promoDir, { recursive: true, force: true });
log('starting next dev on', DEV_PORT);
const dev = spawn('npx', ['next', 'dev', '-p', String(DEV_PORT)], { cwd: APP, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let devOut = ''; dev.stdout.on('data', d => devOut += d); dev.stderr.on('data', d => devOut += d);
for (let i = 0; i < 120 && !/Ready|ready/.test(devOut); i++) await sleep(500);
await fetch(`http://localhost:${DEV_PORT}/`).catch(() => {});
let browser;
try {
  // ---------- 1. opt in, SessionStart ----------
  cli('stop');
  R.optIn = cli(); log(R.optIn);
  cli('hold', 'on'); cli('hold-timeout', '10');
  const ss = await hook('session', { hook_event_name: 'SessionStart', source: 'startup' });
  check('SessionStart prints the viewer link', /127\.0\.0\.1:\d+\//.test(ss.out), ss.out);
  const h = await (await fetch(`http://127.0.0.1:${port()}/health`)).json();
  const want = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin', 'plugin.json'), 'utf8')).version;
  check('daemon reports the plugin version', h.version === want, h.version);

  // Sai's viewer
  browser = await chromium.launch({ headless: true });
  const v = await (await browser.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
  await v.goto(`http://127.0.0.1:${port()}/s/${SID}`);

  await v.waitForSelector('#status', { timeout: 5000 });
  check('empty session: calm empty canvas and a one-line status', /Nothing has happened|Listening/.test(await v.textContent('#status')) && /No screen yet/.test(await v.textContent('#insp')), await v.textContent('#status'));

  // ---------- 2. Bash-only session ----------
  tr(SID, { type: 'user', message: { role: 'user', content: 'Why is the landing page slow? Just look, do not change anything.' } });
  await hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: 'Why is the landing page slow? Just look, do not change anything.' });
  assistant([{ type: 'text', text: 'I will look at the build output and the page first.' }]);
  await hook('bashstart', { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'ls app && du -sh .next' }, tool_use_id: 'b1' });
  await hook('tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'ls app && du -sh .next', description: 'List app and build size' }, tool_response: { stdout: 'globals.css\nlayout.tsx\npage.tsx\n41M\t.next', stderr: '' }, tool_use_id: 'b1' });
  await hook('tool', { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_input: { file_path: page }, tool_response: { type: 'text' }, tool_use_id: 'r1' });
  await hook('tool', { hook_event_name: 'PostToolUse', tool_name: 'Grep', tool_input: { pattern: 'Image', path: 'app' }, tool_response: 'app/page.tsx', tool_use_id: 'g1' });
  await hook('tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'npx vitest run' }, tool_response: { stdout: 'No test files found', stderr: '' }, tool_use_id: 'b2' });
  const tl = await waitFor(async () => { const f = await feed(); const t = f.rows.filter(r => r.type === 'tool'); return t.length >= 4 && f.rows.some(r => r.type === 'said') ? f : null; }, 8000);
  check('Bash-only session shows a timeline (prompt, said, Bash, Read, Grep, test run), no edits', tl && tl.rows.some(r => r.type === 'prompt') && tl.rows.some(r => r.type === 'tool' && r.test) && !tl.rows.some(r => r.type === 'edit'), tl && tl.rows.map(r => r.type + (r.tool ? ':' + r.tool : '')).join(', '));
  await sleep(1500);
  await sleep(1500);
  const st = await v.textContent('#status');
  check('viewer: Bash-only session says Claude is running commands, N steps, no edits yet', /Claude is running commands, 4 steps, no edits yet/.test(st), st);
  check('viewer: stream is empty, not a log of Bash and Read', /No file changes yet/.test(await v.textContent('#list')) && !/du -sh/.test(await v.textContent('#list')));
  await v.screenshot({ path: path.join(SHOTS, 'live-1-bash-only.png') });

  // ---------- 3. Edit, approve with key A ----------
  tr(SID, { type: 'user', message: { role: 'user', content: 'Make the headline friendlier.' } });
  await hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: 'Make the headline friendlier.' });
  const H_OLD = 'To get started, edit the{" "}', H_NEW = 'Walk when the light says go. Edit the{" "}';
  const page1 = ORIG.page.toString().replace(H_OLD, H_NEW);
  const e1 = await claudeEdit({ id: 'toolu_E1', tool: 'Edit', file: page, said: 'I will make the headline friendlier.', input: { file_path: page, old_string: H_OLD, new_string: H_NEW }, apply: () => fs.writeFileSync(page, page1) });
  const r1 = await waitFor(heldRow('toolu_E1'), 30000);
  check('held row carries screen name, pending version and design chips', r1 && r1.screenName === 'Home' && r1.version === '1.0.1' && r1.versionPending === true && Array.isArray(r1.chips), r1 && { name: r1.screenName, v: r1.version, chips: r1.chips?.length });
  check('edit is held with before and after frames', r1 && r1.before && r1.after, r1 && { screen: r1.screen, element: r1.element?.label, region: r1.region });
  check('screen identified as / (page.tsx)', r1 && /^\/ \(page\.tsx/.test(r1.screen), r1?.screen);
  check('element located', r1 && r1.element && r1.element.rect, r1?.element);
  check('changed region found by pixel diff', r1 && r1.region && r1.region.changed, r1?.region);
  await v.waitForSelector('.hold', { timeout: 5000 });
  check('viewer: Waiting for your OK card, amber dot, title changes', /Waiting for your OK/.test(await v.textContent('.hold')) && (await v.locator('#insp .status .dot.held').count()) === 1 && /Waiting for your OK/.test(await v.title()));
  await v.waitForSelector('#stage .art img', { timeout: 5000 });
  check('viewer: held edit shows before and after side by side with the changed region outlined', (await v.locator('#stage .art').count()) === 2 && (await v.locator('#stage .sel').count()) >= 1);
  check('viewer: inspector names the screen, version and element', /Home/.test(await v.textContent('#insp h2')) && /version 1\.0\.1/.test(await v.textContent('#insp .badge')) && /h1/.test(await v.textContent('#insp dl')));
  await v.screenshot({ path: path.join(SHOTS, 'live-2-held-desktop.png') });
  const geistLoaded = await v.evaluate(async () => { await document.fonts.ready; return [document.fonts.check('13px Geist'), document.fonts.check('13px "Geist Mono"'), getComputedStyle(document.body).fontFamily.split(',')[0], getComputedStyle(document.querySelector('#insp .badge')).fontFamily.split(',')[0]]; });
  check('viewer: Geist for text and Geist Mono for the version badge, loaded locally', geistLoaded[0] && geistLoaded[1] && geistLoaded[2] === 'Geist' && /Geist Mono/.test(geistLoaded[3]), geistLoaded);
  const ext = await v.evaluate(() => performance.getEntriesByType('resource').map(r => r.name).filter(n => !n.startsWith(location.origin)));
  check('viewer: no request leaves 127.0.0.1 (no CDN)', ext.length === 0, ext);
  const nar = await browser.newContext({ viewport: { width: 420, height: 900 } }); const vn = await nar.newPage(); await vn.goto(`http://127.0.0.1:${port()}/s/${SID}`); await vn.waitForSelector('.hold'); await sleep(600);
  check('narrow: canvas, inspector and stream stack in one column', await vn.evaluate(() => { const a = document.querySelector('.canvas').getBoundingClientRect(), b = document.querySelector('.inspector').getBoundingClientRect(), c = document.querySelector('.stream').getBoundingClientRect(); return a.bottom <= b.top + 1 && b.bottom <= c.top + 1 && document.documentElement.scrollWidth <= 421; }));
  await vn.screenshot({ path: path.join(SHOTS, 'live-3-held-narrow.png'), fullPage: true }); await nar.close();
  const holdStartedMs = Date.now() - e1.t0;
  await sleep(1500);
  const stillHeld = await Promise.race([e1.postP.then(() => false), sleep(10).then(() => true)]);
  check('Claude is blocked while the edit is held', stillHeld);
  await v.keyboard.press('a');
  const p1 = await e1.postP;
  const o1 = JSON.parse(p1.out || '{}');
  check('approve: hook returns normally with context, no block', !o1.decision && /approved/.test(o1.hookSpecificOutput?.additionalContext || ''), p1.out);
  check('approve: edit stays in the file', fs.readFileSync(page, 'utf8') === page1);
  await sleep(1500);
  const fa = await feed(); const a1 = fa.changes.find(c => c.toolUseId === 'toolu_E1');
  check('approve: version 1.0.1 is committed for Home, and the stream lists the change', a1.version === '1.0.1' && !a1.versionPending && fa.screens.find(x => x.key === '/')?.version === '1.0.1' && /Home/.test(await v.textContent('#list')));
  check('why and steps folded into the change, not a feed', a1.why.prompt === 'Make the headline friendlier.' && (a1.why.said || []).length >= 1 && a1.steps.length >= 0, { prompt: a1.why.prompt });
  await v.click('summary:has-text("Why")'); check('Why opens to show the prompt and what Claude said', /Make the headline friendlier/.test(await v.textContent('#insp')));
  await v.screenshot({ path: path.join(SHOTS, 'live-4-approved.png') });
  R.approveTiming = { preMs: e1.preMs, heldAfterMs: holdStartedMs, hookTotalMs: p1.ms };

  // ---------- 4. Edit, reject with a note (click) ----------
  const fileBefore2 = fs.readFileSync(page);
  const page2 = page1.replace('max-w-xs text-3xl font-semibold', 'max-w-xs text-5xl font-black text-green-700');
  const e2 = await claudeEdit({ id: 'toolu_E2', tool: 'Edit', file: page, input: { file_path: page, old_string: 'max-w-xs text-3xl font-semibold', new_string: 'max-w-xs text-5xl font-black text-green-700' }, apply: () => fs.writeFileSync(page, page2) });
  await waitFor(heldRow('toolu_E2'), 30000);
  await v.waitForFunction(() => document.querySelector('#insp')?.textContent.includes('text-5xl'), null, { timeout: 5000 });
  await v.fill('#note', 'Too loud. Keep the size, only change the words.');
  await v.press('#note', 'r'); // typing R in the note must not reject
  check('typing R in the note does not reject', await Promise.race([e2.postP.then(() => false), sleep(1200).then(() => true)]));
  await v.fill('#note', 'Too loud. Keep the size, only change the words.');
  await v.click('#bR');
  const p2 = await e2.postP; const o2 = JSON.parse(p2.out || '{}');
  check('reject: hook returns decision block with reason and note', o2.decision === 'block' && /rejected/.test(o2.reason) && /Too loud/.test(o2.reason) && /NOT in the file/.test(o2.reason), o2.reason);
  check('reject: file restored byte for byte', Buffer.compare(fs.readFileSync(page), fileBefore2) === 0);
  await sleep(2500);
  const r2 = (await feed()).rows.find(r => r.toolUseId === 'toolu_E2');
  check('reject: row says rejected, verified, with a reverted frame', r2.state === 'rejected' && r2.revertVerified === true && !!r2.reverted && r2.version === null, { state: r2.state, verified: r2.revertVerified, version: r2.version });
  check('reject: Home stays at 1.0.1, the screen version is not bumped', (await feed()).screens.find(x => x.key === '/').version === '1.0.1');
  await v.screenshot({ path: path.join(SHOTS, 'live-5-rejected.png') });

  // ---------- 5. Timeout ----------
  cli('hold-timeout', '0.1');
  const fileBefore3 = fs.readFileSync(page);
  const page3 = page1.replace('file.', 'file. Nobody is watching.');
  const e3 = await claudeEdit({ id: 'toolu_E3', tool: 'Edit', file: page, input: { file_path: page, old_string: 'file.', new_string: 'file. Nobody is watching.' }, apply: () => fs.writeFileSync(page, page3) });
  const p3 = await e3.postP; const o3 = JSON.parse(p3.out || '{}');
  check('timeout: block with reason after the hold timeout', o3.decision === 'block' && /within 0\.1 minutes/.test(o3.reason), { ms: p3.ms, reason: o3.reason });
  check('timeout: file restored byte for byte', Buffer.compare(fs.readFileSync(page), fileBefore3) === 0);
  cli('hold-timeout', '10');

  // ---------- 6. Write a new file, reject ----------
  const promoSrc = 'export default function Promo() {\n  return <main className="p-16 text-4xl">Spring walking challenge</main>;\n}\n';
  const e4 = await claudeEdit({ id: 'toolu_W1', tool: 'Write', file: promo, input: { file_path: promo, content: promoSrc }, apply: () => { fs.mkdirSync(promoDir, { recursive: true }); fs.writeFileSync(promo, promoSrc); } });
  const r4 = await waitFor(heldRow('toolu_W1'), 40000);
  check('new file: held, screen is Promo at /promo, pending version 1.0.0', r4 && r4.screenName === 'Promo' && r4.route === '/promo' && r4.version === '1.0.0', r4 && { name: r4.screenName, v: r4.version, screen: r4.screen });
  await sleep(1500); // the viewer polls once a second
  await v.waitForFunction(() => document.querySelector('#insp h2')?.textContent.includes('Promo') && document.title.startsWith('Waiting'), null, { timeout: 8000 });
  await v.keyboard.press('r');
  const p4 = await e4.postP; const o4 = JSON.parse(p4.out || '{}');
  check('new file reject: block says it was deleted', o4.decision === 'block' && /deleted it/.test(o4.reason), o4.reason);
  check('new file reject: file is gone', !fs.existsSync(promo));
  // write it again and approve: the new screen starts at 1.0.0
  const e4b = await claudeEdit({ id: 'toolu_W2', tool: 'Write', file: promo, input: { file_path: promo, content: promoSrc }, apply: () => { fs.mkdirSync(promoDir, { recursive: true }); fs.writeFileSync(promo, promoSrc); } });
  await waitFor(heldRow('toolu_W2'), 40000);
  await sleep(1800); // let the viewer poll the new hold before pressing A
  await v.waitForFunction(() => document.querySelector('#insp .hold') && document.title.startsWith('Waiting'), null, { timeout: 5000 });
  await v.keyboard.press('a'); await e4b.postP; await sleep(1500);
  const f4 = await feed();
  const w1 = f4.changes.find(c => c.toolUseId === 'toolu_W1'), w2 = f4.changes.find(c => c.toolUseId === 'toolu_W2');
  check('new screen: rejected Write has no version, approved Write is 1.0.0 and appears in the screens list', w1.version === null && w2.version === '1.0.0' && w2.state === 'approved' && !w2.versionPending && /Promo/.test(await v.textContent('#insp')), f4.screens.map(x => x.name + ' ' + x.version).join(', '));
  check('stream marks the new file as Added', f4.changes.find(c => c.toolUseId === 'toolu_W2')?.kind === 'added');
  await v.click('#insp [data-screen="/"]'); await sleep(300);
  check('clicking a screen in the inspector switches the canvas to it', /Home/.test(await v.textContent('#insp h2')));
  await v.keyboard.press('ArrowUp'); await sleep(200);
  check('keyboard: Up and Down move through the stream', (await v.locator('#list [aria-current=true]').count()) === 1);
  await sleep(3500); // Backstage ignores the file for 3 s after Sai's decision, so its own write is not reported twice
  fs.rmSync(promoDir, { recursive: true, force: true });
  await sleep(2500);
  const f4b = await feed();
  check('deleting the file by hand shows as Removed, source You', f4b.changes.some(c => c.kind === 'removed' && c.source === 'You'), f4b.changes.filter(c => c.kind === 'removed').length);
  await v.click('#tabs [data-f="added"]'); const addedRows = await v.locator('#list .row').count(); await v.click('#tabs [data-f="removed"]'); const remRows = await v.locator('#list .row').count(); await v.click('#tabs [data-f="all"]');
  check('stream filter tabs: Added and Removed each list their rows', addedRows >= 1 && remRows >= 1, { addedRows, remRows });

  // ---------- 7. Sai edits by hand (watcher) ----------
  await sleep(3500);
  const manual = fs.readFileSync(page, 'utf8').replace('Templates', 'Walking templates');
  fs.writeFileSync(page, manual);
  const r7 = await waitFor(async () => (await feed()).rows.find(r => r.type === 'change' && r.source === 'You' && r.after && r.region && /Walking templates/.test(r.files[0].diff)), 20000);
  check('manual edit recorded as "You" with diff and frames, version 1.0.2', r7 && /Walking templates/.test(r7.files[0].diff) && r7.before && r7.after && r7.version === '1.0.2', r7 && { screen: r7.screen, from: r7.files[0].beforeFrom, region: r7.region?.changed });

  check('manual edit: changed region found against the last frame of the same screen', r7 && r7.region && r7.region.changed, r7 && { before: r7.before?.label, url: r7.after?.url });
  // ---------- 8. Claude changes a file through Bash ----------
  await sleep(1500);
  await hook('bashstart', { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: "sed -i 's/Learning/Walking lessons/' app/page.tsx" }, tool_use_id: 'b3' });
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('Learning', 'Walking lessons'));
  await sleep(300);
  await hook('tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: "sed -i 's/Learning/Walking lessons/' app/page.tsx" }, tool_response: { stdout: '', stderr: '' }, tool_use_id: 'b3' });
  const r8 = await waitFor(async () => (await feed()).rows.find(r => r.type === 'change' && r.source === 'Claude via command' && r.after), 20000);
  check('Bash edit recorded as "Claude via command", not held', r8 && /Walking lessons/.test(r8.files[0].diff) && r8.state === 'recorded', r8 && { cmd: r8.bashCmd });

  // ---------- 9. hold off ----------
  cli('hold', 'off');
  const page9 = fs.readFileSync(page, 'utf8').replace('Walk when', 'Stroll when');
  const e9 = await claudeEdit({ id: 'toolu_E9', tool: 'Edit', file: page, input: { file_path: page, old_string: 'Walk when', new_string: 'Stroll when' }, apply: () => fs.writeFileSync(page, page9) });
  const p9 = await e9.postP;
  const r9 = (await feed()).rows.find(r => r.toolUseId === 'toolu_E9');
  check('hold off: post returns without waiting, edit recorded', p9.out.trim() === '' && r9.state === 'recorded' && fs.readFileSync(page, 'utf8') === page9, { ms: p9.ms });
  cli('hold', 'on');

  // ---------- 10. failed Edit releases the file ----------
  await hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: page, old_string: 'nope', new_string: 'x' }, tool_use_id: 'toolu_F1' });
  await hook('tool', { hook_event_name: 'PostToolUseFailure', tool_name: 'Edit', tool_input: { file_path: page, old_string: 'nope', new_string: 'x' }, tool_use_id: 'toolu_F1', error: 'String to replace not found in file.' });
  await sleep(2500);
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('center.', 'centre.'));
  const r10 = await waitFor(async () => (await feed()).rows.find(r => r.type === 'change' && r.source === 'You' && /centre/.test(r.files[0].diff)), 15000);
  check('after a failed Edit, Sai\'s edit to that file is still seen', !!r10);

  const vers = JSON.parse(fs.readFileSync(path.join(process.env.HOME, '.local/share/backstage/versions.json'), 'utf8'))[APP];
  check('versions: Home 1.0.5 after five applied changes (rejects and the timeout did not count), Promo 1.0.1 (1.0.0 when created, then the hand delete)', vers['/'] === 5 && vers['/promo'] === 1, vers);

  // ---------- 11. follow the newest session ----------
  tr(SID2, { type: 'user', message: { role: 'user', content: 'New chat.' } });
  await hook('session', { hook_event_name: 'SessionStart', source: 'startup' }, SID2);
  await hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: 'New chat: check the footer.' }, SID2);
  await sleep(1500);
  const f11 = await feed(SID);

  check('viewer pinned to the old session follows the newest one', f11.sid === SID2 && f11.followed === SID, { sid: f11.sid, followed: f11.followed });
  await sleep(1200);
  check('viewer page shows the new chat in its meta line', (await v.textContent('#meta')).includes(SID2.slice(0, 8)), await v.textContent('#meta'));
  await v.screenshot({ path: path.join(SHOTS, 'live-6-new-chat.png') });

  // ---------- 12. header and host guards, fonts, bind ----------
  const noHdr = await rawReq({ method: 'POST', path: '/hold/x', headers: { 'content-type': 'application/json' } }, '{"decision":"approve"}');
  check('guard: POST without x-backstage header is refused (403)', noHdr.code === 403, noHdr.code);
  const badHost = await rawReq({ method: 'GET', path: '/api/feed', headers: { host: 'evil.example:47820' } });
  check('guard: a Host header that is not 127.0.0.1 or localhost is refused (403)', badHost.code === 403, badHost.code);
  const badHostPost = await rawReq({ method: 'POST', path: '/hold/x', headers: { host: 'evil.example', 'x-backstage': '1' } }, '{}');
  check('guard: bad Host with the header is still refused (403)', badHostPost.code === 403, badHostPost.code);
  const pre = await rawReq({ method: 'OPTIONS', path: '/hold/x', headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } });
  check('guard: no CORS preflight is answered', !/access-control/i.test(JSON.stringify(pre)) && pre.code !== 200, pre.code);
  const f1 = await rawReq({ method: 'GET', path: '/fonts/Geist-Variable.woff2' }), f2 = await rawReq({ method: 'GET', path: '/fonts/GeistMono-Variable.woff2' }), f3 = await rawReq({ method: 'GET', path: '/fonts/..%2Fdaemon.mjs' });
  check('fonts served locally as woff2; other paths refused', f1.code === 200 && f2.code === 200 && /woff2/.test(f1.type) && f3.code === 404, [f1.code, f2.code, f3.code]);
  const bt = spawnSync('node', [path.join(path.dirname(new URL(import.meta.url).pathname), 'bind-test.mjs')], { env, encoding: 'utf8' });
  check('bind test: 127.0.0.1 only', /BIND TEST PASSED/.test(bt.stdout), bt.stdout.split('\n').slice(-3).join(' | '));
} catch (e) { check('no exception', false, String(e.stack || e)); }
finally {
  await browser?.close().catch(() => {});
  fs.writeFileSync(page, ORIG.page); fs.writeFileSync(css, ORIG.css); fs.rmSync(promoDir, { recursive: true, force: true });
  try { process.kill(-dev.pid); } catch {}
  R.passed = R.checks.filter(c => c.ok).length; R.total = R.checks.length;
  fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'last-run-m0.2.json'), JSON.stringify(R, null, 2));
  log(`${R.passed}/${R.total} passed`);
  process.exit(0);
}
