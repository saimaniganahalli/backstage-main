// Does Backstage work in a project it has never seen, with no url or browser configured?
// Real hook.sh calls, real daemon, real browser, in a sandbox data folder and on its own ports.
//   node test/any-project.mjs [--vite DIR] [--next DIR] [--old PLUGIN_DIR] [--shots DIR]
// A plain static site with no hot reload is always tested. DIR apps need their node_modules and the
// "Original heading" file this script edits (vite: src/App.jsx, next: app/pricing/page.js).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const opt = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-any-')));
const home = path.join(root, 'home'), shots = opt('shots');
fs.mkdirSync(home); if (shots) fs.mkdirSync(shots, { recursive: true });
// Deciding a held edit needs a paired screen (§5.3): this stands in for one.
const KEY = 'a1'.repeat(32);
fs.writeFileSync(path.join(home, 'pair.json'), JSON.stringify({ keys: [crypto.createHash('sha256').update(KEY).digest('hex')] }));
const PORT = 48890; // its own block of ten: it stops whatever listens there
const base = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), NEXT_TELEMETRY_DISABLED: '1' };
delete base.CONDUCTOR_PORT; delete base.BACKSTAGE_CHROME; delete base.CLAUDE_PROJECT_DIR;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); };
const children = [];

const run = (cmd, args, opts) => new Promise(res => {
  const c = spawn(cmd, args, opts); let out = '';
  c.stdout?.on('data', d => out += d); c.stderr?.on('data', d => out += d); c.on('close', () => res(out));
  if (opts.input !== undefined) c.stdin.end(opts.input);
});
const hook = (ws, sid, mode, payload = {}, dir = plugin) => run('sh', [path.join(dir, 'scripts/hook.sh'), mode], {
  env: { ...base, CLAUDE_PROJECT_DIR: ws }, cwd: ws, input: JSON.stringify({ session_id: sid, transcript_path: path.join(root, sid + '.jsonl'), cwd: ws, ...payload }),
});
const backstage = (ws, sid, ...args) => run('sh', [path.join(plugin, 'scripts/backstage'), 'skill', '--project', ws, '--session', sid, ...args], { env: base, cwd: ws, input: '' });
const daemon = () => JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8'));
const feed = async sid => (await fetch(`http://127.0.0.1:${daemon().port}/api/feed?s=${sid}`)).json();
const until = async (sid, f, ms = 60000) => { const end = Date.now() + ms; let x; while (Date.now() < end) { x = await feed(sid).catch(() => null); if (x && f(x)) return x; await sleep(250); } throw new Error('timed out: ' + JSON.stringify(x)?.slice(0, 600)); };
// A refused press throws: an unanswered hold would time out ten minutes later and can still look like an answer.
const decide = async (id, decision) => {
  const r = await fetch(`http://127.0.0.1:${daemon().port}/hold/${id}`, { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify({ decision }) });
  if (!r.ok) throw new Error(`${decision} of ${id} was refused: ${r.status}`);
};
const listeners = () => String(execFileSync('sh', ['-c', `lsof -nP -iTCP -sTCP:LISTEN | grep -E '127.0.0.1:4889[0-9] ' | awk '{print $9}' || true`])).trim().split('\n').filter(Boolean);
const stopDaemons = async () => { execFileSync('sh', ['-c', `for p in $(lsof -nP -iTCP -sTCP:LISTEN | grep -E '127.0.0.1:4889[0-9] ' | awk '{print $2}'); do kill $p; done; true`]); await sleep(800); };
const freePort = () => new Promise(r => { const s = http.createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => r(port)); }); });

// A server on the machine's loopback, reached through a public name for 127.0.0.1, so it counts as "outside".
let outsideHits = 0;
const trap = http.createServer((q, r) => { outsideHits++; r.end('x'); });
trap.on('upgrade', (q, so) => { outsideHits++; so.destroy(); });
await new Promise(r => trap.listen(0, '127.0.0.1', r));
const OUT = `127.0.0.1.nip.io:${trap.address().port}`;

// Dev servers run as their own processes, from inside their project folder, like real ones.
async function serve(ws, cmd, args) {
  const port = await freePort();
  const c = spawn(cmd, args(port), { cwd: ws, env: base, stdio: 'ignore', detached: true }); children.push(c);
  for (let i = 0; i < 120; i++) { await sleep(500); try { await fetch(`http://localhost:${port}/`); return port; } catch {} }
  throw new Error('dev server did not start in ' + ws);
}
const STATIC_SERVER = `const http=require('http'),fs=require('fs');http.createServer((q,r)=>{if(q.url==='/redir'){r.writeHead(302,{location:'http://${OUT}/redirected'});return r.end()}r.writeHead(200,{'content-type':'text/html'});r.end(fs.readFileSync('index.html'))}).listen(+process.argv[1])`;
const staticPage = h => `<!doctype html>\n<body style="font-family:sans-serif;padding:80px">\n<h1>${h}</h1>\n<img src="http://${OUT}/direct"><img src="/redir">\n<script>new WebSocket('ws://${OUT}/ws')</script>\n</body>\n`;

async function flow(name, ws, file, { route = '/' } = {}) {
  console.log(`\n== ${name}`);
  const sid = `${name}-session`, t = path.join(root, sid + '.jsonl'), original = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(t, Array.from({ length: 8 }, (_, i) => JSON.stringify({ type: 'assistant', uuid: 'old' + i, timestamp: '2020-01-01T00:00:00Z', message: { content: [{ type: 'text', text: 'OLD HISTORY ' + i }] } })).join('\n') + '\n');
  const said = (id, text) => fs.appendFileSync(t, JSON.stringify({ type: 'assistant', uuid: id, timestamp: new Date().toISOString(), message: { content: [{ type: 'text', text }, { type: 'tool_use', id, name: 'Edit' }] } }) + '\n');
  const out = await backstage(ws, sid);
  const link = out.match(/http:\S+/)?.[0] || '';
  check(link.endsWith('/s/' + sid), '/backstage prints a link for this session', link);
  check(/Claude carries on as you watch/.test(out), 'a new project does not hold edits', out.split('\n').find(l => /Capture is on/.test(l)));
  await backstage(ws, sid, 'hold', 'on');
  // The plain /backstage: a personal skill beside the plugin's own, longer-named one.
  const skills = path.join(root, 'skills'), short = path.join(skills, 'backstage', 'SKILL.md');
  await run('sh', [path.join(plugin, 'scripts/backstage'), 'skill', '--project', ws, '--session', sid, 'status'], { env: { ...base, BACKSTAGE_SKILLS_DIR: skills }, cwd: ws, input: '' });
  const written = fs.existsSync(short) ? fs.readFileSync(short, 'utf8') : '';
  check(/^name: backstage$/m.test(written) && written.includes(`sh "${plugin}/scripts/backstage" skill`) && !written.includes('CLAUDE_PLUGIN_ROOT') && written.includes('${CLAUDE_SESSION_ID}'), 'running Backstage once leaves a plain /backstage that runs the same thing', written.slice(0, 200));
  fs.writeFileSync(short, 'somebody else wrote this\n');
  await run('sh', [path.join(plugin, 'scripts/backstage'), 'skill', '--project', ws, '--session', sid, 'status'], { env: { ...base, BACKSTAGE_SKILLS_DIR: skills }, cwd: ws, input: '' });
  check(fs.readFileSync(short, 'utf8') === 'somebody else wrote this\n', 'a skill of that name that is not ours is left alone');
  check(/\u2713 Dev server found at http:\/\/localhost:\d+\/ \(running from this project\)/.test(out) && /\u2713 Test screenshot taken/.test(out) && !out.includes('\u2717') && out.trimEnd().endsWith('Checking hooks...'),
    'setup check: finds the dev server and takes a test screenshot', out.split('\n').filter(l => l.includes('\u2717')).join(' | '));
  const h0 = await backstage(ws, sid, 'hooks');
  check(/\u2717 Backstage's hooks are not running in this chat/.test(h0) && /Not ready yet: 1 thing to fix/.test(h0), 'setup check: says when hooks are not running in the chat');
  await hook(ws, sid, 'session', { source: 'startup' });
  await hook(ws, sid, 'prompt', { prompt: 'Change the heading' });
  const h1 = await backstage(ws, sid, 'hooks');
  check(/\u2713 Backstage's hooks are running in this chat/.test(h1) && /^Ready\./m.test(h1), 'setup check: says Ready once hooks run', h1.split('\n').pop());
  await until(sid, x => x.live);
  const edit = async (id, next) => {
    const p = { tool_name: 'Edit', tool_use_id: id, tool_input: { file_path: file, old_string: 'Original heading', new_string: `<h1>${next}</h1>` } };
    said(id, 'NEW narration ' + id);
    await hook(ws, sid, 'pre', p);
    const before = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, before.replace(/<h1>[^<]*<\/h1>/, `<h1>${next}</h1>`));
    const done = hook(ws, sid, 'post', { ...p, hook_event_name: 'PostToolUse' });
    const x = await until(sid, f => f.held?.includes(id));
    return { before, done, c: x.changes.find(y => y.toolUseId === id), x };
  };
  const a = await edit(`${name}-1`, 'Approved heading now');
  check(!!(a.c.before && a.c.after), 'held with before and after frames', a.c.note);
  check(a.c.region?.changed === true, 'the after frame shows the change');
  check(a.c.element?.tag === 'h1' && a.c.element.text === 'Approved heading now', 'found the edited element', a.c.element?.label);
  check(a.c.route === route || (route === '/' && !a.c.route), 'screen', a.c.screenName);
  check(a.c.why.said.every(s => s.startsWith('NEW')) && a.c.why.said.length === 1, 'Why holds only the new reasoning', a.c.why.said.join(' / '));
  if (shots) {
    const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
    const b = await chromium.launch();
    for (const [w, h] of [[1440, 900], [768, 1000], [320, 800]]) {
      const pg = await b.newPage({ viewport: { width: w, height: h } });
      await pg.goto(link); await sleep(2000); await pg.screenshot({ path: path.join(shots, `${name}-${w}.png`) });
      check(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `viewer has no sideways scroll at ${w}`);
      await pg.close();
    }
    await b.close();
  }
  // Other chats in the same project must not take a held edit off the screen.
  await hook(ws, `${name}-other`, 'session', { source: 'startup' });
  await hook(ws, `${name}-other`, 'prompt', { prompt: 'Something else' });
  const busy = await feed(sid);
  check(busy.sid === sid && busy.changes.some(y => y.toolUseId === `${name}-1` && y.state === 'held'), 'held edit stays on screen while another chat starts and works', busy.sid);
  await decide(`${name}-1`, 'approve');
  check((await a.done).includes('The user approved this edit'), 'approve lets Claude continue');
  const r = await edit(`${name}-2`, 'Rejected heading');
  await decide(`${name}-2`, 'reject');
  check((await r.done).includes('The user rejected this edit') && (await r.done).includes('"decision":"block"') && fs.readFileSync(file, 'utf8') === r.before, 'reject restores the file exactly');
  await until(sid, f => f.changes.find(y => y.toolUseId === `${name}-2`)?.reverted);
  await hook(ws, `${name}-idle`, 'session', { source: 'startup' });
  check((await feed(sid)).sid === sid, 'a chat that has only started does not take over the viewer');
  fs.writeFileSync(file, original);
  return sid;
}

try {
  // A workspace is a folder on a branch. Two repositories, two worktrees of one, and two branches in one
  // folder are all different workspaces, and none sees another's history.
  console.log('== one workspace for each repository and branch');
  {
    const { branchOf, wsKey } = await import(path.join(plugin, 'lib/common.mjs'));
    const { createVersions } = await import(path.join(plugin, 'lib/versions.mjs'));
    const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_GLOBAL: '/dev/null' };
    const g = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', env: gitEnv }).trim();
    const repoA = path.join(root, 'repo-a'), tree = path.join(root, 'repo-a-side'), repoB = path.join(root, 'repo-b'), plain = path.join(root, 'no-repo');
    for (const d of [repoA, repoB, plain, path.join(repoA, 'app', 'deep')]) fs.mkdirSync(d, { recursive: true });
    for (const d of [repoA, repoB]) { execFileSync('git', ['init', '-q', '-b', 'main', d]); fs.writeFileSync(path.join(d, 'x'), 'x'); g(d, 'add', '-A'); g(d, 'commit', '-qm', 'start'); }
    g(repoA, 'worktree', 'add', '-q', tree, '-b', 'feature/side'); g(repoB, 'switch', '-q', '-c', 'redesign');
    check(branchOf(repoA) === 'main' && branchOf(path.join(repoA, 'app', 'deep')) === 'main' && branchOf(tree) === 'feature/side' && branchOf(repoB) === 'redesign' && branchOf(plain) === '',
      'Backstage knows which branch a folder is on: a repository, a folder inside it, a worktree, and a folder that is no repository', [repoA, tree, repoB, plain].map(branchOf).join(' | '));
    check(new Set([wsKey(repoA, 'main'), wsKey(tree, 'feature/side'), wsKey(repoB, 'redesign'), wsKey(repoA, 'redesign'), wsKey(plain, '')]).size === 5, 'each is its own workspace');
    const data = path.join(root, 'versions-home'), chats = new Map();
    const change = (sid, t) => ({ type: 'change', t, after: { sid, file: 'f' + t, url: 'http://localhost:1/' }, region: { changed: true }, files: [] });
    const chat = (sid, ws, branch, t) => chats.set(sid, { sid, ws, branch, rows: [{ type: 'prompt', t: t - 1, text: 'Work on ' + sid }, change(sid, t)] });
    chat('a-main', repoA, 'main', 10); chat('a-other', repoA, 'redesign', 20); chat('b-redesign', repoB, 'redesign', 30); chat('side', tree, 'feature/side', 40);
    const V = createVersions({ p: (...x) => path.join(data, ...x), S: chats, readJSON: (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } }, writeJSON: (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v)); }, seen: null });
    const drafts = (ws, b) => V.list(ws, b).screens['/']?.draft.changes || 0, saved = (ws, b) => V.list(ws, b).screens['/']?.versions.length || 0;
    check(drafts(repoA, 'main') === 1 && drafts(repoA, 'redesign') === 1 && drafts(repoB, 'redesign') === 1 && drafts(tree, 'feature/side') === 1 && drafts(repoA, 'feature/side') === 0, 'a branch sees only the work done on it, in its own folder', [drafts(repoA, 'main'), drafts(repoA, 'redesign'), drafts(repoB, 'redesign'), drafts(tree, 'feature/side'), drafts(repoA, 'feature/side')].join(' '));
    const v1 = V.save(repoA, '/', 'main');
    check(v1?.n === 1 && saved(repoA, 'main') === 1 && saved(repoA, 'redesign') === 0 && saved(repoB, 'redesign') === 0 && saved(tree, 'feature/side') === 0 && drafts(repoA, 'redesign') === 1, 'saving a version on one branch leaves every other workspace as it was', [saved(repoA, 'main'), saved(repoA, 'redesign'), saved(repoB, 'redesign'), saved(tree, 'feature/side')].join(' '));
    check(V.asked(repoA, 0, 'main').join() === 'Work on a-main' && V.asked(repoA, 0, 'redesign').join() === 'Work on a-other', 'and what was asked for is kept apart the same way', V.asked(repoA, 0, 'main').join());
  }

  // Another project's dev server is running. Backstage must never show it.
  const other = path.join(root, 'other'); fs.mkdirSync(other);
  fs.writeFileSync(path.join(other, 'index.html'), '<h1>SOMEONE ELSE</h1>');
  await serve(other, process.execPath, p => ['-e', STATIC_SERVER, String(p)]);

  const site = path.join(root, 'static'); fs.mkdirSync(site);
  fs.writeFileSync(path.join(site, 'index.html'), staticPage('Original heading'));
  await serve(site, process.execPath, p => ['-e', STATIC_SERVER, String(p)]);
  const sid = await flow('static', site, path.join(site, 'index.html'));
  const f = await feed(sid);
  check(outsideHits === 0, 'nothing outside this machine was loaded (direct, redirect, websocket)', `${outsideHits} reached`);
  check(f.blocked.count > 0, 'viewer reports blocked requests', `${f.blocked.count}`);
  await backstage(site, sid, 'allow', '127.0.0.1.nip.io');
  await sleep(6000); // the watcher ignores a file for 5 s after a revert
  fs.writeFileSync(path.join(site, 'index.html'), staticPage('Allowed host'));
  await sleep(8000);
  check(outsideHits > 0, '/backstage allow lets that host load', `${outsideHits} reached`);

  if (opt('vite')) await serve(fs.realpathSync(opt('vite')), path.join(opt('vite'), 'node_modules/.bin/vite'), p => ['--port', String(p), '--strictPort']);
  if (opt('vite')) await flow('vite', opt('vite'), path.join(opt('vite'), 'src/App.jsx'), { route: '/' })
    .catch(e => check(false, 'vite flow', e.message));
  if (opt('next')) await serve(fs.realpathSync(opt('next')), path.join(opt('next'), 'node_modules/.bin/next'), p => ['dev', '-p', String(p)]);
  if (opt('next')) await flow('next', opt('next'), path.join(opt('next'), 'app/pricing/page.js'), { route: '/pricing' })
    .catch(e => check(false, 'next flow', e.message));

  console.log('\n== timeout, new file, your own edit');
  {
    const page = path.join(site, 'index.html'), created = path.join(site, 'new.css');
    await backstage(site, sid, 'hold-timeout', '0.1');
    const p1 = { tool_name: 'Write', tool_use_id: 'new-1', tool_input: { file_path: created, content: 'h1{color:red}' } };
    await hook(site, sid, 'pre', p1); fs.writeFileSync(created, 'h1{color:red}');
    const out = await hook(site, sid, 'post', { ...p1, hook_event_name: 'PostToolUse' });
    check(out.includes('Nobody approved') && !fs.existsSync(created), 'an unanswered new file times out and is deleted');
    await sleep(6000);
    fs.writeFileSync(page, staticPage('Typed by hand'));
    const x = await until(sid, f => f.changes.some(c => c.source === 'You' && c.after && c.element?.text === 'Typed by hand'), 20000).catch(() => null);
    check(!!x, 'a hand edit is recorded as You, with a frame');
  }

  console.log('\n== project with no dev server');
  const bare = path.join(root, 'bare'); fs.mkdirSync(bare);
  fs.writeFileSync(path.join(bare, 'package.json'), '{"scripts":{"dev":"vite"}}');
  fs.writeFileSync(path.join(bare, 'pnpm-lock.yaml'), '');
  const off = await backstage(bare, 'bare-session', 'status');
  check(/Type \/backstage to turn it on/.test(off) && !fs.existsSync(path.join(home, 'sessions/bare-session')), 'status in a project that is off stores nothing and says how to turn it on');
  const bareOut = await backstage(bare, 'bare-session');
  check(/\u2717 No dev server is running from this project\. Start it \(pnpm run dev\)/.test(bareOut), 'setup check: names the command that starts the dev server', bareOut.split('\n').find(l => l.includes('\u2717')));
  check(/Not ready yet: 2 things to fix/.test(await backstage(bare, 'bare-session', 'hooks')), 'setup check: counts what is left to fix');
  const nf = await until('bare-session', x => x.problem);
  check(/No dev server/.test(nf.problem) && !nf.live?.url?.includes('SOMEONE'), 'says so, and shows no other project', nf.problem.slice(0, 50));

  console.log('\n== restarts');
  const rows = () => JSON.parse(fs.readFileSync(path.join(home, 'sessions/static-session/rows.json'), 'utf8')).rows.filter(r => r.type === 'said').length;
  const n0 = rows(); await stopDaemons();
  const site2 = path.join(root, 'static');
  await hook(site2, 'static-session', 'session', { source: 'resume' }); await sleep(2500);
  check(rows() === n0, 'restart does not duplicate history', `${n0} then ${rows()}`);
  const counts = [];
  for (let round = 0; round < 6; round++) {
    await stopDaemons();
    await Promise.all([1, 2, 3, 4, 5, 6].map(() => hook(site2, 'static-session', 'session', { source: 'startup' })));
    await sleep(1200);
    counts.push(listeners().length);
  }
  check(counts.every(n => n === 1), 'six chats starting at once leave one viewer, six rounds', counts.join(' '));
  check((await fetch(`http://127.0.0.1:${daemon().port}/health`).then(r => r.json(), () => ({}))).pid === daemon().pid, 'the link points at the viewer that is running');

  if (opt('old')) {
    console.log('\n== upgrade from the installed version');
    await stopDaemons();
    await Promise.all([1, 2].map(() => hook(site2, 'static-session', 'session', {}, opt('old'))));
    await sleep(1500);
    const was = listeners().length;
    await hook(site2, 'static-session', 'session', { source: 'startup' }); await sleep(2000);
    check(listeners().length === 1 && listeners()[0].endsWith(':' + PORT), 'leftover viewers stop and the new one takes the first port', `${was} before, now ${listeners().join(' ')}`);
  }
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await stopDaemons();
  for (const c of children) { try { process.kill(-c.pid); } catch {} }
  trap.close(); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
