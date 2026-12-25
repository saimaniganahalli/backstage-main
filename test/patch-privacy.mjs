// What stays on this computer and where it is put. No model: a real daemon and real hook calls in a sandbox,
// with a stand-in for Claude that writes down what it was sent.
//   node test/patch-privacy.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-privacy-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair-url'), PORT = 47990;
fs.mkdirSync(home); fs.mkdirSync(path.join(ws, 'context'), { recursive: true });
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, checks: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'index.html');
fs.writeFileSync(file, '<button>Go</button>\n');
const fake = path.join(root, 'claude'), sent = path.join(root, 'sent');
fs.writeFileSync(path.join(root, 'answer.json'), JSON.stringify({ result: JSON.stringify({ title: 'Rename the button', looked_for: 'a button', found: 'one', chose: 'rename it', why: 'asked', not_checked: '', patterns: [{ pattern: 'It reads before it builds.', seen: 1 }] }), total_cost_usd: 0.01 }));
fs.writeFileSync(fake, `#!/bin/sh\ncat >> "${sent}"\necho >> "${sent}"\necho BS-CALLED >> "${sent}"\ncat "${path.join(root, 'answer.json')}"\n`, { mode: 0o755 });
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws, BACKSTAGE_CLAUDE: fake, BACKSTAGE_TRAIL_WAIT: '500' };
delete env.CONDUCTOR_PORT; delete env.BACKSTAGE_PREVIEW;

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let out = ''; c.stdout.on('data', d => out += d); c.on('close', () => res(out));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'chat-a', transcript_path: path.join(root, 'chat-a.jsonl'), ...payload }));
});
const cli = (...args) => execFileSync(process.execPath, [path.join(plugin, 'lib/cli.mjs'), ...args], { env, cwd: ws, encoding: 'utf8' });
const post = async (at, body, key) => { const r = await fetch(`http://127.0.0.1:${PORT}${at}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...(key ? { 'x-backstage-key': key } : {}) }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => null) }; };
const calls = () => { try { return fs.readFileSync(sent, 'utf8').split('BS-CALLED').length - 1; } catch { return 0; } };
const rows = () => JSON.parse(fs.readFileSync(path.join(home, 'sessions', 'chat-a', 'rows.json'), 'utf8')).rows;
// One request that changes the page, finished.
let n = 0;
async function request(words, from, to) {
  const id = 'e' + (++n), input = { file_path: file, old_string: from, new_string: to };
  await hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: words });
  await hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_use_id: id, tool_input: input });
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to));
  await hook('post', { hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_use_id: id, tool_input: input });
  await hook('stop', { hook_event_name: 'Stop' });
  await sleep(2500);
}

try {
  await hook('session', { hook_event_name: 'SessionStart', source: 'startup' });
  await post('/pair', { sid: 'chat-a' });
  const link = new URL(fs.readFileSync(pairFile, 'utf8'));
  const key = (await (await fetch(link)).text()).match(/"([0-9a-f]{64})"/)?.[1];

  console.log('\n== summaries are off until you turn them on');
  await request('Call the button Start', 'Go', 'Start');
  check(calls() === 0, 'a finished request sends nothing to Claude', String(calls()));
  check(/trails are off/i.test(cli('trails')), '/backstage trails says off', cli('trails').trim());
  const asked = await post('/trail', { sid: 'chat-a', id: rows().find(r => r.type === 'prompt')?.id ?? 1 }, key);
  check(asked.status === 409 && asked.j?.error === 'Trails are off. Type /backstage trails on.' && calls() === 0, 'asking for one from the screen is refused and sends nothing', `${asked.status} ${asked.j?.error}`);
  cli('trails', 'on');
  await request('Call the button Begin', 'Start', 'Begin');
  check(calls() === 1, 'after /backstage trails on, it does', String(calls()));
  check(!!JSON.parse(fs.readFileSync(path.join(home, 'config.json'), 'utf8')).workspaces[ws].trails, 'and the choice is kept for this project');

  console.log('\n== what is kept about your work is not put in your project');
  const found = [];
  const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const at = path.join(d, f.name); if (f.isDirectory()) walk(at); if (f.name === 'agent-patterns.md' || f.name === '.backstage') found.push(at); } };
  walk(ws);
  check(!found.length, 'no patterns file and no .backstage folder in the project', found.join(', '));
  found.length = 0; walk(home);
  const patterns = found.find(f => f.endsWith('agent-patterns.md'));
  check(!!patterns && patterns.startsWith(path.join(home, 'projects') + path.sep) && !(fs.statSync(patterns).mode & 0o077) && !(fs.statSync(path.dirname(patterns)).mode & 0o077), 'the patterns file is in the private folder, readable by you alone', patterns);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const noted = await post('/note', { sid: 'chat-a', text: 'see the picture', images: [{ image: png }] }, key);
  const told = await hook('steer', { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_use_id: 'r1', tool_input: {} });
  const saved = (JSON.parse(told || '{}').hookSpecificOutput?.additionalContext || '').match(/picture of what they mean: (.+)/)?.[1];
  check(noted.status === 200 && !!saved && saved.startsWith(path.join(home, 'sessions', 'chat-a', 'shots') + path.sep), 'the agent is given the full path of the picture in the private folder', `${noted.status} ${saved}`);
  check(!!saved && (fs.statSync(saved).mode & 0o777) === 0o600 && (fs.statSync(path.dirname(saved)).mode & 0o777) === 0o700, 'the picture and its folder are readable by you alone');
  check(!fs.existsSync(path.join(ws, '.backstage')), 'and nothing was made in the project');
  const bad = await post('/note', { sid: 'chat-a', text: 'x', images: [{ image: 'data:text/plain;base64,aGk=' }] }, key);
  check(bad.status === 400, 'something that is not a picture is still refused', String(bad.status));

  console.log('\n== what is named as leaving is what can');
  const manifest = JSON.parse(fs.readFileSync(path.join(plugin, '.claude-plugin/plugin.json'), 'utf8'));
  const hosts = manifest.network?.hosts || [];
  // Every outside address written in the code that runs, other than this computer and the names of documentation pages.
  const code = fs.readdirSync(path.join(plugin, 'lib')).filter(f => f.endsWith('.mjs')).map(f => fs.readFileSync(path.join(plugin, 'lib', f), 'utf8')).join('\n');
  const called = [...new Set([...code.matchAll(/fetch\([^)]*?['"`]https:\/\/([\w.-]+)/g), ...code.matchAll(/(?:JEV_URL|_URL)\s*(?:\|\||\?\?|=)\s*['"`]https:\/\/([\w.-]+)/g)].map(m => m[1]))];
  check(hosts.includes('api.typesafe.ai') && hosts.includes('github.com'), 'the plugin declares TypeSafe and GitHub', hosts.join(', '));
  check(called.length > 0 && called.every(h => hosts.includes(h)), 'and every address the code calls', called.filter(h => !hosts.includes(h)).join(', ') || called.join(', '));
} catch (e) { check(false, 'the run finished', String(e?.stack || e)); }
finally {
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'))).pid); } catch {}
  await sleep(300);
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
