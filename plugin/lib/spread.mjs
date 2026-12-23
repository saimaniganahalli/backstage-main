// The other pages a change reaches. A file can be used on many pages while the request is about one of them, so
// the rest are photographed before the first edit and again when the request is done, and the ones that differ
// are named. Looking is all this does: whether a difference was meant is for the person to say.

/** How many other pages one request looks at, and how long the looking before an edit may hold that edit. */
export const OTHERS_MAX = 5;
export const BEFORE_MS = 15000;

const isLab = r => /^\/(proto|labs?)(\/|$)/.test(r);
const needsAnId = r => /\[/.test(r);

/** Of the pages that use a file, the ones to look at besides `main`, and the ones that cannot be, with why. */
export function others(routes, main, already = []) {
  const seen = new Set([main, ...already]);
  const look = [], missed = [];
  for (const route of routes || []) {
    if (!route || seen.has(route) || isLab(route)) continue;
    seen.add(route);
    if (needsAnId(route)) missed.push({ route, why: 'needs an id in its address' });
    else if (look.length + already.length >= OTHERS_MAX) missed.push({ route, why: `only ${OTHERS_MAX} other pages are looked at` });
    else look.push(route);
  }
  return { look, missed };
}

/** What the screen is told: which other pages differ, how many are the same, and which were not looked at. */
export function summary(spread) {
  if (!spread) return null;
  const missed = [...new Map((spread.missed || []).map(m => [m.route, m])).values()].filter(m => !spread.before?.[m.route]);
  return { changed: spread.changed || [], same: spread.same || [], missed };
}
