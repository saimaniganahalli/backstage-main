// Measuring in the running app: how what you measured is put to the agent in words.

// Page text is not the user speaking, so it is cut short and stripped of anything that could pose as a note.
const clean = (v, n) => String(v || '').replace(/[^\p{L}\p{N} .,:!?'$%&+/_-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = v => { const n = Math.round(Number(v) * 10) / 10; return v !== null && v !== '' && Number.isFinite(n) && Math.abs(n) < 100000 ? n : null; };
const named = el => {
  if (!el || typeof el !== 'object') return null;
  const b = { x: num(el.x), y: num(el.y), w: num(el.w), h: num(el.h) };
  if (Object.values(b).some(v => v === null) || b.w < 0 || b.h < 0) return null;
  const tag = /^[a-z][a-z0-9-]{0,20}$/.test(el.tag) ? el.tag : 'element', name = clean(el.name, 60), id = clean(el.id, 40), cls = clean(el.cls, 120);
  return `the <${tag}> element${name ? ` that reads "${name}"` : ''}${id ? `, id "${id}"` : ''}${cls ? `, class "${cls}"` : ''} (${b.w}x${b.h} at ${b.x},${b.y})`;
};
// What stands at one end of a measured space.
const end = e => (e?.guide ? 'a guide line' : e?.area ? 'an area the user marked' : named(e) || 'the edge of the view');

// What the person measured, as lines for the agent. Every number is worked out here from the positions the
// page gave, and nothing the page said about itself is passed on except names, cleaned.
export function describeMeasure(m) {
  if (!m || typeof m !== 'object') return null;
  const lines = [];
  for (const item of (Array.isArray(m.items) ? m.items : []).slice(0, 6)) {
    if (item?.kind === 'box') {
      const x = num(item.x), y = num(item.y), w = num(item.w), h = num(item.h);
      if ([x, y, w, h].some(v => v === null) || w <= 0 || h <= 0) continue;
      const holds = (Array.isArray(item.holds) ? item.holds : []).slice(0, 3).map(named).filter(Boolean);
      lines.push(`An area ${w}x${h} at ${x},${y}${holds.length ? `, drawn round ${holds.join('; ')}` : ''}.`);
    } else if (item?.kind === 'span') {
      const x = num(item.x), y = num(item.y), l = num(item.l), r = num(item.r), t = num(item.t), b = num(item.b);
      if ([x, y, l, r, t, b].some(v => v === null) || r <= l || b <= t) continue;
      const fix = v => Math.round(v * 10) / 10;
      lines.push(`The space at ${x},${y}: ${fix(r - l)}px across, from ${end(item.left)} to ${end(item.right)}; and ${fix(b - t)}px down, from ${end(item.top)} to ${end(item.bottom)}.`);
    }
  }
  const guides = (Array.isArray(m.guides) ? m.guides : []).slice(0, 8).map(g => ({ axis: g?.axis === 'x' ? 'x' : 'y', at: num(g?.at) })).filter(g => g.at !== null);
  for (const axis of ['y', 'x']) {
    const at = guides.filter(g => g.axis === axis).map(g => g.at).sort((p, q) => p - q);
    if (!at.length) continue;
    const gaps = at.slice(1).map((v, i) => Math.round((v - at[i]) * 10) / 10);
    lines.push(`Guide line${at.length > 1 ? 's' : ''} ${axis === 'y' ? 'across the page' : 'down the page'} at ${axis}=${at.join(', ')} from the ${axis === 'y' ? 'top' : 'left'} of the page${gaps.length ? ` (${gaps.join('px, ')}px apart)` : ''}.`);
  }
  if (!lines.length) return null;
  const w = num(m.view?.w), h = num(m.view?.h);
  return { lines, view: w && h ? `${w}x${h}` : null };
}
