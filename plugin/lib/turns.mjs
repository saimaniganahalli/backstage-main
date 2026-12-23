// Groups what was recorded into requests: one for each thing you asked. The screen and the daemon share this.
// A background event, or Backstage itself running a chat that had gone quiet (resume.mjs): not something you typed.
const WAKE = /^\s*(<(task-notification|system-reminder)|Backstage: a comment from the user is waiting)/;
const OURS = /^\s*\/(aloi-backstage:)?backstage\b|<command-name>\/(aloi-backstage:)?backstage/;

// Every request gets a number in the order you made it, and keeps it: what you typed in the chat and each
// comment from the screen, but not Backstage's own commands or background events.
const asksFor = r => r.type === 'note' || (r.type === 'prompt' && !WAKE.test(r.text) && !OURS.test(r.text));
export function number(rows, from = 0, last = 0) {
  for (let i = from; i < rows.length; i++) {
    const r = rows[i];
    if (r.req) last = Math.max(last, r.req);
    else if (asksFor(r)) r.req = ++last;
  }
  return last;
}

// Comments handed over within this long of each other went in one handover.
const SAME = 1000;
const handedOver = (note, prompt) => !!note.deliveredAt && Math.abs(note.deliveredAt - prompt.t) < 5000;

// Takes your comments that arrived with this message out of the request before it.
function take(q, mine) {
  if (!q) return [];
  const notes = q.rows.filter((r, i) => r.type === 'note' && mine(r, i));
  q.rows = q.rows.filter(r => !notes.includes(r));
  return notes;
}

// A chat that was started or resumed had not been running just before. Tidying its memory (compact) happens
// in the middle of the work and says nothing.
const restarted = r => r.type === 'session' && !/compact/i.test(r.text || '');
// How long the agent worked on a request: from when it got it to its last step, leaving out the stretches
// when it had stopped. It had stopped after an 'end' row, and before the chat was started or resumed again.
export function worked(q) {
  let at = q.from ?? q.t, sum = 0, stopped = false;
  for (const r of q.rows) {
    if (r.t < at) continue;
    if (!stopped && !restarted(r)) sum += r.t - at;
    at = r.t; stopped = r.type === 'end';
  }
  return sum;
}
// When it last did anything for the request.
export const lastWorked = q => q.rows.findLast(r => r.type !== 'session' && r.type !== 'end')?.t ?? q.from ?? q.t;

export function turns(rows) {
  const out = [];
  // Comments handed over together are one stretch of work. It keeps every one of their numbers, in the
  // order they were handed over (`ns`); `n` is the first.
  const together = notes => ({ text: notes.map(x => x.text).join(' · '), comment: true, n: notes[0].req, ...(notes.length > 1 ? { ns: notes.map(x => x.req).filter(Boolean) } : {}), rows: [] });
  // `from` is when the agent got it: a comment can wait a long while for a chat to wake, and that wait is
  // yours, not time the agent took.
  const comment = (prompt, notes) => ({ id: prompt.id, t: notes[0].t, from: prompt.t, ...together(notes) });
  // Comments that waited in the queue and were released when the agent finished start a request of their
  // own, from the moment they were handed over: what the agent does next is for them.
  const released = r => r.type === 'note' && r.via === 'Next' && !!r.deliveredAt;
  const queue = rows.filter(released).sort((a, b) => a.deliveredAt - b.deliveredAt || (a.order ?? a.id) - (b.order ?? b.id));
  const start = upTo => {
    while (queue.length && queue[0].deliveredAt <= upTo) {
      const notes = [queue.shift()];
      while (queue.length && queue[0].deliveredAt - notes[0].deliveredAt < SAME) notes.push(queue.shift());
      out.push({ id: notes[0].id, t: notes[0].deliveredAt, ...together(notes) });
    }
  };
  // A comment made before anything was asked in this chat (as far as Backstage saw) has no request to sit in
  // yet. It is held here so the message that hands it over can still find it.
  const before = { rows: [] };
  for (const r of rows) {
    if (released(r)) continue;
    start(r.t);
    if (r.type !== 'prompt') (out.at(-1) || before).rows.push(r);
    // Claude Code reports background events as if they were messages. A comment that woke the chat arrives
    // that way: call it your comment. Any other such event is part of what was already going on.
    else if (WAKE.test(r.text)) {
      const q = out.at(-1) || before;
      let tail = q.rows.length; while (tail && q.rows[tail - 1].type === 'note') tail--;
      const notes = take(q, (n, i) => i >= tail || handedOver(n, r));
      if (notes.length) out.push(comment(r, notes));
    } else if (OURS.test(r.text)) {
      // A comment waiting in the chat goes in with whatever you type next, a Backstage command included.
      const notes = take(out.at(-1) || before, n => handedOver(n, r));
      out.push(notes.length ? comment(r, notes) : { id: r.id, t: r.t, text: '', command: true, rows: [] });
    } else out.push({ id: r.id, t: r.t, text: r.text, n: r.req, rows: [] });
  }
  start(Infinity);
  // Backstage's own commands are not requests for the product, unless a comment of yours reached the agent in one.
  // A command typed while the agent is still working (in a second copy of the chat, say) must not take that
  // work with it: whatever was changed after it still belongs to the request that was going on.
  const kept = [];
  for (const q of out) {
    if (!q.command) { kept.push(q); continue; }
    const notes = take(q, n => !!n.deliveredAt);
    if (notes.length) { kept.push({ ...comment(q, notes), rows: q.rows }); continue; }
    const going = kept.at(-1);
    if (going && q.rows.some(r => r.type === 'edit' || r.type === 'change')) going.rows.push(...q.rows);
  }
  return kept;
}
