// Who may change something, where a read may reach, how much a request may carry. No model: a real
// daemon and real hook calls, in a sandbox data folder.
//   node test/patch-auth.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-auth-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair-url'), PORT = 47986;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: true } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
fs.writeFileSync(path.join(ws, 'index.html'), '<button>Go</button>\n');
// What a read must never reach: files beside the sessions folder, named like the files each route serves.
fs.mkdirSync(path.join(home, 'frames')); fs.writeFileSync(path.join(home, 'frames', 'x.webp'), 'OUTSIDE');
fs.writeFileSync(path.join(home, 'rows.json'), JSON.stringify({ ws, rows: [], marker: 'OUTSIDE' }));
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT; delete env.BACKSTAGE_PREVIEW;

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let out = ''; c.stdout.on('data', d => out += d);
  c.on('close', () => res(out ? JSON.parse(out) : null));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'chat-a', transcript_path: path.join(root, 'chat-a.jsonl'), ...payload }));
});
// Sent as written: fetch would tidy ".." out of a path before the daemon ever saw it.
const raw = (port, method, at, { headers = {}, body } = {}) => new Promise(res => {
  const r = http.request({ host: '127.0.0.1', port, method, path: at, headers: { ...headers, ...(body != null ? { 'content-length': Buffer.byteLength(body) } : {}) } }, m => {
    let text = ''; m.on('data', d => text += d); m.on('end', () => { let j = null; try { j = JSON.parse(text); } catch {} res({ status: m.statusCode, headers: m.headers, text, j }); });
  });
  r.on('error', e => res({ status: 0, headers: {}, text: String(e.code || e), j: null }));
  r.end(body);
});
const get = (at, port = PORT) => raw(port, 'GET', at);
const post = (at, body, key, port = PORT) => raw(port, 'POST', at, { headers: { 'content-type': 'application/json', 'x-backstage': '1', ...(key ? { 'x-backstage-key': key } : {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const feed = async () => (await get('/api/feed?s=chat-a&full=1')).j;
const seenFiles = () => { try { return fs.readdirSync(path.join(home, 'sessions', 'chat-a', 'seen')).filter(f => f.endsWith('.html')); } catch { return []; } };
// A held edit is what a PostToolUse call waits on: start one and leave its hook waiting.
let n = 0;
async function heldEdit(from, to) {
  const id = 'e' + (++n), file = path.join(ws, 'index.html'), input = { file_path: file, old_string: from, new_string: to };
  await hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_use_id: id, tool_input: input });
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to));
  const done = hook('post', { hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_use_id: id, tool_input: input });
  for (let i = 0; i < 100; i++) { if ((await get('/api/feed?s=chat-a')).j?.heldIn === 'chat-a') return { id, done }; await sleep(100); }
  throw new Error('the edit was never held');
}
const stillHeld = async () => (await feed()).heldIn === 'chat-a';
let preview = null;

try {
  await hook('session', { hook_event_name: 'SessionStart', source: 'startup' });
  await post('/pair', { sid: 'chat-a' });
  const link = new URL(fs.readFileSync(pairFile, 'utf8'));
  const key = (await get(link.pathname + link.search)).text.match(/"([0-9a-f]{64})"/)?.[1];
  check(!!key, 'a browser is paired');

  console.log('\n== only a paired browser can change anything');
  const one = await heldEdit('Go', 'Start');
  check((await post('/hold/' + one.id, { decision: 'approve' })).status === 403, 'deciding a held edit without a key is refused');
  check((await post('/hold/' + one.id, { decision: 'approve' }, 'a'.repeat(64))).status === 403, 'and with a made-up key');
  check(await stillHeld(), 'the edit is still held');
  const page = { sid: 'chat-a', path: '/', html: '<!doctype html><html><head></head><body>one</body></html>', scroll: [0, 0], base: 'http://127.0.0.1:1' };
  check((await post('/seen', page)).status === 403 && !seenFiles().length, 'a page copy without a key is refused and not saved');
  check((await post('/view', { sid: 'chat-a', path: '/elsewhere' })).status === 403, 'saying which page you are on needs a key');
  check((await post('/version', { sid: 'chat-a', route: '/' })).status === 403, 'saving a version needs a key');
  check(!fs.existsSync(path.join(home, 'versions')), 'and no version folder appears');
  check((await post('/hold/' + one.id, { decision: 'approve' }, key)).status === 200, 'a paired browser decides it');
  await one.done;
  const kept = await post('/seen', page, key);
  check(kept.status === 200 && seenFiles().length === 1, 'a paired page copy is saved', kept.text.slice(0, 120));
  check((await post('/view', { sid: 'chat-a', path: '/elsewhere' }, key)).status === 200, 'a paired view is accepted');
  const saved = await post('/version', { sid: 'chat-a', route: '/' }, key);
  check(saved.status !== 403, 'a paired save of a version is not refused', String(saved.status));

  console.log('\n== no screen route that changes something is left out');
  const source = fs.readFileSync(path.join(plugin, 'lib/daemon.mjs'), 'utf8');
  const table = [...(source.match(/const NEEDS_PAIR = new Set\(\[([\s\S]*?)\]\)/)?.[1] || '').matchAll(/'([^']+)'/g)].map(m => m[1]);
  const hooks = ['/event', '/pre', '/post', '/setup', '/steer', '/wait', '/pair'];
  // Every place the daemon takes a POST: an exact path, the held edit's pattern, and the ship actions.
  const posted = new Set();
  for (const line of source.split('\n')) if (/req\.method === 'POST'/.test(line)) {
    for (const m of line.matchAll(/u\.pathname === '([^']+)'/g)) posted.add(m[1]);
    if (line.includes('\\/hold\\/')) posted.add('/hold/');
  }
  for (const m of source.matchAll(/u\.pathname [!=]== '(\/ship\/[a-z]+)'/g)) posted.add(m[1]);
  const covered = at => hooks.includes(at) || table.includes(at) || table.some(t => t.endsWith('/') && at.startsWith(t));
  const missing = [...posted].filter(at => !covered(at));
  check(table.length > 0 && posted.size > 10 && posted.has('/hold/'), 'the table and the routes were both found', `${table.length} listed, ${posted.size} posted`);
  check(!missing.length, 'every POST route needs pairing, is a hook call, or is /pair', missing.join(', '));
  for (const at of table) { const r = await post(at.endsWith('/') ? at + 'x' : at, {}); check(r.status === 403, `${at} refuses a browser that is not paired`, String(r.status)); }

  console.log('\n== a read stays inside the sessions folder');
  const out = await get('/frames/..%2F/x.webp');
  check(out.status === 404 && !out.text.includes('OUTSIDE'), 'a chat id cannot climb out for a frame', `${out.status} ${out.text.slice(0, 40)}`);
  check((await get('/frames/chat-a/..%2Fx.webp')).status === 404, 'nor a frame name');
  check((await get('/seen/chat-a/...html')).status === 404, 'nor a page copy name');
  fs.mkdirSync(path.join(home, 'sessions', 'chat-a', 'frames'), { recursive: true });
  fs.writeFileSync(path.join(home, 'sessions', 'chat-a', 'frames', '.hidden.webp'), 'OUTSIDE');
  check((await get('/frames/chat-a/.hidden.webp')).status === 404, 'nor a name that starts with a dot');
  const climbed = await get('/api/feed?s=..&full=1&pin=1');
  check(!climbed.text.includes('OUTSIDE') && climbed.j?.sid !== '..', 'the feed does not read a chat outside the folder', climbed.text.slice(0, 120));
  fs.mkdirSync(path.join(home, 'sessions', 'chat-a', 'frames'), { recursive: true });
  fs.writeFileSync(path.join(home, 'sessions', 'chat-a', 'frames', 'f-1.webp'), 'FRAME');
  fs.writeFileSync(path.join(home, 'sessions', 'chat-a', 'frames', 'f-1.webp.json'), '{"layers":[]}');
  check((await get('/frames/chat-a/f-1.webp')).status === 200, 'a real frame is still served');
  check((await get('/frames/chat-a/f-1.webp.json')).status === 200, 'and its layers');
  check((await get(`/seen/chat-a/${seenFiles()[0]}`)).status === 200, 'and a page copy');

  console.log('\n== a request has a size');
  const big = await post('/view', JSON.stringify({ sid: 'chat-a', path: '/', pad: 'x'.repeat(3_000_000) }), key);
  check(big.status === 413 || big.status === 0, '3 MB to an ordinary route is refused', `${big.status} ${big.text.slice(0, 60)}`);
  check((await get('/health')).j?.ok === true, 'and the daemon is still well');
  const copy = await post('/seen', { ...page, html: page.html.replace('one', 'two'), pad: 'x'.repeat(10_000_000) }, key);
  check(copy.status === 200, '10 MB of page copy is accepted', `${copy.status} ${copy.text.slice(0, 80)}`);
  check((await post('/view', '{not json', key)).status === 400, 'broken JSON is a 400');

  console.log('\n== reads stay open, and are marked as yours');
  for (const at of ['/api/feed?s=chat-a', '/frames/chat-a/f-1.webp', '/', '/screen/screen.js', `/seen/chat-a/${seenFiles()[0]}`]) {
    const r = await get(at), h = r.headers;
    check(r.status === 200 && h['x-content-type-options'] === 'nosniff' && h['referrer-policy'] === 'no-referrer' && h['cross-origin-resource-policy'] === 'same-origin', `${at.split('?')[0].slice(0, 40)} opens without a key, with the three headers`, `${r.status}`);
  }
  check((await get('/api/feed?s=chat-a')).headers['cache-control'] === 'no-store', 'and the feed is never cached');

  console.log('\n== a preview needs no pairing');
  const home2 = path.join(root, 'home2'); fs.cpSync(home, home2, { recursive: true }); fs.rmSync(path.join(home2, 'daemon.json'), { force: true });
  preview = spawn(process.execPath, [path.join(plugin, 'lib/daemon.mjs')], { env: { ...env, BACKSTAGE_HOME: home2, BACKSTAGE_PORT: String(PORT + 1), BACKSTAGE_PREVIEW: '1' }, stdio: 'ignore' });
  for (let i = 0; i < 50 && (await get('/health', PORT + 1)).status !== 200; i++) await sleep(100);
  check((await post('/view', { sid: 'chat-a', path: '/' }, '', PORT + 1)).status === 200, 'view works there without a key');
  check((await post('/seen', page, '', PORT + 1)).status === 200, 'so does a page copy');
  check((await post('/version', { sid: 'chat-a', route: '/' }, '', PORT + 1)).status !== 403, 'and saving a version');
  check((await post('/hold/nothing', { decision: 'approve' }, '', PORT + 1)).status === 404, 'and a decision');
} catch (e) { check(false, 'the run finished', String(e?.stack || e)); }
finally {
  preview?.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'))).pid); } catch {}
  await sleep(300);
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
