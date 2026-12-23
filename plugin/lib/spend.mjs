// What a chat costs. Claude Code writes, beside every reply in the chat's transcript, how many tokens that
// reply used. This keeps those numbers per reply and prices them, so a request can say what it cost.

// Anthropic's list prices in dollars per million tokens: input, output, and reading back from the cache.
// Looked up on the date below, not remembered; a model that is not here is counted in tokens and not priced.
export const PRICED = '2026-11-03';
const PRICE = {
  'claude-fable-5-2': [8, 40, 0.2], 'claude-mythos-5-2': [8, 40, 0.2], 'claude-fable-5-1': [10, 50, 0.25], 'claude-mythos-5-1': [10, 50, 0.25], 'claude-fable-5': [10, 50, 1],
  'claude-opus-5-5': [4, 20, 0.2], 'claude-opus-5': [5, 25, 0.5], 'claude-opus-4-8': [5, 25, 0.5], 'claude-opus-4-7': [5, 25, 0.5], 'claude-opus-4-6': [5, 25, 0.5],
  'claude-sonnet-5-5': [2, 10, 0.1], 'claude-sonnet-5': [2, 10, 0.2], 'claude-sonnet-4-6': [3, 15, 0.3],
  'claude-haiku-5-5': [0.1, 0.5, 0.01], 'claude-haiku-4-5': [1, 5, 0.1],
};
// Keeping something in the cache costs more than reading it fresh: a quarter more for five minutes, double for an hour.
const KEEP_5M = 1.25, KEEP_1H = 2;
const priceOf = model => PRICE[model] || PRICE[String(model || '').replace(/-\d{8}$/, '')] || null;
const count = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);

// One reply's usage from a line of the transcript, or null when the line is not a reply with usage.
export function replyOf(line) {
  const m = line?.type === 'assistant' ? line.message : null, u = m?.usage;
  if (!u || !m.id) return null;
  const kept = u.cache_creation || {}, wrote = count(u.cache_creation_input_tokens);
  const w1 = count(kept.ephemeral_1h_input_tokens), w5 = kept.ephemeral_5m_input_tokens === undefined && !w1 ? wrote : count(kept.ephemeral_5m_input_tokens);
  return { id: String(m.id).slice(0, 80), t: Date.parse(line.timestamp) || Date.now(), model: String(m.model || '').slice(0, 60), in: count(u.input_tokens), w5, w1, read: count(u.cache_read_input_tokens), out: count(u.output_tokens), think: count(u.output_tokens_details?.thinking_tokens) };
}
// A reply is written to the transcript once for each part of it, with the same numbers: count it once.
export function note(list, reply) {
  const i = list.findLastIndex(r => r.id === reply.id);
  if (i >= 0) list[i] = reply; else list.push(reply);
  if (list.length > 6000) list.splice(0, list.length - 6000);
}
// The same replies with what each cost, split the way the screen explains it: what was written, what was
// read for the first time, and what was read again.
export function priced(list) {
  return (list || []).map(({ id, ...r }) => {
    const p = priceOf(r.model);
    return { ...r, usd: p ? { wrote: r.out * p[1] / 1e6, fresh: (r.in + r.w5 * KEEP_5M + r.w1 * KEEP_1H) * p[0] / 1e6, reread: r.read * p[2] / 1e6 } : null };
  });
}
