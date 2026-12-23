// A demo to try Backstage on: a small app on its own server, a git repository with a stand-in GitHub, a chat
// that has already done some work, and a stand-in agent that picks up the comments you send and makes a
// visible change for each. It runs this copy of Backstage as a preview, beside the installed one.
//   node test/demo.mjs [port]        then open the link it prints; Ctrl+C stops everything
//   node test/demo.mjs [port] stopped   the same, with the shop not running, to try "Start my app"
// Nothing here touches a real project or the real GitHub, so everything can be pressed, Ship included.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), plugin = path.join(here, '..', 'plugin');
const PORT = Number(process.argv[2]) || 47907, SID = 'demo';
// A demo on another port keeps its own folder, so two can run side by side without replaying into each other.
const root = path.join(fs.realpathSync(os.tmpdir()), PORT === 47907 ? 'backstage-demo' : `backstage-demo-${PORT}`);
fs.rmSync(root, { recursive: true, force: true });
const home = path.join(root, 'home'), ws = path.join(root, 'fern-and-co'), origin = path.join(root, 'origin.git'), bin = path.join(root, 'bin');
for (const d of [home, ws, bin]) fs.mkdirSync(d, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(ws, f)), { recursive: true }); fs.writeFileSync(path.join(ws, f), text); };

// ---- the app: one page of a made-up shop, plain enough to read at a glance
// It has a small set of tokens and uses them in most places, not all, the way a real app does: X-ray shows
// which token set a value, and "no token" where a plain number did.
put('styles.css', `:root { --ink: #1c1b18; --muted: #5e594d; --paper: #faf8f3; --card: #fff; --line: #e4dfd3; --space-s: 8px; --space-m: 16px; --space-l: 24px; --space-xl: 48px; --radius-m: 8px; --radius-l: 12px; --text-l: 20px; --text-xl: 40px; --font: system-ui, sans-serif; }
body { margin: 0; font-family: var(--font); color: var(--ink); background: var(--paper); }
header { display: flex; align-items: center; gap: var(--space-l); padding: 20px var(--space-xl); border-bottom: 1px solid var(--line); }
header b { font-size: var(--text-l); }
header nav { margin-left: auto; display: flex; gap: 20px; }
main { padding: var(--space-xl); max-width: 960px; }
h1 { font-size: var(--text-xl); margin: 0 0 var(--space-s); }
.lead { color: var(--muted); margin: 0 0 32px; }
.plans { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
.plan { padding: var(--space-l); border: 1px solid var(--line); border-radius: var(--radius-l); background: var(--card); }
.plan h2 { margin: 0 0 4px; font-size: 20px; font-weight: 500; }
.plan p { margin: 0 0 var(--space-m); color: var(--muted); }
button { font: inherit; padding: 10px var(--space-m); border-radius: var(--radius-m); border: 1px solid var(--ink); background: var(--ink); color: var(--card); cursor: pointer; }
#find { position: relative; margin: 32px 0; }
#find input { font: inherit; padding: 10px 12px; width: 280px; border: 1px solid #c9c3b4; border-radius: 8px; }
#found { position: absolute; top: 48px; left: 0; width: 304px; padding: 8px; background: #fff; border: 1px solid #e4dfd3; border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,.08); }
#found div { padding: 8px; border-radius: 6px; } #found div:hover { background: #f2efe7; }
#asked { margin-top: 40px; color: #5e594d; } #asked li { margin: 4px 0; }
`);
put('index.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Fern &amp; Co.</title><link rel="stylesheet" href="/styles.css"></head>
<body>
<header><b>Fern &amp; Co.</b><nav><a href="/">Plants</a><a href="/">Care</a><a href="/">Pricing</a></nav></header>
<main>
<h1>Pricing</h1>
<p class="lead">Plants that arrive alive, or your money back.</p>
<section class="plans">
<article class="plan"><h2>Windowsill</h2><p>One plant a month.</p><button type="button">Choose Windowsill</button></article>
</section>
<section id="find"><input id="q" placeholder="Find a plant" aria-label="Find a plant" onfocus="found.hidden=false" onblur="found.hidden=true"><div id="found" hidden><div>Maidenhair fern</div><div>Bird's nest fern</div><div>Staghorn fern</div></div></section>
<section id="asked" hidden><h2>Asked for in the demo</h2><ul></ul></section>
</main>
<script>/* What a dev server does for you: show the page again when its files change. */ let seen; setInterval(async () => { try { const now = await (await fetch('/__changed')).text(); if (seen && now !== seen) location.reload(); seen = now; } catch {} }, 700);</script>
</body></html>
`);
put('DESIGN.md', '# Design rules\n- Warm paper background, near-black text.\n- One primary button per card.\n- Plans sit side by side so they can be compared at a glance.\n');
put('contracts.md', '# Contracts\n- C1 Prices MUST be shown with the currency.\n- C2 A plan card MUST have exactly one button.\n');
put('context.md', '# Decisions\n');
put('package.json', '{\n  "name": "fern-and-co",\n  "version": "0.3.0",\n  "scripts": {\n    "dev": "node serve.js"\n  }\n}\n');
// The shop's own dev server, started the way a project's is: by its dev script. It notes which process it is,
// outside the project, so the demo can stop it whoever started it.
put('serve.js', `const fs = require('fs');
fs.writeFileSync(${JSON.stringify(path.join(root, 'app.pid'))}, String(process.pid));
require('http').createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u === '/__changed') { r.writeHead(200, { 'cache-control': 'no-store' }); return r.end(String(fs.statSync('index.html').mtimeMs + fs.statSync('styles.css').mtimeMs)); }
  const f = u === '/styles.css' ? 'styles.css' : 'index.html';
  r.writeHead(200, { 'content-type': f.endsWith('.css') ? 'text/css' : 'text/html', 'cache-control': 'no-store' });
  r.end(fs.readFileSync(f));
}).listen(Number(process.env.PORT) || ${PORT + 1000}, '127.0.0.1');
`);
// QA mode (screen/qa.mjs): the "app" on the canvas is the Backstage screen itself, served by another instance.
// Its dev server only passes everything through, and opens on that instance's screen.
if (process.env.BACKSTAGE_QA_TARGET) put('serve.js', `const fs = require('fs'), http = require('http'), target = new URL(${JSON.stringify(process.env.BACKSTAGE_QA_TARGET)});
fs.writeFileSync(${JSON.stringify(path.join(root, 'app.pid'))}, String(process.pid));
http.createServer((q, r) => {
  if (q.url === '/') { r.writeHead(302, { location: '/s/demo' }); return r.end(); }
  const up = http.request({ host: target.hostname, port: target.port, path: q.url, method: q.method, headers: { ...q.headers, host: target.host } }, x => { r.writeHead(x.statusCode, x.headers); x.pipe(r); });
  up.on('error', () => { r.writeHead(502); r.end(); });
  q.pipe(up);
}).listen(Number(process.env.PORT) || ${PORT + 1000}, '127.0.0.1');
`);
put('.github/workflows/deploy.yml', 'name: Deploy the shop\non:\n  push:\n    branches: [main]\njobs: {}\n');

// ---- its repository, and a GitHub that lives in this folder
const gitEnv = { GIT_AUTHOR_NAME: 'Demo', GIT_AUTHOR_EMAIL: 'demo@example.test', GIT_COMMITTER_NAME: 'Demo', GIT_COMMITTER_EMAIL: 'demo@example.test', GIT_CONFIG_GLOBAL: '/dev/null' };
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', env: { ...process.env, ...gitEnv } }).trim();
execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
execFileSync('git', ['init', '-q', '-b', 'main', ws]);
git(ws, 'remote', 'add', 'origin', origin); git(ws, 'add', '-A'); git(ws, 'commit', '-qm', 'The shop as it starts'); git(ws, 'push', '-q', '-u', 'origin', 'main');
git(ws, 'switch', '-q', '-c', 'pricing-page');
fs.symlinkSync(path.join(here, 'fake-gh.cjs'), path.join(bin, 'gh')); fs.chmodSync(path.join(here, 'fake-gh.cjs'), 0o755);
// A stand-in for Claude where Backstage asks it to sum things up: one answer for Ship, one for the activity trail.
const ship = { level: 'minor', title: 'Add a second plan and a clearer pricing page', why: 'A second plan was added to choose from.', reasons: ['There is now a second plan, Greenhouse, beside Windowsill.', 'The heading says what the page is for.', 'Plan names are heavier so they are easier to scan.'] };
const trail = { title: 'Build the pricing page', looked_for: 'how plans should be laid out, in the design rules', found: 'plans sit side by side', chose: 'two cards in one row', why: 'the rules ask for comparison at a glance', not_checked: 'narrow screens', corrects_previous: '', patterns: [{ pattern: 'It reads the design rules before it builds.', seen: 2 }] };
fs.writeFileSync(path.join(root, 'ship.json'), JSON.stringify({ result: JSON.stringify(ship), total_cost_usd: 0 }));
fs.writeFileSync(path.join(root, 'trail.json'), JSON.stringify({ result: JSON.stringify(trail), total_cost_usd: 0 }));
fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\ncat > /dev/null\ncase "$*" in *"semantic version"*) cat "${path.join(root, 'ship.json')}";; *) cat "${path.join(root, 'trail.json')}";; esac\n`, { mode: 0o755 });

// ---- Backstage, as a preview on this folder only
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const env = { ...process.env, ...gitEnv, PATH: `${bin}:${process.env.PATH}`, FAKE_GH: root, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PREVIEW: '1', BACKSTAGE_DEMO: '1',
  BACKSTAGE_CLAUDE: path.join(bin, 'claude'), BACKSTAGE_TRAIL_WAIT: '800', CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
// The shop runs at an address the story can name, so a page the agent mentions can be opened from the canvas.
const APP = PORT + 1000;
const children = [];
// Asked for stopped, the shop is left for you to start from Backstage.
if (process.argv[3] !== 'stopped') children.push(spawn(process.execPath, ['serve.js'], { cwd: ws, stdio: 'ignore' }));

const transcript = path.join(root, SID + '.jsonl');
let said = 0, tool = 0;
const hook = (mode, payload = {}) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let out = '', err = '';
  c.stdout.on('data', d => out += d); c.stderr.on('data', d => err += d); c.on('close', code => res({ out, err, code }));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: SID, transcript_path: transcript, ...payload }));
});
// Made-up token counts of the size a real reply has, growing as the chat does, so the demo can show what a request cost.
const spent = text => ({ input_tokens: 12, output_tokens: 900 + text.length * 4, cache_creation_input_tokens: 2400, cache_read_input_tokens: 180000 + said * 9000, cache_creation: { ephemeral_1h_input_tokens: 2400, ephemeral_5m_input_tokens: 0 }, output_tokens_details: { thinking_tokens: 600 } });
// What the agent says reaches Backstage through the chat's transcript.
const say = async text => { fs.appendFileSync(transcript, JSON.stringify({ type: 'assistant', uuid: 'u' + said++, timestamp: new Date().toISOString(), message: { id: 'm' + said, model: 'claude-sonnet-5-5', content: [{ type: 'text', text }], usage: spent(text) } }) + '\n'); await sleep(1200); };
const read = f => hook('tool', { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_use_id: 'r' + tool++, tool_input: { file_path: path.join(ws, f) } });
const edit = async (f, from, to) => {
  const file = path.join(ws, f), p = { tool_name: 'Edit', tool_use_id: 'e' + tool++, tool_input: { file_path: file, old_string: from, new_string: to } };
  // Sent back to read the project's rules first, it reads what it was told to and makes the edit again, as a real agent does.
  const sentBack = (await hook('pre', p)).out.match(/"permissionDecisionReason":"([^"]*)"/)?.[1];
  if (sentBack) { for (const doc of ['contracts.md', 'context.md', 'DESIGN.md']) if (sentBack.includes(doc)) await read(doc); p.tool_use_id = 'e' + tool++; await hook('pre', p); }
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to)); await hook('post', p);
  await sleep(4500); // long enough for Backstage to take its picture
};
const noteIn = text => [...String(text).matchAll(/Backstage note from the user[^\n]*?: "([^"]*)"/g)].map(m => m[1]);
const plain = text => String(text).replace(/[<>&"]/g, '').slice(0, 120);

// ---- the work already done when you arrive: two requests
async function history() {
  await hook('session', { hook_event_name: 'SessionStart', source: 'startup' });
  await hook('prompt', { prompt: 'Build out the pricing page: a clearer heading and a second plan' });
  await read('DESIGN.md');
  await say('Plan:\n1. Say what the page is for in the heading\n2. Add a second plan beside the first\n3. Write down the choice');
  await edit('index.html', '<h1>Pricing</h1>', '<h1>Pick a plan that fits your windowsill</h1>');
  await say('Done: 1\nStep 2: the second plan.\nDecision: two cards in one row, because the design rules ask for plans to be compared at a glance.');
  await edit('index.html', '</article>\n</section>', '</article>\n<article class="plan"><h2>Greenhouse</h2><p>Three plants a month, and a care call.</p><button type="button">Choose Greenhouse</button></article>\n</section>');
  await say('Done: 2');
  await edit('context.md', '# Decisions\n', '# Decisions\n- Pricing shows two plans side by side so they can be compared.\n');
  await say('Done: 3\nThe pricing page has a heading that says what it is for and a second plan, Greenhouse.');
  await hook('stop', { hook_event_name: 'Stop' });
  await sleep(1500);
  await hook('prompt', { prompt: 'Make the plan names easier to scan' });
  await say('Plan:\n1. Make plan names heavier');
  await edit('styles.css', '.plan h2 { margin: 0 0 4px; font-size: 20px; font-weight: 500; }', '.plan h2 { margin: 0 0 4px; font-size: 20px; font-weight: 700; letter-spacing: -0.01em; }');
  await say(`Done: 1\nPlan names are heavier now, so the two plans are easier to tell apart at a glance. A bolder try is at http://localhost:${APP}/proto/pricing, which leaves the real page alone.`);
  await hook('stop', { hook_event_name: 'Stop' });
}

// ---- the stand-in agent: it takes each comment that reaches it, makes one visible change, and finishes.
// Comments sent while it is busy wait in the queue, as they do with a real agent.
let asked = 0;
async function work(notes) {
  for (const text of notes) {
    await say(`Plan:\n1. ${plain(text)}`);
    await read('DESIGN.md');
    const page = fs.readFileSync(path.join(ws, 'index.html'), 'utf8');
    if (page.includes('<section id="asked" hidden>')) await edit('index.html', '<section id="asked" hidden>', '<section id="asked">');
    await edit('index.html', '</ul></section>', `<li>${++asked}. ${plain(text)}</li></ul></section>`);
    // A comment released into the work arrives beside a tool result, as it does for a real agent.
    const beside = await hook('steer', { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_use_id: 's' + tool++ });
    let more = []; try { more = noteIn(JSON.parse(beside.out || '{}').hookSpecificOutput?.additionalContext || ''); } catch { /* nothing came */ }
    await say(`Done: 1\nI added “${plain(text)}” to the list at the bottom of the page. This is the demo's stand-in agent: it records what you asked, it does not design.`);
    if (more.length) await work(more);
  }
}
async function agent() {
  for (;;) {
    // After a turn, wait to be woken by a comment, exactly as Claude Code does.
    const woke = await hook('wait', { hook_event_name: 'Stop' });
    if (woke.code !== 2) { await sleep(1000); continue; }
    await hook('prompt', { prompt: '<system-reminder>' + woke.err.slice(0, 1500) + '</system-reminder>' });
    await hook('brief', { hook_event_name: 'UserPromptSubmit', prompt: '<system-reminder>woken</system-reminder>' });
    let notes = noteIn(woke.err);
    while (notes.length) {
      await work(notes);
      // Finishing hands over the next comment in the queue, if there is one.
      const end = await hook('steer', { hook_event_name: 'Stop' });
      let next = ''; try { next = JSON.parse(end.out || '{}').reason || ''; } catch { /* nothing waiting */ }
      notes = noteIn(next);
    }
    await hook('stop', { hook_event_name: 'Stop' });
  }
}

const stop = () => {
  for (const c of children) { try { c.kill(); } catch { /* already gone */ } }
  try { process.kill(Number(fs.readFileSync(path.join(root, 'app.pid'), 'utf8'))); } catch { /* the shop is not running */ }
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch { /* not started */ }
  process.exit(0);
};
process.on('SIGINT', stop); process.on('SIGTERM', stop);

console.log('Setting up the demo: a shop, a chat that has done two requests, and a stand-in agent…');
await history();
console.log(`\nThe demo is ready.\n  Backstage rehearsal: http://127.0.0.1:${PORT}/s/${SID}\n  Its folder:         ${root}\nSend it a comment and the stand-in agent will act on it. Ctrl+C stops everything.`);
await agent();
