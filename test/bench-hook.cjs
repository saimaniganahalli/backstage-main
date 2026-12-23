// Benchmark stand-in for the person: after N edits it sends the note, and it logs every edit that lands.
//   arm "naive"     hands the note straight to the agent (a bare channel, the "before")
//   arm "backstage" sends it to the real daemon, as the paired viewer would
const fs = require('fs'), path = require('path');
const dir = process.env.BENCH_DIR, cfg = JSON.parse(fs.readFileSync(path.join(dir, 'cfg.json')));
const p = JSON.parse(fs.readFileSync(0, 'utf8'));
const logf = path.join(dir, 'log.jsonl');
const log = o => fs.appendFileSync(logf, JSON.stringify({ t: Date.now(), ...o }) + '\n');
const isEdit = /^(Edit|Write|MultiEdit)$/.test(p.tool_name || '');
if (p.hook_event_name === 'PostToolUse' && isEdit) {
  // An edit repeats text around the change, so count only the green buttons it adds.
  const greens = t => (String(t ?? '').match(/<button[^>]*background[^:]*:\s*green/g) || []).length;
  const i = p.tool_input;
  log({ edit: true, sub: !!p.agent_id, addedGreen: Math.max(0, greens(i.new_string ?? i.content) - greens(i.old_string)) });
}
(async () => {
  const edits = fs.existsSync(logf) ? fs.readFileSync(logf, 'utf8').split('\n').filter(l => l.includes('"edit":true')).length : 0;
  if (!cfg.note || p.hook_event_name !== 'PostToolUse' || edits < cfg.afterEdits) return;
  try { fs.writeFileSync(path.join(dir, 'sent'), '', { flag: 'wx' }); } catch { return; }
  log({ sent: true });
  if (cfg.late) {
    // Arrives after the last tool result has been handled, while the agent writes its answer.
    // A bare tool-result hook has no way left to hand it over.
    if (cfg.arm === 'backstage') require('child_process').spawn(process.execPath, ['-e', `setTimeout(() => fetch('http://127.0.0.1:${cfg.port}/note', { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', 'x-backstage-key': '${cfg.key}' }, body: ${JSON.stringify(JSON.stringify({ sid: p.session_id, text: cfg.note, screen: 'Home' }))} }), 400)`], { detached: true, stdio: 'ignore' }).unref();
    return;
  }
  if (cfg.arm === 'naive') {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: 'Note from the user, sent while you work: ' + cfg.note } }));
  } else {
    const r = await fetch(`http://127.0.0.1:${cfg.port}/note`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', 'x-backstage-key': cfg.key }, body: JSON.stringify({ sid: p.session_id, text: cfg.note, screen: 'Home' }) });
    log({ status: r.status });
  }
})();
