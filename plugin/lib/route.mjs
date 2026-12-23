// Map an edited file to the screen (route) it affects. Next.js app and pages routers, plus a cheap
// "which pages import this component" lookup. No dependencies.
import fs from 'node:fs';
import path from 'node:path';

const ROUTE_FILE = /^(page|layout|template|loading|error|not-found|default)\.(t|j)sx?$/;
const SKIP = /(^|\/)(node_modules|\.next|\.git|dist|build|out|coverage|\.turbo|\.vercel)(\/|$)/;

function appRoot(ws) {
  for (const d of ['app', 'src/app']) if (fs.existsSync(path.join(ws, d))) return d;
  return null;
}
function pagesRoot(ws) {
  for (const d of ['pages', 'src/pages']) if (fs.existsSync(path.join(ws, d))) return d;
  return null;
}
export function routeOfAppDir(relDir) {
  const segs = relDir.split('/').filter(Boolean).filter(s => !/^\(.*\)$/.test(s) && !s.startsWith('@'));
  return '/' + segs.join('/');
}
const isStatic = r => !/\[/.test(r);

let cache = { ws: null, at: 0, pages: [] };
function listPages(ws) {
  if (cache.ws === ws && Date.now() - cache.at < 10000) return cache.pages;
  const out = [];
  const ar = appRoot(ws), pr = pagesRoot(ws);
  const walk = (dir, n = { c: 0 }) => {
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (n.c++ > 4000) return;
      const f = path.join(dir, e.name), rel = path.relative(ws, f);
      if (SKIP.test(rel)) continue;
      if (e.isDirectory()) walk(f, n);
      else if (/\.(t|j)sx?$/.test(e.name)) out.push(rel);
    }
  };
  if (ar) walk(path.join(ws, ar));
  if (pr) walk(path.join(ws, pr));
  cache = { ws, at: Date.now(), pages: out };
  return out;
}
function routeOfFile(ws, rel) {
  const ar = appRoot(ws), pr = pagesRoot(ws), base = path.basename(rel);
  if (ar && rel.startsWith(ar + '/') && ROUTE_FILE.test(base)) {
    const route = routeOfAppDir(path.dirname(rel).slice(ar.length));
    const kind = base.split('.')[0];
    return { route, kind, scope: kind === 'page' ? 'this screen' : `every screen under ${route}` };
  }
  if (pr && rel.startsWith(pr + '/') && !/(^|\/)_(app|document)\./.test(rel) && !rel.includes('/api/')) {
    let r = rel.slice(pr.length).replace(/\.(t|j)sx?$/, '').replace(/\/index$/, '') || '/';
    return { route: r || '/', kind: 'page', scope: 'this screen' };
  }
  return null;
}

// Every page a change to this file can reach. A stylesheet that maps to no page reaches all of them, and a layout
// reaches everything under it: those are the changes most likely to move something nobody was looking at.
export function reachOf(ws, file, screen) {
  const style = /\.(css|scss|sass|less)$/.test(file), wraps = /(^|\/)(layout|template)\.(t|j)sx?$/.test(file);
  if (!(style && !screen.routes?.length) && !wraps) return screen.routes || [];
  const all = [...new Set(listPages(ws).map(f => routeOfFile(ws, f)).filter(r => r?.kind === 'page').map(r => r.route))].sort();
  const under = wraps ? screen.routes?.[0] : null;
  return under && under !== '/' ? all.filter(r => r === under || r.startsWith(under + '/')) : all;
}

export function screenFor(ws, file) {
  const rel = path.relative(ws, file);
  if (rel.startsWith('..')) return { label: 'outside the workspace', routes: [] };
  const direct = routeOfFile(ws, rel);
  if (direct) return { label: `${direct.route} (${direct.kind}.${rel.split('.').pop()}, ${direct.scope})`, routes: [direct.route], staticRoute: isStatic(direct.route) ? direct.route : null, file: rel, primary: direct.route, kind: direct.kind };
  if (/\.(css|scss|sass|less)$/.test(rel)) {
    const g = /global/i.test(rel) || /app\/globals\.css$/.test(rel);
    return { label: g ? `global styles (every screen): ${rel}` : `styles: ${rel}`, routes: [], staticRoute: null, file: rel, kind: 'style' };
  }
  // A component: climb the imports until they reach pages. A page two or three files away still counts.
  const found = pagesUsing(ws, rel);
  const own = ownRoute(ws, rel);
  const routes = [...new Set([...(own && (!found.length || found.includes(own)) ? [own] : []), ...found])];
  const stem = path.basename(rel).replace(/\.(t|j)sx?$/, '');
  return {
    label: routes.length ? `component ${stem} (${rel}), used on ${routes.join(', ')}` : `component or module ${rel}`,
    routes, staticRoute: routes.find(isStatic) || null, file: rel, primary: routes.find(isStatic) || routes[0] || null, kind: 'component',
  };
}

const CODE = /\.(t|j)sx?$/;
let graph = { ws: null, at: 0, users: new Map() };
// Who imports whom, for every source file: file -> the files that import it.
function importers(ws) {
  if (graph.ws === ws && Date.now() - graph.at < 10000) return graph.users;
  const files = [];
  const walk = dir => {
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (files.length > 3000) return;
      const f = path.join(dir, e.name), rel = path.relative(ws, f);
      if (SKIP.test(rel) || e.name.startsWith('.')) continue;
      if (e.isDirectory()) walk(f); else if (CODE.test(e.name)) files.push(rel);
    }
  };
  walk(ws);
  const known = new Set(files), users = new Map();
  const resolve = (from, spec) => {
    const bases = spec.startsWith('.') ? [path.join(path.dirname(from), spec)] : /^[@~]\//.test(spec) ? [spec.slice(2), 'src/' + spec.slice(2)] : [];
    for (const base of bases) for (const tail of ['', '.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts', '/index.jsx', '/index.js']) if (known.has(path.normalize(base + tail))) return path.normalize(base + tail);
    return null;
  };
  for (const f of files) {
    let src = ''; try { src = fs.readFileSync(path.join(ws, f), 'utf8'); } catch { continue; }
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      const to = resolve(f, m[1]);
      if (to && to !== f) { if (!users.has(to)) users.set(to, new Set()); users.get(to).add(f); }
    }
  }
  graph = { ws, at: Date.now(), users };
  return users;
}
// Nearest pages first.
function pagesUsing(ws, rel) {
  const users = importers(ws), seen = new Set([rel]), out = [];
  let layer = [rel];
  for (let depth = 0; depth < 6 && layer.length && out.length < 6; depth++) {
    const next = [];
    for (const f of layer) for (const u of users.get(f) || []) {
      if (seen.has(u)) continue;
      seen.add(u);
      const rf = routeOfFile(ws, u);
      if (rf) out.push(rf.route); else next.push(u);
    }
    layer = next;
  }
  return [...new Set(out)];
}
// A file kept inside a page's folder belongs to that page.
function ownRoute(ws, rel) {
  const ar = appRoot(ws);
  if (!ar || !rel.startsWith(ar + '/')) return null;
  for (let dir = path.dirname(rel); dir.startsWith(ar); dir = path.dirname(dir)) {
    if (['page.tsx', 'page.jsx', 'page.ts', 'page.js'].some(f => fs.existsSync(path.join(ws, dir, f)))) return routeOfAppDir(dir.slice(ar.length));
    if (dir === ar) break;
  }
  return null;
}

// The screens a set of changed files is about. Page files name their screens outright; without any, the
// screens that use the first shared file, labs last.
const labs = r => /^\/(proto|labs?)(\/|$)/.test(r);
export function screensOf(ws, files) {
  const ui = files.filter(f => /\.(tsx|jsx|ts|js|mjs|vue|svelte|astro|html|css|scss)$/.test(f) && !path.relative(ws, f).startsWith('.context'));
  const direct = [...new Set(ui.map(f => routeOfFile(ws, path.relative(ws, f))).filter(r => r && r.kind === 'page').map(r => r.route))];
  if (direct.length) return { screens: direct.sort((a, b) => labs(a) - labs(b)).slice(0, 6), also: 0 };
  for (const f of ui) {
    const routes = (screenFor(ws, f).routes || []).slice().sort((a, b) => labs(a) - labs(b));
    if (routes.length) return { screens: [routes[0]], also: routes.length - 1 };
  }
  return { screens: [], also: 0 };
}

// Text and class hints for finding the edited element in the DOM.
export function elementHints(text) {
  if (!text) return { texts: [], classes: [] };
  const texts = new Set(), classes = new Set();
  for (const m of text.matchAll(/>([^<>{}]{3,80})</g)) { const t = m[1].trim(); if (t.length >= 3 && /[A-Za-z]{3}/.test(t)) texts.add(t); }
  for (const m of text.matchAll(/(?:^|[\s>])([A-Z][^<>{}=;\n"]{6,80})(?=\s*(?:\{|<|$))/gm)) { const t = m[1].trim(); if (/\s/.test(t)) texts.add(t); }
  for (const m of text.matchAll(/["'`]([^"'`<>{}\n]{4,80})["'`]/g)) { const t = m[1].trim(); if (/\s/.test(t) && /[A-Za-z]{3}/.test(t) && !/[:\/]{2}|^[\w-]+(\s[\w-:\[\]\/.]+)+$/.test(t)) texts.add(t); }
  for (const m of text.matchAll(/className=["'`{]+([^"'`}]+)/g)) for (const c of m[1].split(/\s+/)) if (/^[A-Za-z][\w-]{2,}$/.test(c)) classes.add(c);
  return { texts: [...texts].slice(0, 6), classes: [...classes].slice(0, 6) };
}
