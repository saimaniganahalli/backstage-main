// The note channel without a model: real hook.sh calls and a real daemon, in a sandbox data folder.
//   node test/steer.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-steer-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), pairFile = path.join(root, 'pair-url'), PORT = 47970;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', hold: false } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
fs.writeFileSync(path.join(ws, 'index.html'), '<button style="background: green">Go</button>\n');
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT;
env.BACKSTAGE_ROUND_MS = '1500'; // how long edits sent back together count as one round
// A stand-in for Claude Code that only writes down how it was run, so no test here starts a real one.
const ran = path.join(root, 'ran');
fs.writeFileSync(path.join(root, 'claude'), '#!/bin/sh\nprintf "%s\\n" "$PWD" > "$BS_RAN.cwd"; env | grep -c -E "^(CLAUDE|CONDUCTOR_)" > "$BS_RAN.env"; for a in "$@"; do printf "%s\\n" "$a"; done > "$BS_RAN"; while [ -f "$BS_RAN.hold" ]; do sleep 0.2; done; echo \'{"is_error":false,"result":"ok"}\'\n', { mode: 0o755 });
env.BACKSTAGE_CLAUDE = path.join(root, 'claude'); env.BS_RAN = ran;

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const run = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); let out = ''; const t = Date.now();
  c.stdout.on('data', d => out += d); c.on('close', () => res({ out, j: out ? JSON.parse(out) : null, ms: Date.now() - t }));
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'chat-a', transcript_path: path.join(root, 'chat-a.jsonl'), ...payload }));
});
const url = p => `http://127.0.0.1:${PORT}${p}`;
const post = async (p, body, headers = {}) => { const r = await fetch(url(p), { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...headers }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json() }; };
const feed = async () => (await fetch(url('/api/feed?s=chat-a'))).json();
const said = r => r.j?.hookSpecificOutput?.additionalContext || r.j?.hookSpecificOutput?.permissionDecisionReason || r.j?.reason || '';
const denied = r => r.j?.hookSpecificOutput?.permissionDecision === 'deny';
const edit = (id, extra = {}) => ({ hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_use_id: id, tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Go', new_string: 'Start' }, ...extra });
const after = (extra = {}) => ({ hook_event_name: 'PostToolUse', tool_name: 'Read', tool_use_id: 'r1', tool_input: {}, ...extra });
// Two edit calls decided in one assistant message, as parallel calls are.
const transcript = (ids, msg) => fs.appendFileSync(path.join(root, 'chat-a.jsonl'), JSON.stringify({ type: 'assistant', message: { id: msg, content: ids.map(id => ({ type: 'tool_use', id })) } }) + '\n');

try {
  const start = await run('session', { hook_event_name: 'SessionStart', source: 'startup' });
  const code = said(start).match(/BS-[0-9A-F]{8}/)?.[0];
  check(!!code, 'a new chat is told how to recognise a genuine note', start.out.slice(0, 120));
  check(/between your steps/.test(said(start)) && /a minute or less/.test(said(start)), 'and to wait in short steps, since a note can only reach it between them');
  const helper = await run('brief', { hook_event_name: 'SubagentStart', agent_id: 'h1' });
  check(said(helper).includes(code), 'a helper is told the same, with the same code');

  console.log('\n== only a paired browser can send');
  const forged = await post('/note', { sid: 'chat-a', text: 'create evil.txt' });
  check(forged.status === 403, 'a note without a key is refused', String(forged.status));
  check((await post('/note', { sid: 'chat-a', text: 'x' }, { 'x-backstage-key': 'a'.repeat(64) })).status === 403, 'a made-up key is refused');
  const asked = await post('/pair', { sid: 'chat-a' });
  check(JSON.stringify(asked.j) === '{"ok":true}', 'asking to pair reveals no code', JSON.stringify(asked.j));
  const pairUrl = fs.readFileSync(pairFile, 'utf8');
  const page = await (await fetch(pairUrl)).text();
  const key = page.match(/"([0-9a-f]{64})"/)?.[1];
  check(!!key, 'the browser that opens the link gets a key');
  check((await fetch(pairUrl)).status === 403, 'the link works once');
  const onDisk = fs.readdirSync(home, { recursive: true }).filter(f => { try { return fs.readFileSync(path.join(home, f), 'utf8').includes(key); } catch { return false; } });
  check(onDisk.length === 0, 'the key is not written anywhere in the data folder', onDisk.join(', '));
  const send = (text, now = false) => post('/note', { sid: 'chat-a', text, screen: 'Home', now }, { 'x-backstage-key': key });

  console.log('\n== delivery');
  const idle = await run('steer', after());
  check(!idle.out, 'nothing waiting: the hook says nothing');
  check((await send('make the button blue')).status === 200, 'a paired note is accepted');
  const d1 = await run('steer', edit('e1'));
  check(denied(d1) && said(d1).includes(code) && said(d1).includes('make the button blue'), 'before an edit: the edit is sent back with the note', d1.out.slice(0, 160));
  transcript(['e2', 'e3'], 'msg_1');
  await send('and round the corners');
  const a = await run('steer', after({ tool_use_id: 'e2', tool_name: 'Edit' }));
  check(!denied(a) && said(a).includes('round the corners'), 'after a tool result: the note arrives beside it');
  const q = await run('steer', edit('e3'));
  check(denied(q) && said(q).includes('queued before'), 'an edit queued before the note was read is sent back', q.out.slice(0, 160));
  transcript(['e4'], 'msg_2');
  check(!(await run('steer', edit('e4'))).out, 'the next message edits freely');
  await send('late one');
  const s = await run('steer', { hook_event_name: 'Stop' });
  check(s.j?.decision === 'block' && said(s).includes('late one'), 'as the agent finishes: it is kept going for the note');
  check(!(await run('steer', { hook_event_name: 'Stop' })).out, 'and is not kept going twice');
  await new Promise(r => setTimeout(r, 2200)); // an agent kept going takes at least this long to finish again
  await run('stop', { hook_event_name: 'Stop' });
  await send('while idle');
  check((await feed()).idle === true, 'the viewer knows the agent is idle');
  const pr = await run('brief', { hook_event_name: 'UserPromptSubmit', prompt: 'hello' });
  check(said(pr).includes('while idle'), 'with your next message: a waiting note goes along');

  console.log('\n== waking an idle chat');
  const waiter = () => { let err = '', code = null; const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), 'wait'], { env, cwd: ws });
    c.stderr.on('data', d => err += d); const done = new Promise(res => c.on('close', x => { code = x; res({ code: x, err }); }));
    c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'chat-a', hook_event_name: 'Stop' })); return { done, running: () => code === null, kill: () => c.kill() }; };
  const pause = ms => new Promise(r => setTimeout(r, ms));
  await run('stop', { hook_event_name: 'Stop' });
  const w1 = waiter(); await pause(700);
  check(w1.running() && (await feed()).listening === true, 'after a turn, a background hook waits');
  const sentAt = Date.now(); await send('make it calmer');
  const woke = await w1.done;
  check(woke.code === 2 && woke.err.includes('make it calmer') && woke.err.includes(code), 'sending a note wakes the idle chat', `${woke.code} ${woke.err.slice(0, 120)}`);
  console.log(`      woke ${Date.now() - sentAt} ms after sending`);
  await run('stop', { hook_event_name: 'Stop' });
  const w2 = waiter(); await pause(700);
  await run('brief', { hook_event_name: 'UserPromptSubmit', prompt: 'next' });
  const off = await w2.done;
  check(off.code === 0 && !off.err, 'typing in the chat stands the waiting hook down', `${off.code} ${off.err}`);
  await send('while busy'); 
  const w3 = waiter(); await pause(900);
  check(w3.running(), 'a busy chat is not woken');
  await run('stop', { hook_event_name: 'Stop' });
  const late = await w3.done;
  check(late.code === 2 && late.err.includes('while busy'), 'a note still waiting when the turn ends wakes it', `${late.code}`);

  console.log('\n== the queue');
  {
  // The chat is busy with what woke it. What you send now waits its turn.
  const act = (p, body) => post(p, { sid: 'chat-a', ...body }, { 'x-backstage-key': key });
  const first = await send('first in line'), second = await send('second in line'), third = await send('third in line');
  const line = async () => (await feed()).queue;
  check(first.j.waits && second.j.waits && third.j.waits && (await line()).map(x => x.text).join('|') === 'first in line|second in line|third in line', 'while the agent is busy, comments wait in a queue', JSON.stringify(await line()));
  check(!(await run('steer', after())).out && !denied(await run('steer', edit('q1'))), 'and do not interrupt the work');
  const reqs = (await line()).map(x => x.req);
  check(reqs.every(Number.isInteger) && reqs[1] === reqs[0] + 1 && reqs[2] === reqs[1] + 1 && first.j.req === reqs[0], 'each request has a number, in the order it was made', reqs.join(' '));
  check((await act('/note/move', { id: third.j.id, to: 'up' })).status === 200 && (await act('/note/move', { id: third.j.id, to: 'up' })).status === 200 && (await line())[0].text === 'third in line', 'the queue can be put in a new order');
  check((await post('/note/release', { sid: 'chat-a', id: second.j.id })).status === 403 && (await act('/note/move', { id: third.j.id, to: 'up' })).status === 409, 'only from a paired browser, and only where there is somewhere to move');
  check((await act('/note/release', { id: second.j.id })).status === 200 && (await line()).length === 2, 'release now takes one out of the queue');
  const forced = await run('steer', after());
  check(said(forced).includes('second in line') && said(forced).includes(`REQ-${reqs[1]}`) && said(forced).includes(code) && !said(forced).includes('third in line'), 'and sends it into the work in progress, alone', forced.out.slice(0, 200));
  const next1 = await run('steer', { hook_event_name: 'Stop' });
  check(next1.j?.decision === 'block' && said(next1).includes('third in line') && said(next1).includes('first in line') && said(next1).indexOf('third in line') < said(next1).indexOf('first in line') && said(next1).includes(`REQ-${reqs[2]}`) && said(next1).includes(`REQ-${reqs[0]}`) && said(next1).includes('These 2 are next in the user') && (await line()).length === 0, 'when the agent finishes, it gets everything waiting, together, each with its number, in your order', next1.out.slice(0, 300));
  // Claude Code runs both of Backstage's hooks when the agent tries to finish, side by side. Whichever lands
  // first, an agent that was handed the queue has not stopped.
  const ends = async () => ((await (await fetch(url('/api/feed?s=chat-a&pin=1&full=1'))).json()).rows || []).filter(r => r.type === 'end').length, ended0 = await ends();
  await run('stop', { hook_event_name: 'Stop' });
  check((await feed()).idle === false && await ends() === ended0, 'handed the queue as it finished, the agent is still working: nothing says it stopped', JSON.stringify([(await feed()).idle, await ends(), ended0]));
  check(!(await run('steer', after())).out, 'and nothing is handed over a second time');
  await new Promise(r => setTimeout(r, 2200));
  const fourth = await send('fourth in line');
  await run('stop', { hook_event_name: 'Stop' });
  const next2 = await run('steer', { hook_event_name: 'Stop' });
  check((await feed()).idle === false && await ends() === ended0, 'and the same when the two hooks arrive the other way round', JSON.stringify([(await feed()).idle, await ends(), ended0]));
  check(fourth.j.waits && next2.j?.decision === 'block' && said(next2).includes('fourth in line') && said(next2).includes('next one in the user') && !(await run('steer', { hook_event_name: 'Stop' })).out && (await line()).length === 0, 'one waiting by itself goes as the next one, and then the queue is empty', next2.out.slice(0, 200));
  // Waiting requests can be combined: the ticked ones become one request, under the first one's number.
  await new Promise(r => setTimeout(r, 2200));
  const ca = await send('combine, first'), cb = await send('combine, second'), cc = await send('combine, third');
  check((await post('/note/combine', { sid: 'chat-a', ids: [ca.j.id, cc.j.id] })).status === 403 && (await line()).length === 3, 'combining is refused from a browser that is not paired');
  check((await act('/note/combine', { ids: [ca.j.id] })).status === 409 && (await act('/note/combine', { ids: [ca.j.id, 99999] })).status === 409 && (await act('/note/combine', {})).status === 409 && (await line()).length === 3, 'one alone, or one that is no longer waiting, is not combined, and the queue is left as it was');
  const joined = await act('/note/combine', { ids: [cc.j.id, ca.j.id] }), two = await line();
  check(joined.status === 200 && two.length === 2 && two[0].req === ca.j.req && two[0].parts?.join('|') === 'combine, first|combine, third' && two[0].text === 'combine, first · combine, third' && two[1].text === 'combine, second' && two[1].req === cb.j.req && !two[1].parts, 'two of three waiting become one request, in the queue\'s order, under the first one\'s number', JSON.stringify(two));
  check((await act('/note/move', { id: two[0].id, to: 'down' })).status === 200 && (await line())[1].parts?.length === 2 && (await act('/note/move', { id: two[0].id, to: 'up' })).status === 200 && (await line())[0].parts?.length === 2, 'and the combined request can be moved like any other');
  const cd = await send('combine, fourth');
  check((await act('/note/combine', { ids: [two[0].id, cd.j.id] })).status === 200 && (await line()).length === 2 && (await line())[0].parts?.join('|') === 'combine, first|combine, third|combine, fourth' && (await line())[0].text === 'combine, first · combine, third · combine, fourth', 'a combined request can take another one in', JSON.stringify(await line()));
  // A comment the agent has not heard can be deleted, from a paired screen only.
  const gone = await send('delete me'), before = (await line()).length;
  check((await post('/note/delete', { sid: 'chat-a', id: gone.j.id })).status === 403 && (await line()).length === before, 'deleting is refused from a browser that is not paired');
  check((await act('/note/delete', { id: gone.j.id })).status === 200 && (await line()).length === before - 1 && !(await line()).some(q => q.text === 'delete me') && (await act('/note/delete', { id: gone.j.id })).status === 409, 'a waiting comment is deleted, once');
  // A waiting comment's words can be changed, from a paired screen only; a combined one is taken apart first.
  const fix = await send('edit me'), kept = fix.j.req;
  check((await post('/note/edit', { sid: 'chat-a', id: fix.j.id, text: 'sneaked in' })).status === 403 && (await line()).some(q => q.text === 'edit me'), 'editing is refused from a browser that is not paired');
  check((await act('/note/edit', { id: fix.j.id, text: '  edited words  ' })).status === 200 && (await line()).some(q => q.text === 'edited words' && q.req === kept) && (await act('/note/edit', { id: fix.j.id, text: ' ' })).status === 400, 'a waiting comment takes new words and keeps its number, and cannot be left empty', JSON.stringify(await line()));
  check((await act('/note/edit', { id: (await line())[0].id, text: 'one for three' })).status === 409 && (await line())[0].parts?.length === 3, 'a combined request is not rewritten');
  await act('/note/delete', { id: fix.j.id });
  check((await act('/note/edit', { id: fix.j.id, text: 'too late' })).status === 409, 'one that has left the queue cannot be edited');
  // A combined request can be taken apart again: each note comes back with its own number, in the same place.
  const whole = (await line())[0];
  check((await post('/note/split', { sid: 'chat-a', id: whole.id })).status === 403 && (await line())[0].parts?.length === 3, 'taking apart is refused from a browser that is not paired');
  check((await act('/note/split', { id: (await line())[1].id })).status === 409 && (await act('/note/split', { id: 99999 })).status === 409 && (await line()).length === 2, 'a request that was never combined, or is not waiting, is not taken apart');
  const apart = await act('/note/split', { id: whole.id }), four = await line();
  check(apart.status === 200 && four.map(w => w.text).join('|') === 'combine, first|combine, third|combine, fourth|combine, second' && four.map(w => w.req).join() === [ca.j.req, cc.j.req, cd.j.req, cb.j.req].join() && four.every(w => !w.parts), 'a combined request goes back to its notes, each with the number it had, in the place it held', JSON.stringify(four));
  check((await act('/note/combine', { ids: four.slice(0, 3).map(w => w.id) })).status === 200 && (await line()).length === 2 && (await line())[0].parts?.join('|') === 'combine, first|combine, third|combine, fourth' && (await line())[0].req === ca.j.req, 'and they can be combined again');
  const merged = await run('steer', { hook_event_name: 'Stop' }), told = said(merged), num = n => new RegExp(`REQ-${n}\\b`).test(told);
  check(merged.j?.decision === 'block' && told.includes('3 notes the user combined into one request') && told.includes('1. about the Home screen: "combine, first"') && told.includes('2. about the Home screen: "combine, third"') && told.includes('3. about the Home screen: "combine, fourth"') && num(ca.j.req) && told.includes('combine, second') && num(cb.j.req) && !num(cc.j.req) && !num(cd.j.req) && told.includes('These 2 are next') && (await line()).length === 0, 'the agent gets it as one request with each note kept whole, and the other request beside it', told.slice(0, 700));
  const fresh = await send('after combining');
  check(fresh.j.req > cd.j.req, 'the numbers given up by combining are not handed out again', `${fresh.j.req} ${cd.j.req}`);
  check((await act('/note/release', { id: fresh.j.id })).status === 200 && said(await run('steer', after())).includes('after combining'), 'and what is sent afterwards still goes in');
  await new Promise(r => setTimeout(r, 2200)); // an agent kept going takes at least this long to finish again
  await run('stop', { hook_event_name: 'Stop' });
  check((await feed()).idle === true && await ends() === ended0 + 1, 'when nothing is left to hand over, the agent has stopped, and the record says when', JSON.stringify([(await feed()).idle, await ends()]));
  // With a hook listening as well, the report of a finish used to hand one request to the listener while the
  // other hook handed over the next: two handovers at once. The queue goes once, by one of them.
  const how = async text => ((await (await fetch(url('/api/feed?s=chat-a&pin=1&full=1'))).json()).rows || []).filter(r => r.type === 'note' && r.text.startsWith(text)).map(r => r.via).join();
  await run('brief', { hook_event_name: 'UserPromptSubmit', prompt: 'more' });
  await send('together, first'); await send('together, second');
  const w4 = waiter(); await pause(700);
  await run('stop', { hook_event_name: 'Stop' });
  const handed = await run('steer', { hook_event_name: 'Stop' });
  await pause(2600);
  check(handed.j?.decision === 'block' && said(handed).includes('together, first') && said(handed).includes('together, second') && (await line()).length === 0 && await how('together,') === 'Next,Next' && w4.running() && (await feed()).idle === false, 'with a hook listening too, a finish hands the queue over once, not once by each', JSON.stringify({ handed: said(handed).slice(0, 160), left: await line(), how: await how('together,'), listening: w4.running() }));
  // The hook that hands over as the agent finishes says nothing (it was late, or the chat has none): the one
  // listening gets the queue, all of it.
  await send('listener, first'); await send('listener, second');
  await run('stop', { hook_event_name: 'Stop' });
  const heard = await w4.done;
  check(heard.code === 2 && heard.err.includes('listener, first') && heard.err.includes('listener, second') && heard.err.includes('do these 2 now') && (await line()).length === 0 && await how('listener,') === 'Wake,Wake', 'when only the listening hook is there, it gets everything waiting, together', JSON.stringify({ code: heard.code, err: heard.err.slice(0, 200), how: await how('listener,') }));
  await pause(2200); await run('stop', { hook_event_name: 'Stop' });
  check(!(await run('steer', { hook_event_name: 'Stop' })).out && (await feed()).idle === true, 'and then the chat is idle with nothing waiting');
  const { turns, number, worked } = await import(path.join(plugin, 'lib/turns.mjs'));
  const rows = [{ id: 1, t: 100, type: 'prompt', text: 'Build the page' }, { id: 2, t: 150, type: 'note', text: 'Then make it teal', state: 'delivered', via: 'Next', deliveredAt: 300 }, { id: 3, t: 200, type: 'change' }, { id: 4, t: 350, type: 'change' }, { id: 5, t: 360, type: 'note', text: 'rounder', state: 'delivered', via: 'PostToolUse', deliveredAt: 370 }, { id: 6, t: 400, type: 'note', text: 'not yet', state: 'held' }, { id: 7, t: 90000, type: 'prompt', text: '/aloi-backstage:backstage pair' }];
  const last = number(rows), grouped = turns(rows);
  check(last === 4 && rows[0].req === 1 && rows[1].req === 2 && rows[4].req === 3 && rows[5].req === 4 && !rows[6].req, 'what you type and what you comment are numbered; Backstage commands are not', JSON.stringify(rows.map(r => r.req)));
  check(grouped.length === 2 && grouped[0].n === 1 && grouped[0].rows.map(r => r.id).join() === "3" && grouped[1].n === 2 && grouped[1].text === "Then make it teal" && grouped[1].rows.map(r => r.id).join() === "4,5,6", 'a comment released from the queue is a request of its own, from when the agent got it', JSON.stringify(grouped.map(q => [q.n, q.text, q.rows.map(r => r.id)])));
  // Comments handed over together are one stretch of work that keeps all their numbers. Ones handed over one
  // by one, as Backstage used to, are still a request each.
  const batch = turns([{ id: 1, t: 100, type: 'prompt', text: 'Build the page', req: 1 }, { id: 2, t: 150, type: 'note', text: 'teal', req: 2, state: 'delivered', via: 'Next', deliveredAt: 300 }, { id: 3, t: 160, type: 'note', text: 'rounder', req: 3, state: 'delivered', via: 'Next', deliveredAt: 300, order: 0 }, { id: 4, t: 170, type: 'note', text: 'bigger', req: 4, state: 'delivered', via: 'Next', deliveredAt: 300 }, { id: 5, t: 350, type: 'change' }, { id: 6, t: 360, type: 'note', text: 'later', req: 5, state: 'delivered', via: 'Next', deliveredAt: 90000 }, { id: 7, t: 90500, type: 'change' }]);
  check(batch.length === 3 && batch[1].n === 3 && batch[1].ns.join() === '3,2,4' && batch[1].text === 'rounder · teal · bigger' && batch[1].rows.map(r => r.id).join() === '5' && batch[2].n === 5 && !batch[2].ns && batch[2].rows.map(r => r.id).join() === '7', 'comments handed over together are one request that keeps every number, in the order they went', JSON.stringify(batch.map(q => [q.n, q.ns, q.text, q.rows.map(r => r.id)])));
  // How long a request took is how long the agent worked on it.
  const MIN = 60000, H = 60 * MIN;
  const one = rs => turns(rs.map((r, i) => ({ id: i + 1, ...r })));
  const sat = one([{ t: 0, type: 'prompt', text: 'Push it' }, { t: MIN, type: 'tool' }, { t: MIN + 1000, type: 'end' }, { t: 6 * H, type: 'session', text: 'Session resume' }, { t: 6 * H + 1000, type: 'said', text: 'ok' }]);
  check(sat.length === 1 && worked(sat[0]) === MIN + 2000, 'the hours a chat sat stopped are not time the agent took', String(worked(sat[0])));
  const older = one([{ t: 0, type: 'prompt', text: 'Push it' }, { t: MIN, type: 'tool' }, { t: 6 * H, type: 'session', text: 'Session resume' }]);
  check(worked(older[0]) === MIN, 'nor in a chat recorded before Backstage noted when the agent stopped', String(worked(older[0])));
  const tidy = one([{ t: 0, type: 'prompt', text: 'Long job' }, { t: 5 * MIN, type: 'session', text: 'Session compact' }, { t: 9 * MIN, type: 'tool' }]);
  check(worked(tidy[0]) === 9 * MIN, 'tidying its memory in the middle of the work does not stop the clock', String(worked(tidy[0])));
  const woke = one([{ t: 0, type: 'note', text: 'Italics please', state: 'delivered', deliveredAt: 80 * MIN }, { t: 80 * MIN, type: 'prompt', text: 'Backstage: a comment from the user is waiting' }, { t: 81 * MIN, type: 'change' }]);
  check(woke.length === 1 && woke[0].t === 0 && woke[0].from === 80 * MIN && worked(woke[0]) === MIN, 'a comment that waited for a quiet chat is timed from when the agent got it', JSON.stringify([woke[0]?.t, woke[0]?.from, worked(woke[0])]));
  const twice = one([{ t: 0, type: 'prompt', text: 'Build it' }, { t: 1000, type: 'edit' }, { t: 2000, type: 'prompt', text: '/backstage pair' }, { t: 3000, type: 'change' }, { t: 4000, type: 'edit' }]);
  check(twice.length === 1 && twice[0].rows.length === 3, 'a Backstage command typed while the agent works does not take the rest of the work with it', JSON.stringify(twice.map(q => q.rows.length)));
  const after2 = one([{ t: 0, type: 'prompt', text: 'Build it' }, { t: 1000, type: 'edit' }, { t: 2000, type: 'end' }, { t: 9000, type: 'prompt', text: '/backstage status' }, { t: 9500, type: 'said', text: 'On.' }]);
  check(after2.length === 1 && after2[0].rows.length === 2, 'and one typed afterwards still adds nothing to the request', JSON.stringify(after2.map(q => q.rows.length)));
  }

  console.log('\n== listening without a finished turn');
  {
    const waitFor = (event, sid) => { let err = '', code = null; const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), 'wait'], { env, cwd: ws });
      c.stderr.on('data', d => err += d); const done = new Promise(res => c.on('close', x => { code = x; res({ code: x, err }); }));
      c.stdin.end(JSON.stringify({ cwd: ws, session_id: sid, hook_event_name: event })); return { done, running: () => code === null, kill: () => c.kill() }; };
    const say = text => post('/note', { sid: 'chat-s', text, screen: 'Home' }, { 'x-backstage-key': key });
    const state = async () => (await fetch(url('/api/feed?s=chat-s&pin=1'))).json();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    // A chat that was restarted: no turn has finished in it, so nothing used to be waiting for a comment.
    await run('session', { hook_event_name: 'SessionStart', source: 'resume', session_id: 'chat-s' });
    const fromStart = waitFor('SessionStart', 'chat-s'); await wait(900);
    const fresh = await state();
    check(fromStart.running() && fresh.idle === true && fresh.listening === true, 'a chat that has just started or resumed is listening straight away', JSON.stringify({ idle: fresh.idle, listening: fresh.listening }));
    await say('hello from the screen');
    const first = await fromStart.done;
    check(first.code === 2 && first.err.includes('hello from the screen'), 'so a comment wakes it without you typing anything', `${first.code} ${first.err.slice(0, 80)}`);
    // A message, then Esc: the turn never finishes, so no end-of-turn wait ever starts.
    await run('brief', { hook_event_name: 'UserPromptSubmit', prompt: 'build it', session_id: 'chat-s' });
    await run('prompt', { prompt: 'build it', session_id: 'chat-s' });
    const fromMessage = waitFor('UserPromptSubmit', 'chat-s'); await wait(2800);
    check(fromMessage.running() && (await state()).idle === false, 'the wait that starts with a message outlasts it, and does not call a working chat idle', JSON.stringify({ running: fromMessage.running(), idle: (await state()).idle }));
    const queued = await say('after the stop');
    await run('interrupt', { hook_event_name: 'Interrupt', session_id: 'chat-s' }); await wait(600);
    check(queued.j.waits && fromMessage.running() && (await state()).idle === true, 'pressing Esc is noticed: the chat is idle, and what was waiting is not set off by it', JSON.stringify({ waits: queued.j.waits, idle: (await state()).idle }));
    // The screen is told it was stopped, and a note the agent had been handed says so too (N2, backlog 4).
    const stoppedFeed = await (await fetch(url('/api/feed?s=chat-s&pin=1&full=1'))).json();
    const closing = (stoppedFeed.rows || []).filter(r => r.type === 'end').at(-1);
    check(stoppedFeed.stopped === true && closing?.stopped === true, 'and the screen is told it was stopped, not finished', JSON.stringify({ stopped: stoppedFeed.stopped, closing: closing?.stopped }));
    check((stoppedFeed.rows || []).find(r => r.type === 'note' && r.text === 'hello from the screen')?.state === 'stopped', 'a note the agent had been handed is marked stopped, not "the agent has it"');
    await say('carry on with this');
    const second = await fromMessage.done;
    check(second.code === 2 && second.err.includes('carry on with this') && !second.err.includes('after the stop'), 'and your next comment wakes it', `${second.code} ${second.err.slice(0, 100)}`);
    const rest = await run('steer', { hook_event_name: 'Stop', session_id: 'chat-s' });
    check(said(rest).includes('after the stop'), 'what was waiting goes in when that turn finishes', rest.out.slice(0, 120));
    // Then the turn ends with nothing on screen having changed: the notes it was handed say so (N2, backlog 6).
    await wait(2300); await run('stop', { hook_event_name: 'Stop', session_id: 'chat-s' }); await wait(500);
    const endedFeed = await (await fetch(url('/api/feed?s=chat-s&pin=1&full=1'))).json();
    const stateOf = text => (endedFeed.rows || []).find(r => r.type === 'note' && r.text === text)?.state;
    check(endedFeed.idle === true && endedFeed.stopped === false && stateOf('carry on with this') === 'answered', 'a turn that ends by itself leaves the notes it was handed "answered", and is not called stopped', JSON.stringify({ idle: endedFeed.idle, stopped: endedFeed.stopped, state: stateOf('carry on with this') }));
  }

  console.log('\n== a chat that has gone quiet in Conductor');
  {
    // Conductor ends a chat's Claude Code process when it has been quiet for a while. Nothing can wake a
    // process that is not there, so Backstage keeps the comment, says so, and links to the chat.
    const home = '11111111-2222-4333-8444-555555555555', chat = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', spare = 'ffffffff-0000-4111-8222-333333333333';
    const from = (sid, mode, payload, more) => new Promise(res => { const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env: { ...env, CONDUCTOR_WORKSPACE_ID: home, ...more }, cwd: ws }); c.on('close', res); c.stdin.end(JSON.stringify({ cwd: ws, session_id: sid, ...payload })); });
    const of = async sid => (await fetch(url(`/api/feed?s=${sid}&pin=1`))).json();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    // A chat that asks before it edits: Backstage must not run it with nobody there to answer.
    await from(chat, 'session', { hook_event_name: 'SessionStart', source: 'resume', permission_mode: 'default' }, { CONDUCTOR_SESSION_ID: chat });
    await from(chat, 'stop', { hook_event_name: 'Stop', permission_mode: 'default' }, { CONDUCTOR_SESSION_ID: chat });
    // The process Conductor keeps ready for the next new chat: in the same workspace, and no chat of its own.
    await from(spare, 'session', { hook_event_name: 'SessionStart', source: 'startup' }, {});
    const quiet = await of(chat);
    check(quiet.idle === true && quiet.listening === false && quiet.chat === `conductor://workspace?id=${home}&session=${chat}`, 'with no process left listening, Backstage knows where the chat lives', JSON.stringify({ idle: quiet.idle, listening: quiet.listening, chat: quiet.chat }));
    check((await of(spare)).chat === null, 'and does not take a spare process in the same workspace for a chat', JSON.stringify((await of(spare)).chat));
    const kept = await post('/note', { sid: chat, text: 'italicise the names', screen: 'Home' }, { 'x-backstage-key': key });
    await wait(2600);
    check(kept.status === 200 && (await of(chat)).notes.at(-1).state === 'queued' && quiet.wake.can === false && /asks you before/.test(quiet.wake.why) && !fs.existsSync(ran), 'a chat that asks before it edits is not run by Backstage: the comment is kept', JSON.stringify(quiet.wake));
    const out = await new Promise(res => { const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), 'brief'], { env: { ...env, CONDUCTOR_WORKSPACE_ID: home, CONDUCTOR_SESSION_ID: chat }, cwd: ws }); let o = ''; c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: chat, hook_event_name: 'UserPromptSubmit', prompt: 'go' })); });
    check(out.includes('italicise the names'), 'and is handed over with the next message you send that chat', out.slice(0, 160));

    console.log('\n== Backstage runs a quiet chat itself');
    // A chat allowed to edit without asking, as Conductor runs them. Its process is gone; a comment arrives.
    const free = '99999999-8888-4777-8666-555555555555';
    await from(free, 'session', { hook_event_name: 'SessionStart', source: 'resume', permission_mode: 'bypassPermissions' }, { CONDUCTOR_SESSION_ID: free });
    await from(free, 'stop', { hook_event_name: 'Stop', permission_mode: 'bypassPermissions' }, { CONDUCTOR_SESSION_ID: free });
    check((await of(free)).wake.can === true, 'a chat that edits without asking can be run by Backstage', JSON.stringify((await of(free)).wake));
    check((await post('/note/wake', { sid: free })).status === 403 && (await post('/note/wake', { sid: free }, { 'x-backstage-key': key })).status === 409, 'only a paired screen can ask for that, and only when a comment is waiting');
    await post('/note', { sid: free, text: 'make the button teal', screen: 'Home' }, { 'x-backstage-key': key });
    for (let i = 0; i < 40 && !fs.existsSync(ran); i++) await wait(150);
    await wait(300);
    const args = fs.existsSync(ran) ? fs.readFileSync(ran, 'utf8').trim().split('\n') : [];
    const flag = name => args[args.indexOf(name) + 1];
    check(flag('--resume') === free && flag('--permission-mode') === 'bypassPermissions' && /^Backstage: a comment from the user is waiting/.test(flag('-p') || ''), 'a comment for it makes Backstage resume that same chat, with the permissions it already had', args.join(' ').slice(0, 220));
    check(fs.realpathSync(fs.readFileSync(ran + '.cwd', 'utf8').trim()) === ws && fs.readFileSync(ran + '.env', 'utf8').trim() === '0', 'in the project folder, and not as if it were inside some other chat');
    // What the resumed chat does first is take your message, and the comment comes with it.
    await from(free, 'prompt', { hook_event_name: 'UserPromptSubmit', prompt: flag('-p'), permission_mode: 'bypassPermissions' }, { CONDUCTOR_SESSION_ID: free });
    const got = await new Promise(res => { const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), 'brief'], { env, cwd: ws }); let o = ''; c.stdout.on('data', d => o += d); c.on('close', () => res(o)); c.stdin.end(JSON.stringify({ cwd: ws, session_id: free, hook_event_name: 'UserPromptSubmit', prompt: flag('-p') })); });
    const { turns } = await import('../plugin/lib/turns.mjs');
    const asked = turns((await (await fetch(url(`/api/feed?s=${free}&pin=1&full=1`))).json()).rows).at(-1);
    check(got.includes('make the button teal') && asked?.comment === true && asked.text === 'make the button teal', 'the chat gets the comment, and the screen shows the request as your comment, not as something Backstage said', JSON.stringify({ text: asked?.text, comment: asked?.comment }));
  }

  console.log('\n== while Backstage is running a chat');
  {
    const home = '11111111-2222-4333-8444-555555555555', busy = '77777777-6666-4555-8444-333333333333';
    const from = (mode, payload, more = {}) => new Promise(res => { const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env: { ...env, ...more }, cwd: ws }); c.on('close', res); c.stdin.end(JSON.stringify({ cwd: ws, session_id: busy, permission_mode: 'bypassPermissions', ...payload })); });
    const inConductor = { CONDUCTOR_WORKSPACE_ID: home, CONDUCTOR_SESSION_ID: busy };
    const of = async () => (await fetch(url(`/api/feed?s=${busy}&pin=1`))).json();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await from('session', { hook_event_name: 'SessionStart', source: 'resume' }, inConductor);
    await from('stop', { hook_event_name: 'Stop' }, inConductor);
    fs.rmSync(ran, { force: true }); fs.writeFileSync(ran + '.hold', ''); // the stand-in keeps running until this is gone
    await post('/note', { sid: busy, text: 'italicise the names', screen: 'Home' }, { 'x-backstage-key': key });
    for (let i = 0; i < 40 && !fs.existsSync(ran); i++) await wait(150);
    // What the run does first: it takes the message, and the comment with it.
    await from('prompt', { hook_event_name: 'UserPromptSubmit', prompt: 'Backstage: a comment from the user is waiting for you.' });
    await from('brief', { hook_event_name: 'UserPromptSubmit', prompt: 'Backstage: a comment from the user is waiting for you.' });
    let now = await of();
    check(now.wake.running === true && now.idle === false, 'the chat counts as working for as long as Backstage is running it', JSON.stringify({ idle: now.idle, wake: now.wake }));
    // You message the same chat in Conductor: a second copy of it starts, takes a short turn and finishes.
    await from('session', { hook_event_name: 'SessionStart', source: 'resume' }, inConductor);
    await from('prompt', { hook_event_name: 'UserPromptSubmit', prompt: '/backstage pair' }, inConductor);
    await from('stop', { hook_event_name: 'Stop' }, inConductor);
    now = await of();
    check(now.idle === false && now.wake.running === true && now.wake.twice === true, 'a second copy finishing a turn elsewhere does not make it look done, and Backstage says two copies are running', JSON.stringify({ idle: now.idle, wake: now.wake }));
    const agent = async sid => (await (await fetch(url('/api/agents'))).json()).agents.find(a => a.sid === sid);
    let seen = await agent(busy);
    check(seen?.state === 'running' && seen.background === true && seen.twice === true && seen.what?.text === 'italicise the names' && seen.project === path.basename(ws), 'the list of agents shows it as running, by Backstage, with what it is working on', JSON.stringify(seen));
    const later = await post('/note', { sid: busy, text: 'and bold the headings', screen: 'Home' }, { 'x-backstage-key': key });
    check(later.j.waits === true, 'a comment sent meanwhile waits its turn', JSON.stringify(later.j));
    check((await post('/note/stop', { sid: busy })).status === 403, 'only a paired screen can stop the run');
    // Backstage's run finishes: now the turn is over, and the comment that waited is next.
    fs.rmSync(ran, { force: true }); fs.rmSync(ran + '.hold');
    for (let i = 0; i < 60 && !fs.existsSync(ran); i++) await wait(150);
    await wait(400);
    const again = fs.existsSync(ran) ? fs.readFileSync(ran, 'utf8') : '';
    now = await of();
    check(again.includes(busy) && now.notes.at(-1).state === 'queued', 'when it ends, the comment that waited is handed over by running the chat again', JSON.stringify(now.notes.map(n => n.state)));
    // That second run (a stand-in) ended without taking the comment. Backstage must not keep starting it.
    fs.rmSync(ran, { force: true }); await wait(4000);
    now = await of();
    check(!fs.existsSync(ran) && now.wake.running === false && /did not reach it/.test(now.wake.failed || ''), 'a run that ends without taking the comment is not started again by itself, and the screen says why', JSON.stringify(now.wake));
    // And a run can be stopped. A comment still waiting then stays where it is, as after Esc.
    fs.rmSync(ran, { force: true }); fs.writeFileSync(ran + '.hold', '');
    await post('/note/wake', { sid: busy }, { 'x-backstage-key': key });
    for (let i = 0; i < 40 && !fs.existsSync(ran); i++) await wait(150);
    const stopped = await post('/note/stop', { sid: busy }, { 'x-backstage-key': key });
    await wait(2600);
    now = await of();
    seen = await agent(busy);
    check(seen?.state === 'paused' && seen.why === 'stopped' && seen.waiting === 1, 'a run you stopped is listed as paused, with what is still waiting', JSON.stringify(seen));
    check(stopped.status === 200 && now.wake.running === false && now.wake.failed === null && now.idle === true && now.notes.at(-1).state === 'queued', 'Stop it ends the run, it is not shown as a failure, and nothing starts again by itself', JSON.stringify({ idle: now.idle, wake: now.wake }));
    fs.rmSync(ran + '.hold', { force: true });
    // You message the chat yourself, and what was still waiting goes with it: nothing is left behind.
    await from('brief', { hook_event_name: 'UserPromptSubmit', prompt: 'go on' }, inConductor);
    check((await of()).notes.every(n => n.state !== 'queued' && n.state !== 'held'), 'and whatever is still waiting goes with the next message you send the chat');
    // Every agent, in one list: a chat nothing was asked of (a spare process) is not one of them.
    await new Promise(res => { const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), 'stop'], { env, cwd: ws }); c.on('close', res); c.stdin.end(JSON.stringify({ cwd: ws, session_id: '99999999-8888-4777-8666-555555555555', hook_event_name: 'Stop' })); });
    await wait(1700);
    const all = (await (await fetch(url('/api/agents'))).json()).agents;
    const states = Object.fromEntries(all.map(a => [a.sid, a.state]));
    check(states['99999999-8888-4777-8666-555555555555'] === 'completed' && !('ffffffff-0000-4111-8222-333333333333' in states) && all.findIndex(a => a.state === 'completed') >= all.findLastIndex(a => a.state === 'running'), 'finished chats are listed as completed, after anything running, and a spare process is not an agent', JSON.stringify(states));
  }

  console.log('\n== a chat without the note hooks');
  await run('prompt', { session_id: 'old-chat', prompt: 'hello' });
  const oldFeed = await (await fetch(url('/api/feed?s=old-chat'))).json();
  check(oldFeed.sid === 'old-chat' && oldFeed.canReceive === false, 'is reported as unable to receive', `${oldFeed.sid} ${oldFeed.canReceive}`);

  console.log('\n== a second Backstage inside the project is not the app');
  const other = spawn(process.execPath, [path.join(plugin, 'lib/daemon.mjs')], { cwd: ws, env: { ...env, BACKSTAGE_HOME: path.join(root, 'home2'), BACKSTAGE_PORT: String(PORT + 5) }, stdio: 'ignore' });
  await pause(900);
  const setup = await post('/setup', { ws, session: 'chat-a', quick: true, env: {} });
  check(setup.j.server === null, 'it is not chosen as the dev server', JSON.stringify(setup.j.server));
  other.kill();

  console.log('\n== helpers');
  await send('use bigger headings', true);
  const h = await run('steer', after({ agent_id: 'h1' }));
  check(said(h).includes('bigger headings'), 'a working helper receives the note');
  const e = await run('steer', after({ tool_name: 'Agent' }));
  check(said(e).includes('bigger headings') && said(e).includes('do not undo'), 'the main agent is told it was genuine');
  const states = (await feed()).notes.map(n => `${n.state}:${n.to}`);
  check(states.every(x => /^(delivered|answered)/.test(x)) && states.includes('delivered:helper'), 'notes show as delivered (or answered, once the turn ended), never done', states.join(' '));

  console.log('\n== colour check');
  const bad = await run('pre', edit('c1', { tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'green', new_string: '#8fae94' } }));
  check(said(bad).includes('#8fae94') && said(bad).includes('green'), 'a made-up colour is flagged with the ones in use', bad.out.slice(0, 160));
  const ok = await run('pre', edit('c2', { tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'Go', new_string: '<b style="color: green">Go</b>' } }));
  check(!ok.out, 'a colour already in the project passes', ok.out);
  const named = await run('pre', edit('c3', { tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'green', new_string: 'background: blue' } }));
  check(!named.out, 'a colour the user named passes', named.out);

  console.log('\n== colour check while acting on a note');
  const sandy = edit('c4', { tool_input: { file_path: path.join(ws, 'index.html'), old_string: 'green', new_string: '#d8ead8' } });
  await send('too loud');
  await run('steer', after({ tool_use_id: 'r9' }));
  const first = await run('pre', sandy);
  check(denied(first) && said(first).includes('#d8ead8'), 'an invented colour is sent back', first.out.slice(0, 160));
  check(!denied(await run('pre', { ...sandy, tool_use_id: 'c5' })), 'sent again, it goes through');
  await run('steer', { hook_event_name: 'Stop' });

  console.log('\n== cost when nothing is waiting');
  const times = [];
  for (let i = 0; i < 20; i++) times.push((await run('steer', after())).ms);
  times.sort((x, y) => x - y);
  console.log(`      median ${times[10]} ms, slowest ${times[19]} ms per tool call`);
  check(times[10] < 50, 'under 50 ms median');

  console.log('\n== read first');
  const rowsFor = async sid => (await (await fetch(url(`/api/feed?s=${sid}&pin=1&full=1`))).json()).rows || [];
  const gChat = { session_id: 'chat-g', transcript_path: path.join(root, 'chat-g.jsonl') };
  const changeIn = (id, file = 'index.html', extra = {}) => run('pre', { ...edit(id, { tool_input: { file_path: path.isAbsolute(file) ? file : path.join(ws, file), old_string: 'Go', new_string: 'Start' } }), ...gChat, ...extra });
  const didRead = (tool, tool_input, extra = {}) => run('tool', { hook_event_name: 'PostToolUse', tool_name: tool, tool_use_id: 'g' + Math.random(), tool_input, ...gChat, ...extra });
  check(!denied(await changeIn('g0')), 'a project that keeps no rules is left alone');
  fs.writeFileSync(path.join(ws, 'contracts.md'), '# Contracts\n'); fs.writeFileSync(path.join(ws, 'context.md'), '# Context\n');
  await pause(3200);
  const sentBack = await changeIn('g1');
  check(denied(sentBack) && said(sentBack).includes('contracts.md') && said(sentBack).includes('context.md') && !/agent|hook|tool call/i.test(said(sentBack).replace('Read tool', '')), 'an edit before reading is sent back, naming what to read', said(sentBack));
  check((await rowsFor('chat-g')).filter(r => r.type === 'gate').length === 1, 'and the log has one line for it');
  await didRead('Read', { file_path: path.join(ws, 'contracts.md') });
  await didRead('Bash', { command: 'grep -n Open context.md' });
  const halfRead = await changeIn('g2');
  check(denied(halfRead) && !said(halfRead).includes('contracts.md') && said(halfRead).includes('context.md'), 'what was read is not asked for again, and a search is not a read', said(halfRead));
  await didRead('Bash', { command: 'head -40 context.md' });
  check(!denied(await changeIn('g3')), 'once both are read the edit goes ahead');
  fs.writeFileSync(path.join(ws, 'GUI.md'), '# Design system\n');
  await pause(3200);
  const screenFile = await changeIn('g4');
  check(denied(screenFile) && said(screenFile).includes('GUI.md') && !said(screenFile).includes('contracts.md'), 'a file that draws the screen also needs the design system read', said(screenFile));
  check(!denied(await changeIn('g5', 'server.mjs')), 'a file that does not draw the screen does not');
  await didRead('Read', { file_path: path.join(ws, 'GUI.md') });
  check(!denied(await changeIn('g6')), 'after reading it the screen file can change');
  const byHelper = await changeIn('g7', 'server.mjs', { agent_id: 'h1', agent_type: 'general-purpose' });
  check(denied(byHelper) && said(byHelper).includes('contracts.md'), 'a helper has to read them itself', said(byHelper));
  await didRead('Read', { file_path: path.join(ws, 'contracts.md') }, { agent_id: 'h1' }); await didRead('Read', { file_path: path.join(ws, 'context.md') }, { agent_id: 'h1' });
  check(!denied(await changeIn('g8', 'server.mjs', { agent_id: 'h1', agent_type: 'general-purpose' })), 'and then it can');
  check(!denied(await changeIn('g9', path.join(root, 'elsewhere.txt'))), 'a file outside the project is never held back');
  await run('session', { ...gChat, hook_event_name: 'SessionStart', source: 'compact' });
  check(denied(await changeIn('g10', 'server.mjs')), 'after the chat is summarised, they are read again');
  const configFile = path.join(home, 'config.json'), config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  config.workspaces[ws].checks = false; fs.writeFileSync(configFile, JSON.stringify(config));
  check(!denied(await changeIn('g11', 'server.mjs')), 'with checks off nothing is sent back');
  config.workspaces[ws].checks = true; fs.writeFileSync(configFile, JSON.stringify(config));
  // A chat that never reads: sent back three times, then let through, and the log says so.
  const vChat = { session_id: 'chat-v', transcript_path: path.join(root, 'chat-v.jsonl') };
  const together = await Promise.all([changeIn('v1', 'server.mjs', vChat), changeIn('v2', 'server.mjs', vChat)]);
  check(together.every(denied) && (await rowsFor('chat-v')).filter(r => r.type === 'gate').length === 1, 'edits decided together are sent back as one');
  await pause(1700); const round2 = denied(await changeIn('v3', 'server.mjs', vChat));
  await pause(1700); const round3 = denied(await changeIn('v4', 'server.mjs', vChat));
  await pause(1700); const round4 = denied(await changeIn('v5', 'server.mjs', vChat));
  const gateRows = (await rowsFor('chat-v')).filter(r => r.type === 'gate');
  check(round2 && round3 && !round4 && gateRows.length === 2 && gateRows[1].through === true, 'a chat sent back three times is let through, and the log says so', JSON.stringify({ round2, round3, round4, rows: gateRows.length }));

  console.log('\n== a design system kept somewhere else');
  const cli = (...args) => new Promise(res => { const c = spawn('sh', [path.join(plugin, 'scripts/backstage'), 'skill', '--project', ws, ...args], { env, cwd: ws }); let out = ''; c.stdout.on('data', d => out += d); c.on('close', () => res(out)); c.stdin.end(); });
  const kept = () => JSON.parse(fs.readFileSync(configFile, 'utf8')).workspaces[ws].design;
  const chat = sid => ({ session_id: sid, transcript_path: path.join(root, sid + '.jsonl') });
  const readAll = async who => { for (const f of ['contracts.md', 'context.md', 'GUI.md']) await didRead('Read', { file_path: path.join(ws, f) }, who); };
  const figma = 'https://www.figma.com/design/AbCdEf123456/Shop-system', site = 'https://design.example.com/tokens';
  const refused = [await cli('design', 'javascript:alert(1)'), await cli('design', 'https://me:secret@example.com/'), await cli('design', 'the one in Figma')];
  check(refused.every(o => o.includes('not a link Backstage can use') && o.includes('Usage')) && !kept(), 'only a plain web address is taken as the link, and it says so', refused.join(' | '));
  const set = await cli('design', figma + '?node-id=1-2');
  check(set.includes(figma) && kept() === figma + '?node-id=1-2', '/backstage design keeps the link for this project', set);
  check((await cli('design')).includes(figma), 'and says which link it has');
  await pause(3200);
  const d = chat('chat-d'), told = await run('session', { ...d, hook_event_name: 'SessionStart', source: 'startup' });
  check(said(told).includes(figma), 'a new chat is told where the design system is kept', said(told).slice(-260));
  await readAll(d);
  const toLink = await changeIn('link-d1', 'index.html', d);
  check(denied(toLink) && said(toLink).includes(figma) && !said(toLink).includes('GUI.md'), 'a screen edit is sent back until the link has been opened', said(toLink));
  check((await rowsFor('chat-d')).filter(r => r.type === 'gate').at(-1)?.docs?.[0]?.name === 'your Figma file', 'the log names it without the address', JSON.stringify((await rowsFor('chat-d')).filter(r => r.type === 'gate')));
  check(!denied(await changeIn('link-d2', 'server.mjs', d)), 'a file that does not draw the screen is not held for it');
  await didRead('mcp__figma__get_design_context', { sessionId: 'x'.repeat(200), nodeId: '1:2', fileKey: 'AbCdEf123456' }, d);
  check(!denied(await changeIn('link-d3', 'index.html', d)), 'opening the Figma file lets the edit through');
  await cli('design', site + '/');
  await pause(3200);
  const ce = chat('chat-e'); await readAll(ce);
  await didRead('WebFetch', { url: 'https://design.example.org/tokens' }, ce);
  const elsewhere = await changeIn('link-e1', 'index.html', ce);
  check(denied(elsewhere) && said(elsewhere).includes(site), 'opening some other page does not count', said(elsewhere));
  await run('tool', { hook_event_name: 'PostToolUseFailure', tool_name: 'WebFetch', tool_use_id: 'link-e2', tool_input: { url: site }, error: '403', ...ce });
  check(!denied(await changeIn('link-e3', 'index.html', ce)), 'a page that would not open does not trap the chat');
  const cf = chat('chat-f'); await readAll(cf); await readAll({ ...cf, agent_id: 'h2' });
  await didRead('Agent', { description: 'Read the design system', prompt: `Summarise ${site}/colour for me` }, cf);
  check(!denied(await changeIn('link-f1', 'index.html', cf)), 'a helper sent to the page counts for the chat');
  const byHelper2 = await changeIn('link-f2', 'index.html', { ...cf, agent_id: 'h2', agent_type: 'general-purpose' });
  check(denied(byHelper2) && said(byHelper2).includes(site), 'a helper that edits has to open it itself', said(byHelper2));
  check((await cli('design', 'off')).includes('no longer') && !kept(), '/backstage design off forgets the link');
  await pause(3200);
  const ch = chat('chat-h'); await readAll(ch);
  check(!denied(await changeIn('link-h1', 'index.html', ch)) && !said(await run('session', { ...chat('chat-i'), hook_event_name: 'SessionStart', source: 'startup' })).includes('design system is kept'), 'and then nothing is said about one');
  // The same link, set from the Backstage screen.
  const fromScreen = (link, headers = { 'x-backstage-key': key }) => post('/design', { sid: 'chat-d', link }, headers);
  check((await fromScreen(figma, {})).status === 403 && !kept(), 'a screen that is not paired cannot set the link');
  const notOne = await fromScreen('the one in figma');
  check(notOne.status === 400 && /not a link/.test(notOne.j.error) && !kept(), 'from the screen too, only a web address is taken', JSON.stringify(notOne.j));
  const onScreen = await fromScreen('figma.com/design/AbCdEf123456/Shop-system');
  check(onScreen.status === 200 && onScreen.j.design?.name === 'your Figma file' && kept() === 'https://figma.com/design/AbCdEf123456/Shop-system', 'a paired screen sets it, and an address typed without https:// is completed', JSON.stringify(onScreen.j));
  check((await (await fetch(url('/api/feed?s=chat-d'))).json()).setup?.design?.href === kept(), 'the screen is told which link the project has');
  const cj = chat('chat-j'); await readAll(cj);
  const atOnce = await changeIn('link-j1', 'index.html', cj);
  check(denied(atOnce) && said(atOnce).includes('AbCdEf123456'), 'and it counts from the very next edit', said(atOnce));
  check((await fromScreen('')).j.design === null && !kept() && (await (await fetch(url('/api/feed?s=chat-d'))).json()).setup?.design === null, 'an empty link from the screen forgets it');
  for (const f of ['contracts.md', 'context.md', 'GUI.md']) fs.rmSync(path.join(ws, f));

  console.log('\n== a very long chat');
  // A chat keeps only its newest 2,000 steps. What you ask after that must still get its number.
  const longDir = path.join(home, 'sessions', 'chat-long'); fs.mkdirSync(longDir, { recursive: true });
  const past = Array.from({ length: 2000 }, (_, i) => (i ? { type: 'tool', tool: 'Read', id: i + 1, t: Date.now() - 4000, beat: 1 } : { type: 'prompt', text: 'Build it', req: 1, id: 1, t: Date.now() - 5000, beat: 1 }));
  fs.writeFileSync(path.join(longDir, 'rows.json'), JSON.stringify({ sid: 'chat-long', ws, rows: past, seq: 2000, beat: 1, reqLast: 1, idle: false, steerAt: Date.now() }));
  const long = []; for (const text of ['first after two thousand', 'second', 'third']) long.push((await post('/note', { sid: 'chat-long', text }, { 'x-backstage-key': key })).j);
  check(long.map(n => n.req).join() === '2,3,4' && long.every(n => n.waits), 'a chat with more than 2,000 steps still numbers each request, carrying on from the last number', JSON.stringify(long));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8')).pid); } catch {}
  await new Promise(r => setTimeout(r, 300));
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
