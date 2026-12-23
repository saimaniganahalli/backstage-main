// Which model does the work best? Every request a chat has handled, credited to the model that wrote most of
// its reply, with what came of it: whether you had to come back with a fix, how long it took, what it cost.
// It reads only what Backstage already keeps for each chat (the rows and the spend); nothing new is recorded.
import { turns } from './turns.mjs';
import { isChore } from './chores.mjs';

// A request only counts as "right the first time" once you have had a fair chance to come back to it, and a
// comment on the screen that comes later than this is taken as something new.
export const SETTLED = 30 * 60000;
// The fewest finished requests on each of two models before they are compared.
export const ENOUGH = 5;
const LONGEST = 4 * 3600000;
const REAL = /^claude-[a-z0-9.-]{3,40}$/;

// One chat's requests, each with the model that did it and the project it was in. `spend` is what the chat's
// replies used, priced.
export function summarise(rows, spend, project = '') {
  const asked = turns(rows || []).filter(q => q.text && !isChore(q.text, q.rows) && q.rows.some(r => r.type === 'tool' || r.type === 'edit'));
  const out = [];
  // Whether this chat is one where you comment from the screen. In a chat where you never do, "no comment" says nothing.
  const comments = asked.some(q => q.comment);
  asked.forEach((q, i) => {
    const next = asked[i + 1], to = next ? next.t : Infinity;
    const replies = (spend || []).filter(r => r.t >= q.t - 2000 && r.t < to && REAL.test(r.model || ''));
    if (!replies.length) return;
    // The model that wrote the most of it.
    const wrote = new Map();
    for (const r of replies) wrote.set(r.model, (wrote.get(r.model) || 0) + r.out + 1);
    const model = [...wrote].sort((a, b) => b[1] - a[1])[0][0];
    const end = Math.max(q.t, ...q.rows.map(r => Number(r.t) || 0));
    const began = q.from ?? q.t, took = end - began;
    const usd = replies.every(r => r.usd) ? replies.reduce((n, r) => n + r.usd.wrote + r.usd.fresh + r.usd.reread, 0) : null;
    out.push({
      t: q.t, model, end, project,
      changed: q.rows.some(r => r.type === 'edit' || r.type === 'change'),
      // Whether you came back with a comment from the screen soon after it finished. Unknown until there is a next thing.
      fixed: !comments ? undefined : next ? !!next.comment && next.t - end < SETTLED : null,
      took: took > 0 && took < LONGEST ? took : null, usd,
    });
  });
  return out;
}

const median = list => { const a = list.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null; };

// Every chat's requests together, one line for each model, the busiest first.
export function compare(all, now = Date.now(), days = 90) {
  const from = now - days * 86400000, by = new Map();
  for (const q of all) {
    if (q.t < from) continue;
    const m = by.get(q.model) || { model: q.model, projects: new Set(), requests: 0, judged: 0, first: 0, took: [], usd: [], unpriced: 0 };
    m.requests++; m.projects.add(q.project);
    // Only a request that changed something, and has had time to be fixed, says whether the first try held.
    if (q.changed && q.fixed !== undefined && (q.fixed !== null || now - q.end > SETTLED)) { m.judged++; if (!q.fixed) m.first++; }
    if (q.took !== null) m.took.push(q.took);
    if (q.usd === null) m.unpriced++; else m.usd.push(q.usd);
    by.set(q.model, m);
  }
  const models = [...by.values()].sort((a, b) => b.requests - a.requests).map(m => ({
    model: m.model, requests: m.requests, judged: m.judged,
    // Null until there is something to say it from.
    firstTry: m.judged ? m.first / m.judged : null,
    took: median(m.took),
    // Only when every request of this model could be priced.
    usd: m.usd.length && !m.unpriced ? median(m.usd) : null,
  }));
  // Two models are only fairly compared where both did work: the same project, the same kind of job.
  const [a, b] = [...by.values()].sort((x, y) => y.requests - x.requests);
  const shared = a && b ? [...a.projects].filter(x => b.projects.has(x)).length : 0;
  return { models, requests: models.reduce((n, m) => n + m.requests, 0), shared, days, enough: ENOUGH };
}
