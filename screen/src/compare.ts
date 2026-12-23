// Which model does the work best, said in plain words. The daemon works out the figures (plugin/lib/models.mjs);
// this decides what they can honestly say.
import { lasted } from './story';
import { modelName, money } from './spend';

export type Line = { model: string; requests: number; judged: number; /** 0 to 1, or null when no request has been judged yet. */ firstTry: number | null; took: number | null; usd: number | null };
export type Models = { models: Line[]; requests: number; chats: number; shared: number; days: number; enough: number };

export const percent = (f: number) => `${Math.round(f * 100)}%`;
/** "40 s", "2 min 5 s". */
export const typical = (ms: number | null) => (ms === null ? 'not timed' : lasted(Math.round(ms / 1000) * 1000));
export const cost = (usd: number | null) => (usd === null ? 'not priced' : money(usd));
/** "about 4× ", or null when it is not clearly more. */
const many = (more: number | null, less: number | null) => { if (!more || !less || more / less < 1.5) return null; const r = more / less; return `about ${r >= 10 ? Math.round(r) : Math.round(r * 2) / 2}×`; };

/** The one thing worth saying about the two busiest models, or why nothing can be said yet. */
export function verdict(m: Models): string {
  const [a, b] = m.models;
  if (!a) return '';
  if (!b) return `Only ${modelName(a.model)} has done any work so far. Use another model on a request and the two show up side by side.`;
  const A = modelName(a.model), B = modelName(b.model);
  if (a.judged < m.enough || b.judged < m.enough) {
    return `Too early to compare. ${A} has ${a.judged} finished ${a.judged === 1 ? 'request' : 'requests'} to judge and ${B} has ${b.judged}; each needs ${m.enough}.`;
  }
  if (!m.shared) return `${A} and ${B} have not worked on the same project, so this is not a like-for-like comparison yet. Use both in one project and it becomes one.`;
  const [x, y] = [a, b].sort((p, q) => q.firstTry! - p.firstTry!);
  const gap = x.firstTry! - y.firstTry!;
  if (gap < 0.1) return `${A} and ${B} are level on getting it right the first time (${percent(a.firstTry!)} and ${percent(b.firstTry!)}).`;
  const slower = many(x.took, y.took), dearer = many(x.usd, y.usd);
  const more = [slower && `took ${slower} as long`, dearer && `cost ${dearer} as much`].filter(Boolean);
  return `${modelName(x.model)} needed a fix less often (${percent(x.firstTry!)} against ${percent(y.firstTry!)})${more.length ? `, and ${more.join(' and ')}` : ''}. A hint, not a verdict.`;
}

// The report card: each model marked on how often it was right the first time (the one that counts most),
// how fast it was and what it cost. The bands are fixed and plain, so a grade means the same thing for every model.
export type Letter = 'A' | 'B' | 'C' | 'D' | 'F';
const POINTS: Record<Letter, number> = { A: 4, B: 3, C: 2, D: 1, F: 0 };
const mark = (v: number, bands: [number, number, number, number]): Letter => (v <= bands[0] ? 'A' : v <= bands[1] ? 'B' : v <= bands[2] ? 'C' : v <= bands[3] ? 'D' : 'F');
/** Right the first time: 90% and up is an A. */
const byFirstTry = (f: number): Letter => mark(1 - f, [0.1, 0.25, 0.4, 0.6]);
/** Typical time: two minutes or less is an A. */
const bySpeed = (ms: number): Letter => mark(ms / 60000, [2, 5, 10, 20]);
/** Typical cost: ten cents or less is an A. */
const byCost = (usd: number): Letter => mark(usd, [0.1, 0.5, 1, 2]);
const overall = (gpa: number): Letter => (gpa >= 3.5 ? 'A' : gpa >= 2.5 ? 'B' : gpa >= 1.5 ? 'C' : gpa >= 0.5 ? 'D' : 'F');

export type Subject = { key: 'first' | 'speed' | 'cost'; label: string; value: string; grade: Letter | null };
export type Card = { overall: Letter | null; subjects: Subject[]; remark: string };
const STRONG = { first: 'Usually right the first time', speed: 'Quick off the mark', cost: 'Easy on the budget' };
const WEAK = { first: 'often needs a second go', speed: 'takes its time', cost: 'costs more than most' };

/** What a model's report card says. Nothing is graded on too little: "Incomplete" says how much more it needs. */
export function card(m: Line, enough: number): Card {
  const first = m.judged >= enough && m.firstTry !== null ? byFirstTry(m.firstTry) : null;
  const speed = m.requests >= enough && m.took !== null ? bySpeed(m.took) : null;
  const price = m.requests >= enough && m.usd !== null ? byCost(m.usd) : null;
  const subjects: Subject[] = [
    { key: 'first', label: 'Right the first time', value: m.firstTry === null ? 'not judged yet' : `${percent(m.firstTry)} · ${Math.round(m.firstTry * m.judged)} of ${m.judged}`, grade: first },
    { key: 'speed', label: 'Speed', value: typical(m.took), grade: speed },
    { key: 'cost', label: 'Cost', value: cost(m.usd), grade: price },
  ];
  if (!first) {
    const need = enough - m.judged;
    return { overall: null, subjects, remark: need > 0 ? `Still being marked. It needs ${need} more finished ${need === 1 ? 'request' : 'requests'} first.` : 'Still being marked: nothing to judge it on yet.' };
  }
  // The first time counts double: it is the one that says whether the design was right.
  const graded = subjects.filter(x => x.grade), weight = (x: Subject) => (x.key === 'first' ? 2 : 1);
  const gpa = graded.reduce((n, x) => n + POINTS[x.grade!] * weight(x), 0) / graded.reduce((n, x) => n + weight(x), 0);
  const ranked = [...graded].sort((p, q) => POINTS[q.grade!] - POINTS[p.grade!]), best = ranked[0], worst = ranked.at(-1)!;
  const remark = POINTS[best.grade!] === POINTS[worst.grade!] ? (best.grade === 'A' ? 'Top marks across the board.' : 'Steady across the board.')
    : POINTS[worst.grade!] >= 3 ? `Strong all round. ${STRONG[best.key]}.`
    : POINTS[best.grade!] <= 1 ? `Struggling: ${WEAK[worst.key]}.`
    : `${STRONG[best.key]}, but ${WEAK[worst.key]}.`;
  return { overall: overall(gpa), subjects, remark };
}
