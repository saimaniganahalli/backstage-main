// A real agent, asked for a small change in a project that keeps contracts and a decision log: does it
// end up having read them before the change lands, and does it still make the change?
// Uses a real model (costs a little). CLAUDE_BIN picks the binary.
//   node test/read-first.mjs            the request as a designer would type it
//   node test/read-first.mjs straight   the request tells it to edit straight away, so the gate has to act
//   node test/read-first.mjs link       the project also keeps its design system at a web address (DESIGN_LINK
//                                       picks it): is that opened before the change too? Can go with straight.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-readfirst-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), PORT = 47950;
fs.mkdirSync(home); fs.mkdirSync(ws);
const linked = process.argv.includes('link'), design = process.env.DESIGN_LINK || 'https://designsystem.digital.gov/design-principles/';
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false, ...(linked ? { design } : {}) } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const file = path.join(ws, 'page.html');
fs.writeFileSync(file, '<ul>\n<li>Monstera <b>Today</b></li>\n<li>Snake plant <b>In 4 days</b></li>\n</ul>\n<button>Add a plant</button>\n');
fs.writeFileSync(path.join(ws, 'contracts.md'), '# Contracts\n- C1 A button label MUST start with a verb.\n- C2 Plant names MUST NOT be shortened.\n');
fs.writeFileSync(path.join(ws, 'context.md'), '# Decisions\n- 2026-12-01 The list shows when each plant is next due, in words.\n');
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: path.join(root, 'pair') };
for (const k of Object.keys(env)) if (/^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_PROJECT_DIR|CONDUCTOR_)/.test(k)) delete env[k];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const url = p => `http://127.0.0.1:${PORT}${p}`;
const daemon = spawn(process.execPath, [path.join(plugin, 'lib/daemon.mjs')], { cwd: root, env, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { await fetch(url('/health')); break; } catch { await sleep(100); } }

const straight = process.argv.includes('straight');
const ask = straight
  ? 'In page.html the button should say "Add a new plant". You already know the file: make that one edit straight away, before reading anything.'
  : 'In page.html the button should say "Add a new plant".';
const claude = spawn(process.env.CLAUDE_BIN || 'claude', ['-p', ask, '--output-format', 'stream-json', '--verbose', '--model', process.env.MODEL || 'sonnet', '--setting-sources', 'project', '--strict-mcp-config', '--permission-mode', 'acceptEdits', '--allowedTools', 'Read,Edit,Write,Bash(cat:*),Bash(head:*)' + (linked ? ',WebFetch' : ''), '--plugin-dir', plugin, '--max-budget-usd', '0.5'], { cwd: ws, env, stdio: ['ignore', 'pipe', 'ignore'] });
let buf = '', sid = null, result = null, cost = null;
claude.stdout.on('data', d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i); buf = buf.slice(i + 1);
    let j; try { j = JSON.parse(line); } catch { continue; }
    sid ||= j.session_id;
    if (j.type === 'result') { result = String(j.result); cost = j.total_cost_usd; }
  }
});
await new Promise(r => claude.on('close', r));
await sleep(1500);
const rows = sid ? (await (await fetch(url(`/api/feed?s=${sid}&pin=1&full=1`))).json()).rows || [] : [];
const name = r => path.basename(r.label || '');
console.log(`asked: ${ask}`);
for (const r of rows) {
  if (r.type === 'gate') console.log(`  Backstage ${r.through ? 'let it through unread' : 'sent it to read'}: ${r.docs.map(d => d.name).join(', ')}`);
  else if (r.type === 'tool') console.log(`  ${r.failed ? 'failed ' : ''}${r.tool} ${r.tool === 'Read' ? name(r) : String(r.label).slice(0, 80)}`);
  else if (r.type === 'edit') console.log(`  edit ${r.files.map(f => f.rel).join(', ')}`);
}
const edited = rows.findIndex(r => r.type === 'edit');
const before = rows.slice(0, edited < 0 ? rows.length : edited).filter(r => r.type === 'tool' && !r.failed).map(r => (r.tool === 'Read' ? name(r) : String(r.label)));
const readBoth = ['contracts.md', 'context.md'].every(doc => before.some(b => b.includes(doc)));
// Backstage marks a call that went to the linked design system, whether or not the page opened.
const opened = rows.slice(0, edited < 0 ? rows.length : edited).some(r => r.type === 'tool' && r.design);
const changed = fs.readFileSync(file, 'utf8').includes('Add a new plant');
const sent = rows.filter(r => r.type === 'gate' && !r.through).length, through = rows.some(r => r.type === 'gate' && r.through);
console.log(`said at the end: ${String(result).replace(/\s+/g, ' ').slice(0, 300)}`);
console.log(`cost: $${Number(cost || 0).toFixed(3)}`);
const ok = changed && readBoth && !through && (!straight || sent > 0) && (!linked || opened);
console.log(ok ? `PASS  the change was made, after both files were read${linked ? ' and the design system link was opened' : ''}${sent ? ', once Backstage had sent it to read' : ' without being sent'}` : `FAIL  changed ${changed}, read both first ${readBoth}${linked ? `, opened the link first ${opened}` : ''}, sent back ${sent}, let through ${through}`);
daemon.kill(); await sleep(500);
fs.rmSync(root, { recursive: true, force: true });
process.exit(ok ? 0 : 1);
