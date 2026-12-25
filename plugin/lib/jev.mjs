// A second opinion where a plain rule cannot tell: could this request be hard to undo, is this link a design
// system. Asked of Jev, TypeSafe's decision model, only in a project where the user ran `/backstage jev on`.
// Only short words leave this computer: a request's words (500 characters at most), or a link's words and
// address (40 characters each). No files, pictures, chat history, paths on disk or page text.
// When Jev is not reachable, plain local rules answer instead, so nothing waits long.
import fs from 'node:fs';
import { p, outbound } from './common.mjs';

export const JEV_URL = 'https://api.typesafe.ai/v1/systemone';
/** Jev's answer is a chance from 0 to 1. At this much or more, a request waits for the user's go. */
export const HARD_AT = 0.5;
/** How long to wait for Jev before the local rules answer. */
export const WAIT_MS = 2000;
/** For a page that may be the design system: at CONNECT_AT or more it is connected for the user, from
 *  SUGGEST_AT up to that it is offered with one click, and below SUGGEST_AT it is left alone. Measured on 48
 *  made-up links (2026-12-19): Jev never reached 0.9; at 0.7 it found 16 of 24 real pages with none wrong. */
export const CONNECT_AT = 0.7, SUGGEST_AT = 0.5;
const HARD_ASK = 'Does doing this request send something out of the machine or change something that is hard to undo, such as releasing, committing, merging, pushing, installing for real or deleting?';
const DESIGN_ASK = 'Is this link, found inside a web app, a page where that app documents its own design system: the components, colours, typography, tokens or style rules it is built with?';

/** The local rules: the words of an act that leaves the machine or is hard to take back. */
const HARD = /\b(release|publish|deploy|ship it|merge|push|force[- ]push|delete|drop|wipe|reset --hard|hard reset|roll ?back|commit|install|uninstall)\b/i;
export const rulesSay = text => HARD.test(String(text || ''));

/** The key: from the environment, or from a file in Backstage's own folder. Never from the project's files,
 *  and never printed. */
export function jevKey() {
  const env = String(process.env.TYPESAFE_API_KEY || process.env.JEV_API_KEY || '').trim();
  if (env) return env;
  try { return fs.readFileSync(p('jev.key'), 'utf8').trim() || null; } catch { return null; }
}

/** One question to Jev about a short state, answered as a chance. Returns { chance } or { why }. */
async function chanceOf(name, instructions, state, { fetchFn = globalThis.fetch, url = process.env.BACKSTAGE_JEV_URL || JEV_URL, ms = WAIT_MS, key = jevKey() } = {}) {
  if (!key) return { why: 'no key' };
  const gone = outcome => outbound('jev', name === 'irreversible' ? 'jev hard check' : 'jev design check', outcome);
  try {
    const r = await fetchFn(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: 'jev-latest', state, questions: { [name]: { type: 'noul', instructions } } }),
      signal: AbortSignal.timeout(ms),
    });
    gone(r.ok ? 'sent' : `status ${r.status}`);
    if (!r.ok) return { why: `status ${r.status}` };
    const chance = Number((await r.json())?.answers?.[name]?.noul);
    return Number.isFinite(chance) ? { chance } : { why: 'unreadable answer' };
  } catch (e) {
    // It may have gone even though no answer came back, so it is listed.
    gone('no answer');
    return { why: e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'slow' : 'error' };
  }
}

/**
 * Whether a request may be hard to undo. Always answers: { hard, by, why? }.
 *   by 'jev'   Jev answered, and `chance` is how sure it is
 *   by 'rules' the local rules answered, and `why` says what stopped Jev: no key, slow, or an error
 */
export async function check(text, opts) {
  const words = String(text || '').trim().slice(0, 500);
  const r = await chanceOf('irreversible', HARD_ASK, { request: words }, opts);
  return r.chance === undefined ? { hard: rulesSay(words), by: 'rules', why: r.why } : { hard: r.chance >= HARD_AT, by: 'jev', chance: r.chance };
}

export const verdictOf = chance => (chance >= CONNECT_AT ? 'connect' : chance >= SUGGEST_AT ? 'suggest' : 'no');
// What Jev said about a link, so that the same link is not asked about every few seconds.
const judged = new Map();
/**
 * Whether a link in the app is its design system: { verdict: 'connect' | 'suggest' | 'no', by, chance?, why? }.
 * `looks` says the link has a plain name (design system, style guide, ui kit). When Jev cannot answer, such a
 * link is suggested and any other is not, and nothing is ever connected on the rules' say-so.
 */
export async function designVerdict({ path: address, label, looks }, opts) {
  const state = { link_words: String(label || '').slice(0, 40), link_address: String(address || '').slice(0, 40) };
  const id = `${state.link_words}\n${state.link_address}`;
  if (judged.has(id)) return { verdict: verdictOf(judged.get(id)), by: 'jev', chance: judged.get(id) };
  const r = await chanceOf('design_system', DESIGN_ASK, state, opts);
  if (r.chance === undefined) return { verdict: looks ? 'suggest' : 'no', by: 'rules', why: r.why };
  if (judged.size >= 500) judged.clear();
  judged.set(id, r.chance);
  return { verdict: verdictOf(r.chance), by: 'jev', chance: r.chance };
}
