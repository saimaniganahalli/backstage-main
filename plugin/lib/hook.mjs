// Runs only for opted-in workspaces (scripts/hook.sh checks first).
//   session  sync SessionStart: link as systemMessage
//   prompt   async UserPromptSubmit: timeline row
//   tool     async PostToolUse / PostToolUseFailure on any tool: timeline row
//   bashstart async PreToolUse on Bash: marks "Claude via command" for the file watcher
//   pre      sync PreToolUse on Edit|Write|MultiEdit: snapshot the file, take the before frame
//   post     sync PostToolUse on Edit|Write|MultiEdit: after frame, then hold until the user decides
//   steer    sync Pre/PostToolUse and Stop: deliver a waiting note (hook.sh skips Node when none waits)
//   brief    sync UserPromptSubmit and SubagentStart: how to recognise notes, and any waiting one
//   stop     async Stop: the agent is idle
//   wait     asyncRewake, when a chat starts or resumes, with each message and after each turn: stays in the
//            background and wakes the idle chat when a note is sent
//   interrupt  async Interrupt: you pressed Esc, so the chat is idle though its turn never finished
import { diag, daemonInfo, alive, viewerUrl, HEADER } from './common.mjs';
import { ensureDaemon } from './cli.mjs';
import { execFileSync } from 'node:child_process';

// A one-off run (claude -p without a streaming input) ends only when its background hooks do, and has
// nobody to wake it for. Waiting there would keep it from ever finishing.
function oneOffRun() {
  let pid = process.ppid;
  for (let i = 0; i < 4 && pid > 1; i++) {
    let line = '';
    try { line = execFileSync('ps', ['-o', 'ppid=,command=', '-p', String(pid)], { encoding: 'utf8', timeout: 3000 }); } catch { return false; }
    const [, parent, command = ''] = line.match(/^\s*(\d+)\s+(.*)$/s) || [];
    const args = command.split(/\s+/);
    if (/claude/.test(args[0] || '') || /claude(\.js)?$/.test(args[1] || '')) return (args.includes('-p') || args.includes('--print')) && !args.includes('--input-format');
    pid = Number(parent);
  }
  return false;
}

const mode = process.argv[2];
let raw = '';
for await (const c of process.stdin) raw += c;
let payload = {};
try { payload = JSON.parse(raw); } catch {}
const env = {
  CONDUCTOR_PORT: process.env.CONDUCTOR_PORT ?? null,
  // Which Conductor workspace and chat this is, so Backstage can link straight to it.
  CONDUCTOR_WORKSPACE_ID: process.env.CONDUCTOR_WORKSPACE_ID ?? null,
  CONDUCTOR_SESSION_ID: process.env.CONDUCTOR_SESSION_ID ?? null,
  CONDUCTOR_WORKSPACE_NAME: process.env.CONDUCTOR_WORKSPACE_NAME ?? null,
  CONDUCTOR_ROOT_PATH: process.env.CONDUCTOR_ROOT_PATH ?? null,
  CLAUDE_PROJECT_DIR: process.env.CLAUDE_PROJECT_DIR ?? null,
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function daemon() { let d = daemonInfo(); if (!d || !alive(d.pid)) d = await ensureDaemon(); return d; }
async function call(port, pathname, body, ms) {
  const r = await fetch(`http://127.0.0.1:${port}${pathname}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', [HEADER]: '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  });
  return r.json();
}
const msg = { mode, payload, env, receivedAt: Date.now() };

try {
  if (mode === 'session') {
    const d = await ensureDaemon();
    diag('hook_fired', { event: 'SessionStart', session_id: payload.session_id, source: payload.source, env });
    await call(d.port, '/event', msg, 3000).catch(() => {});
    const b = await call(d.port, '/steer', msg, 3000).catch(() => null);
    process.stdout.write(JSON.stringify({ systemMessage: `Backstage is capturing, watch at ${viewerUrl(d.port, payload.session_id)}`, ...(b?.out || {}) }));
  } else if (mode === 'steer' || mode === 'brief') {
    const d = await daemon();
    const r = await call(d.port, '/steer', msg, 8000);
    if (r.out) process.stdout.write(JSON.stringify(r.out));
  } else if (mode === 'wait' && !oneOffRun()) {
    // A message stands down whatever was waiting before it. The wait that starts with that message has to
    // outlast this, so it begins a moment later and counts from then.
    if (payload.hook_event_name === 'UserPromptSubmit') { await sleep(1500); msg.receivedAt = Date.now(); }
    const parent = process.ppid; // if Claude Code goes away, so does this
    while (process.ppid === parent) {
      let r;
      try { r = await call((await daemon()).port, '/wait', msg, 40000); }
      catch { await sleep(2000); continue; }
      // Exit code 2 is what wakes the chat; the note is what Claude reads.
      if (r.text) { process.stderr.write(r.text); process.exitCode = 2; break; }
      if (!r.again) break;
    }
  } else if (mode === 'prompt' || mode === 'tool' || mode === 'bashstart' || mode === 'stop' || mode === 'interrupt') {
    const d = await daemon();
    if (mode !== 'bashstart' && mode !== 'stop') diag('hook_fired', { event: payload.hook_event_name || mode, tool: payload.tool_name, tool_use_id: payload.tool_use_id, session_id: payload.session_id, payloadKeys: Object.keys(payload), env });
    await call(d.port, '/event', msg, 3000);
  } else if (mode === 'pre') {
    const d = await daemon();
    diag('hook_fired', { event: 'PreToolUse', tool: payload.tool_name, tool_use_id: payload.tool_use_id, session_id: payload.session_id, payloadKeys: Object.keys(payload), env });
    const r = await call(d.port, '/pre', msg, 25000).catch(e => diag('pre_failed', { error: String(e) }));
    // Never block the tool from here. The hold happens after the edit lands.
    if (r?.deny) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: r.deny } }));
    else if (r?.check) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: r.check } }));
  } else if (mode === 'post') {
    const d = await daemon();
    diag('hook_fired', { event: 'PostToolUse', tool: payload.tool_name, tool_use_id: payload.tool_use_id, session_id: payload.session_id, payloadKeys: Object.keys(payload), env });
    const r = await call(d.port, '/post', msg, 60000);
    if (r.hold) {
      const deadline = r.deadline + 30000;
      let st = r;
      while (Date.now() < deadline) {
        try { st = await call(d.port, `/hold/${encodeURIComponent(r.id)}/wait`, undefined, 30000); }
        catch { await sleep(1000); continue; }
        if (st.state !== 'held') break;
      }
      diag('hold_result', { tool_use_id: payload.tool_use_id, state: st.state, waitedMs: Date.now() - msg.receivedAt });
      if (st.state === 'approved') {
        process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: 'The user approved this edit in Backstage after checking the before and after.' + (st.note ? ` Note from the user: ${st.note}` : '') } }));
      } else if (st.state === 'conflict') {
        const why = st.why === 'timeout' ? `Nobody approved this edit in Backstage within ${st.timeoutMin} minutes, but` : 'This edit was rejected in Backstage, but';
        process.stdout.write(JSON.stringify({ decision: 'block', reason: `${why} the file changed while it was held, so it was not reverted. Read the file and ask before changing it.${st.note ? ` The user's note: ${st.note}` : ''}` }));
      } else if (st.state === 'rejected' || st.state === 'timeout') {
        const why = st.state === 'rejected' ? 'The user rejected this edit in Backstage after looking at the before and after.' : `Nobody approved this edit in Backstage within ${st.timeoutMin} minutes.`;
        const how = st.revert === 'deleted' ? 'The file did not exist before, so Backstage deleted it.' : 'Backstage restored the file to its exact contents from before the edit.';
        process.stdout.write(JSON.stringify({ decision: 'block', reason: `${why} ${how} The change is NOT in the file now.${st.note ? ` The user's note: ${st.note}` : ''} Do not reapply the same change. Read the file again before editing it, and ask the user if you are unsure what they want.` }));
      }
    }
  }
} catch (e) {
  diag('hook_error', { mode, error: String(e) });
}
process.exit(process.exitCode || 0);
