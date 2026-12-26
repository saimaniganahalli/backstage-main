// What the guard tests share: a throwaway project and data folder, a real daemon reached the way a browser
// reaches it, and real hook calls. Nothing here touches your own Backstage.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const plugin = path.join(repo, 'plugin');
export const sleep = ms => new Promise(r => setTimeout(r, ms));

let failed = 0;
export const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
export const done = () => { console.log(failed ? `\n${failed} failed` : '\nall passed'); process.exit(failed ? 1 : 0); };

export function sandbox(PORT, { config = {}, env: more = {} } = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-guard-')));
  const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair-url');
  fs.mkdirSync(home); fs.mkdirSync(ws);
  fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false, ...config } } }));
  fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
  fs.writeFileSync(path.join(ws, 'index.html'), '<button>Go</button>\n');
  const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws, ...more };
  delete env.CONDUCTOR_PORT; delete env.BACKSTAGE_PREVIEW;

  const hook = (mode, payload) => new Promise(res => {
    const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let out = ''; c.stdout.on('data', d => out += d);
    c.on('close', () => res(out));
    c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'chat-a', transcript_path: path.join(root, 'chat-a.jsonl'), ...payload }));
  });
  // Sent as written: fetch would tidy ".." out of a path, and would not let the Host header be chosen.
  const raw = (method, at, { headers = {}, body } = {}) => new Promise(res => {
    const r = http.request({ host: '127.0.0.1', port: PORT, method, path: at, headers: { ...headers, ...(body != null ? { 'content-length': Buffer.byteLength(body) } : {}) } }, m => {
      let text = ''; m.on('data', d => text += d); m.on('end', () => { let j = null; try { j = JSON.parse(text); } catch {} res({ status: m.statusCode, headers: m.headers, text, j }); });
      // A stream that never ends (the reload channel) is judged by its headers.
      if (/event-stream/.test(m.headers['content-type'] || '')) { res({ status: m.statusCode, headers: m.headers, text: '', j: null }); r.destroy(); }
    });
    r.setTimeout(8000, () => r.destroy(new Error('timeout')));
    r.on('error', e => res({ status: 0, headers: {}, text: String(e.code || e.message), j: null }));
    r.end(body);
  });
  const get = (at, headers) => raw('GET', at, { headers });
  const post = (at, body, key, headers = {}) => raw('POST', at, { headers: { 'content-type': 'application/json', 'x-backstage': '1', ...(key ? { 'x-backstage-key': key } : {}), ...headers }, body: JSON.stringify(body) });
  const start = () => hook('session', { hook_event_name: 'SessionStart', source: 'startup' });
  const pair = async () => {
    await post('/pair', { sid: 'chat-a' });
    const link = new URL(fs.readFileSync(pairFile, 'utf8'));
    return (await get(link.pathname + link.search)).text.match(/"([0-9a-f]{64})"/)?.[1] || '';
  };
  const stop = async () => {
    const pid = (await get('/health')).j?.pid;
    if (pid) process.kill(pid);
    fs.rmSync(root, { recursive: true, force: true });
  };
  return { root, home, ws, env, hook, raw, get, post, start, pair, stop };
}
