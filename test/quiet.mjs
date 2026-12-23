// A chat whose Claude Code process has ended gets a comment from the screen, and Backstage runs that chat
// itself. Uses a real model (costs a little). CLAUDE_BIN picks the binary.
//   node test/quiet.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-quiet-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), PORT = 47931, bin = process.env.CLAUDE_BIN || 'claude';
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, trails: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'page.html');
fs.writeFileSync(file, '<ul>\n<li>Monstera <b>Today</b></li>\n</ul>\n<button>Add a plant</button>\n');
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: path.join(root, 'pair'), BACKSTAGE_CLAUDE: bin.includes('/') ? bin : '' };
for (const k of Object.keys(env)) if (/^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_PROJECT_DIR|CONDUCTOR_)/.test(k)) delete env[k];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const url = p => `http://127.0.0.1:${PORT}${p}`;
const daemon = spawn(process.execPath, [path.join(plugin, 'lib/daemon.mjs')], { cwd: root, env, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { await fetch(url('/health')); break; } catch { await sleep(100); } }
await fetch(url('/pair'), { method: 'POST', headers: { 'x-backstage': '1' }, body: '{}' });
const key = (await (await fetch(fs.readFileSync(env.BACKSTAGE_PAIR_FILE, 'utf8'))).text()).match(/"([0-9a-f]{64})"/)[1];
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';

// One turn, and then the process ends: the state a chat is in once Conductor has let it go.
const first = await new Promise(res => execFile(bin, ['-p', 'Reply with the single word READY. Do nothing else.', '--model', 'haiku', '--permission-mode', 'acceptEdits', '--plugin-dir', plugin, '--setting-sources', 'project', '--strict-mcp-config', '--output-format', 'json'], { cwd: ws, env, timeout: 120000 }, (e, out) => { try { res(JSON.parse(out)); } catch { res({ is_error: true, result: String(e || out).slice(0, 200) }); } }).stdin?.end());
const sid = first.session_id;
console.log(at(), 'the chat said', JSON.stringify(first.result), 'and its process has ended');
await sleep(2500);
const feed = async () => (await fetch(url(`/api/feed?s=${sid}&pin=1&full=1`))).json();
const quiet = await feed();
console.log(at(), 'Backstage sees:', JSON.stringify({ idle: quiet.idle, listening: quiet.listening, wake: quiet.wake }));
await fetch(url('/note'), { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': key }, body: JSON.stringify({ sid, text: 'The button should say Add a new plant' }) });
console.log(at(), 'comment sent from the screen, nothing typed in the chat');
const done = () => /Add a new plant/.test(fs.readFileSync(file, 'utf8'));
for (let i = 0; i < 400 && !done(); i++) await sleep(300);
console.log(at(), done() ? 'PASS  Backstage ran the chat and the comment was applied' : 'FAIL  the page was not changed');
await sleep(6000);
const after = await feed();
const { turns } = await import('../plugin/lib/turns.mjs');
const asked = turns(after.rows).at(-1);
console.log('notes:', after.notes.map(n => `${n.state} via ${n.via}`).join(' | '), '| same chat:', after.sid === sid, '| request shown as:', JSON.stringify(asked?.text), asked?.comment ? '(your comment)' : '', '| wake:', JSON.stringify(after.wake), '| replies counted:', (after.spend || []).length);
const applied = done();
daemon.kill(); await sleep(500);
fs.rmSync(root, { recursive: true, force: true });
process.exit(applied ? 0 : 1);
