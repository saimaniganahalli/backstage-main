// A poll that finds nothing new is answered without building the feed. No model: a real daemon in a sandbox.
//   node test/patch-feed.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-feed-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair-url'), PORT = 47995;
fs.mkdirSync(home); fs.mkdirSync(ws);
execFileSync('git', ['init', '-q'], { cwd: ws });
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', checks: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT; delete env.BACKSTAGE_PREVIEW;

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const hook = (mode, payload) => new Promise(res => {
  const h = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); h.stdout.resume(); h.on('close', res);
  h.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const get = async rev => (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=one&pin=1&full=1&rev=${encodeURIComponent(rev)}`)).json();

// A chat with some history, as one has after a day: a build over it is worth avoiding.
fs.mkdirSync(path.join(home, 'sessions/one'), { recursive: true });
fs.writeFileSync(path.join(home, 'sessions/one/rows.json'), JSON.stringify({ sid: 'one', ws, seq: 2000, rows: Array.from({ length: 2000 }, (_, i) => ({ id: i + 1, t: Date.now() - 2000 + i, type: 'tool', tool: 'Read', label: 'a-file-read-along-the-way.tsx', output: 'x'.repeat(400) })) }));
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'First request' });
  await new Promise(r => setTimeout(r, 800));
  const full = await get(-1);
  check(Array.isArray(full.rows) && /^one:\d+:\d+\/\d+$/.test(full.rev), 'the full feed carries its revision, in the same shape as before', full.rev);
  const same = await get(full.rev);
  check(same.same === true && same.rev === full.rev && same.sid === 'one' && !same.rows, 'asking with it says nothing changed', JSON.stringify(same).slice(0, 120));
  await hook('prompt', { prompt: 'Second request' });
  await new Promise(r => setTimeout(r, 800));
  const next = await get(full.rev);
  check(!next.same && next.rev !== full.rev && next.rows.some(r => r.text === 'Second request'), 'after a new row the old revision gets the whole feed', next.rev);
  // A chat as long as it gets drops old rows: a note that waits there must still have its number.
  const post = (at, body, key) => fetch(`http://127.0.0.1:${PORT}${at}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...(key ? { 'x-backstage-key': key } : {}) }, body: JSON.stringify(body) });
  await post('/pair', { sid: 'one' });
  const key = (await (await fetch(fs.readFileSync(pairFile, 'utf8'))).text()).match(/"([0-9a-f]{64})"/)?.[1];
  const sent = await post('/note', { sid: 'one', text: 'make it wider' }, key);
  await post('/note', { sid: 'one', text: 'and taller' }, key);
  await new Promise(r => setTimeout(r, 800));
  const queued = (await get(-1)).queue || [];
  check(sent.ok && queued.length > 0 && queued.every(q => q.req > 0), 'every waiting note has a request number, so "Up next:" is never left empty', `${sent.status} ${JSON.stringify(queued).slice(0, 200)}`);
  const time = async rev => { const t = process.hrtime.bigint(); for (let i = 0; i < 100; i++) await get(rev); return Number(process.hrtime.bigint() - t) / 1e6; };
  console.log(`100 unchanged polls: ${(await time((await get(-1)).rev)).toFixed(0)} ms. 100 full builds: ${(await time(-1)).toFixed(0)} ms.`);
} catch (e) { check(false, 'the run finished', String(e?.stack || e)); }
finally {
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
  await new Promise(r => setTimeout(r, 300));
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
