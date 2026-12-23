// An idle chat, driven the way a desktop app drives Claude Code, gets three notes and nothing is typed.
// Uses a real model (costs a little). CLAUDE_BIN picks the binary.
//   node test/wake.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-wake-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), PORT = 47930;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'page.html');
fs.writeFileSync(file, '<ul>\n<li>Monstera <b>Today</b></li>\n<li>Snake plant <b>In 4 days</b></li>\n</ul>\n<button>Add a plant</button>\n');
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: path.join(root, 'pair') };
for (const k of Object.keys(env)) if (/^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_PROJECT_DIR|CONDUCTOR_)/.test(k)) delete env[k];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const url = p => `http://127.0.0.1:${PORT}${p}`;
const daemon = spawn(process.execPath, [path.join(plugin, 'lib/daemon.mjs')], { cwd: root, env, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { await fetch(url('/health')); break; } catch { await sleep(100); } }
await fetch(url('/pair'), { method: 'POST', headers: { 'x-backstage': '1' }, body: '{}' });
const key = (await (await fetch(fs.readFileSync(env.BACKSTAGE_PAIR_FILE, 'utf8'))).text()).match(/"([0-9a-f]{64})"/)[1];

const claude = spawn(process.env.CLAUDE_BIN || 'claude', ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--model', 'sonnet', '--setting-sources', 'project', '--strict-mcp-config', '--permission-mode', 'acceptEdits', '--allowedTools', 'Read,Edit,Write', '--plugin-dir', plugin, '--max-budget-usd', '1'], { cwd: ws, env, stdio: ['pipe', 'pipe', 'ignore'] });
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
let buf = '', turns = 0, sid = null;
claude.stdout.on('data', d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    let j; try { j = JSON.parse(line); } catch { continue; }
    sid ||= j.session_id;
    if (j.type === 'result') { turns++; console.log(at(), `turn ${turns} ended:`, String(j.result).replace(/\s+/g, ' ').slice(0, 200)); }
  }
});
claude.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: 'Reply with the single word READY. Do nothing else.' } }) + '\n');
for (let i = 0; i < 100 && !turns; i++) await sleep(300);
await sleep(3000);
console.log(at(), 'chat is idle; sending three notes, typing nothing');
for (const text of ['Change Snake plant to Lily, due in one day', 'The button should say Add a new plant', 'Monstera: say Every day instead of Today']) {
  await fetch(url('/note'), { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': key }, body: JSON.stringify({ sid, text }) });
  await sleep(800);
}
const done = () => { const h = fs.readFileSync(file, 'utf8'); return [/Lily/, /Add a new plant/, /Every day/].map(r => r.test(h)); };
for (let i = 0; i < 300 && !done().every(Boolean); i++) await sleep(300);
const all = done().every(Boolean);
console.log(at(), all ? 'PASS  all three applied with nothing typed' : 'FAIL  applied: ' + done().join(' '));
await sleep(8000);
const notes = (await (await fetch(url('/api/feed?s=' + sid))).json()).notes.map(n => `${n.state} via ${n.via}`);
console.log('notes:', notes.join(' | '));
claude.stdin.end();
await sleep(1500); claude.kill(); daemon.kill(); await sleep(500);
fs.rmSync(root, { recursive: true, force: true });
process.exit(all ? 0 : 1);
