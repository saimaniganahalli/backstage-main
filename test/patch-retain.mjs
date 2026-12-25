// What Backstage keeps, for how long, and how you get rid of it. No model: a real daemon on a sandbox data
// folder filled with made-up old and new records.
//   node test/patch-retain.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-retain-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), other = path.join(root, 'other'), outside = path.join(root, 'outside'), pairFile = path.join(root, 'pair-url'), PORT = 47992;
for (const d of [home, ws, other, outside]) fs.mkdirSync(d);
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT; delete env.BACKSTAGE_PREVIEW;

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DAY = 86400000, now = Date.now(), ago = days => new Date(now - days * DAY);
// A file with a made-up age.
const put = (rel, text, days = 0, base = home) => { const f = path.join(base, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); fs.utimesSync(f, ago(days), ago(days)); return f; };
const there = (rel, base = home) => fs.existsSync(path.join(base, rel));
const rows = (folder, sid) => JSON.stringify({ sid, ws: folder, branch: '', rows: [{ id: 1, type: 'prompt', text: 'hello', t: now }] });
const chat = (sid, days, folder = ws) => { put(`sessions/${sid}/rows.json`, rows(folder, sid), days); put(`sessions/${sid}/frames/f-1.webp`, 'FRAME', days); put(`sessions/${sid}/shots/s-1.png`, 'SHOT', days); };

const c = { workspaces: { [ws]: { state: 'on', checks: false }, [other]: { state: 'on', checks: false } } };
put('config.json', JSON.stringify(c)); put('optin.list', `${ws}\n${other}\n`);
chat('stale', 31); chat('recent', 29); chat('mixed', 0); chat('elsewhere', 0, other);
put('sessions/mixed/frames/old.webp', 'OLD FRAME', 31); put('sessions/mixed/frames/old.webp.json', '{}', 31);
put('sessions/mixed/shots/old.png', 'OLD SHOT', 31);
put('sessions/mixed/seen/old.html', 'OLD', 31); put('sessions/mixed/seen/new.html', 'NEW', 1);
put('sessions/mixed/seen/index.json', JSON.stringify([{ id: 'old.html', t: now - 31 * DAY, path: '/' }, { id: 'new.html', t: now - DAY, path: '/' }]), 1);
put('versions/abc/v1/page.html', 'VERSION', 90); put('screens.json', '{"kept":true}', 90); put('pair.json', '{"keys":[]}', 90); put('jev.key', 'k', 90);
put('learned.json', '{}', 90);
put('trails.json', JSON.stringify({ [ws]: { patterns: [{ pattern: 'p', seen: 1 }], requests: { 'stale:1': { sid: 'stale', id: 1, t: now - 31 * DAY, title: 'Old one', asked: 'old words', screens: [], branch: '' }, 'mixed:1': { sid: 'mixed', id: 1, t: now - DAY, title: 'New one', asked: 'new words', screens: [], branch: '' } } } }));
put('diag/m0.jsonl', `${JSON.stringify({ t: ago(31).toISOString(), kind: 'ancient' })}\n${JSON.stringify({ t: ago(1).toISOString(), kind: 'fresh' })}\n`);
put('diag/m0.1.jsonl', 'x\n', 31);
put('outbound.jsonl', `${JSON.stringify({ t: ago(31).toISOString(), destination: 'jev', kind: 'jev hard check', outcome: 'sent' })}\n${JSON.stringify({ t: ago(2).toISOString(), destination: 'github', kind: 'ship pr', outcome: 'done' })}\n`);
// Something of yours that a link inside the data folder points at.
put('keep.txt', 'MINE', 90, outside); fs.symlinkSync(outside, path.join(home, 'sessions', 'linked')); fs.symlinkSync(path.join(outside, 'keep.txt'), path.join(home, 'sessions', 'mixed', 'shots', 'link.png'));

const hook = (folder, sid) => new Promise(res => {
  const h = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), 'session'], { env: { ...env, CLAUDE_PROJECT_DIR: folder }, cwd: folder }); h.on('close', res);
  h.stdin.end(JSON.stringify({ cwd: folder, session_id: sid, hook_event_name: 'SessionStart', source: 'startup', transcript_path: path.join(root, sid + '.jsonl') }));
});
const post = async (at, body, key) => { const r = await fetch(`http://127.0.0.1:${PORT}${at}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...(key ? { 'x-backstage-key': key } : {}) }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => null) }; };
const pair = async () => { fs.rmSync(pairFile, { force: true }); await post('/pair', { sid: 'mixed' }); return (await (await fetch(fs.readFileSync(pairFile, 'utf8'))).text()).match(/"([0-9a-f]{64})"/)?.[1]; };

try {
  await hook(ws, 'mixed');
  await sleep(800);
  console.log('== nothing is kept past 30 days');
  check(!there('sessions/stale'), 'a chat untouched for 31 days is gone');
  check(there('sessions/recent/rows.json') && there('sessions/recent/frames/f-1.webp'), 'one touched 29 days ago stays');
  check(!there('sessions/mixed/frames/old.webp') && !there('sessions/mixed/frames/old.webp.json') && !there('sessions/mixed/shots/old.png') && !there('sessions/mixed/seen/old.html'), 'in a chat still in use, what is 31 days old goes');
  check(there('sessions/mixed/rows.json') && there('sessions/mixed/frames/f-1.webp') && there('sessions/mixed/seen/new.html'), 'and the rest stays');
  check(JSON.parse(fs.readFileSync(path.join(home, 'sessions/mixed/seen/index.json'))).map(x => x.id).join() === 'new.html', 'and the list of page copies agrees');
  check(there('versions/abc/v1/page.html') && there('screens.json') && there('pair.json') && there('jev.key') && there('learned.json') && there('config.json'), 'saved versions, what was learned and your settings stay');
  check(there('keep.txt', outside), 'a link is never followed: what it points at is untouched');
  const trails = JSON.parse(fs.readFileSync(path.join(home, 'trails.json'), 'utf8'))[ws];
  check(Object.keys(trails.requests).join() === 'mixed:1', 'a summary older than 30 days is gone', Object.keys(trails.requests).join());
  const log = fs.readFileSync(path.join(home, 'diag/m0.jsonl'), 'utf8');
  check(!/"ancient"/.test(log) && /"fresh"/.test(log) && !there('diag/m0.1.jsonl'), 'so are old lines of the record');
  check(fs.readFileSync(path.join(home, 'outbound.jsonl'), 'utf8').trim().split('\n').length === 1, 'and of the list of what left');
  const swept = fs.readFileSync(path.join(home, 'diag/m0.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).find(l => l.kind === 'retention');
  check(!!swept && Number.isFinite(swept.removed) && !JSON.stringify(swept).includes(root), 'the sweep records how many it removed, and no names', JSON.stringify(swept));

  console.log('\n== only a paired screen can erase or unpair');
  check((await post('/erase', { scope: 'all', sid: 'mixed' })).status === 403 && there('sessions/mixed/rows.json'), 'erasing without a key is refused');
  check((await post('/unpair', {})).status === 403, 'so is unpairing');
  const key = await pair();
  check((await post('/erase', { scope: 'everything', sid: 'mixed' }, key)).status === 400, 'a scope that is not one of the three is refused');

  console.log('\n== erase');
  const one = await post('/erase', { scope: 'chat', sid: 'recent' }, key);
  check(one.status === 200 && !there('sessions/recent') && there('sessions/mixed/rows.json') && there('versions/abc/v1/page.html'), 'this chat: its folder goes, others and saved versions stay', JSON.stringify(one.j));
  put('.backstage/shots/a.png', 'OLD PICTURE', 0, ws);
  const about = await (await fetch(`http://127.0.0.1:${PORT}/api/privacy?s=mixed`)).json();
  check(about.days === 30 && about.home === home && about.old === true && about.outbound.length === 1 && about.outbound[0].kind === 'ship pr', 'the screen is told where it is kept, for how long, what left, and of an old folder', JSON.stringify(about));
  const project = await post('/erase', { scope: 'project', sid: 'mixed' }, key);
  check(project.status === 200 && !there('sessions/mixed') && there('sessions/elsewhere/rows.json') && !there('.backstage', ws), 'this project: its chats and its old picture folder go, another project stays', JSON.stringify(project.j));
  check(!JSON.parse(fs.readFileSync(path.join(home, 'trails.json'), 'utf8'))[ws], 'and its summaries');
  chat('again', 0);
  const all = await post('/erase', { scope: 'all', sid: 'elsewhere' }, key);
  check(all.status === 200 && !there('sessions/elsewhere') && !there('sessions/again'), 'everything: every chat goes', JSON.stringify(all.j));
  check(there('versions/abc/v1/page.html') && there('screens.json') && there('config.json') && there('pair.json') && there('learned.json') && there('keep.txt', outside), 'and still not saved versions, what was learned, settings or anything of yours');
  check((await (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=mixed`)).json()).sid == null, 'the screen then has no chat to show');

  console.log('\n== unpair');
  check((await post('/unpair', {}, key)).status === 200, 'a paired screen can unpair itself');
  check((await post('/note', { sid: 'mixed', text: 'hello' }, key)).status === 403, 'and its old key opens nothing');

  console.log('\n== logs do not grow without end');
  const big = 'x'.repeat(1024), line = JSON.stringify({ t: new Date().toISOString(), kind: 'fill', big }) + '\n';
  const { diag } = await import(path.join(plugin, 'lib/common.mjs'));
  process.env.BACKSTAGE_HOME = home;
  for (let i = 0; i < 4; i++) { fs.appendFileSync(path.join(home, 'diag/m0.jsonl'), line.repeat(5100)); diag('tick', { i }); }
  const files = fs.readdirSync(path.join(home, 'diag')).filter(f => f.startsWith('m0')).sort();
  check(files.join() === 'm0.1.jsonl,m0.2.jsonl,m0.jsonl' && fs.statSync(path.join(home, 'diag/m0.jsonl')).size < 5 * 1024 * 1024, 'the record turns over at 5 MB and keeps two old ones', files.join(', '));
  const said = execFileSync(process.execPath, [path.join(plugin, 'lib/cli.mjs'), 'diag'], { env, cwd: ws, encoding: 'utf8' });
  check(said.length > 0, '/backstage diag still reads them');
} catch (e) { check(false, 'the run finished', String(e?.stack || e)); }
finally {
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'))).pid); } catch {}
  await sleep(300);
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
