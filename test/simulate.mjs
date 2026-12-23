// End-to-end simulation for the box: no authenticated Claude Code here, so we play the agent.
// We write a transcript in Claude Code's JSONL shape, apply real edits to a real Next.js app,
// and invoke the installed hook exactly as Claude Code would (stdin JSON, env vars).
// Usage: node simulate.mjs <next-app-dir> <plugin-root>   (HOME and BACKSTAGE_CHROME from env)
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const [APP, ROOT] = process.argv.slice(2).map(x => path.resolve(x));
const CONDUCTOR_PORT = 4100, DEV_PORT = 4102;          // dev server on CONDUCTOR_PORT+2 tests the probe
const SID = 'sim-' + Date.now().toString(36);
const slug = APP.replace(/[^A-Za-z0-9]/g, '-');
const TP = path.join(process.env.HOME, '.claude', 'projects', slug, SID + '.jsonl');
fs.mkdirSync(path.dirname(TP), { recursive: true });
const env = { ...process.env, CLAUDE_PROJECT_DIR: APP, CLAUDE_PLUGIN_ROOT: ROOT, CONDUCTOR_PORT: String(CONDUCTOR_PORT), CLAUDE_SESSION_ID: SID };
const log = (...a) => console.log('[sim]', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = { sessionId: SID, hookMs: {} };

function hook(mode, payload, extraEnv = {}) {
  const t0 = process.hrtime.bigint();
  const r = spawnSync('sh', [path.join(ROOT, 'scripts', 'hook.sh'), mode], { input: JSON.stringify(payload), env: { ...env, ...extraEnv }, cwd: extraEnv.CLAUDE_PROJECT_DIR || APP, encoding: 'utf8' });
  return { ms: Number(process.hrtime.bigint() - t0) / 1e6, out: r.stdout, err: r.stderr, code: r.status };
}
function cli(...args) { return spawnSync('sh', [path.join(ROOT, 'scripts', 'backstage'), 'skill', '--project', APP, '--session', SID, ...args], { env, cwd: APP, encoding: 'utf8' }).stdout.trim(); }
let uuid = 0;
function transcript(entry) { fs.appendFileSync(TP, JSON.stringify({ uuid: 'u' + (++uuid), sessionId: SID, cwd: APP, timestamp: new Date().toISOString(), ...entry }) + '\n'); }
function assistant(blocks) { transcript({ type: 'assistant', message: { role: 'assistant', model: 'sim', content: blocks } }); }

async function editStep({ id, said, thinking = '', tool, file, apply, input }) {
  const blocks = [{ type: 'thinking', thinking: process.env.SIM_REDACTED ? '' : thinking, signature: 'sig-' + id }];
  if (said) blocks.push({ type: 'text', text: said });
  blocks.push({ type: 'tool_use', id, name: tool, input });
  assistant(blocks);
  apply();
  const payload = { session_id: SID, transcript_path: TP, cwd: APP, permission_mode: 'default', hook_event_name: 'PostToolUse', tool_name: tool, tool_input: input, tool_response: { filePath: file, success: true }, tool_use_id: id, duration_ms: 12 };
  const h = hook('post', payload);
  results.hookMs[id] = +h.ms.toFixed(1);
  transcript({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
  log(`hook post ${id} ${h.ms.toFixed(0)} ms exit ${h.code}`);
  await sleep(2500);
}

// 0. dev server
log('starting next dev on', DEV_PORT);
const dev = spawn('npx', ['next', 'dev', '-p', String(DEV_PORT)], { cwd: APP, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let devOut = ''; dev.stdout.on('data', d => devOut += d); dev.stderr.on('data', d => devOut += d);
for (let i = 0; i < 120 && !/Ready|ready/.test(devOut); i++) await sleep(500);
await fetch(`http://localhost:${DEV_PORT}/`).catch(() => {});   // warm the first compile

// 1. not opted in: hook must exit at once and record nothing
cli('stop');
const before = hook('post', { session_id: SID, tool_name: 'Edit', tool_use_id: 'pre', cwd: APP });
results.notOptedInMs = +before.ms.toFixed(1);
log('not opted in, hook exit', before.code, before.ms.toFixed(1), 'ms');

// 2. /backstage
results.firstRun = cli(); log(results.firstRun);
results.secondRun = cli(); log(results.secondRun);
transcript({ type: 'user', message: { role: 'user', content: 'Make the landing page feel like a calm walking app: green palette, a friendlier headline.' } });

// 3. SessionStart (sync) prints the link as systemMessage
const ss = hook('session', { session_id: SID, transcript_path: TP, cwd: APP, hook_event_name: 'SessionStart', source: 'startup' });
results.sessionStart = { ms: +ss.ms.toFixed(1), out: ss.out };
log('SessionStart', ss.out);

const css = path.join(APP, 'app', 'globals.css'), page = path.join(APP, 'app', 'page.tsx');
const cssOld = fs.readFileSync(css, 'utf8'), pageOld = fs.readFileSync(page, 'utf8');
const H1_OLD = 'To get started, edit the{" "}';

// step A: Write globals.css with a palette
const cssNew = cssOld.replace('--background: #ffffff;\n  --foreground: #171717;', '--background: #f1f8f3;\n  --foreground: #12321f;\n  --accent: #2f9e5b;\n  --radius-card: 14px;').replace('font-family: Arial, Helvetica, sans-serif;', 'font-family: "Inter", system-ui, sans-serif;');
await editStep({ id: 'toolu_A1', said: "I'll set a calm green palette first: a pale mint background, deep green text and one accent.", tool: 'Write', file: css, input: { file_path: css, content: cssNew }, apply: () => fs.writeFileSync(css, cssNew) });

// step B: headline edit, narration only in thinking (non-empty thinking to test the label)
const pageB = pageOld.replace('bg-zinc-50 font-sans dark:bg-black', 'bg-[var(--background)] font-sans').replace('bg-white dark:bg-black', 'bg-[var(--background)]').replace(H1_OLD, 'Walk when the light says go. Edit the{" "}');
await editStep({ id: 'toolu_B1', thinking: 'Headline should be friendlier and on-brand for a walking app.', tool: 'Edit', file: page, input: { file_path: page, old_string: H1_OLD, new_string: 'Walk when the light says go. Edit the{" "}', replace_all: false }, apply: () => fs.writeFileSync(page, pageB) });

// step C: break it (syntax error) to see the Next.js error overlay
const pageC = pageB.replace('<main className', '<main {className');
await editStep({ id: 'toolu_C1', said: 'Wrapping the main element so I can add a card.', tool: 'Edit', file: page, input: { file_path: page, old_string: '<main className', new_string: '<main {className', replace_all: false }, apply: () => fs.writeFileSync(page, pageC) });

// step D: fix it, no narration at all
await editStep({ id: 'toolu_D1', tool: 'Edit', file: page, input: { file_path: page, old_string: '<main {className', new_string: '<main className', replace_all: false }, apply: () => fs.writeFileSync(page, pageB) });

// 4. pause: hook must not capture
results.pause = cli('pause');
const paused = hook('post', { session_id: SID, transcript_path: TP, tool_name: 'Edit', tool_use_id: 'toolu_P1', cwd: APP });
results.pausedHookMs = +paused.ms.toFixed(1);
results.resume = cli('resume');

// 5. a second, non-opted-in workspace in the same session store
const other = path.join(path.dirname(APP), 'not-opted-in');
fs.mkdirSync(other, { recursive: true });
const o = hook('post', { session_id: 'other', tool_name: 'Edit', tool_use_id: 'x', cwd: other }, { CLAUDE_PROJECT_DIR: other });
results.otherWorkspaceMs = +o.ms.toFixed(1);

await sleep(1500);
const d = JSON.parse(fs.readFileSync(path.join(process.env.HOME, '.local/share/backstage/daemon.json'), 'utf8'));
const s = await (await fetch(`http://127.0.0.1:${d.port}/api/s/${SID}`)).json();
results.steps = s.steps.map(x => ({ n: x.n, id: x.toolUseId, target: x.target, narration: x.narration.label, narrationText: x.narration.text.slice(0, 60), overlay: x.overlay, frameKB: x.frame && +(x.frame.bytes / 1024).toFixed(1), settleMs: x.settleMs, shotMs: x.frame?.shotMs, sampling: x.sampling && { sampled: x.sampling.sampled, inPageMs: x.sampling.inPageMs, roundTripMs: x.sampling.roundTripMs }, totalMs: x.totalMs }));
results.thinkingHidden = s.thinkingHidden;
results.capturedToolUseIds = s.steps.map(x => x.toolUseId);
results.viewer = `http://127.0.0.1:${d.port}/s/${SID}`;

// restore the app, stop the dev server
fs.writeFileSync(css, cssOld); fs.writeFileSync(page, pageOld);
try { process.kill(-dev.pid); } catch {}
fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'last-run.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
process.exit(0);
