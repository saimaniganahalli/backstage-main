// §5.8: what Backstage keeps about your work is readable by you alone.
// The repair on its own, then a real daemon started over a folder an earlier version left open, in a sandbox.
//   node test/private.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lockdown } from '../plugin/lib/common.mjs';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-private-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair'), PORT = 47991;
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Everything under a folder (and the folder), with any permission bit set for the group or for everyone.
const open = dir => {
  const out = [];
  const walk = d => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n), st = fs.lstatSync(f); if (st.isSymbolicLink()) continue; if (st.mode & 0o077) out.push(path.relative(dir, f) + ' ' + (st.mode & 0o777).toString(8)); if (st.isDirectory()) walk(f); } };
  if (fs.statSync(dir).mode & 0o077) out.push('. ' + (fs.statSync(dir).mode & 0o777).toString(8));
  walk(dir); return out;
};

console.log('\n== the repair');
{
  const d = path.join(root, 'old'), outside = path.join(root, 'outside.txt');
  fs.mkdirSync(path.join(d, 'sessions', 'a', 'frames'), { recursive: true }); fs.chmodSync(d, 0o755);
  fs.writeFileSync(path.join(d, 'config.json'), '{}'); fs.chmodSync(path.join(d, 'config.json'), 0o644);
  fs.writeFileSync(path.join(d, 'sessions', 'a', 'frames', 'x.webp'), 'x'); fs.chmodSync(path.join(d, 'sessions', 'a', 'frames', 'x.webp'), 0o666);
  fs.writeFileSync(path.join(d, 'run.sh'), '#!/bin/sh\n'); fs.chmodSync(path.join(d, 'run.sh'), 0o755);
  fs.writeFileSync(outside, 'not ours'); fs.chmodSync(outside, 0o644);
  fs.symlinkSync(outside, path.join(d, 'link'));
  check(open(d).length >= 5, 'a folder an earlier version left open is open', open(d).join(', '));
  const n = lockdown(d);
  check(open(d).length === 0, 'after the repair nothing in it, or it, is open to the group or to everyone', open(d).join(', '));
  check(n >= 5, 'it says how many it changed', String(n));
  check((fs.statSync(path.join(d, 'run.sh')).mode & 0o777) === 0o700, 'a stored script stays runnable by its owner');
  check((fs.statSync(path.join(d, 'config.json')).mode & 0o777) === 0o600 && (fs.statSync(d).mode & 0o777) === 0o700, 'files are 0600 and the folder is 0700');
  check((fs.statSync(outside).mode & 0o777) === 0o644, 'a link out of the folder is not followed');
  check(lockdown(d) === 0, 'a second repair changes nothing');
  check(lockdown(path.join(root, 'nothing-here')) === 0, 'a folder that is not there is not an error');
}

console.log('\n== a real daemon over an open folder');
fs.mkdirSync(path.join(home, 'sessions', 'earlier', 'seen'), { recursive: true });
fs.writeFileSync(path.join(home, 'sessions', 'earlier', 'seen', 'page.html'), '<html>a page of the app</html>');
fs.writeFileSync(path.join(home, 'usage.json'), '{"since":"2026-12-01","days":{}}');
for (const f of [home, path.join(home, 'sessions'), path.join(home, 'sessions', 'earlier'), path.join(home, 'sessions', 'earlier', 'seen')]) fs.chmodSync(f, 0o755);
fs.chmodSync(path.join(home, 'sessions', 'earlier', 'seen', 'page.html'), 0o644); fs.chmodSync(path.join(home, 'usage.json'), 0o644);
check(open(home).length >= 5, 'the folder starts open', open(home).join(', '));
fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false } } })); fs.chmodSync(path.join(home, 'config.json'), 0o644);
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n'); fs.chmodSync(path.join(home, 'optin.list'), 0o644);
fs.writeFileSync(path.join(ws, 'index.html'), '<body><h1>Pricing</h1></body>');
execFileSync('git', ['init', '-q'], { cwd: ws });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
const server = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: ws, stdio: 'ignore' });
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let o = '';
  c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => res(o));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'one', transcript_path: path.join(root, 'one.jsonl'), ...payload }));
});
const url = p => `http://127.0.0.1:${PORT}${p}`;
const post = async (p, body, headers = {}) => { const r = await fetch(url(p), { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...headers }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
try {
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: 'Build me a pricing screen' });
  await sleep(1500);
  check(open(home).length === 0, 'once the daemon is up, what an earlier version left open is private', open(home).join(', '));
  const asked = await post('/pair', { sid: 'one' });
  const key = (await (await fetch(fs.readFileSync(pairFile, 'utf8'))).text()).match(/"([0-9a-f]{64})"/)?.[1];
  check(asked.status === 200 && !!key, 'a screen can be paired');
  await post('/usage', { feature: 'measure' }, { 'x-backstage-key': key });
  await post('/note', { sid: 'one', text: 'Make the heading bigger' }, { 'x-backstage-key': key });
  await hook('tool', { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_input: { file_path: path.join(ws, 'index.html') }, tool_response: {}, tool_use_id: 't1' });
  await sleep(1500);
  const files = []; const walk = d => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); fs.statSync(f).isDirectory() ? walk(f) : files.push(path.relative(home, f)); } }; walk(home);
  check(files.length >= 6, 'it wrote what it writes: the diary, the counts, the pairing, the chat', files.join(', '));
  check(open(home).length === 0, 'everything it wrote while working is private too', open(home).join(', '));
  const diag = fs.readFileSync(path.join(home, 'diag', 'm0.jsonl'), 'utf8');
  check(/"kind":"private","repaired":\d+/.test(diag), 'the repair is noted in the diary, with a count and no names');
} finally {
  server.kill();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
fs.rmSync(root, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
