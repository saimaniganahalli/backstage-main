// Which page of an app an address is on. Shared by the daemon and the screen, so both mean the same thing.
// Some apps keep their route after a "#" ("/#/ux/tokens"): there the part after the "#" is the page. A "#"
// that only names a place on a page ("#pricing") is not a different page.
const ROUTE = /^#!?\/./;

/** The page of an address: its path, and its "#" route when it has one. "/" and "/#/" are the same page. */
export function pageOf(address) {
  let u;
  try { u = new URL(String(address || '/'), 'http://x'); } catch { return '/'; }
  return u.pathname + (ROUTE.test(u.hash) ? u.hash : '');
}

/** The part of a page that names it: the "#" route when there is one, else the path. "/#/ux/tokens" → "/ux/tokens". */
export function routeOfPage(page) {
  const at = String(page || '/'), hash = at.indexOf('#');
  return hash < 0 ? at : at.slice(hash + 1).replace(/^!/, '') || '/';
}

/** What the screen calls a page: "Home", or its route without the leading slash. */
export function pageName(page) {
  const route = routeOfPage(page);
  return route === '/' ? 'Home' : route.replace(/^\/(pages\/)?/, '');
}
