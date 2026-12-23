// What a request cost, added up from what each of Claude's replies used, and said in plain words.
import type { Request } from './story';

/** One reply's tokens, and what they cost in dollars when Backstage has a price for the model. */
export type Spent = { /** Set when a helper (subagent) made the reply, not the chat itself. */ helper?: string; t: number; model: string; in: number; w5: number; w1: number; read: number; out: number; think: number; usd: { wrote: number; fresh: number; reread: number } | null };
export type Cost = {
  replies: number; models: string[];
  /** How much of it helpers used: how many there were, their tokens, and their cost when every reply has a price. */
  helpers: { n: number; tokens: number; usd: number | null };
  /** Tokens Claude wrote, how many of those were thinking, tokens it read for the first time, and tokens it read again. */
  wrote: number; think: number; fresh: number; reread: number;
  /** Null when a reply used a model Backstage has no price for. */
  usd: { wrote: number; fresh: number; reread: number; total: number } | null;
};

export function costOf(list: Spent[], from: number, to: number): Cost {
  const mine = list.filter(r => r.t >= from && r.t < to);
  const sum = (f: (r: Spent) => number) => mine.reduce((n, r) => n + f(r), 0);
  const every = mine.length > 0 && mine.every(r => r.usd);
  const usd = every ? { wrote: sum(r => r.usd!.wrote), fresh: sum(r => r.usd!.fresh), reread: sum(r => r.usd!.reread), total: 0 } : null;
  if (usd) usd.total = usd.wrote + usd.fresh + usd.reread;
  const theirs = mine.filter(r => r.helper);
  const helpers = { n: new Set(theirs.map(r => r.helper)).size, tokens: theirs.reduce((n, r) => n + r.out + r.in + r.w5 + r.w1 + r.read, 0), usd: usd ? theirs.reduce((n, r) => n + r.usd!.wrote + r.usd!.fresh + r.usd!.reread, 0) : null };
  return { helpers, replies: mine.length, models: [...new Set(mine.map(r => r.model))], wrote: sum(r => r.out), think: sum(r => r.think), fresh: sum(r => r.in + r.w5 + r.w1), reread: sum(r => r.read), usd };
}

/** "$0.42", "$12.40", "less than 1¢". */
export const money = (d: number) => (d < 0.005 ? 'less than 1¢' : d < 1 ? `${Math.round(d * 100)}¢` : `$${d.toFixed(2)}`);
/** "3,600 tokens", "680,000 tokens", "8.3 million tokens": rounded, because nobody needs the last digit. */
export function tokens(n: number) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')} million tokens`;
  const digits = Math.max(0, String(Math.round(n)).length - 2), rounded = Math.round(n / 10 ** digits) * 10 ** digits;
  return `${rounded.toLocaleString('en-AU')} token${rounded === 1 ? '' : 's'}`;
}
/** A token is about three quarters of a word. */
export const words = (n: number) => `about ${tokens(n * 0.75).replace(/ tokens?$/, '')} words`;

/** A share said the way a person would: "about a third". */
export const share = (part: number, whole: number) => { const f = whole ? part / whole : 0; return f < 0.12 ? 'a little' : f < 0.29 ? 'about a quarter' : f < 0.42 ? 'about a third' : f < 0.58 ? 'about half' : f < 0.8 ? 'about two thirds' : 'most'; };

/** Whether a request left anything you could see: the same test the timeline uses for a marker. */
export const showed = (q: Request) => q.rows.some(r => r.after && (!r.region || r.region.changed));

/** Today's spend in this chat, and how much of it went on finished requests that changed nothing on screen. */
export function today(list: Spent[], requests: Request[], working: boolean, now: number) {
  const dawn = new Date(now); dawn.setHours(0, 0, 0, 0);
  const done = requests.map((q, i) => ({ q, to: requests[i + 1]?.t ?? Infinity, last: i === requests.length - 1 })).filter(x => x.q.t >= dawn.getTime());
  const each = done.map(x => ({ ...x, cost: costOf(list, x.q.t - 2000, x.to) })).filter(x => x.cost.replies > 0 && x.cost.usd);
  const idle = each.filter(x => !(x.last && working) && !showed(x.q));
  const total = (xs: typeof each) => xs.reduce((n, x) => n + x.cost.usd!.total, 0);
  return { requests: each.length, usd: total(each), nothing: idle.length, wasted: total(idle) };
}

/** "claude-sonnet-5-5" -> "Sonnet 5.5". A name Backstage does not know is shown as it is. */
export function modelName(id: string) {
  const m = /^claude-([a-z]+)-(\d+(?:-\d+)?)(?:-\d{8})?$/.exec(id);
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2].replace('-', '.')}` : id;
}
