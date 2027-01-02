// Backstage daemon, M0.2. One per user. Binds 127.0.0.1 only (FR-49).
// Live timeline of every step, before and after frames for every file change (Claude, Claude via a
// command, or you), and the hold: Claude's Edit and Write wait for the user's OK, and a reject restores
// the file exactly.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sampleStyles, SAMPLE_CAP } from './sample.mjs';
import { screenFor, screensOf, reachOf, elementHints } from './route.mjs';
import { others, summary, BEFORE_MS } from './spread.mjs';
import { unifiedDiff, diffStats } from './diff.mjs';
import { launchBrowser } from './browser.mjs';
import { workspacePorts, isLocalHost } from './target.mjs';
import { createSteer } from './steer.mjs';
import { createVersions } from './versions.mjs';
import { createLive } from './live.mjs';
import { act } from './act.mjs';
import { saved, keep, forget, forgetAll } from './saved.mjs';
import { sweep, leftInProject, removeFolderLeft, KEEP_DAYS } from './retain.mjs';
import { createSeen, CSP } from './seen.mjs';
import { createUsage } from './usage.mjs';
import { fabScript, fabPage } from './fab.mjs';
import { DEV_TOOLS, ERROR_MARKS } from './devtools.mjs';
import { skillsFor } from './skills.mjs';
import { createShip } from './ship.mjs';
import { createTrails, loadedFrom, requestsOf } from './trail.mjs';
import { attribute, helpersOf } from './helpers.mjs';
import { saveLayers, describePick, describeLive } from './layers.mjs';
import { describeMeasure } from './measure.mjs';
import * as spend from './spend.mjs';
import * as models from './models.mjs';
import { createResume } from './resume.mjs';
import { startApp, startSays } from './start.mjs';
import { routeOfPage } from './page.mjs';
import * as jev from './jev.mjs';
import { turns } from './turns.mjs';
import { boxFrom, spotChanged, around, TINY, LEAST } from './proof.mjs';
import { crop, whole, film, moment, caption, saveShot, boxIn, viewIn } from './snap.mjs';
import { colourCheck } from './checks.mjs';
import { readFirst, docsOf, designLink, designAddress, designRoutes, linkFor, lookAgain, ROUNDS, ROUND_MS } from './gate.mjs';
import { HOST, DEFAULT_PORT, VERSION, compareVersions, HEADER, p, ensureHome, lockdown, readJSON, writeJSON, diag, wsConfig, loadConfig, saveConfig, normWs, alive, branchOf, wsKey, safeSid, inSessions, projectId, repoOf } from './common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
// QA mode (screen/qa.mjs): the screen is served from the folder the watcher builds into, and every open page is told
// when a build lands, or fails, so it reloads by itself. Off unless started that way: the installed one never does this.
const SCREEN_DIR = process.env.BACKSTAGE_SCREEN_DIR || path.join(here, 'screen');
const QA = process.env.BACKSTAGE_QA === '1';
const qaPages = new Set();
const qaState = () => { try { return fs.readFileSync(path.join(SCREEN_DIR, 'qa.json'), 'utf8'); } catch { return '{"n":0,"error":null}'; } };
if (QA) {
  let wait;
  try { fs.watch(SCREEN_DIR, { persistent: false }, () => { clearTimeout(wait); wait = setTimeout(() => { const now = qaState(); for (const r of qaPages) r.write(`data: ${now}\n\n`); }, 80); }); } catch {}
}
// What a QA page runs: reload on a new build, and say so plainly when a build fails.
const QA_SCRIPT = `<script>(() => { let n; const bar = document.createElement('div'); bar.setAttribute('role', 'status'); bar.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:2147483647;padding:.5em 1em;font:inherit;background:Mark;color:MarkText'; const es = new EventSource('/qa/reload'); es.onmessage = m => { const s = JSON.parse(m.data); if (s.error) { bar.textContent = 'The screen did not build, so this is the last good version: ' + s.error; document.body.append(bar); return; } bar.remove(); if (n === undefined) { n = s.n; return; } if (s.n !== n) location.reload(); }; })()</script>`;
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit']);
const IGNORE = /(^|\/)(\.backstage|node_modules|\.next|\.git|\.turbo|\.vercel|\.cache|dist|build|out|coverage|\.svelte-kit|\.nuxt|\.output|\.parcel-cache|\.DS_Store)(\/|$)|(\.swp|\.swx|~|\.tmp|\.tsbuildinfo|\.log)$|\.tmp\.\d+/;
const QUIET_MS = 400, CHANGE_WAIT_MS = 3000, SETTLE_MAX_MS = 6000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
ensureHome();
// §5.8: what an earlier version wrote with open permissions is made private now, once, at start.
{ const n = lockdown(); if (n) diag('private', { repaired: n }); }
// Before a workspace meant a folder on a branch, it meant the folder. What was kept for a folder is taken to
// belong to the branch that folder is on now, once, so nothing is lost; any other branch starts clean.
(function adopt() {
  if (fs.existsSync(p('branches.json'))) return;
  let chats = []; try { chats = fs.readdirSync(p('sessions')); } catch {}
  for (const sid of chats) {
    const file = p('sessions', sid, 'rows.json'), saved = readJSON(file, null);
    if (saved?.ws && saved.branch === undefined) { saved.branch = branchOf(saved.ws); const was = fs.statSync(file); writeJSON(file, saved); fs.utimesSync(file, was.atime, was.mtime); }
  }
  for (const name of ['screens.json', 'ship.json']) {
    const data = readJSON(p(name), null);
    if (!data) continue;
    for (const ws of Object.keys(data)) { const b = ws.includes('#') ? '' : branchOf(ws); if (b) { data[wsKey(ws, b)] = data[ws]; delete data[ws]; } }
    writeJSON(p(name), data);
  }
  writeJSON(p('branches.json'), { adoptedAt: Date.now() });
})();
let V = readJSON(p('versions.json'), {}); // workspace -> screen key -> number of applied changes (version 1.0.N)


// ---------------- screens: name, version, design decisions ----------------
const cap1 = w => w ? w[0].toUpperCase() + w.slice(1) : w;
function routeName(page) {
  // An app that keeps its pages after a "#" is named by that part: "/#/ux/tokens" reads "Ux / Tokens".
  const route = routeOfPage(page).split('?')[0];
  if (!route || route === '/') return 'Home';
  return route.split('/').filter(Boolean).map(sg => cap1(sg.replace(/[-_]+/g, ' ').replace(/^\[(.*)\]$/, '$1'))).join(' / ');
}
function screenMeta(wsPath, file, scr) {
  scr = scr || screenFor(wsPath, file);
  const rel = scr.file || path.relative(wsPath, file);
  const route = scr.primary || scr.routes?.[0] || null;
  if (scr.kind === 'style') return { screenKey: 'style:' + rel, screenName: /global/i.test(rel) ? 'Global styles' : path.basename(rel), screenSub: /global/i.test(rel) ? `${rel} · every screen` : rel, route: null, screenKind: 'style' };
  if (route) return { screenKey: route, screenName: routeName(route), screenSub: `${route} · ${rel}${scr.kind && scr.kind !== 'page' ? (scr.kind === 'component' ? ' (component)' : ` (${scr.kind})`) : ''}`, route, screenKind: scr.kind || 'page' };
  if (!scr.kind) return { screenKey: 'outside', screenName: 'Outside the workspace', screenSub: rel, route: null, screenKind: 'other' };
  return { screenKey: 'file:' + rel, screenName: path.basename(rel).replace(/\.(t|j)sx?$/, ''), screenSub: rel, route: null, screenKind: 'component' };
}
const peekN = (wsPath, key, isNew) => { const n = V[wsPath]?.[key]; return n === undefined ? (isNew ? 0 : 1) : n + 1; };
function bumpVersion(row, wsPath) {
  if (!row.screenKey) return;
  const n = peekN(wsPath, row.screenKey, row.newScreen);
  (V[wsPath] ||= {})[row.screenKey] = n; writeJSON(p('versions.json'), V);
  row.versionN = n; row.version = `1.0.${n}`; row.versionPending = false;
}
const currentVersion = (wsPath, key) => `1.0.${V[wsPath]?.[key] ?? 0}`;
function designChips(files, element) {
  const chips = [], seen = new Set();
  const add = (kind, value, src = 'declared') => { const k = kind + '|' + value; if (seen.has(k) || chips.length >= 16) return; seen.add(k); chips.push({ kind, value, src }); };
  const added = (files || []).flatMap(f => String(f.diff || '').split('\n').filter(l => l[0] === '+' && !l.startsWith('+++')).map(l => l.slice(1)));
  const cn = '(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)';
  const colourRe = new RegExp(`^(?:text|bg|border|ring|fill|stroke|from|to|via|accent|outline|divide)-(?:${cn}-\\d{2,3}|white|black|transparent|current|\\[#[0-9a-fA-F]{3,8}\\]|\\[var\\(--[\\w-]+\\)\\])(?:\\/\\d+)?$`);
  for (const line of added) {
    for (const tok of line.split(/[\s"'`{}]+/)) {
      const t = tok.replace(/^(?:[a-z0-9-]+:)+/, '');
      if (/^(font-(sans|serif|mono|thin|extralight|light|normal|medium|semibold|bold|extrabold|black)|text-(xs|sm|base|lg|xl|[2-9]xl)|leading-\S+|tracking-\S+)$/.test(t)) add('font', t);
      else if (colourRe.test(t)) add('colour', t);
      else if (/^-?(p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y)-(\d+(\.\d+)?|px|auto|\[[^\]]+\])$/.test(t)) add('spacing', t);
      else if (/^rounded(-(none|sm|md|lg|xl|2xl|3xl|full|\[[^\]]+\]))?$/.test(t)) add('radius', t);
    }
    const m = line.match(/^\s*(--[\w-]+|[a-z-]+)\s*:\s*([^;{}]+?);?\s*$/);
    if (m) {
      const [, prop, v] = m;
      if (/^(font-family|font-size|font-weight|line-height|letter-spacing)$/.test(prop)) add('font', `${prop}: ${v}`);
      else if (/^(color|background|background-color|border-color|fill|stroke|outline-color)$/.test(prop) || (prop.startsWith('--') && /^(#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(|oklch\()/.test(v))) add('colour', `${prop}: ${v}`);
      else if (/^(padding|margin|gap|row-gap|column-gap|(padding|margin)-[a-z]+)$/.test(prop)) add('spacing', `${prop}: ${v}`);
      else if (prop === 'border-radius') add('radius', `${prop}: ${v}`);
    }
  }
  const c = element && element.computed;
  if (c) {
    if (c.fontSize) add('font', `${c.fontSize} / ${c.fontWeight}${c.fontFamily ? ' ' + c.fontFamily : ''}`, 'rendered');
    if (c.color) add('colour', `text ${c.color}`, 'rendered');
    if (c.background && c.background !== 'rgba(0, 0, 0, 0)') add('colour', `fill ${c.background}`, 'rendered');
    if (c.padding && c.padding !== '0px') add('spacing', `padding ${c.padding}`, 'rendered');
    if (c.radius && c.radius !== '0px') add('radius', `radius ${c.radius}`, 'rendered');
  }
  return chips;
}

// ---------------- state ----------------
const W = new Map();   // workspace path -> workspace state
const S = new Map();   // session id -> session state
const H = new Map();   // hold id (tool_use_id) -> hold
const PRE = new Map(); // tool_use_id -> pre-edit snapshot and before frame
let lastActiveWs = null;

function ws(wsPath) {
  let w = W.get(wsPath);
  if (!w) {
    w = { path: wsPath, latestSid: null, lastFrame: null, bashActive: new Set(), bashEndedAt: 0, claudePaths: new Map(), cache: new Map(), batch: null, queue: Promise.resolve(), target: null, page: null, watcher: null, problem: null, blocked: 0, blockedHosts: new Set() };
    W.set(wsPath, w);
  }
  return w;
}
function session(sid, wsPath) {
  let s = S.get(sid);
  if (!s) {
    const dir = p('sessions', safeSid(sid));
    const saved = readJSON(path.join(dir, 'rows.json'), null);
    s = { branch: saved?.branch ?? null, steerAt: saved?.steerAt || null, idle: saved && typeof saved.idle === 'boolean' ? saved.idle : null, sid, ws: wsPath, rows: saved?.rows || [], spend: saved?.spend || [], home: saved?.home || null, mode: saved?.mode || null, stopped: saved?.stopped || null, seq: saved?.seq || 0, beat: saved?.beat || 0, reqLast: saved?.reqLast || 0, rev: 1, transcriptPath: saved?.transcriptPath || null, since: saved?.since || Date.now(), tailOffset: saved?.tailOffset || 0, tailTp: saved?.tailTp || null, tail: null, lastActive: Date.now(), dir, saveTimer: null };
    fs.mkdirSync(path.join(dir, 'frames'), { recursive: true, mode: 0o700 });
    fs.mkdirSync(path.join(dir, 'decisions'), { recursive: true, mode: 0o700 });
    S.set(sid, s);
  }
  if (wsPath && !s.ws) s.ws = wsPath;
  return s;
}
// claim: whether the viewer should now follow this chat. A chat that has only started has done nothing yet.
function touch(sid, wsPath, transcriptPath, claim = true) {
  if (!sid) return null;
  const s = session(sid, wsPath);
  s.lastActive = Date.now();
  if (transcriptPath) s.transcriptPath = transcriptPath;
  const w = ws(s.ws || wsPath);
  if (claim || !w.latestSid) w.latestSid = sid;
  lastActiveWs = w.path;
  startWatcher(w);
  return s;
}
const writeRows = s => writeJSON(path.join(s.dir, 'rows.json'), { sid: s.sid, ws: s.ws, branch: s.branch, rows: s.rows, spend: s.spend || [], home: s.home || null, mode: s.mode || null, stopped: s.stopped || null, seq: s.seq, beat: s.beat, reqLast: s.reqLast || 0, steerAt: s.steerAt, idle: s.idle, transcriptPath: s.transcriptPath, since: s.since, tailOffset: s.tailOffset, tailTp: s.tailTp });
function save(s) {
  s.rev++;
  clearTimeout(s.saveTimer);
  s.saveTimer = setTimeout(() => writeRows(s), 300);
}
function addRow(s, row) {
  row.id = ++s.seq; row.t = row.t || Date.now(); row.beat = s.beat;
  s.rows.push(row);
  // Over the cap, drop old narration and steps before any file change.
  while (s.rows.length > 2000) { const i = s.rows.findIndex(r => r.type !== 'edit' && r.type !== 'change'); s.rows.splice(Math.max(0, i), 1); }
  save(s);
  return row;
}
function enqueue(w, job) {
  const next = w.queue.then(job).catch(e => {
    w.problem = e && e.errors ? 'No screenshot browser, so no frames. Run /backstage to install it.' : `Screenshot failed: ${String(e && e.message || e).split('\n')[0].slice(0, 200)}`;
    for (const s of S.values()) if (s.ws === w.path) s.rev++;
    diag('capture_failed', { ws: w.path, error: String(e && e.stack || e) });
  });
  w.queue = next.catch(() => {});
  return next;
}

// ---------------- browser ----------------
let browser = null, browserHosts = '', diffPage = null;
// Outside hosts fail to resolve in the browser itself, which also covers redirects that request routing misses.
function resolverArgs(allow) {
  const keep = ['localhost', '*.localhost', '127.0.0.1', '::1', ...allow];
  return [`--host-resolver-rules=MAP * ~NOTFOUND, ${keep.map(h => 'EXCLUDE ' + h).join(', ')}`];
}
async function getBrowser(allow = []) {
  const wanted = [...new Set([...browserHosts.split(',').filter(Boolean), ...allow])].sort().join(',');
  if (browser && browser.isConnected() && wanted === browserHosts) return browser;
  if (browser) { await browser.close().catch(() => {}); browser = null; for (const w of W.values()) w.page = null; }
  try {
    const r = await launchBrowser(resolverArgs(wanted.split(',').filter(Boolean)));
    browser = r.browser; browserHosts = wanted; diffPage = null;
    diag('browser', { how: r.how, version: browser.version() });
    return browser;
  } catch (e) {
    diag('no_browser', { errors: e.errors || [String(e)] });
    throw e;
  }
}
async function probe(url) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(800) }); return (r.headers.get('content-type') || '').includes('text/html'); } catch { return false; }
}
// Backstage never frames another Backstage as your app. QA mode is the one place that is wanted: its pass-through port is let by.
const QA_APP_PORT = Number(process.env.BACKSTAGE_QA_APP_PORT) || 0;
const isBackstage = async port => port !== QA_APP_PORT && (live.ownsPort(port) || /-m\d/.test((await healthOf(port, 600))?.version || ''));
async function resolveTarget(w, env) {
  if (w.target && Date.now() - w.target.at < 30000 && w.target.url) return w.target;
  const cfg = wsConfig(w.path);
  let t = { url: null, how: 'none' };
  // Backstage is never its own app: shown inside itself it would nest without end. A preview works on a copy
  // of the settings, and the copy can hold the very address the preview is served from.
  const own = u => { try { return Number(new URL(u).port) === server.address()?.port; } catch { return false; } };
  if (cfg.url && !own(cfg.url)) t = { url: cfg.url, how: 'config.url' };
  else {
    const base = Number(env?.CONDUCTOR_PORT || w.conductorPort);
    if (base) w.conductorPort = base;
    const own = workspacePorts(w.path, base);
    const tries = (own || []).map(port => [port, `workspace server:${port}`]);
    if (base) for (let i = 0; i < 10; i++) tries.push([base + i, `CONDUCTOR_PORT+${i}`]);
    // Guess common ports only when we cannot tell whose server is whose: a guess can show another project.
    if (own === null) for (const port of [3000, 5173, 8080]) tries.push([port, `fallback:${port}`]);
    for (const [port, how] of tries) { const u = `http://localhost:${port}/`; if (await probe(u) && !await isBackstage(port)) { t = { url: u, how }; break; } }
  }
  t.at = Date.now();
  w.target = t;
  diag('target', { ws: w.path, url: t.url, how: t.how, CONDUCTOR_PORT: env?.CONDUCTOR_PORT ?? w.conductorPort ?? null });
  return t;
}
// The camera opens your app the way your canvas has it: signed in as you are, with what the app keeps in the
// browser. A paired screen says what that is when a page opens on the canvas (`/kept`); the cookies are the ones
// your browser sent when it opened that page. All of it is held in memory, is never written down or logged, and
// never reaches the agent. When it changes, it is put in place on an empty page at the app's own address, before
// any of the app runs, and the page is then opened afresh.
const BLANK = '/__backstage/blank';
async function asYou(w, e, wantUrl) {
  const k = w.kept;
  if (!k) return;
  const jar = live.cookiesOf(wantUrl), as = k.sig + '|' + JSON.stringify(jar);
  if (e.as === as) return;
  const origin = new URL(wantUrl).origin, ctx = e.page.context();
  await ctx.clearCookies().catch(() => {});
  if (jar.length) await ctx.addCookies(jar.map(c => ({ ...c, url: origin + '/' }))).catch(err => diag('kept_failed', { what: 'cookies', error: String(err).slice(0, 80) }));
  const there = await e.page.goto(origin + BLANK, { waitUntil: 'load', timeout: 20000 }).then(() => true, () => false);
  if (there) await e.page.evaluate(([local, session]) => {
    try { localStorage.clear(); for (const [name, value] of local) localStorage.setItem(name, value); } catch {}
    try { sessionStorage.clear(); for (const [name, value] of session) sessionStorage.setItem(name, value); } catch {}
  }, [k.local, k.session]).catch(() => {});
  e.as = as; e.url = null;
  // Pictures taken before this are of the page as someone else: they are not compared with ones taken after.
  w.asN = (w.asN || 0) + 1;
  diag('kept_used', { local: k.local.length, session: k.session.length, cookies: jar.length });
}
async function getPage(w, wantUrl) {
  const allow = wsConfig(w.path).allow;
  const b = await getBrowser(allow);
  if (!w.page || w.page.page.isClosed()) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    // Only this machine and the hosts allowed for this workspace.
    const outside = u => /^(https?|wss?):$/.test(u.protocol) && !isLocalHost(u.hostname) && !wsConfig(w.path).allow.includes(u.hostname);
    const block = u => { w.blocked++; w.blockedHosts.add(u.hostname); };
    await ctx.route(outside, route => { block(new URL(route.request().url())); return route.abort(); });
    await ctx.routeWebSocket(outside, sock => { block(new URL(sock.url())); sock.close(); });
    // An empty page at the app's own address, answered here and never by the app (see asYou).
    await ctx.route(u => u.pathname === BLANK, route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title></title>' }));
    const page = await ctx.newPage();
    await watchPage(page);
    w.page = { page, cdp: await ctx.newCDPSession(page), url: null };
  }
  const e = w.page;
  if (wantUrl) await asYou(w, e, wantUrl);
  if (wantUrl && e.url !== wantUrl) {
    // Remember the address only if it loaded, so a server that was down is tried again.
    e.url = await e.page.goto(wantUrl, { waitUntil: 'load', timeout: 20000 }).then(() => wantUrl, err => { diag('navigate_failed', { url: wantUrl, error: String(err) }); return null; });
  }
  return e;
}
// When the page last changed, leaving out what keeps changing by itself (a clock, a ticker): an element that has
// changed four times in five seconds is not news. And whether the page holds a live connection, which is how hot
// reload reaches it.
async function watchPage(page) {
  page.on('websocket', () => { page.bsLive = true; });
  page.on('request', r => {
    if (r.resourceType() === 'eventsource') page.bsLive = true;
    else if (r.isNavigationRequest() && r.frame() === page.mainFrame()) page.bsLive = false;
  });
  await page.addInitScript(() => {
    const beats = new WeakMap();
    window.__bsLast = Date.now();
    new MutationObserver(list => {
      const now = Date.now();
      for (const node of new Set(list.map(m => (m.type === 'characterData' ? m.target.parentNode : m.target)))) {
        const times = [...(beats.get(node) || []).filter(t => now - t < 5000), now].slice(-4);
        beats.set(node, times);
        if (times.length < 4) window.__bsLast = now;
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
}
async function settle(page, sinceMs) {
  const t0 = Date.now();
  // Wait for the edit to reach the page (HMR or reload), at most CHANGE_WAIT_MS.
  if (sinceMs) {
    while (Date.now() - t0 < CHANGE_WAIT_MS) {
      // With no live connection nothing can bring the edit in, so what moves meanwhile is not it.
      const last = page.bsLive ? await page.evaluate(() => window.__bsLast || 0).catch(() => Date.now()) : 0;
      if (last > sinceMs) break;
      await sleep(100);
    }
    // Nothing arrived: the server may not hot reload, so load the page again.
    if (Date.now() - t0 >= CHANGE_WAIT_MS) await page.reload({ waitUntil: 'load', timeout: 20000 }).catch(() => {});
  } else await sleep(100);
  const t1 = Date.now();
  while (Date.now() - t1 < SETTLE_MAX_MS - CHANGE_WAIT_MS) {
    const quiet = await page.evaluate(() => Date.now() - (window.__bsLast || 0)).catch(() => 0);
    if (quiet >= QUIET_MS) break;
    await sleep(100);
  }
  return Date.now() - t0;
}
async function overlay(page) {
  return page.evaluate(() => {
    const vite = document.querySelector('vite-error-overlay');
    // Vite's overlay keeps its message and the file apart from its stylesheet: read those, not the whole shadow root.
    if (vite) { const q = c => (vite.shadowRoot?.querySelector(c)?.textContent || '').replace(/\s+/g, ' ').trim(); return { present: true, kind: 'vite', text: [q('.message-body'), q('.file')].filter(Boolean).join(' · ').slice(0, 300) }; }
    for (const portal of document.querySelectorAll('nextjs-portal')) {
      const r = portal.shadowRoot; if (!r) continue;
      const dlg = r.querySelector('[data-nextjs-dialog], [data-nextjs-dialog-overlay], [data-nextjs-error-overlay-nav], .nextjs-container-errors-header');
      if (dlg) return { present: true, kind: 'nextjs', text: (dlg.textContent || '').replace(/\s+/g, ' ').slice(0, 300) };
    }
    return { present: false, kind: null };
  }).catch(e => ({ present: false, kind: 'eval-failed', text: String(e) }));
}
// A picture is of the page at rest. What is still on its way in (a toolbar sliding up, a button fading in) is
// let finish first, and what never ends (a spinner, a playing video) is held at its start for the picture and then let go. A page
// photographed twice with nothing changed in between is then the same picture, so nothing is marked as changed.
const REST_MS = 1500;
const rest = (page, on) => page.evaluate(async ([on, max]) => {
  const all = () => document.getAnimations().filter(a => a.effect);
  if (!on) {
    for (const [a, t] of window.__bsHeld || []) { try { a.currentTime = t; a.play(); } catch {} }
    for (const [v, t] of window.__bsFilms || []) { try { v.currentTime = t; v.play().catch(() => {}); } catch {} }
    window.__bsHeld = window.__bsFilms = null; return;
  }
  window.__bsFilms = [];
  await Promise.all([...document.querySelectorAll('video')].filter(v => !v.paused).map(v => {
    window.__bsFilms.push([v, v.currentTime]); v.pause();
    return new Promise(done => { v.addEventListener('seeked', done, { once: true }); setTimeout(done, 500); try { v.currentTime = 0; } catch { done(); } });
  }));
  const ends = a => Number.isFinite(a.effect.getComputedTiming().endTime);
  await Promise.race([Promise.all(all().filter(a => a.playState === 'running' && ends(a)).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, max))]);
  window.__bsHeld = [];
  for (const a of all()) if (a.playState === 'running' && !ends(a)) { try { window.__bsHeld.push([a, a.currentTime]); a.pause(); a.currentTime = 0; } catch {} }
  // Let the held frame be drawn before the picture.
  await Promise.race([new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), new Promise(r => setTimeout(r, 200))]);
}, [on, REST_MS]).catch(() => {});
// Motion a script drives (a canvas, a GIF, an intro fading in) cannot be held like that, so the camera looks again
// until the page stops. What is still moving after that is noted with the picture and is never compared.
const LOOK_MS = 120, INTRO_MS = 1500, MOVING_MS = 3000, CELL = 8;
async function atStill(e) {
  const snap = async () => Buffer.from((await e.cdp.send('Page.captureScreenshot', { format: 'webp', quality: 80 })).data, 'base64');
  const t0 = Date.now(), moved = new Set();
  let buf = await snap();
  for (;;) {
    await sleep(LOOK_MS);
    const next = await snap(), d = next.equals(buf) ? null : await regionDiff(buf, next, { cells: true });
    buf = next;
    if (!d?.changed) return { buf };
    const age = Date.now() - t0, wide = Math.ceil(d.width / CELL);
    // What moved early may be an intro that finishes, so only what is still moving later is set aside, a cell round.
    if (age > INTRO_MS) for (const c of d.at) for (const dy of [-wide, 0, wide]) for (const dx of [-1, 0, 1]) if (c + dy + dx >= 0) moved.add(c + dy + dx);
    if (age > MOVING_MS) {
      const bits = Buffer.alloc(Math.ceil(wide * Math.ceil(d.height / CELL) / 8));
      for (const c of moved) if (c >> 3 < bits.length) bits[c >> 3] |= 1 << (c & 7);
      return { buf, moving: bits.toString('base64') };
    }
  }
}
// What was moving when a kept picture was taken.
const movingOf = f => (f?.file ? readJSON(p('sessions', f.sid, 'frames', f.file + '.json'), null)?.moving : null) || null;
async function shot(w, s, tag, { exact } = {}) {
  const e = w.page;
  const t0 = Date.now();
  // What your framework adds while you develop (the Next.js badge) is not your app, and when it moves it looks
  // like a change. It is left out of the picture, unless it is showing an error, which is what should be seen.
  // Removed from the page's layout (display), not just made invisible, because a tool's own styles can make its
  // parts visible again inside a shadow root. Every tool in plugin/lib/devtools.mjs is covered, not only Next.js.
  const hush = on => e.page.evaluate(([on, tools, errors]) => {
    for (const el of document.querySelectorAll(tools.join(','))) {
      if (on && el.shadowRoot?.querySelector(errors)) continue;
      if (on) { if (el.dataset.bsHushed === undefined) { el.dataset.bsHushed = el.style.display; el.style.setProperty('display', 'none', 'important'); } }
      else if (el.dataset.bsHushed !== undefined) { el.style.display = el.dataset.bsHushed; delete el.dataset.bsHushed; }
    }
  }, [on, DEV_TOOLS, ERROR_MARKS]).catch(() => {});
  await hush(true);
  // `exact` asks for a lossless copy too, for comparing. A blinking text cursor would differ, so it is not drawn.
  const caret = on => e.page.evaluate(on => { if (on) { const st = document.createElement('style'); st.id = '__bsCaret'; st.textContent = '*{caret-color:transparent!important}'; document.documentElement.append(st); } else document.getElementById('__bsCaret')?.remove(); }, on).catch(() => {});
  let seen, png; try { await caret(true); await rest(e.page, true); seen = await atStill(e); if (exact) png = Buffer.from((await e.cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'); } finally { await rest(e.page, false); await caret(false); await hush(false); }
  const buf = seen.buf;
  const file = `${Date.now()}-${tag}.webp`;
  fs.writeFileSync(path.join(s.dir, 'frames', file), buf, { mode: 0o600 });
  await saveLayers(e.page, path.join(s.dir, 'frames', file));
  if (seen.moving) { const j = path.join(s.dir, 'frames', file + '.json'); writeJSON(j, { ...readJSON(j, {}), moving: seen.moving }); }
  const pageUrl = e.page.url();
  // The browser's own error page (the app was down) is not a picture of the app: it is kept so it can be seen, but it
  // is never a change, never a "before", and never the last picture of that screen.
  const down = pageUrl.startsWith('chrome-error:');
  const f = { sid: s.sid, file, bytes: buf.length, ms: Date.now() - t0, url: pageUrl, at: Date.now(), width: 1440, height: 900, ...(down ? { down: true } : {}), ...(w.asN ? { as: w.asN } : {}) };
  if (!down) { w.lastFrame = f; w.problem = null; (w.framesByUrl ||= new Map()).set(pageUrl, f); }
  s.rev++;
  diag('frame', { tag, bytes: buf.length, url: pageUrl });
  return { f, buf, png };
}
// Stay on the page Backstage is already on, unless the dev server moved.
const stayOn = (w, base) => w.page?.url && new URL(w.page.url).origin === new URL(base).origin ? w.page.url : base;
const APP_DOWN = 'The app was not running when this was photographed, so there is no picture of it.';
const NO_SERVER = 'No dev server running from this project, so no frames. Start it, or use /backstage url http://localhost:PORT/';
// Changed region between two frames, computed in a blank page of the same browser (8 px cells).
async function regionDiff(bufA, bufB, { ignore = [], cells: wantCells = false } = {}) {
  if (!bufA || !bufB) return null;
  const b = await getBrowser();
  if (!diffPage || diffPage.isClosed()) diffPage = await (await b.newContext()).newPage();
  return diffPage.evaluate(async ([a, c, skip, wantCells]) => {
    const maps = skip.filter(Boolean).map(m => Uint8Array.from(atob(m), ch => ch.charCodeAt(0)));
    const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const [ia, ib] = await Promise.all([load(a), load(c)]);
    const Wd = Math.min(ia.width, ib.width), Ht = Math.min(ia.height, ib.height);
    const px = img => { const cv = document.createElement('canvas'); cv.width = Wd; cv.height = Ht; const g = cv.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, Wd, Ht).data; };
    const A = px(ia), B = px(ib), C = 8;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, cells = 0;
    const cw = Math.ceil(Wd / C), ch = Math.ceil(Ht / C), hit = new Uint8Array(cw * ch), kept = new Uint8Array(cw * ch);
    for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
      let strong = 0, k = cy * cw + cx;
      if (maps.some(m => m[k >> 3] & (1 << (k & 7)))) continue;
      for (let y = cy * C; y < Math.min(Ht, cy * C + C); y++) for (let x = cx * C; x < Math.min(Wd, cx * C + C); x++) {
        const i = (y * Wd + x) * 4;
        if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 60) strong++;
      }
      if (strong >= 3) hit[cy * cw + cx] = 1;
    }
    // keep cells with a changed neighbour (antialiasing alone rarely makes two adjacent cells)
    for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
      if (!hit[cy * cw + cx]) continue;
      const nb = (hit[cy * cw + cx - 1] && cx > 0) || (hit[cy * cw + cx + 1] && cx < cw - 1) || (cy > 0 && hit[(cy - 1) * cw + cx]) || (cy < ch - 1 && hit[(cy + 1) * cw + cx]);
      if (!nb) continue;
      cells++; kept[cy * cw + cx] = 1; x0 = Math.min(x0, cx * C); y0 = Math.min(y0, cy * C); x1 = Math.max(x1, cx * C + C); y1 = Math.max(y1, cy * C + C);
    }
    if (!cells) return { changed: false, cells: 0, width: Wd, height: Ht };
    // The spots that really changed: kept cells within two cells of each other (16 px) are one spot, and each
    // spot is the box round its own cells. A change in two places gives two spots, not one box over the gap.
    const GAP = 2, seen = new Uint8Array(cw * ch), found = [];
    for (let s = 0; s < cw * ch; s++) {
      if (!kept[s] || seen[s]) continue;
      let sx0 = 1e9, sy0 = 1e9, sx1 = -1, sy1 = -1, n = 0; const todo = [s]; seen[s] = 1;
      while (todo.length) {
        const k = todo.pop(), kx = k % cw, ky = (k - kx) / cw; n++;
        sx0 = Math.min(sx0, kx); sy0 = Math.min(sy0, ky); sx1 = Math.max(sx1, kx); sy1 = Math.max(sy1, ky);
        for (let dy = -GAP; dy <= GAP; dy++) for (let dx = -GAP; dx <= GAP; dx++) {
          const nx = kx + dx, ny = ky + dy;
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
          const m = ny * cw + nx; if (kept[m] && !seen[m]) { seen[m] = 1; todo.push(m); }
        }
      }
      found.push({ x: sx0 * C, y: sy0 * C, w: Math.min(Wd, sx1 * C + C) - sx0 * C, h: Math.min(Ht, sy1 * C + C) - sy0 * C, n });
    }
    // More than sixteen and the closest are joined, never dropped: a change left out would sit under the dim.
    const gapOf = (p, q) => Math.hypot(Math.max(0, p.x - (q.x + q.w), q.x - (p.x + p.w)), Math.max(0, p.y - (q.y + q.h), q.y - (p.y + p.h)));
    while (found.length > 16) {
      let bi = 0, bj = 1, best = Infinity;
      for (let i = 0; i < found.length; i++) for (let j = i + 1; j < found.length; j++) { const d = gapOf(found[i], found[j]); if (d < best) { best = d; bi = i; bj = j; } }
      const p = found[bi], q = found[bj], x = Math.min(p.x, q.x), y = Math.min(p.y, q.y);
      found.splice(bj, 1); found[bi] = { x, y, w: Math.max(p.x + p.w, q.x + q.w) - x, h: Math.max(p.y + p.h, q.y + q.h) - y, n: p.n + q.n };
    }
    const spots = found.sort((p, q) => q.n - p.n).map(({ n, ...r }) => r);
    const at = wantCells ? Array.from(kept.keys()).filter(k => kept[k]) : undefined;
    return { changed: true, at, cells, fraction: +(cells / (cw * ch)).toFixed(4), x: x0, y: y0, w: Math.min(Wd, x1) - x0, h: Math.min(Ht, y1) - y0, spots, width: Wd, height: Ht };
  }, ['data:image/webp;base64,' + bufA.toString('base64'), 'data:image/webp;base64,' + bufB.toString('base64'), ignore, wantCells]).catch(e => ({ error: String(e) }));
}
// Whether half or more of the spot was moving by itself, in either picture. Cells are 8 px, 180 across.
function mostlyMoving(ignore, box) {
  const maps = ignore.filter(Boolean).map(m => Buffer.from(m, 'base64'));
  let all = 0, moving = 0;
  for (let y = box.y >> 3; y <= (box.y + box.h - 1) >> 3; y++) for (let x = box.x >> 3; x <= (box.x + box.w - 1) >> 3; x++) {
    const k = y * 180 + x; all++;
    if (maps.some(m => m[k >> 3] & (1 << (k & 7)))) moving++;
  }
  return moving * 2 >= all;
}
// Did the spot a note pointed at change at all? Compared pixel for pixel between two lossless pictures, so a
// white that became off-white counts. Null when it cannot be told.
async function spotDiffers(pngA, pngB, box, ignore = []) {
  if (!pngA || !pngB) return null;
  const b = await getBrowser();
  if (!diffPage || diffPage.isClosed()) diffPage = await (await b.newContext()).newPage();
  return diffPage.evaluate(async ([a, c, r, tiny, least, skip]) => {
    const maps = skip.filter(Boolean).map(m => Uint8Array.from(atob(m), ch => ch.charCodeAt(0)));
    const moves = i => { const k = Math.floor((r.y + Math.floor(i / 4 / r.w)) / 8) * 180 + Math.floor((r.x + (i / 4) % r.w) / 8); return maps.some(m => m[k >> 3] & (1 << (k & 7))); };
    const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const px = img => { const cv = document.createElement('canvas'); cv.width = r.w; cv.height = r.h; const g = cv.getContext('2d'); g.drawImage(img, -r.x, -r.y); return g.getImageData(0, 0, r.w, r.h).data; };
    const [A, B] = (await Promise.all([load(a), load(c)])).map(px);
    let n = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > tiny && !moves(i) && ++n >= least) return true;
    return false;
  }, ['data:image/png;base64,' + pngA.toString('base64'), 'data:image/png;base64,' + pngB.toString('base64'), around(box), TINY, LEAST, ignore]).catch(() => null);
}
// Make each changed spot take in the whole of the text or control it sits on, so a window does not start in the
// middle of a word. Only ever bigger, only to what is already on the page there, and never past a quarter of it.
async function snapSpots(page, region) {
  if (!region?.changed || !region.spots?.length) return region;
  const spots = await page.evaluate(list => list.map(s => {
    const cx = Math.min(innerWidth - 1, Math.max(0, s.x + s.w / 2)), cy = Math.min(innerHeight - 1, Math.max(0, s.y + s.h / 2));
    let el = document.elementFromPoint(cx, cy);
    if (!el || el === document.body || el === document.documentElement) return s;
    const range = document.createRange(); range.selectNodeContents(el);
    const t = range.getBoundingClientRect(), b = el.getBoundingClientRect();
    const r = t.width && t.height ? t : b;
    const x = Math.min(s.x, r.left), y = Math.min(s.y, r.top), w = Math.max(s.x + s.w, r.right) - x, h = Math.max(s.y + s.h, r.bottom) - y;
    if (w * h > s.w * s.h * 8 || w * h > innerWidth * innerHeight * 0.25) return s;
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }), region.spots).catch(() => null);
  return spots ? { ...region, spots } : region;
}
// Find the edited element: text first, then classes, then whatever sits in the changed region.
async function locate(page, hints, region) {
  return page.evaluate(([h, rg]) => {
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const desc = (el, how) => {
      const r = el.getBoundingClientRect();
      const cls = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 3).join('.');
      const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      return { how, tag: el.tagName.toLowerCase(), label: `<${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${cls ? '.' + cls : ''}>${txt ? ' "' + txt + '"' : ''}`, rect: { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }, text: txt,
        computed: (() => { const cs = getComputedStyle(el); return { color: cs.color, background: cs.backgroundColor, fontSize: cs.fontSize, fontWeight: cs.fontWeight, fontFamily: (cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim(), radius: cs.borderRadius, padding: cs.padding }; })() };
    };
    for (const t of h.texts || []) {
      const needle = t.replace(/\s+/g, ' ').toLowerCase();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || !n.nodeValue.trim() || !vis(el)) continue;
        const hay = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').toLowerCase();
        if (hay.includes(needle.slice(0, 40))) return desc(el, 'text match');
      }
    }
    if (h.classes && h.classes.length) {
      try {
        const sel = h.classes.slice(0, 3).map(c => '.' + CSS.escape(c)).join('');
        const el = [...document.querySelectorAll(sel)].find(vis);
        if (el) return desc(el, 'class match');
      } catch {}
    }
    if (rg && rg.changed) {
      const el = document.elementFromPoint(Math.min(innerWidth - 1, rg.x + rg.w / 2), Math.min(innerHeight - 1, rg.y + rg.h / 2));
      if (el && el !== document.body && el !== document.documentElement) return desc(el, 'changed region');
    }
    return null;
  }, [hints, region]).catch(() => null);
}

// Helpers (subagents) keep transcripts of their own, in a folder beside the chat's. What they used was spent
// on the same request, so it is counted with it. Looked at every few seconds, and read from where it left off.
function pollHelpers(s) {
  if (!s.transcriptPath || Date.now() - (s.helpersAt || 0) < 3000) return;
  s.helpersAt = Date.now();
  const dir = path.join(s.transcriptPath.replace(/\.jsonl$/, ''), 'subagents');
  let names; try { names = fs.readdirSync(dir).filter(n => /^agent-[\w-]+\.jsonl$/.test(n)); } catch { return; }
  const tails = s.helperTails ||= new Map();
  for (const name of names) {
    const file = path.join(dir, name), t = tails.get(name) || { offset: 0, buf: '' };
    let fd; try { fd = fs.openSync(file, 'r'); } catch { continue; }
    try {
      const size = fs.fstatSync(fd).size;
      if (size <= t.offset) continue;
      const b = Buffer.alloc(size - t.offset); fs.readSync(fd, b, 0, b.length, t.offset); t.offset = size;
      const parts = (t.buf + b.toString('utf8')).split('\n'); t.buf = parts.pop();
      tails.set(name, t);
      for (const line of parts) {
        if (!line.trim()) continue;
        let j; try { j = JSON.parse(line); } catch { continue; }
        if (j.timestamp && Date.parse(j.timestamp) < s.since - 2000) continue;
        const used = spend.replyOf(j);
        // After a restart these are read again from the top: ones already counted are matched by their id, and
        // ones older than anything still kept are left out.
        if (!used || ((s.spend || []).length >= 6000 && used.t < s.spend[0].t)) continue;
        spend.note(s.spend ||= [], { ...used, helper: name.slice(6, -6).slice(0, 40) }); s.rev++; save(s);
      }
    } finally { fs.closeSync(fd); }
  }
}

// ---------------- transcript tail: narration rows and the join by tool_use_id ----------------
function pollTranscript(s) {
  const tp = s.transcriptPath; if (!tp) return;
  try { pollHelpers(s); } catch { /* a helper's file that cannot be read costs nothing to skip */ }
  let t = s.tail;
  if (!t || t.tp !== tp) {
    t = s.tail = { tp, offset: s.tailTp === tp ? s.tailOffset : 0, buf: '', pending: { text: [], thinking: [] }, byToolUse: new Map(), thinkingBlocks: 0, thinkingEmpty: 0, version: null, lines: 0, emitted: new Set() };
  }
  let fd; try { fd = fs.openSync(tp, 'r'); } catch { return; }
  try {
    const size = fs.fstatSync(fd).size;
    if (size <= t.offset) return;
    const b = Buffer.alloc(size - t.offset); fs.readSync(fd, b, 0, b.length, t.offset); t.offset = size;
    t.buf += b.toString('utf8');
    const parts = t.buf.split('\n'); t.buf = parts.pop();
    for (const line of parts) {
      if (!line.trim()) continue;
      let j; try { j = JSON.parse(line); } catch { continue; }
      t.lines++;
      if (j.version && !t.version) t.version = j.version;
      const old = j.timestamp && Date.parse(j.timestamp) < s.since - 2000; // from before Backstage was watching
      // What the reply cost, kept beside the chat.
      const used = old ? null : spend.replyOf(j);
      if (used) { spend.note(s.spend ||= [], used); s.rev++; save(s); }
      const content = j?.message?.content;
      if (j.type === 'user' && typeof content === 'string') { t.pending = { text: [], thinking: [] }; continue; } // a new prompt starts fresh narration
      if (j.type !== 'assistant' || !Array.isArray(content)) continue;
      for (const blk of content) {
        const key = (j.uuid || t.lines) + ':' + content.indexOf(blk);
        if (blk.type === 'text' && blk.text && blk.text.trim()) {
          t.pending.text.push(blk.text);
          if (!old && !t.emitted.has(key)) { t.emitted.add(key); addRow(s, { type: 'said', text: blk.text.trim().slice(0, 2000) }); }
        } else if (blk.type === 'thinking' || blk.type === 'redacted_thinking') {
          t.thinkingBlocks++;
          if (!blk.thinking) t.thinkingEmpty++;
          else { t.pending.thinking.push(blk.thinking); if (!old && !t.emitted.has(key)) { t.emitted.add(key); addRow(s, { type: 'thought', text: blk.thinking.trim().slice(0, 2000) }); } }
        } else if (blk.type === 'tool_use') {
          t.byToolUse.set(blk.id, { said: t.pending.text.join('\n').trim(), thought: t.pending.thinking.join('\n').trim() });
          t.pending = { text: [], thinking: [] };
        }
      }
    }
    s.tailTp = tp; s.tailOffset = t.offset - Buffer.byteLength(t.buf);
  } finally { fs.closeSync(fd); }
  const sig = t.thinkingBlocks + ':' + t.thinkingEmpty;
  if (t.lastSig !== sig && t.thinkingBlocks) { t.lastSig = sig; diag('thinking', { blocks: t.thinkingBlocks, empty: t.thinkingEmpty, claudeCodeVersion: t.version }); }
}
function narrationFor(s, id) {
  pollTranscript(s);
  const n = s.tail?.byToolUse.get(id);
  if (!n) return { label: 'No narration', text: '', joined: false };
  if (n.said) return { label: 'Said', text: n.said, joined: true };
  if (n.thought) return { label: 'Thought (summary)', text: n.thought, joined: true };
  return { label: 'No narration', text: '', joined: true };
}
setInterval(() => {
  for (const s of S.values()) if (Date.now() - s.lastActive < 30 * 60000) { try { pollTranscript(s); } catch {} }
}, 1000).unref();

// ---------------- files: snapshot, cache, revert ----------------
function readFileMaybe(f) { try { return fs.readFileSync(f); } catch { return null; } }
const isText = b => b && b.length < 512 * 1024 && !b.includes(0);
function gitHead(wsPath, abs) {
  try { return execFileSync('git', ['-C', wsPath, 'show', 'HEAD:' + path.relative(wsPath, abs)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }); } catch { return null; }
}
function markClaude(w, abs, ms) { w.claudePaths.set(abs, ms === Infinity ? Infinity : Date.now() + ms); }
function claudeOwns(w, abs) { const u = w.claudePaths.get(abs); return u !== undefined && u > Date.now(); }

// ---------------- file watcher: changes Claude's Edit or Write did not make ----------------
function startWatcher(w) {
  if (w.watcher || wsConfig(w.path).state !== 'on') return;
  try {
    w.watcher = fs.watch(w.path, { recursive: true }, (ev, name) => {
      if (!name) return;
      const rel = String(name);
      if (IGNORE.test(rel)) return;
      const abs = path.join(w.path, rel);
      if (claudeOwns(w, abs)) return;
      if (wsConfig(w.path).state !== 'on') return;
      try { if (fs.statSync(abs).isDirectory()) return; } catch {}
      const now = Date.now();
      if (!w.batch) w.batch = { files: new Set(), firstAt: now, source: (w.bashActive.size > 0 || now - w.bashEndedAt < 2500) ? 'Claude via command' : 'You', timer: null, bashCmd: w.lastBashCmd || null };
      w.batch.files.add(abs);
      clearTimeout(w.batch.timer);
      w.batch.timer = setTimeout(() => { const b = w.batch; w.batch = null; enqueue(w, () => captureChange(w, b)); }, 700);
    });
    w.watcher.on('error', e => diag('watcher_error', { ws: w.path, error: String(e) }));
    diag('watcher', { ws: w.path, recursive: true });
  } catch (e) { diag('watcher_error', { ws: w.path, error: String(e) }); }
}
async function captureChange(w, b) {
  const files = [];
  for (const abs of b.files) {
    if (claudeOwns(w, abs)) continue;
    const nowBuf = readFileMaybe(abs);
    if (nowBuf && !isText(nowBuf)) continue;
    const after = nowBuf ? nowBuf.toString('utf8') : null;
    let before = w.cache.has(abs) ? w.cache.get(abs) : undefined, from = 'last seen';
    if (before === undefined) { before = gitHead(w.path, abs); from = before === null ? 'new file' : 'git HEAD'; }
    w.cache.set(abs, after);
    if (before === after) continue;
    const rel = path.relative(w.path, abs);
    const d = unifiedDiff(before, after, rel);
    files.push({ file: abs, rel, beforeFrom: from, diff: d, ...diffStats(d), deleted: after === null, created: before === null });
  }
  if (!files.length) return;
  const sid = w.latestSid || projectId(w.path);
  const s = session(sid, w.path);
  const lead = files.find(f => UI_FILE.test(f.file)) || files[0];
  const screen = screenFor(w.path, lead.file);
  const row = addRow(s, { type: 'change', source: b.source, files, screen: screen.label, routes: screen.routes || [], state: 'recorded', bashCmd: b.source === 'Claude via command' ? b.bashCmd : null, ...screenMeta(w.path, lead.file, screen) });
  row.newScreen = screen.kind === 'page' && files[0].created; bumpVersion(row, w.path);
  const tgt = await resolveTarget(w, {});
  if (!tgt.url) { row.note = w.problem = NO_SERVER; save(s); return; }
  // Go to the screen this file maps to; the before frame is the last frame Backstage took of that screen.
  const want = UI_FILE.test(lead.file) ? pageFor(w, tgt.url, screen, s) : stayOn(w, tgt.url);
  const cand = w.framesByUrl?.get(want) || (w.lastFrame && w.lastFrame.url === want ? w.lastFrame : null);
  const e = await getPage(w, want);
  // Not a picture from before you signed in or out: the difference would be the sign-in, not this change.
  const before = cand && (cand.as || 0) === (w.asN || 0) && fs.existsSync(p('sessions', cand.sid, 'frames', cand.file)) ? cand : null;
  row.settleMs = await settle(e.page, b.firstAt);
  row.overlay = await overlay(e.page);
  const { f, buf } = await shot(w, s, 'change');
  const region = before && !f.down ? await snapSpots(e.page, await regionDiff(readFileMaybe(p('sessions', before.sid, 'frames', before.file)), buf, { ignore: [movingOf(before), movingOf(f)] })) : undefined;
  // The picture and what the comparison found go on the record together: a screen that asks in between
  // would otherwise offer a before and after for a change that shows nothing.
  row.before = before ? { ...before, label: `last frame of this screen, ${Math.max(1, Math.round((b.firstAt - before.at) / 1000))} s before the change` } : null;
  row.after = f.down ? null : f;
  row.region = region;
  if (f.down) row.note = APP_DOWN;
  row.element = await locate(e.page, elementHints(files.map(x => x.diff.split('\n').filter(l => l[0] === '+').join('\n')).join('\n')), row.region);
  row.chips = designChips(files, row.element);
  if (UI_FILE.test(lead.file)) lookedBefore(w, s, tgt.url, [...new Set(files.filter(f => UI_FILE.test(f.file)).flatMap(f => reachOf(w.path, f.file, screenFor(w.path, f.file))))], want, b.firstAt);
  save(s);
  diag('change', { source: b.source, files: files.map(x => x.rel), region: row.region?.changed ?? null });
}

// ---------------- Claude's Edit and Write: before, after, hold ----------------
function editHints(input, which) {
  const parts = which === 'old' ? [input?.old_string, ...(input?.edits || []).map(e => e.old_string)] : [input?.new_string, input?.content, ...(input?.edits || []).map(e => e.new_string)];
  return elementHints(parts.filter(Boolean).join('\n'));
}
async function onPre(msg) {
  const { payload, env } = msg;
  const wsPath = normWs(env?.CLAUDE_PROJECT_DIR || payload.cwd);
  if (wsConfig(wsPath).state !== 'on') return { ok: false };
  const w = ws(wsPath);
  const s = touch(payload.session_id, wsPath, payload.transcript_path);
  s.hookAt = Date.now();
  s.idle = false;
  const file = path.resolve(wsPath, payload.tool_input?.file_path || '');
  if (steer.wasDenied(payload.tool_use_id)) return { ok: true };
  const checks = wsConfig(wsPath).checks;
  const unread = checks && readFirst(wsPath, file, s.rows, loadedFrom(s.transcriptPath, wsPath), payload.agent_id || null);
  if (unread) {
    // Calls sent back within a few seconds of each other are one round: several edits decided together.
    // After ROUNDS rounds in one request the edit goes through and the log says so, so a read that
    // Backstage failed to notice cannot trap a chat.
    const key = `${headOf(s)?.id ?? 0}:${payload.agent_id || ''}`;
    const g = s.gate?.key === key ? s.gate : (s.gate = { key, rounds: 0, at: 0, through: false });
    const fresh = Date.now() - g.at > ROUND_MS;
    if (fresh && g.rounds <= ROUNDS) g.rounds++;
    if (g.rounds <= ROUNDS) {
      if (fresh && g.rounds === 1) addRow(s, { type: 'gate', docs: unread.docs, agent: payload.agent_id || null, agentType: payload.agent_type || null });
      g.at = Date.now();
      diag('check', { what: 'read first', block: true, docs: unread.docs.map(d => d.name) });
      return { ok: true, deny: unread.text };
    }
    if (!g.through) { g.through = true; addRow(s, { type: 'gate', through: true, docs: unread.docs, agent: payload.agent_id || null, agentType: payload.agent_type || null }); diag('check', { what: 'read first', block: false, docs: unread.docs.map(d => d.name) }); }
  }
  const check = checks && colourCheck(wsPath, file, payload.tool_input, s.rows.filter(r => r.type === 'prompt' || r.type === 'note').map(r => r.text).join('\n'));
  // While acting on a note that did not ask for a new colour, an invented one is sent back once.
  // Sending the same colour again means the agent insists, and it goes through.
  let block = false;
  if (check) {
    const turn = s.rows.findLast(r => r.type === 'prompt')?.t || 0;
    const key = check.colours.join();
    if (s.rows.some(r => r.type === 'note' && r.deliveredAt > turn) && !(s.bounced ||= new Set()).has(key)) { s.bounced.add(key); block = true; }
    diag('check', { what: 'colour', block });
  }
  if (block) return { ok: true, deny: check.text + ' This edit was not applied. Make it again with a colour or treatment already in the project (opacity or an outline also work). Only if neither can do what was asked, send the same colour again and say why.' };
  markClaude(w, file, 120000); // until the post hook, at most 2 minutes
  const buf = readFileMaybe(file);
  const snap = { existed: buf !== null, content: buf, file, at: Date.now() };
  if (buf && isText(buf)) w.cache.set(file, buf.toString('utf8'));
  const screen = screenFor(wsPath, file);
  const pre = { snap, screen, sid: s.sid, before: null, beforeEl: null };
  PRE.set(payload.tool_use_id, pre);
  await enqueue(w, async () => {
    const tgt = await resolveTarget(w, env);
    if (!tgt.url) return;
    const base = new URL(tgt.url);
    const want = pageFor(w, base.href, screen, s);
    const e = await getPage(w, want);
    await settle(e.page, 0);
    const { f, buf: b } = await shot(w, s, 'before');
    pre.before = f.down ? null : f; pre.beforeBuf = f.down ? null : b;
    pre.beforeEl = await locate(e.page, editHints(payload.tool_input, 'old'), null);
    await lookBefore(w, s, base.href, reachOf(wsPath, file, screen), want).catch(err => diag('spread_failed', { error: String(err) }));
  });
  return { ok: true, check: check?.text };
}
async function onPost(msg) {
  const { payload, env } = msg;
  const wsPath = normWs(env?.CLAUDE_PROJECT_DIR || payload.cwd);
  const cfg = wsConfig(wsPath);
  if (cfg.state !== 'on') return { hold: false };
  const w = ws(wsPath);
  const s = touch(payload.session_id, wsPath, payload.transcript_path);
  const id = payload.tool_use_id;
  const file = path.resolve(wsPath, payload.tool_input?.file_path || '');
  const pre = PRE.get(id); PRE.delete(id);
  const nowBuf = readFileMaybe(file);
  const beforeText = pre?.snap ? (pre.snap.content ? pre.snap.content.toString('utf8') : null) : (w.cache.get(file) ?? gitHead(wsPath, file));
  const afterText = nowBuf ? nowBuf.toString('utf8') : null;
  if (nowBuf && isText(nowBuf)) w.cache.set(file, afterText);
  const rel = path.relative(wsPath, file);
  const d = unifiedDiff(beforeText, afterText, rel);
  const screen = pre?.screen || screenFor(wsPath, file);
  const row = addRow(s, {
    type: 'edit', source: 'Claude edit', tool: payload.tool_name, toolUseId: id, agent: payload.agent_id || null, agentType: payload.agent_type || null,
    files: [{ file, rel, diff: d, ...diffStats(d), created: pre ? !pre.snap.existed : false }],
    screen: screen.label, routes: screen.routes || [], narration: narrationFor(s, id), state: 'capturing', before: pre?.before || null, beforeElement: pre?.beforeEl || null,
    ...screenMeta(wsPath, file, screen),
  });
  row.newScreen = screen.kind === 'page' && row.files[0].created;
  const capture = async () => {
    await enqueue(w, async () => {
      const tgt = await resolveTarget(w, env);
      if (!tgt.url) { row.note = w.problem = NO_SERVER; return; }
      const e = await getPage(w, stayOn(w, tgt.url));
      row.settleMs = await settle(e.page, pre?.before?.at ?? msg.receivedAt - 200);
      row.overlay = await overlay(e.page);
      const { f, buf } = await shot(w, s, 'after');
      const region = f.down ? undefined : await snapSpots(e.page, await regionDiff(pre?.beforeBuf, buf, { ignore: [movingOf(pre?.before), movingOf(f)] }));
      // Together, as above: never a picture without what the comparison found.
      row.after = f.down ? null : f;
      row.region = region;
      if (f.down) row.note = APP_DOWN;
      row.element = await locate(e.page, editHints(payload.tool_input, 'new'), row.region);
      row.sampling = await sampleStyles(e.page).catch(() => null);
      diag('sampling', { sampled: row.sampling?.sampled, inPageMs: row.sampling?.inPageMs, roundTripMs: row.sampling?.roundTripMs });
    });
    if (!row.after && w.problem) row.note = w.problem;
    row.chips = designChips(row.files, row.element);
    steer.onEdit(s, row);
    writeJSON(path.join(s.dir, 'decisions', `${String(row.id).padStart(5, '0')}.json`), { schemaVersion: 2, sessionId: s.sid, row: row.id, toolUseId: id, file: rel, screen: row.screenKey, chips: row.chips, rendered: row.sampling ? { sampled: row.sampling.sampled, cap: SAMPLE_CAP, top: row.sampling.top } : null });
    diag(row.narration.joined ? 'join_ok' : 'join_miss', { tool_use_id: id, label: row.narration.label });
  };
  if (!cfg.hold || !pre) {
    // Nothing waits on these pictures, so the agent does not either. The next edit's before frame
    // queues behind them, which keeps the order right.
    if (!pre && cfg.hold) row.note = 'Recorded, not held: no snapshot was taken before this edit, so it could not be reverted exactly. Start a new chat so Backstage can take one.';
    bumpVersion(row, wsPath);
    capture().catch(e => diag('capture_failed', { error: String(e) })).finally(() => { row.state = 'recorded'; markClaude(w, file, 3000); save(s); });
    return { hold: false };
  }
  const after = digest(readFileMaybe(file));
  await capture();
  const deadline = Date.now() + cfg.holdTimeoutMin * 60000;
  const h = { id, sid: s.sid, ws: wsPath, row, snap: pre.snap, file, after, state: 'held', deadline, timeoutMin: cfg.holdTimeoutMin, waiters: [], lastPoll: Date.now(), note: '' };
  H.set(id, h);
  markClaude(w, file, Infinity); // the watcher leaves this file alone while it is held
  row.state = 'held'; row.deadline = deadline; row.version = `1.0.${peekN(wsPath, row.screenKey, row.newScreen)}`; row.versionPending = true; save(s);
  keepHold(h);
  diag('hold', { tool_use_id: id, file: rel, timeoutMin: cfg.holdTimeoutMin });
  return { hold: true, id, deadline, state: 'held' };
}
// A held edit is written down, so a restart (or a newer Backstage taking over) does not lose the question.
const HOLD_ID = /^[\w-]{1,80}$/, KEEPABLE = 20 * 1024 * 1024;
const holdFile = id => p('holds', id + '.json');
const digest = buf => (buf === null ? 'none' : crypto.createHash('sha256').update(buf).digest('hex'));
function keepHold(h) {
  if (!HOLD_ID.test(h.id)) return diag('hold_not_kept', { why: 'id' });
  if (h.snap.content?.length > KEEPABLE) return diag('hold_not_kept', { why: 'size', tool_use_id: h.id });
  try {
    writeRows(session(h.sid));
    // Whole or not at all, and yours alone (writeJSON).
    writeJSON(holdFile(h.id), { id: h.id, sid: h.sid, ws: h.ws, file: h.file, rowId: h.row.id, deadline: h.deadline, timeoutMin: h.timeoutMin, after: h.after, existed: h.snap.existed, content: h.snap.existed ? h.snap.content.toString('base64') : null });
    h.kept = true;
  } catch (e) { diag('hold_not_kept', { why: String(e.message || e).slice(0, 200) }); }
}
const dropHold = id => { if (HOLD_ID.test(id)) fs.rmSync(holdFile(id), { force: true }); };
function restoreHolds() {
  let names = []; try { names = fs.readdirSync(p('holds')); } catch { return; }
  for (const name of names) {
    const j = readJSON(p('holds', name), null);
    const known = j && HOLD_ID.test(j.id) && name === j.id + '.json' && safeSid(j.sid) === j.sid && fs.existsSync(p('sessions', j.sid, 'rows.json'));
    const s = known ? session(j.sid, j.ws) : null, row = s?.rows.find(r => r.id === j.rowId);
    if (!row) { fs.rmSync(p('holds', name), { force: true }); continue; }
    const h = { id: j.id, sid: j.sid, ws: j.ws, row, snap: { existed: j.existed, content: j.existed ? Buffer.from(j.content, 'base64') : null }, file: j.file, after: j.after, state: 'held', deadline: j.deadline, timeoutMin: j.timeoutMin, waiters: [], lastPoll: Date.now(), note: '', kept: true };
    H.set(h.id, h);
    markClaude(ws(h.ws), h.file, Infinity);
    row.state = 'held'; row.deadline = h.deadline; save(s);
    if (Date.now() > h.deadline) decide(h, 'timeout');
  }
}
const CHANGED_SINCE = 'The file changed while this edit was held, so Undo was not applied.';
function holdView(h) { return { id: h.id, state: h.state, why: h.why || null, note: h.note, revert: h.revert || null, timeoutMin: h.timeoutMin, deadline: h.deadline }; }
async function decide(h, state, note) {
  if (h.state !== 'held') return holdView(h);
  const w = ws(h.ws), s = session(h.sid);
  // Your own change to the file since Claude's edit is never written over.
  if ((state === 'rejected' || state === 'timeout') && h.after && digest(readFileMaybe(h.file)) !== h.after) { h.why = state; state = 'conflict'; }
  dropHold(h.id);
  h.state = state; h.note = (note || '').slice(0, 1000); h.row.state = state; h.row.note = h.note || h.row.note; h.row.decidedAt = Date.now();
  if (state === 'rejected' || state === 'timeout') {
    markClaude(w, h.file, 5000);
    try {
      if (h.snap.existed) { fs.writeFileSync(h.file, h.snap.content); h.revert = 'restored'; }
      else { fs.rmSync(h.file, { force: true }); h.revert = 'deleted'; }
      const now = readFileMaybe(h.file);
      h.row.revertVerified = h.snap.existed ? (now !== null && Buffer.compare(now, h.snap.content) === 0) : now === null;
      w.cache.set(h.file, h.snap.existed && isText(h.snap.content) ? h.snap.content.toString('utf8') : null);
    } catch (e) { h.revert = 'failed: ' + String(e); h.row.revertVerified = false; }
    h.row.revert = h.revert; h.row.version = null; h.row.versionPending = false;
    enqueue(w, async () => {
      if (!w.page) return;
      h.row.revertedSettleMs = await settle(w.page.page, Date.now() - 200);
      const { f } = await shot(w, s, 'reverted');
      h.row.reverted = f; save(s);
    });
  } else if (state === 'approved') {
    markClaude(w, h.file, 3000); bumpVersion(h.row, h.ws);
  } else if (state === 'conflict') {
    markClaude(w, h.file, 3000); bumpVersion(h.row, h.ws);
    const now = readFileMaybe(h.file);
    w.cache.set(h.file, isText(now) ? now.toString('utf8') : null);
    h.row.note = CHANGED_SINCE;
  } else if (state === 'abandoned') {
    markClaude(w, h.file, 3000); bumpVersion(h.row, h.ws);
    h.row.note = 'Claude Code stopped waiting (Esc, or the session closed). The edit stayed in the file.';
  }
  save(s);
  diag('decision', { tool_use_id: h.id, state, revert: h.revert || null, verified: h.row.revertVerified ?? null });
  for (const r of h.waiters.splice(0)) r(holdView(h));
  return holdView(h);
}
setInterval(() => {
  const now = Date.now();
  for (const h of H.values()) {
    if (h.state !== 'held') continue;
    if (now - h.lastPoll > 90000 && h.waiters.length === 0) decide(h, 'abandoned');
    else if (now > h.deadline) decide(h, 'timeout');
  }
}, 500).unref();

const steer = createSteer({ p, S, session, addRow, save, readJSON, writeJSON, diag });
const seen = createSeen({ p, readJSON, writeJSON });
// How much each feature is used: names and counts, on this computer (usage.mjs).
const usage = createUsage({ p, readJSON, writeJSON });
const versions = createVersions({ p, S, readJSON, writeJSON, seen });
// Where each project ships to, once you have chosen: which repository, which branch, and how far.
const shipTo = { get: (ws, branch) => readJSON(p('ship.json'), {})[wsKey(ws, branch)] || null, set: (ws, to, branch) => writeJSON(p('ship.json'), { ...readJSON(p('ship.json'), {}), [wsKey(ws, branch)]: to }) };
const shipping = createShip({ diag, asked: (wsPath, since) => versions.asked(wsPath, since, branchOf(wsPath)), prefs: shipTo });
const trails = createTrails({ p, readJSON, writeJSON, diag });
// Trails ask Claude, so a sandbox (its own data folder) only does it when it brings its own stand-in.
const TRAILS = !process.env.BACKSTAGE_HOME || !!process.env.BACKSTAGE_CLAUDE;
const trailTimers = new Map();
const trailSoon = (s, wait = Number(process.env.BACKSTAGE_TRAIL_WAIT || 15000)) => {
  if (!TRAILS || !s.ws || wsConfig(s.ws).state !== 'on' || !wsConfig(s.ws).trails) return;
  clearTimeout(trailTimers.get(s.sid));
  // Give the transcript a moment to be read, and let a comment that continues the work come first.
  trailTimers.set(s.sid, setTimeout(() => {
    pollTranscript(s);
    const id = requestsOf(s.rows).at(-1)?.id;
    if (id !== undefined) trails.write(s.ws, s.sid, s.rows, id, loadedFrom(s.transcriptPath, s.ws)).then(e => { if (e) { s.rev++; save(s); } }, e => diag('trail_failed', { why: String(e.message || e).slice(0, 200) }));
  }, wait).unref());
};
// ---------------- erasing ----------------
// Everything held in memory about a chat, so that nothing brings its folder back.
function forgetChat(sid) {
  const s = S.get(sid);
  if (s) clearTimeout(s.saveTimer);
  clearTimeout(trailTimers.get(sid)); trailTimers.delete(sid);
  for (const h of H.values()) if (h.sid === sid) { if (h.state === 'held') { h.state = 'abandoned'; for (const done of h.waiters.splice(0)) done(holdView(h)); } dropHold(h.id); H.delete(h.id); }
  S.delete(sid);
  for (const w of W.values()) { if (w.latestSid === sid) w.latestSid = null; if (w.lastFrame?.sid === sid) w.lastFrame = null; }
  steer.forget(sid);
}
// The chats in Backstage's folder, each with its project and branch.
function chatsKept() {
  let names = []; try { names = fs.readdirSync(p('sessions')); } catch {}
  return names.map(sid => ({ sid, ...(S.get(sid) || readJSON(p('sessions', safeSid(sid), 'rows.json'), {})) })).map(c => ({ sid: c.sid, ws: c.ws || null, branch: c.branch || '' }));
}
// This chat, this project on this branch, or everything. Saved versions, what was learned to check, settings
// and pairing are not records of your work, and stay.
function erase(scope, sid) {
  const chats = chatsKept(), here = wsOfChat(sid), branch = here ? branchOfChat(sid) : '';
  const gone = chats.filter(c => (scope === 'all' ? true : scope === 'chat' ? c.sid === sid : !!here && c.ws === here && (c.branch || '') === (branch || '')));
  for (const c of gone) { forgetChat(c.sid); fs.rmSync(p('sessions', safeSid(c.sid)), { recursive: true, force: true }); }
  const trails_ = readJSON(p('trails.json'), {});
  if (scope === 'chat') {
    for (const [at, data] of Object.entries(trails_)) {
      const keys = Object.keys(data.requests || {}).filter(k => data.requests[k].sid === sid);
      if (!keys.length) continue;
      for (const k of keys) delete data.requests[k];
      if (!Object.keys(data.requests).length) delete trails_[at];
      trails.rewrite(at, trails_[at] || null);
    }
  } else {
    for (const at of scope === 'all' ? Object.keys(trails_) : here ? [here] : []) { trails.rewrite(at, null); delete trails_[at]; }
    if (scope === 'all') for (const kept of ['projects', 'release']) fs.rmSync(p(kept), { recursive: true, force: true });
    // Saved notes are yours, not one chat's or one project's: only erasing everything takes them.
    if (scope === 'all') forgetAll();
  }
  writeJSON(p('trails.json'), trails_);
  // An old picture folder is in the project itself. A rehearsal shows your real projects, so it leaves them be.
  let folders = 0;
  if (scope !== 'chat' && !(PREVIEW && !DEMO)) for (const at of projectsFor(scope, here, chats)) if (removeFolderLeft(at)) folders++;
  diag('erased', { scope, chats: gone.length, folders });
  return { chats: gone.length, folders };
}
const projectsFor = (scope, here, chats) => (scope === 'all' ? [...new Set([...Object.keys(loadConfig().workspaces || {}), ...chats.map(c => c.ws).filter(Boolean)])] : here ? [here] : []);
// What the shield in the top bar says: flags and a number of days, never a path or anything you wrote.
function posture(sid) {
  const here = wsOfChat(sid), cfg = here ? wsConfig(here) : {};
  return { days: KEEP_DAYS, jev: !!cfg.jev, trails: TRAILS && !!cfg.trails };
}
// What the Privacy box says.
function privacy(sid) {
  const here = wsOfChat(sid), since = Date.now() - KEEP_DAYS * 86400000;
  let lines = []; try { lines = fs.readFileSync(p('outbound.jsonl'), 'utf8').split('\n').filter(Boolean); } catch {}
  const outbound = lines.map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(x => x && Date.parse(x.t) >= since).reverse().slice(0, 200);
  const left = at => leftInProject(at).includes('.backstage');
  return { days: KEEP_DAYS, home: p(), old: !!here && left(here), oldElsewhere: projectsFor('all', here, chatsKept()).some(left), outbound };
}
// Committing half-made edits helps nobody, so shipping waits while a chat in the project is mid-turn.
const working = wsPath => [...S.values()].some(s => s.ws === wsPath && s.idle === false && Date.now() - (s.rows.at(-1)?.t || 0) < 120000);
const live = createLive({ diag, viewerPort: () => server.address().port });
const UI_FILE = /\.(tsx?|jsx?|mjs|css|scss|sass|less|html|vue|svelte|astro)$/;
// Which page to photograph: where you are on the canvas if that page shows this file, otherwise the
// page the file belongs to.
// The page a request is about: where the comment that started it, or joined it, was made.
function subjectOf(s) {
  const from = s.rows.findLast(r => r.type === 'prompt'), since = from ? from.t - 120000 : 0;
  const note = s.rows.findLast(r => r.type === 'note' && r.route && r.deliveredAt >= since);
  // The page as you had it open (with what follows its "?"), when the note kept it.
  return note?.address || note?.route || null;
}
// A file used on several pages is photographed on the one the request is about, then on the one on your
// canvas, and only failing both on the first page it is used on.
function pageFor(w, base, screen, s) {
  for (const at of [s && subjectOf(s), w.viewPath]) {
    let mine = null;
    try { mine = at ? new URL(at, base) : null; } catch {}
    if (mine && mine.origin === new URL(base).origin && (!screen.routes?.length || screen.routes.includes(mine.pathname))) return mine.href;
  }
  return screen.staticRoute ? new URL(screen.staticRoute, base).href : stayOn(w, base);
}
const wsOfChat = sid => S.get(sid)?.ws || readJSON(p('sessions', safeSid(sid), 'rows.json'), {}).ws || null;
// The branch a chat's work belongs to: where it was last messaged, or where its folder is now if it never said.
const branchOfChat = sid => { const s = S.get(sid) || readJSON(p('sessions', safeSid(sid), 'rows.json'), {}); return s.branch ?? (s.ws ? branchOf(s.ws) : ''); };

// How the page looked when a request began. Its first change is compared with this, so that change is
// measured and not assumed, and it is the "before" of the before and after shown when the request is done.
async function baseline(w, s, row) {
  const t = await resolveTarget(w, {});
  if (!t.url) return;
  let want = stayOn(w, t.url);
  try { const about = subjectOf(s) || w.viewPath, u = about ? new URL(about, t.url) : null; if (u && u.origin === new URL(t.url).origin) want = u.href; } catch { /* stay where we are */ }
  const e = await getPage(w, want);
  await settle(e.page, 0);
  if ((await overlay(e.page)).present) return;
  const began = (await shot(w, s, 'before')).f;
  if (!began.down) row.began = began;
  save(s);
}
// A second page, so that looking elsewhere never moves the one Backstage keeps on what you are working on.
async function sidePage(w) {
  const main = (await getPage(w)).page;
  if (!w.side || w.side.page.isClosed() || w.side.page.context() !== main.context()) {
    const page = await main.context().newPage();
    await watchPage(page);
    w.side = { page, cdp: await page.context().newCDPSession(page), url: null };
  }
  return w.side;
}
// One other page, as it is now. It is loaded afresh each time, and leaves alone what the main page remembers.
async function lookAt(w, s, url, tag) {
  const e = await sidePage(w);
  await asYou(w, e, url);
  const there = await e.page.goto(url, { waitUntil: 'load', timeout: 8000 }).then(r => !r || r.status() < 400, () => false);
  if (!there) return null;
  await settle(e.page, 0);
  if ((await overlay(e.page)).present) return null;
  // Kept as the last picture of its own screen, without becoming "the last picture" of what you are working on.
  w.framesByUrl ||= new Map();
  const out = await shot({ ...w, page: e }, s, tag);
  return out.f.down ? null : out;
}
// Called while an edit is still held: the other pages this file is used on, before it changes them.
async function lookBefore(w, s, base, reach, main) {
  const head = headOf(s), here = new URL(main).pathname;
  if (!head || !reach.some(r => r !== here)) return;
  const spread = (head.spread ||= { before: {}, missed: [] });
  const { look, missed } = others(reach, here, Object.keys(spread.before));
  spread.missed.push(...missed);
  const stop = Date.now() + BEFORE_MS;
  for (const route of look) {
    if (Date.now() > stop) { spread.missed.push({ route, why: 'there was no time before the edit' }); continue; }
    const out = await lookAt(w, s, new URL(route, base).href, 'other-before').catch(() => null);
    if (out) spread.before[route] = out.f; else spread.missed.push({ route, why: 'it did not load' });
  }
  diag('spread_before', { looked: look.length, missed: missed.length });
}
// A command changes files before anyone can stop it, so the only "before" there can be is the last picture
// Backstage happens to have of each page. Without one, the page is named as not looked at.
function lookedBefore(w, s, base, reach, main, since) {
  const head = headOf(s), here = new URL(main).pathname;
  if (!head || !reach.some(r => r !== here)) return;
  const spread = (head.spread ||= { before: {}, missed: [] });
  const { look, missed } = others(reach, here, Object.keys(spread.before));
  spread.missed.push(...missed);
  for (const route of look) {
    const f = w.framesByUrl?.get(new URL(route, base).href);
    if (f && f.at < since && (f.as || 0) === (w.asN || 0) && fs.existsSync(p('sessions', f.sid, 'frames', f.file))) spread.before[route] = f;
    else spread.missed.push({ route, why: 'a command changed it before it could be pictured' });
  }
}
// When the request is done: the same pages again, and which of them differ.
async function lookAfter(w, s, row) {
  const spread = row.spread;
  if (!spread) return;
  // Told all at once: half a result would read as the whole one.
  const changed = [], same = [];
  for (const [route, before] of Object.entries(spread.before)) {
    const from = readFileMaybe(p('sessions', before.sid, 'frames', before.file));
    const out = from && await lookAt(w, s, before.url, 'other-after').catch(() => null);
    if (!out) { spread.missed.push({ route, why: 'it could not be looked at again' }); continue; }
    const box = await regionDiff(from, out.buf, { ignore: [movingOf(before), movingOf(out.f)] });
    if (box?.changed) changed.push({ route, before, after: out.f, box }); else same.push(route);
  }
  Object.assign(spread, { changed, same });
  diag('spread_after', { changed: changed.length, same: same.length });
  s.rev++; save(s);
}

// The same page when the request finished, and whether the two differ.
async function outcome(w, s, row) {
  // A comment that waited its turn began its request when it was handed over, not when it was written.
  const since = row.deliveredAt || row.t;
  if (!row.began || !s.rows.some(r => r.t >= since && (r.type === 'change' || r.type === 'edit'))) return;
  const from = readFileMaybe(p('sessions', row.began.sid, 'frames', row.began.file));
  if (!from) return;
  const e = await getPage(w, row.began.url);
  await settle(e.page, 0);
  const { f, buf } = await shot(w, s, 'after');
  if (f.down) return;
  row.ended = f; row.overall = await regionDiff(from, buf, { ignore: [movingOf(row.began), movingOf(f)] });
  save(s);
}

// A note that pointed at a spot: the page as you had it, scrolled as you had it, on the side so that the page
// Backstage keeps on the work never moves. Nothing is kept as "the last picture" of anything.
async function spotShot(w, s, url, box, tag) {
  const e = await sidePage(w);
  await asYou(w, e, url);
  const there = await e.page.goto(url, { waitUntil: 'load', timeout: 8000 }).then(r => !r || r.status() < 400, () => false);
  if (!there) return null;
  await settle(e.page, 0);
  if ((await overlay(e.page)).present) return null;
  await e.page.evaluate(([x, y]) => window.scrollTo(x, y), [box.sx, box.sy]).catch(() => {});
  const out = await shot({ ...w, page: e, framesByUrl: new Map() }, s, tag, { exact: true });
  return out.f.down ? null : out;
}
async function spotBefore(w, s, row, box) {
  const t = await resolveTarget(w, {});
  if (!t.url) return;
  const url = new URL(row.address || row.route || '/', stayOn(w, t.url));
  if (url.origin !== new URL(t.url).origin) return;
  const out = await spotShot(w, s, url.href, box, 'spot-before');
  if (!out) return;
  const exact = out.f.file.replace(/webp$/, 'png');
  fs.writeFileSync(path.join(s.dir, 'frames', exact), out.png, { mode: 0o600 });
  row.proof = { box, before: out.f, exact }; s.rev++; save(s);
}
// Every note the agent was handed that still has no "after". One request can carry several.
async function spotsAfter(w, s) {
  for (const row of s.rows.filter(r => r.type === 'note' && r.proof && !r.proof.after && !r.proof.missed && ['changed', 'answered', 'stopped'].includes(r.state))) {
    const { box, before, exact } = row.proof;
    const from = readFileMaybe(p('sessions', before.sid, 'frames', before.file));
    const out = from && await spotShot(w, s, before.url, box, 'spot-after').catch(() => null);
    const was = exact && p('sessions', before.sid, 'frames', exact);
    if (out) {
      // The exact copies say whether the spot changed, however pale the change. The stored pictures are
      // compressed, so a note pictured before there were exact copies is compared as other pictures are.
      const ignore = [movingOf(before), movingOf(out.f)];
      // A spot that is mostly in motion was never compared, so it is not called the same.
      if (mostlyMoving(ignore, box)) row.proof.missed = 'moving';
      else {
        const sharp = was && await spotDiffers(readFileMaybe(was), out.png, box, ignore);
        Object.assign(row.proof, { after: out.f, changed: typeof sharp === 'boolean' ? sharp : spotChanged(await regionDiff(from, out.buf, { ignore }), box) });
      }
    } else row.proof.missed = true;
    if (was) fs.rmSync(was, { force: true });
    delete row.proof.exact;
    s.rev++; save(s);
  }
}

// ---------------- agents: every chat Backstage has seen lately, and what each is doing ----------------
// Running, queued, paused or completed, so you never have to wonder whether anything is still going. The
// screen is shown its own project's. A chat is an agent here once you have asked it for something.
let agentsAt = 0, agentsWere = [];
function agents() {
  if (Date.now() - agentsAt < 1500) return agentsWere;
  const day = Date.now() - 24 * 3600000, found = new Map();
  for (const s of S.values()) found.set(s.sid, s);
  try {
    const recent = fs.readdirSync(p('sessions')).filter(d => !found.has(d)).map(d => { try { return { d, m: fs.statSync(p('sessions', d, 'rows.json')).mtimeMs }; } catch { return null; } })
      .filter(x => x && x.m > day).sort((a, b) => b.m - a.m).slice(0, 12);
    for (const { d } of recent) { const saved = readJSON(p('sessions', d, 'rows.json'), null); if (saved?.ws) found.set(d, session(d, saved.ws)); }
  } catch { /* nothing kept yet */ }
  const out = [];
  for (const s of found.values()) {
    if (!s.ws || !s.rows.some(r => r.type === 'prompt' || r.type === 'note')) continue; // a spare process, or a chat nothing was asked of
    const last = s.rows.at(-1)?.t || 0, ours = resume.since(s.sid);
    const waiting = s.rows.filter(r => r.type === 'note' && (r.state === 'held' || r.state === 'queued'));
    if (!ours && s.idle !== false && !waiting.length && last < day) continue;
    const asked = turns(s.rows).findLast(q => q.text);
    const hold = [...H.values()].some(h => h.state === 'held' && h.sid === s.sid);
    // A chat that says it is working but has made no sound for twenty minutes, with nothing listening, has
    // most likely lost its process mid-turn. Say that, not "running".
    const silent = !ours && s.idle === false && Date.now() - last > 20 * 60000 && !steer.listening(s.sid);
    const state = hold ? 'paused' : ours || (s.idle === false && !silent) ? 'running' : silent || s.stopped ? 'paused' : waiting.length ? 'queued' : 'completed';
    out.push({
      sid: s.sid, project: path.basename(s.ws), ws: s.ws, branch: (s.branch || '').split('/').pop() || null, state,
      why: hold ? 'hold' : silent ? 'silent' : state === 'paused' ? 'stopped' : null,
      background: !!ours, twice: !!ours && s.twice === ours, quiet: s.idle !== false && !steer.listening(s.sid),
      what: asked ? { n: asked.n || null, ...(asked.ns ? { ns: asked.ns } : {}), text: String(asked.text).slice(0, 160) } : null,
      since: state === 'running' ? (ours || asked?.t || last) : state === 'queued' ? waiting[0].t : last,
      heard: last, waiting: waiting.length,
    });
  }
  const order = { running: 0, queued: 1, paused: 2, completed: 3 };
  out.sort((a, b) => order[a.state] - order[b.state] || b.heard - a.heard);
  agentsAt = Date.now(); agentsWere = out;
  return out;
}

// ---------------- models: which one does the work best ----------------
// Every request in every chat Backstage has kept, credited to the model that did it. What a saved chat gives
// is worked out once and kept until the chat changes; the whole is looked at again every half minute at most.
let modelsAt = 0, modelsWere = null;
const modelsSeen = new Map(); // sid -> { m: when the chat was last saved, recs: its requests }
function modelsAll() {
  if (modelsWere && Date.now() - modelsAt < 30000) return modelsWere;
  const all = [], live = new Set(), old = Date.now() - 90 * 86400000;
  let chats = 0;
  const add = recs => { if (recs.length) chats++; all.push(...recs); };
  for (const s of S.values()) { live.add(s.sid); add(models.summarise(s.rows, spend.priced(s.spend), s.ws)); }
  try {
    for (const d of fs.readdirSync(p('sessions'))) {
      if (live.has(d)) continue;
      let m; try { m = fs.statSync(p('sessions', d, 'rows.json')).mtimeMs; } catch { continue; }
      if (m < old) continue;
      let seen = modelsSeen.get(d);
      if (!seen || seen.m !== m) { const saved = readJSON(p('sessions', d, 'rows.json'), null); seen = { m, recs: saved ? models.summarise(saved.rows, spend.priced(saved.spend), saved.ws) : [] }; modelsSeen.set(d, seen); }
      add(seen.recs);
    }
  } catch { /* nothing kept yet */ }
  modelsAt = Date.now(); modelsWere = { ...models.compare(all, Date.now()), chats, priced: spend.PRICED };
  return modelsWere;
}

// A turn has ended: the chat is idle, the next waiting comment can go, and the request gets its closing picture.
// The message or comment that began the request going on now. Background events and Backstage's own
// commands are messages too, and begin nothing.
function headOf(s) {
  const q = turns(s.rows).at(-1);
  return q ? s.rows.find(r => r.id === q.id && (r.type === 'prompt' || r.type === 'note')) || null : null;
}
// A request has finished: its page is photographed again, after the last edit has had its own picture taken.
// A request can finish more than once (a background task reports back later), and the last time counts.
const finished = (w, s, head) => { if (head?.began || head?.spread || s.rows.some(r => r.proof && !r.proof.after)) setTimeout(() => enqueue(w, async () => { if (head?.began) await outcome(w, s, head); if (head) await lookAfter(w, s, head); await spotsAfter(w, s); }), 1500).unref(); };
// The agent has stopped. The row says when, so that the time a request took is the time the agent worked
// and not the hours the chat then sat idle.
// A note the agent was handed stays "delivered" until a change on screen proves it did something. When the turn
// ends first, the note says how it ended: answered (nothing on screen changed) or stopped (you pressed Esc).
function settleNotes(s, how) { for (const r of s.rows) if (r.type === 'note' && r.state === 'delivered') { r.state = how; r.answeredAt = Date.now(); } }
function turnOver(w, s) {
  // Found before a waiting comment can start the next request.
  const done = headOf(s);
  addRow(s, { type: 'end' });
  settleNotes(s, 'answered');
  s.stopped = null; // it ended by itself, whatever stopped it before
  s.idle = true; s.overAt = Date.now(); save(s); diag('turn_over', {}); trailSoon(s);
  // The hook that hands the next request over as the agent finishes can be a moment behind this one. Give it
  // that moment: both acting meant two requests went at once. If it has not kept the agent going, whatever is
  // listening gets the next one.
  setTimeout(() => { if (s.idle) steer.wake(s.sid); }, PAIRED).unref();
  finished(w, s, done);
}
// Claude Code runs two of Backstage's hooks each time the agent tries to finish: one that may hand it
// something (and answers by itself, without coming here, when nothing is waiting), and one that only reports.
// They arrive within moments of each other, in either order, and are taken as the same attempt when they
// are this close. An agent that was handed something needs longer than this to finish again.
const PAIRED = 2000;
// As the agent tried to finish it was handed a comment for this request, or the next request in the queue.
// Either way it has not stopped. If the next request began, the one before it is finished, and the new one
// gets a picture of the page as it starts, as a typed message does.
function carriedOn(w, s, was) {
  const last = s.rows.at(-1), early = last?.type === 'end' && Date.now() - (s.overAt || 0) < PAIRED;
  if (early) s.rows.splice(s.rows.length - 1, 1);
  s.carriedAt = Date.now(); s.idle = false; s.rev++;
  const now = headOf(s);
  diag('carried_on', { next: !!now && now !== was, early });
  if (now && now !== was) {
    // When the stop hook got here first it has already photographed the finished request.
    if (!early) { finished(w, s, was); trailSoon(s); }
    enqueue(w, () => baseline(w, s, now));
  }
  save(s);
}
// A comment is waiting, the chat is idle, and no Claude Code process is listening for it.
const resume = createResume({
  diag, changed: s => { const live = S.get(s.sid); if (live) live.rev++; }, enabled: wsPath => wsConfig(wsPath).wake,
  // Backstage's own run of a chat has ended: now the turn is over. Anything still waiting goes next, to a
  // listener if there is one, or by running the chat again.
  ended: (sid, stopped, bad) => {
    const s = S.get(sid);
    if (!s) return;
    // You stopped it: like Esc, the chat is idle and nothing waiting is handed over until you say.
    if (stopped) { addRow(s, { type: 'end', stopped: true }); settleNotes(s, 'stopped'); s.idle = true; s.stopped = Date.now(); save(s); return; }
    turnOver(ws(s.ws), s);
    // Never a second try by itself after a run that failed, or one that left the comment where it was:
    // that would start Claude Code again and again.
    if (bad) return;
    const before = tried.get(sid) || [];
    if (waitingIn(s).some(id => before.includes(id))) { resume.fail(sid, 'The chat ran, but the note did not reach it.'); s.rev++; return; }
    setTimeout(() => { if (!steer.listening(sid)) steer.next(sid); wakeQuiet(sid); }, 1500).unref();
  },
});
const tried = new Map(); // sid -> the comments that were waiting when Backstage last ran the chat
const waitingIn = s => s.rows.filter(r => r.type === 'note' && r.state === 'queued').map(r => r.id);
function wakeQuiet(sid) {
  const s = S.get(sid);
  if (!s || PREVIEW) return { ok: false, why: null };
  if (s.idle === false || steer.listening(sid)) return { ok: false, why: 'This chat is awake, so it gets the note by itself.' };
  if (!s.rows.some(r => r.type === 'note' && r.state === 'queued')) return { ok: false, why: 'Nothing is waiting for this chat.' };
  tried.set(sid, waitingIn(s));
  return resume.start({ ...s, model: s.spend?.at(-1)?.model });
}

// ---------------- other events: the timeline ----------------
// The design system this project keeps by link, as the screen shows it: where it is, and what the log calls it.
// Read from the setting itself, not through the gate's short memory of a project's docs: the screen asks every
// second, and that would keep the memory from ever going stale for the gate.
const designOf = wsPath => { const l = linkFor(wsPath); return l ? { href: l.href, name: l.name, ...(wsConfig(wsPath).designAuto ? { auto: true } : {}) } : null; };
// The links Jev was just sure were the design system, by project: the screen may connect only these on its own.
const sure = new Map();
const linksIn = text => (String(text || '').match(/https?:\/\/[^\s"'`<>\\)]+|"(?:fileKey|file_key)":"[A-Za-z0-9]+"/g) || []).slice(0, 6).join(' ').slice(0, 900) || undefined;
function summarise(payload) {
  const i = payload.tool_input || {}, r = payload.tool_response;
  const out = r == null ? '' : typeof r === 'string' ? r : (r.stdout != null ? [r.stdout, r.stderr].filter(Boolean).join('\n') : JSON.stringify(r));
  const short = String(out).slice(0, 600);
  switch (payload.tool_name) {
    case 'Bash': return { label: i.command || '', detail: i.description || '', output: short, test: /\b(test|jest|vitest|playwright|pytest|cypress|mocha)\b/.test(i.command || '') };
    case 'Read': return { label: i.file_path || '', detail: i.offset ? `from line ${i.offset}` : '' };
    case 'Grep': return { label: i.pattern || '', detail: [i.path, i.glob].filter(Boolean).join(' '), output: short.slice(0, 300) };
    case 'Glob': return { label: i.pattern || '', detail: i.path || '' };
    case 'WebFetch': case 'WebSearch': return { label: i.url || i.query || '', detail: '' };
    // `links` is where a call went when its label does not say: a helper sent to a page, a tool given a long input.
    case 'Task': case 'Agent': return { label: i.description || i.subagent_type || '', detail: '', links: linksIn(i.prompt) };
    default: return { label: JSON.stringify(i).slice(0, 160), detail: '', links: linksIn(JSON.stringify(i)) };
  }
}
function onEvent(msg) {
  const { mode, payload, env } = msg;
  const wsPath = normWs(env?.CLAUDE_PROJECT_DIR || payload.cwd);
  const w = ws(wsPath);
  if (env?.CONDUCTOR_PORT) w.conductorPort = Number(env.CONDUCTOR_PORT);
  const s = payload.session_id ? touch(payload.session_id, wsPath, payload.transcript_path, mode !== 'session') : null;
  // A chat belongs to the branch its folder is on when it starts and each time you message it.
  if (s && (s.branch == null || mode === 'session' || mode === 'prompt')) s.branch = branchOf(wsPath);
  if (s && mode !== 'optin') s.hookAt = Date.now(); // proof that Claude Code runs our hooks in this chat
  // In Conductor, where this chat lives there. Only when Conductor says this very chat: a spare process it
  // keeps ready has a workspace and no chat of its own.
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (s && UUID.test(env?.CONDUCTOR_WORKSPACE_ID || '') && env.CONDUCTOR_SESSION_ID === s.sid && UUID.test(s.sid) && s.home !== env.CONDUCTOR_WORKSPACE_ID) { s.home = env.CONDUCTOR_WORKSPACE_ID; save(s); }
  // How this chat is allowed to work, so that if Backstage ever runs it, it is allowed no more than that.
  if (s && typeof payload.permission_mode === 'string' && payload.permission_mode !== s.mode) { s.mode = payload.permission_mode.slice(0, 40); save(s); }
  if (mode === 'optin' || mode === 'session') {
    startWatcher(w);
    // A chat that has just started or been resumed is waiting for you, whatever it was doing when it was last
    // seen. Tidying its memory (compact) can happen in the middle of a turn, so that says nothing.
    if (s && mode === 'session' && payload.source !== 'compact' && !resume.since(s.sid)) s.idle = true;
    if (s) save(s); // so the session's viewer link resolves after a restart
    if (s && mode === 'session') addRow(s, { type: 'session', text: payload.source ? `Session ${payload.source}` : 'Session started' });
    // Warm the page so the first before frame is not a cold compile.
    enqueue(w, async () => { const t = await resolveTarget(w, env); if (!t.url) { w.problem = NO_SERVER; for (const x of S.values()) if (x.ws === wsPath) x.rev++; } else { const e = await getPage(w, stayOn(w, t.url)); await settle(e.page, 0); const ss = s || (w.latestSid ? session(w.latestSid, wsPath) : null); if (ss) await shot(w, ss, 'baseline'); } });
    return;
  }
  if (!s) return;
  // While Backstage is running this chat itself, a second copy of it opened elsewhere (you messaged it in
  // Conductor) says nothing about whether the work is over: that is decided when Backstage's run ends.
  const ours = resume.since(s.sid);
  if (ours && env?.CONDUCTOR_SESSION_ID === s.sid && s.twice !== ours) { s.twice = ours; s.rev++; }
  // The agent tried to finish and was handed a comment or the next request instead (see /steer): it is still
  // working. The two hooks run side by side, so either can arrive first.
  if (mode === 'stop') { if (!ours && Date.now() - (s.carriedAt || 0) > PAIRED) turnOver(w, s); return; }
  if (mode === 'interrupt' && ours) return;
  // You pressed Esc: the turn never finished, but the chat is idle. Nothing waiting is handed over by this,
  // since you have just told it to stop; your next comment or message is what starts it again.
  if (mode === 'interrupt') { addRow(s, { type: 'end', stopped: true }); settleNotes(s, 'stopped'); s.idle = true; s.stopped = Date.now(); save(s); return; }
  s.idle = false;
  if (mode === 'prompt') { s.stopped = null; s.beat++; const asked = addRow(s, { type: 'prompt', text: String(payload.prompt || '').slice(0, 2000) }); enqueue(w, () => baseline(w, s, asked)); return; }
  if (mode === 'bashstart') { w.bashActive.add(payload.tool_use_id); w.lastBashCmd = payload.tool_input?.command || null; return; }
  if (mode === 'tool') {
    if (EDIT_TOOLS.has(payload.tool_name)) {
      // A failed Edit (for example old_string not found) never reaches the post hook: release the file.
      if (payload.hook_event_name === 'PostToolUseFailure') { PRE.delete(payload.tool_use_id); markClaude(w, path.resolve(wsPath, payload.tool_input?.file_path || ''), 1500); addRow(s, { type: 'tool', tool: payload.tool_name, failed: true, label: payload.tool_input?.file_path || '', detail: 'edit failed, nothing changed', output: String(payload.error || '').slice(0, 300) }); }
      return; // the edit row comes from pre and post
    }
    if (payload.tool_name === 'Bash') { w.bashActive.delete(payload.tool_use_id); w.bashEndedAt = Date.now(); if (/scripts\/backstage\b/.test(payload.tool_input?.command || '')) return; } // our own setup check is not a step
    let peek = null; // what was in the file when the agent read it, for the timeline
    if (payload.tool_name === 'Read' && payload.tool_input?.file_path) { const b = readFileMaybe(payload.tool_input.file_path); if (b && isText(b)) { const text = b.toString('utf8'); w.cache.set(path.resolve(payload.tool_input.file_path), text); const from = (payload.tool_input.offset || 1) - 1; peek = text.split('\n').slice(from, payload.tool_input.limit ? from + payload.tool_input.limit : undefined).join('\n').slice(0, 12000); } }
    const sum = summarise(payload), kept = docsOf(wsPath).find(d => d.link);
    // A call that went to the design system this project keeps by link is marked, so the log can say so.
    addRow(s, { peek, agent: payload.agent_id || null, agentType: payload.agent_type || null, type: 'tool', tool: payload.tool_name, toolUseId: payload.tool_use_id, failed: payload.hook_event_name === 'PostToolUseFailure' || !!payload.error, ...sum, ...(payload.error && !sum.output && { output: String(payload.error).slice(0, 600) }), ...(kept && `${sum.label} ${sum.links || ''}`.includes(kept.key) ? { design: kept.name } : {}) });
  }
}

// ---------------- setup check: is every link in the chain working for this project? ----------------
async function onSetup(msg) {
  const wsPath = normWs(msg.ws), cfg = wsConfig(wsPath);
  const out = { capture: cfg.state, server: null, frame: null, problem: null, pending: false };
  if (cfg.state !== 'on') return out; // nothing is looked at or stored for a project that is off
  const w = ws(wsPath);
  if (msg.env?.CONDUCTOR_PORT) w.conductorPort = Number(msg.env.CONDUCTOR_PORT);
  const s = msg.session ? touch(msg.session, wsPath, null) : null;
  startWatcher(w);
  if (s) save(s);
  w.target = null; // look for the dev server again now
  let done = false;
  const job = enqueue(w, async () => {
    const t = await resolveTarget(w, msg.env || {});
    out.server = t.url ? { url: t.url, how: t.how } : null;
    if (!t.url) { w.problem = NO_SERVER; return; }
    if (w.problem === NO_SERVER) w.problem = null;
    if (msg.quick) { out.frame = w.lastFrame ? { url: w.lastFrame.url } : null; return; }
    const e = await getPage(w, stayOn(w, t.url));
    await settle(e.page, 0);
    const ss = s || session(w.latestSid || projectId(wsPath), wsPath);
    const { f } = await shot(w, ss, 'baseline');
    const o = await overlay(e.page);
    out.frame = { url: f.url, title: String(await e.page.title().catch(() => '')).slice(0, 80), overlay: o.present ? String(o.text || 'build error').slice(0, 140) : null };
  }).then(() => { done = true; });
  await Promise.race([job, sleep(msg.quick ? 5000 : 15000)]);
  out.pending = !done; out.problem = w.problem;
  for (const x of S.values()) if (x.ws === wsPath) x.rev++;
  return out;
}

// ---------------- http ----------------
// pin: show the chat that was asked for, rather than whichever chat in its project is newest.
// Which chat the feed is about, and in which project.
function feedSid(sidHint, pin) {
  if (sidHint && safeSid(sidHint) !== sidHint) sidHint = null;
  // An address that names a project, not a chat, follows the newest chat in that project and no other.
  const project = sidHint?.startsWith('ws-') ? [...W.keys(), ...Object.keys(loadConfig().workspaces)].find(k => projectId(k) === sidHint) : null;
  if (project) sidHint = null;
  let wsPath = project || null;
  if (sidHint) wsPath = (S.get(sidHint) || readJSON(p('sessions', safeSid(sidHint), 'rows.json'), {}))?.ws || null;
  wsPath = wsPath || lastActiveWs;
  if (!wsPath) {
    // after a restart: the most recently written session
    let best = null;
    try { for (const d of fs.readdirSync(p('sessions'))) { const f = p('sessions', d, 'rows.json'); if (!fs.existsSync(f)) continue; const m = fs.statSync(f).mtimeMs; if (!best || m > best.m) best = { d, m }; } } catch {}
    if (!best) return null;
    const j = readJSON(p('sessions', best.d, 'rows.json'), {}); wsPath = j.ws;
    session(best.d, wsPath); ws(wsPath).latestSid = ws(wsPath).latestSid || best.d;
  }
  const w = ws(wsPath);
  // A chat waiting for an OK comes first, so its edit can always be decided. Otherwise follow the
  // most recently active session in this workspace, not the one in the link.
  let sid = [...H.values()].find(h => h.state === 'held' && h.ws === wsPath)?.sid || w.latestSid;
  if (pin && sidHint && (S.has(sidHint) || fs.existsSync(p('sessions', safeSid(sidHint), 'rows.json')))) sid = sidHint;
  if (!sid) { for (const s of S.values()) if (s.ws === wsPath && (!sid || s.lastActive > S.get(sid).lastActive)) sid = s.sid; }
  if (!sid && sidHint && fs.existsSync(p('sessions', safeSid(sidHint), 'rows.json'))) sid = sidHint; // after a restart, the link's own session
  if (!sid && project) sid = projectId(project);
  return { wsPath, sid, sidHint, w };
}
// What changes when the feed does: the chat, its count of changes, and its helpers.
const revOf = (sid, s, helpers) => `${sid}:${s.rev}:${helpers.filter(h => h.end).length}/${helpers.length}`;
// The same answer without building the feed, for the poll that finds nothing new. Null when it cannot tell.
function cheapRev(sidHint, pin) {
  try {
    const sid = feedSid(sidHint, pin)?.sid, s = sid && S.get(sid);
    return s ? { sid, rev: revOf(sid, s, helpersOf(s.transcriptPath)) } : null;
  } catch { return null; }
}
function feedFor(wanted, full, pin) {
  const at = feedSid(wanted, pin);
  if (!at) return null;
  const { wsPath, sid, sidHint, w } = at;
  if (!sid) return { ws: wsPath, sid: null, changes: [], screens: [], rows: [], rev: 0, problem: w.problem, cfg: wsConfig(wsPath) };
  const s = session(sid, wsPath);
  const cfg = wsConfig(wsPath);
  // Changes (file changes only), each with the reasoning and steps that led to it. Everything else folds into these.
  const changes = [], screens = new Map();
  let promptText = null, acc = { said: [], thought: [], steps: [] }, stepsTotal = 0, prompts = 0, lastStep = null;
  for (const r of s.rows) {
    if (r.type === 'prompt') { promptText = r.text; prompts++; acc = { said: [], thought: [], steps: [] }; }
    else if (r.type === 'said') acc.said.push(r.text.slice(0, 1500));
    else if (r.type === 'thought') acc.thought.push(r.text.slice(0, 1500));
    else if (r.type === 'tool') { stepsTotal++; lastStep = r; acc.steps.push({ tool: r.test ? 'Test run' : r.tool, label: String(r.label || '').slice(0, 240), detail: r.detail || '', failed: !!r.failed, output: String(r.output || '').slice(0, 300), t: r.t }); }
    else if (r.type === 'edit' || r.type === 'change') {
      if (!r.screenKey) { const sm = screenMeta(wsPath, r.files?.[0]?.file || ''); Object.assign(r, sm); }
      if (!r.chips) r.chips = designChips(r.files, r.element);
      if (!r.routes) { const f = (r.files || []).find(x => UI_FILE.test(x.file)); r.routes = f ? screenFor(wsPath, f.file).routes || [] : []; }
      if (!r.screens) Object.assign(r, screensOf(wsPath, (r.files || []).map(x => x.file).filter(Boolean)));
      const fs_ = r.files || [];
      const kind = fs_.length && fs_.every(f => f.created) ? 'added' : fs_.length && fs_.every(f => f.deleted) ? 'removed' : 'edited';
      const mine = { ...r, kind, why: { prompt: promptText ? promptText.slice(0, 600) : null, said: acc.said.slice(-6), thought: acc.thought.slice(-6) }, steps: acc.steps.slice(-40) };
      changes.push(mine);
      acc = { said: [], thought: [], steps: [] };
    }
  }
  const shown = changes.slice(-200);
  for (const c of shown) {
    const st = screens.get(c.screenKey) || { key: c.screenKey, name: c.screenName, sub: c.screenSub, route: c.route, count: 0, lastId: null, frame: null, overlay: false, held: false };
    st.count++; st.lastId = c.id; st.name = c.screenName; st.sub = c.screenSub;
    const rolledBack = c.state === 'rejected' || c.state === 'timeout';
    const fr = rolledBack ? (c.reverted || c.before || null) : (c.after || c.before || null);
    if (fr) st.frame = fr;
    st.overlay = !rolledBack && !!c.overlay?.present;
    st.held = st.held || c.state === 'held';
    screens.set(c.screenKey, st);
  }
  for (const st of screens.values()) st.version = currentVersion(wsPath, st.key);
  const live = w.lastFrame && fs.existsSync(p('sessions', w.lastFrame.sid, 'frames', w.lastFrame.file)) ? w.lastFrame : null;
  const helpers = helpersOf(s.transcriptPath);
  return {
    preview: PREVIEW, ws: wsPath, project: projectId(wsPath), branch: s.branch ?? branchOf(wsPath), sid, rev: revOf(sid, s, helpers), changes: shown, screens: [...screens.values()], live,
    problem: w.problem, blocked: { count: w.blocked, hosts: [...w.blockedHosts].slice(0, 8) },
    // `start` is the command that starts this project's app, when Backstage can tell. A preview shows real projects on a copy of their data, so it starts nothing.
    setup: { server: w.target?.url ? { url: w.target.url, how: w.target.how } : null, hookAt: s.hookAt || null, design: designOf(wsPath), jev: wsConfig(wsPath).jev, start: PREVIEW && !DEMO ? null : startSays(wsPath) },
    stats: { steps: stepsTotal, stepsSince: acc.steps.length, prompts, lastStepAt: lastStep?.t || null, lastStep: lastStep ? `${lastStep.tool} ${String(lastStep.label || '').slice(0, 80)}` : null, lastPrompt: promptText ? promptText.slice(0, 160) : null },
    lastActive: s.lastActive,
    held: [...H.values()].filter(h => h.state === 'held' && h.ws === wsPath).map(h => h.id),
    notes: s.rows.filter(r => r.type === 'note').slice(-20), queue: steer.waiting(sid), idle: !!s.idle && !resume.since(sid), stopped: !!s.stopped && !!s.idle && !resume.since(sid), canReceive: !!s.steerAt, listening: steer.listening(sid),
    // Where to open this chat, when it lives in Conductor.
    chat: s.home ? `conductor://workspace?id=${s.home}&session=${sid}` : null,
    // Whether Backstage can run this chat itself when it has gone quiet, and how the last try went.
    wake: PREVIEW ? { can: false, why: null, running: false, failed: null, twice: false } : { ...resume.state({ ...s, model: s.spend?.at(-1)?.model }), twice: !!resume.since(sid) && s.twice === resume.since(sid) },
    thinkingHidden: !!(s.tail && s.tail.thinkingBlocks && s.tail.thinkingEmpty === s.tail.thinkingBlocks),
    thinkingSeen: !!(s.tail && s.tail.thinkingBlocks > s.tail.thinkingEmpty),
    cfg: { state: cfg.state, hold: cfg.hold, holdTimeoutMin: cfg.holdTimeoutMin },
    followed: sidHint && sidHint !== sid ? sidHint : null, now: Date.now(),
    // A newer chat is only yours to be pointed at if it is in the same workspace: this folder, on this branch.
    newer: w.latestSid && w.latestSid !== sid && (S.get(w.latestSid)?.branch ?? '') === (s.branch ?? '') ? w.latestSid : null,
    heldIn: [...H.values()].find(h => h.state === 'held' && h.ws === wsPath)?.sid || null,
    ...(full ? { loaded: loadedFrom(s.transcriptPath, wsPath).map(({ t, file }) => ({ t, file })), trails: trails.forChat(wsPath, sid), trailsOn: cfg.trails, spend: spend.priced(s.spend), priced: spend.PRICED, helpers: helpers.map(({ calls, ...h }) => h), rows: attribute(s.rows.slice(pin ? -2000 : -400), helpers), seen: seen.list(sid).map(({ id, t, path: at, y }) => ({ id, t, path: at, y: y || 0 })) } : {}),
  };
}
const PREVIEW = process.env.BACKSTAGE_PREVIEW === '1', DEMO = process.env.BACKSTAGE_DEMO === '1';
// §5.3: everything a screen can press that changes something. It is refused to a browser that is not paired
// before any route sees it, so a new route cannot forget to ask. The hook's own calls and /pair are not
// presses, and are not here. A name ending in "/" covers what follows it.
const NEEDS_PAIR = new Set([
  '/note', '/note/fine', '/note/again', '/note/stop', '/note/wake', '/note/release', '/note/delete', '/note/edit', '/note/move', '/note/combine', '/note/split',
  '/snap', '/record', '/act', '/tried', '/saved', '/saved/forget', '/hold/', '/app', '/app/start', '/design', '/design/judge', '/seen', '/kept', '/view', '/trail', '/version', '/usage',
  '/ship/target', '/ship/opinion', '/ship/refresh', '/ship/pr', '/ship/merge', '/erase', '/unpair',
]);
const needsPair = at => NEEDS_PAIR.has(at) || (at.startsWith('/hold/') && NEEDS_PAIR.has('/hold/'));
const pairSays = at => at.startsWith('/ship/') ? 'Pair this screen to ship from here.' : /^\/(app|design|trail)(\/|$)/.test(at) ? 'Pair this screen first.' : 'not paired';
const HOOKS = new Set(['/event', '/pre', '/post', '/setup', '/steer', '/wait']);
// How much a request may carry. A note can hold four pictures, a page copy is a whole page, and the hook
// passes on whatever a tool returned. Everything else is a few words.
const ROOM = 2 * 1024 * 1024, BIG_ROOM = 48 * 1024 * 1024;
const BIG = new Set([...HOOKS, '/note', '/seen', '/snap', '/record']);
class Refused extends Error { constructor(code, why) { super(why); this.code = code; } }
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  // On every answer: what it is is what it says, no address is passed on, and no other site may embed it. The
  // one script a page of yours loads from here (the bookmark's) has to be allowed across.
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer');
  res.setHeader('cross-origin-resource-policy', u.pathname === '/fab.js' ? 'cross-origin' : 'same-origin');
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
  const json = (o, code = 200) => send(code, 'application/json', JSON.stringify(o));
  const readBody = () => new Promise((resolve, reject) => {
    const room = BIG.has(u.pathname) ? BIG_ROOM : ROOM, parts = [];
    let size = 0;
    const tooMuch = () => { req.pause(); reject(new Refused(413, 'too large')); };
    if (Number(req.headers['content-length']) > room) return tooMuch();
    req.on('data', c => { size += c.length; if (size > room) return tooMuch(); parts.push(c); });
    req.on('error', reject);
    req.on('end', () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString()) : {}); } catch { reject(new Refused(400, 'not JSON')); } });
  });
  let read; const body = () => read ||= readBody();
  try {
    // DNS rebinding guard: only answer requests addressed to the loopback name we serve on.
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(String(req.headers.host || ''))) return json({ error: 'bad host' }, 403);
    if (req.method === 'POST' && req.headers[HEADER] !== '1') return json({ error: 'missing header' }, 403);
    if (u.pathname === '/health') return json({ ok: true, pid: process.pid, version: VERSION, home: p() });
    // A chat's id becomes a folder name, so one that is not a plain name goes no further.
    if (HOOKS.has(u.pathname) && req.method === 'POST') { const id = (await body()).payload?.session_id; if (id != null && safeSid(id) !== String(id)) return json({ error: 'bad session' }, 400); }
    if (u.pathname === '/event' && req.method === 'POST') { onEvent(await body()); return json({ ok: true }); }
    if (u.pathname === '/pre' && req.method === 'POST') return json(await onPre(await body()));
    if (u.pathname === '/post' && req.method === 'POST') return json(await onPost(await body()));
    if (u.pathname === '/setup' && req.method === 'POST') return json(await onSetup(await body()));
    if (u.pathname === '/steer' && req.method === 'POST') {
      const { payload = {}, env } = await body();
      const wsPath = normWs(env?.CLAUDE_PROJECT_DIR || payload.cwd);
      if (wsConfig(wsPath).state !== 'on') return json({ out: null });
      const s = payload.hook_event_name === 'Stop' ? S.get(payload.session_id) : null, was = s && headOf(s);
      const out = await steer.hook(payload, wsPath);
      if (s && out?.decision === 'block') carriedOn(ws(wsPath), s, was);
      return json({ out });
    }
    if (u.pathname === '/wait' && req.method === 'POST') {
      const { payload = {}, env, receivedAt } = await body();
      const wsPath = normWs(env?.CLAUDE_PROJECT_DIR || payload.cwd);
      if (!payload.session_id || wsConfig(wsPath).state !== 'on') return json({ gone: true });
      return json(await steer.wait(payload.session_id, wsPath, Number(receivedAt) || Date.now(), payload.hook_event_name));
    }
    // A preview is this build running beside the installed one, on a copy of its data, to be looked at before
    // it is installed. Everything in it can be tried without pairing, and nothing it does reaches GitHub or
    // changes a project's branch.
    const paired = PREVIEW || steer.paired(req.headers['x-backstage-key']);
    if (req.method === 'POST' && !paired && needsPair(u.pathname)) return json({ error: pairSays(u.pathname), unpaired: true }, 403);
    if (u.pathname === '/api/paired') return json({ ok: paired, preview: PREVIEW });
    // A demo ships to a GitHub that is a folder on this machine, so there everything can be pressed.
    if (PREVIEW && !DEMO && req.method === 'POST' && /^\/ship\/(pr|merge|refresh)$/.test(u.pathname)) return json({ error: 'This is a rehearsal, so nothing is shipped or merged from here.' }, 409);
    if (u.pathname === '/api/ship' || u.pathname === '/api/ship/watch' || u.pathname.startsWith('/ship/')) {
      if (!paired) return json({ error: 'Pair this screen to ship from here.', unpaired: true }, 403);
      const b = req.method === 'POST' ? await body() : Object.fromEntries(u.searchParams);
      const wsPath = wsOfChat(b.sid || b.s);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'Backstage is not on for this project.' }, 404);
      try {
        // A project that is not on GitHub has nothing to watch, which is not an error.
        if (u.pathname === '/api/ship/watch') return json(await shipping.watch(wsPath).catch(e => { if (e instanceof shipping.Plain) return { none: e.message }; throw e; }));
        if (u.pathname === '/api/ship') {
          let exclude = []; try { exclude = JSON.parse(b.exclude || '[]'); } catch {}
          return json({ ...await shipping.status(wsPath, exclude, { fetch: b.fetch === '1' }), working: working(wsPath) });
        }
        if (req.method !== 'POST') return json({ error: 'use POST' }, 405);
        if (u.pathname === '/ship/target') return json(await shipping.retarget(wsPath, b));
        if (u.pathname !== '/ship/opinion' && working(wsPath)) return json({ error: 'The agent is still working in this project. Ship when it is done.' }, 409);
        if (u.pathname === '/ship/opinion') return json(await shipping.opinion(wsPath, Array.isArray(b.exclude) ? b.exclude : []));
        if (u.pathname === '/ship/refresh') return json(await shipping.refresh(wsPath));
        if (u.pathname === '/ship/pr') return json(await shipping.create(wsPath, b));
        if (u.pathname === '/ship/merge') return json(await shipping.merge(wsPath, b.number));
        return json({ error: 'unknown' }, 404);
      } catch (e) {
        diag('ship_failed', { at: u.pathname, error: String(e.message || e).slice(0, 300) });
        return json(e instanceof shipping.Plain ? { error: e.message, detail: e.detail } : { error: 'Something went wrong while shipping. Try again.', detail: String(e.message || e).slice(0, 200) }, 409);
      }
    }
    if (u.pathname === '/pair' && req.method === 'POST') { const b = await body(); return json(steer.pairStart(b.sid || null, server.address().port)); }
    if (u.pathname === '/pair') {
      const x = steer.pairFinish(u.searchParams.get('code') || '');
      if (!x) return send(403, 'text/plain', 'This pairing link has expired or was already used. Go back to Backstage and choose Pair this screen again.');
      const to = JSON.stringify(x.sid ? '/s/' + encodeURIComponent(x.sid) : '/').replace(/</g, '\\u003c');
      // If the chat is already on screen in another tab, that tab is now paired too: say so here instead
      // of opening a second copy of it.
      const chat = JSON.stringify(x.sid).replace(/</g, '\\u003c');
      return send(200, 'text/html; charset=utf-8', `<!doctype html><title>Backstage</title><body style="font:16px/1.5 system-ui;padding:32px"><script>localStorage.setItem('backstage-key',${JSON.stringify(x.key)});
const go=()=>location.replace(${to});
try{const ch=new BroadcastChannel('backstage');let there=false;
ch.onmessage=e=>{if(!e.data||!('here' in e.data)||e.data.here!==${chat}||there)return;there=true;document.body.textContent='This screen is now paired. You can close this tab and go back to Backstage.';window.close()};
ch.postMessage({paired:${chat}});setTimeout(()=>{if(!there)go()},500)}catch(e){go()}</script>`);
    }
    if (u.pathname === '/note' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body();
      const sid = String(b.sid || ''), wsPath = S.get(sid)?.ws || readJSON(p('sessions', safeSid(sid), 'rows.json'), {}).ws;
      if (!sid || !wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'no such chat' }, 404);
      if (!String(b.text || '').trim()) return json({ error: 'empty note' }, 400);
      const spot = b.live ? describeLive(b.live, routeName) : b.pick ? describePick(p('sessions'), b.pick, routeName) : null;
      if (b.pick && !spot) return json({ error: 'that picture can no longer be pointed at' }, 409);
      let told = spot;
      // One comment can carry several pictures: sections you snapped, or screenshots you pasted.
      const pictures = (Array.isArray(b.images) ? b.images : b.image ? [{ image: b.image, region: b.region }] : []).slice(0, 4);
      if (pictures.length) {
        const saved = [];
        for (const picture of pictures) {
          const file = saveShot(sid, picture?.image);
          if (!file) return json({ error: 'that picture could not be read' }, 400);
          const view = viewIn(picture.view), box = boxIn(picture.region, view);
          // The user's own note on this one picture, typed on the paired screen: kept short, on one line.
          const note = [...String(picture?.note || '')].map(c => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c)).join('').split(' ').filter(Boolean).join(' ').slice(0, 1000);
          saved.push({ file, area: box ? `the area at ${box.x},${box.y} sized ${box.width}x${box.height} in a ${view.width}x${view.height} view` : null, ...(note ? { note } : {}) });
        }
        const about = spot?.tell?.replace('about the whole ', 'about the ') || 'about the screen';
        told = { ...spot, image: saved[0].file, images: saved, tell: saved.length > 1 ? `${about}, with ${saved.length} pictures` : `${about}${saved[0].area ? `, marked ${saved[0].area}` : ''}` };
      }
      // A recording: the moments in order, each with what you did just before it.
      const clip = (Array.isArray(b.clip) ? b.clip : []).slice(0, 8);
      if (clip.length) {
        const frames = [];
        for (const frame of clip) {
          const file = saveShot(sid, frame?.image);
          if (!file) return json({ error: 'that recording could not be read' }, 400);
          frames.push({ file, says: caption(moment(frame)) });
        }
        told = { ...told, clip: frames, tell: `${told?.tell || spot?.tell?.replace('about the whole ', 'about the ') || 'about the screen'}, with a recording of ${frames.length} moment${frames.length > 1 ? 's' : ''}` };
      }
      // What was measured in the running app goes along in words, worked out here from the boxes.
      const sizes = describeMeasure(b.measure);
      if (sizes) told = { ...told, measured: sizes.lines, view: sizes.view, tell: `${told?.tell || 'about the screen'}, with ${sizes.lines.length === 1 ? 'a measurement' : 'measurements'}` };
      // The canvas was showing your app at a desktop's, a tablet's or a phone's width: say so, so the agent fixes that
      // layout and not another one. What you saw is what you mean.
      const view = viewIn(b.size);
      if (b.size && typeof b.size === 'object') {
        const named = String(spot?.screen || b.screen || '').replace(/[^\w /.-]/g, '').slice(0, 60);
        const tell = told?.tell || (named ? `about the ${named} screen` : 'about the screen'), size = `in a ${view.width}x${view.height} view`, kind = `(${view.width <= 480 ? 'phone' : view.width < 1440 ? 'tablet' : 'desktop'} width)`;
        // A marked area already gives the size of the view: only name the kind of screen.
        told = { ...told, tell: tell.includes(size) ? tell.replace(size, `${size} ${kind}`) : `${tell}, as seen ${size} ${kind}` };
      }
      // Skills the user picked from the "/" list. Only names that are installed count: a note cannot name anything else.
      const have = new Set(skillsFor(wsPath).map(k => k.name)), skills = [...new Set((Array.isArray(b.skills) ? b.skills : []).map(String))].filter(k => have.has(k)).slice(0, 5);
      if (skills.length) told = { ...told, skills };
      // They tried what a request did and it was not right: the recording is that try, and the agent is told so.
      const triedRow = clip.length && b.tried != null ? (S.get(sid) || session(sid, wsPath)).rows.find(r => r.id === Number(b.tried) && (r.type === 'note' || r.type === 'prompt')) : null;
      if (triedRow) told = { ...told, tell: `${told?.tell || 'about the screen'} (they ${clip.some(f => String(f.kind).startsWith('tried_')) ? 'watched Backstage try' : 'tried'} ${triedRow.req ? `REQ-${triedRow.req}` : 'your last change'} and it does not behave as they wanted)` };
      // Where the user switched Jev on, a second opinion on whether this may be hard to undo. Only its words go.
      const read = wsConfig(wsPath).jev ? await jev.check(b.text) : null;
      const n = steer.addNote(sid, wsPath, b.text, spot?.screen || b.screen, told, b.now === true, read);
      if (triedRow) { triedRow.tried = { ok: false, at: Date.now() }; usage.hit('tried_no'); save(S.get(sid)); }
      // Pictured now, ahead of any edit the agent makes for it: this is what you were looking at.
      const marked = b.images?.[0];
      const box = boxFrom(b.live?.el || (marked?.region && marked.scroll && { ...marked.region, vw: viewIn(marked.view).width, ...marked.scroll }));
      if (box) { const w = ws(wsPath); enqueue(w, () => spotBefore(w, session(sid, wsPath), n, box)); }
      if (read) { diag('jev_checked', { by: read.by, hard: read.hard, ...(read.why ? { why: read.why } : {}) }); if (read.hard) usage.hit('jev_hard'); }
      if (skills.length) usage.hit('skill_picked');
      for (const f of ['note', spot && 'note_pointed', pictures.length && 'note_picture', sizes && 'note_measurement', clip.length && 'note_recording']) if (f) usage.hit(f);
      // Nothing is listening for this chat: give a listener a moment to take it, then run the chat ourselves.
      if (n.state === 'queued') setTimeout(() => wakeQuiet(sid), 1500).unref();
      return json({ ok: true, id: n.id, req: n.req, waits: n.state === 'held' });
    }
    // You tried what a request did and it behaves how you wanted. It goes to the agent with whatever you say next:
    // on its own it is not worth waking it for.
    if (u.pathname === '/tried' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), s = S.get(String(b.sid || '')), row = s?.rows.find(r => r.id === Number(b.id) && (r.type === 'note' || r.type === 'prompt'));
      if (!row) return json({ error: 'nothing to answer there' }, 409);
      // The names are text from the page: cleaned and cut the same way a recording's are.
      row.tried = { ok: true, at: Date.now(), did: (Array.isArray(b.moments) ? b.moments : []).slice(0, 8).map(m => caption(moment(m))) };
      s.rev++; save(s); usage.hit('tried_yes');
      return json({ ok: true });
    }
    // The queue: send one to the agent now, or change which goes next.
    // What a note's spot looks like now is either fine by you, or the note goes again, with the same spot.
    if ((u.pathname === '/note/fine' || u.pathname === '/note/again') && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), s = S.get(String(b.sid || '')), row = s?.rows.find(r => r.type === 'note' && r.id === Number(b.id));
      if (!row?.proof?.after || row.proof.said) return json({ error: 'nothing to answer there' }, 409);
      row.proof.said = u.pathname === '/note/fine' ? 'fine' : 'again';
      if (row.proof.said === 'again') {
        const n = steer.addNote(s.sid, s.ws, `This spot still looks the same: ${row.text}`, row.screen, { label: row.spot, route: row.route, address: row.address, tell: row.tell, image: row.image, images: row.images }, false, null);
        const w = ws(s.ws), box = row.proof.box;
        enqueue(w, () => spotBefore(w, s, n, box));
        if (n.state === 'queued') setTimeout(() => wakeQuiet(s.sid), 1500).unref();
        usage.hit('proof_again');
      }
      s.rev++; save(s);
      return json({ ok: true });
    }
    // Comments already kept for a chat that has gone quiet: run the chat now.
    // Stop Backstage's own run of a chat.
    if (u.pathname === '/note/stop' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      return resume.stop(String((await body()).sid || '')) ? json({ ok: true }) : json({ error: 'Backstage is not running this chat.' }, 409);
    }
    if (u.pathname === '/note/wake' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const r = wakeQuiet(String((await body()).sid || ''));
      return r.ok ? json({ ok: true }) : json({ error: r.why || 'This chat cannot be run from here.' }, 409);
    }
    if ((u.pathname === '/note/release' || u.pathname === '/note/move') && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), sid = String(b.sid || '');
      const done = u.pathname === '/note/release' ? steer.release(sid, b.id) : steer.move(sid, b.id, b.to);
      if (done) usage.hit(u.pathname === '/note/release' ? 'release' : 'move');
      return done ? json({ ok: true }) : json({ error: 'That request is no longer waiting.' }, 409);
    }
    // A comment the agent has not heard yet, thrown away on a press from a paired screen.
    if (u.pathname === '/note/delete' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body();
      return steer.remove(String(b.sid || ''), b.id) ? json({ ok: true }) : json({ error: 'That one has already gone to the agent.' }, 409);
    }
    // New words for a comment the agent has not heard yet. Jev reads them again, as it did the first ones.
    if (u.pathname === '/note/edit' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), sid = String(b.sid || ''), text = String(b.text || '').trim();
      if (!text) return json({ error: 'Write something, or delete the comment.' }, 400);
      const at = S.get(sid)?.ws, read = at && wsConfig(at).jev ? await jev.check(text) : null;
      return steer.edit(sid, b.id, text, read) ? json({ ok: true }) : json({ error: 'That one has already gone to the agent.' }, 409);
    }
    // Several waiting requests become one, on a press from a paired screen.
    if (u.pathname === '/note/combine' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body();
      if (steer.combine(String(b.sid || ''), b.ids)) { usage.hit('combine'); return json({ ok: true }); }
      return json({ error: 'Some of those are no longer waiting. Tick them again.' }, 409);
    }
    // A combined request taken apart again, each note with the number it had.
    if (u.pathname === '/note/split' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body();
      if (steer.split(String(b.sid || ''), b.id)) { usage.hit('uncombine'); return json({ ok: true }); }
      return json({ error: 'That request is no longer waiting, or was not combined.' }, 409);
    }
    // The part you dragged a box around, cut from a copy of what you were looking at.
    if (u.pathname === '/snap' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'no such chat' }, 404);
      // A live copy can hold what you typed, so it is drawn from memory and never saved.
      const once = b.live ? seen.hold(b.live) : null, kept = b.live ? { sid: b.sid, id: once } : b.seen;
      if (!kept?.id || !seen.read(kept.sid, String(kept.id))) return json({ error: 'nothing to capture' }, 409);
      try {
        const at = `http://127.0.0.1:${server.address().port}/seen/${encodeURIComponent(kept.sid)}/${kept.id}`, browser = await getBrowser(wsConfig(wsPath).allow);
        // The whole page, for sharing; or the part you dragged a box round, for a note.
        const image = b.whole ? await whole(browser, at, viewIn(b.size)) : await crop(browser, at, b.rect, viewIn(b.size));
        if (image) usage.hit(b.whole ? 'screenshot' : 'snap');
        return image ? json({ image }) : json({ error: 'that area is too small' }, 400);
      } catch (e) { diag('snap_failed', { error: String(e) }); return json({ error: 'could not capture it' }, 500); }
      finally { if (once) seen.drop(once); }
    }
    // A recording's moments, each a kept copy of your app, turned into pictures in the order they happened.
    // Backstage tries a change itself, on its own copy of the page (see act.mjs: nothing it does can save anything).
    if (u.pathname === '/act' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'no such chat' }, 404);
      const t = await resolveTarget(ws(wsPath), {});
      let url = null;
      try { const at = new URL(String(b.route || '/'), t.url); if (at.origin === new URL(t.url).origin) url = at.href; } catch { /* no app, or no such page */ }
      if (!url) return json({ error: 'your app is not running' }, 409);
      const n = v => Math.max(0, Math.min(1440, Number(v) || 0)), box = b.box && { x: n(b.box.x), y: n(b.box.y), w: n(b.box.w), h: n(b.box.h) };
      try {
        const out = await act(await getBrowser(wsConfig(wsPath).allow), { url, box, allow: wsConfig(wsPath).allow, kept: ws(wsPath).kept, cookies: live.cookiesOf(url) });
        usage.hit('acted');
        // The names are text from the page: cleaned and cut as a recording's are. What the page said is for your eyes only.
        return json({ frames: out.frames.map(f => ({ image: f.image, ...moment(f), said: f.said })), skipped: out.skipped.map(name => moment({ kind: 'tried_click', name }).name).filter(Boolean) });
      } catch (e) { diag('act_failed', { error: String(e) }); return json({ error: 'could not try it' }, 500); }
    }
    if (u.pathname === '/record' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'no such chat' }, 404);
      const moments = (Array.isArray(b.moments) ? b.moments : []).filter(m => m?.id && seen.read(b.sid, String(m.id))).slice(0, 8);
      if (!moments.length) return json({ error: 'nothing was recorded' }, 409);
      try {
        const images = await film(await getBrowser(wsConfig(wsPath).allow), moments.map(m => `http://127.0.0.1:${server.address().port}/seen/${encodeURIComponent(b.sid)}/${m.id}`), viewIn(b.size));
        usage.hit('record');
        return json({ frames: moments.map((m, i) => ({ image: images[i], ...moment(m) })) });
      } catch (e) { diag('record_failed', { error: String(e) }); return json({ error: 'could not make the pictures' }, 500); }
    }
    if (u.pathname === '/api/hooks') return json({ at: S.get(u.searchParams.get('s') || '')?.hookAt || null, now: Date.now() });
    let m;
    if ((m = u.pathname.match(/^\/hold\/([^/]+)\/wait$/))) {
      const h = H.get(decodeURIComponent(m[1])); if (!h) return json({ state: 'unknown' }, 404);
      h.lastPoll = Date.now();
      if (h.state !== 'held') return json(holdView(h));
      const r = await new Promise(resolve => { h.waiters.push(resolve); setTimeout(() => { const i = h.waiters.indexOf(resolve); if (i >= 0) h.waiters.splice(i, 1); resolve(holdView(h)); }, 25000); });
      h.lastPoll = Date.now();
      return json(r);
    }
    if ((m = u.pathname.match(/^\/hold\/([^/]+)$/)) && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const h = H.get(decodeURIComponent(m[1])); if (!h) return json({ error: 'no such hold' }, 404);
      const b = await body();
      const st = b.decision === 'approve' ? 'approved' : b.decision === 'reject' ? 'rejected' : null;
      if (!st) return json({ error: 'decision must be approve or reject' }, 400);
      return json(await decide(h, st, b.note));
    }
    if (u.pathname === '/api/live') {
      const wsPath = wsOfChat(u.searchParams.get('s'));
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ url: null });
      const w = ws(wsPath), t = await resolveTarget(w, {});
      if (!t.url) return json({ url: null, problem: NO_SERVER });
      // An address you gave is believed without looking, so say whether anything answers there.
      return json({ url: await live.urlFor(t.url), app: t.url, up: t.how !== 'config.url' || !!(await probe(t.url)), routes: designRoutes(wsPath) });
    }
    // Connect Backstage to your app: say where it runs, or leave it empty to have it found again.
    if (u.pathname === '/app' && req.method === 'POST') {
      if (!paired) return json({ error: 'Pair this screen first.' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'no such chat' }, 404);
      let url = String(b.url || '').trim();
      if (url && !/^https?:\/\//i.test(url)) url = 'http://' + url;
      if (url && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|[\w-]+\.localhost)(:\d+)?(\/|$)/.test(url)) return json({ error: 'Backstage only connects to an app on this computer, like http://localhost:3000' }, 400);
      const c = loadConfig(), w = ws(wsPath);
      c.workspaces[wsPath] = { ...c.workspaces[wsPath], url: url || undefined };
      saveConfig(c); w.target = null;
      const t = await resolveTarget(w, {});
      diag('command', { cmd: 'url', from: 'screen' });
      return json({ ok: true, app: t.url, host: t.url ? new URL(t.url).host : null, up: !!t.url && !!(await probe(t.url)), set: !!url });
    }
    // Start your app when it is not running: this project's own dev command, in its folder. Only a paired
    // screen can ask, and what is run is worked out here, never sent from the screen.
    if (u.pathname === '/app/start' && req.method === 'POST') {
      if (!paired) return json({ error: 'Pair this screen first.' }, 403);
      if (PREVIEW && !DEMO) return json({ error: 'This is a rehearsal, so nothing is started from here.' }, 409);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'no such chat' }, 404);
      const w = ws(wsPath), saved = wsConfig(wsPath).url;
      // Where the app is expected: the address you saved, else the port Conductor gave this workspace.
      let port = w.conductorPort || null, want = null;
      try { if (saved) { const a = new URL(saved); want = a.host; port = Number(a.port) || port; } } catch {}
      const seen = async () => { w.target = null; const t = await resolveTarget(w, {}); return t.url && await probe(t.url) ? t.url : null; };
      const elsewhere = async () => { for (const at of workspacePorts(wsPath, w.conductorPort) || []) { const url = `http://localhost:${at}/`; if (await probe(url) && !await isBackstage(at)) return url; } return null; };
      const r = await startApp(wsPath, { port, seen, elsewhere });
      diag('command', { cmd: 'start', from: 'screen', ok: r.ok, up: !!r.up, already: !!r.already });
      const { code, ...out } = r;
      return json({ ...out, want }, code || 200);
    }
    // Where Jev is on, it says which of the links found in the app is its design system: connect it, suggest it,
    // or leave it. Only a link's words and address go (40 characters each). Asked from a paired screen only.
    if (u.pathname === '/design/judge' && req.method === 'POST') {
      if (!paired) return json({ error: 'Pair this screen first.' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'no such chat' }, 404);
      if (!wsConfig(wsPath).jev) return json({ error: 'Jev is off for this project.' }, 409);
      const links = (Array.isArray(b.links) ? b.links : []).slice(0, 10)
        .filter(l => l && typeof l.path === 'string' && /^\/[\x21-\x7e]{0,298}$/.test(l.path) && !/["'`<>[\]\\]/.test(l.path))
        .map(l => ({ path: l.path, label: typeof l.label === 'string' ? l.label.replace(/[^A-Za-z0-9 .,&'()/+:–—-]/g, '').slice(0, 40) : '', looks: l.looks === true }));
      const list = await Promise.all(links.map(async l => ({ path: l.path, ...(await jev.designVerdict(l)) })));
      const kept = sure.get(wsPath) || new Set();
      if (kept.size > 50) kept.clear();
      for (const l of list) if (l.verdict === 'connect') kept.add(l.path);
      sure.set(wsPath, kept);
      diag('jev_design_judged', { n: list.length, connect: list.filter(l => l.verdict === 'connect').length, suggest: list.filter(l => l.verdict === 'suggest').length, rules: list.filter(l => l.by === 'rules').length });
      return json({ ok: true, list: list.map(({ path, verdict, by, chance }) => ({ path, verdict, by, ...(chance === undefined ? {} : { chance: Math.round(chance * 100) / 100 }) })) });
    }
    // Where this project's design system is kept: a link, or nothing to forget it. Backstage keeps the link and
    // never opens it. The agent is handed it and reads it with its own tools. `auto` says the screen connected it
    // because Jev was sure: believed only for a link Jev was just asked about and was sure of.
    if (u.pathname === '/design' && req.method === 'POST') {
      if (!paired) return json({ error: 'Pair this screen first.' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'no such chat' }, 404);
      const text = String(b.link || '').trim(), link = text ? designAddress(text) : null;
      if (text && !link) return json({ error: 'That is not a link Backstage can use. Paste the web address of your Figma file or page.' }, 400);
      const at = link ? new URL(link.href) : null, auto = !!(b.auto === true && at && wsConfig(wsPath).jev && sure.get(wsPath)?.has(at.pathname + at.search + at.hash));
      const c = loadConfig();
      c.workspaces[wsPath] = { ...c.workspaces[wsPath], design: link ? link.href : undefined, designAuto: auto || undefined };
      saveConfig(c); lookAgain();
      for (const s of S.values()) if (s.ws === wsPath) s.rev++;
      diag('command', { cmd: 'design', from: 'screen', design: !!link, auto });
      return json({ ok: true, design: link ? { href: link.href, name: link.name, ...(auto ? { auto: true } : {}) } : null });
    }
    if (u.pathname === '/seen' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ ok: false });
      const item = seen.add(b.sid, b), s = S.get(b.sid);
      if (item && s) s.rev++;
      return json({ ok: !!item, id: item?.id });
    }
    if ((m = u.pathname.match(/^\/seen\/([^/]+)\/([\w.-]+\.html)$/))) {
      const page = seen.read(decodeURIComponent(m[1]), m[2]);
      if (!page) return send(404, 'text/plain', 'gone');
      // Never kept by the browser: erasing from the screen has to take the only copies (§5.8).
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP, 'cache-control': 'no-store' });
      return res.end(page);
    }
    // What your app keeps in the browser of a paired screen (its sign-in), for the camera alone (see asYou).
    // Held in memory: it is not written down, not logged and not told to the agent.
    if (u.pathname === '/kept' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath) return json({ ok: false });
      let room = 1200000;
      const pairs = list => (Array.isArray(list) ? list : []).slice(0, 2000).filter(x => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string' && (room -= x[0].length + x[1].length) >= 0).map(x => [x[0], x[1]]);
      const local = pairs(b.local), session = pairs(b.session), sig = crypto.createHash('sha1').update(JSON.stringify([local, session])).digest('hex');
      const w = ws(wsPath);
      if (w.kept?.sig !== sig) { w.kept = { local, session, sig }; diag('kept', { local: local.length, session: session.length }); }
      return json({ ok: true });
    }
    if (u.pathname === '/view' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (wsPath && typeof b.path === 'string' && b.path.startsWith('/') && !b.path.startsWith('//')) ws(wsPath).viewPath = b.path.slice(0, 500);
      return json({ ok: true });
    }
    if (u.pathname === '/trail' && req.method === 'POST') {
      if (!paired) return json({ error: 'Pair this screen first.' }, 403);
      const b = await body(), wsPath = wsOfChat(b.sid);
      if (!wsPath || wsConfig(wsPath).state !== 'on') return json({ error: 'Backstage is not on for this project.' }, 404);
      // A summary sends the record of the request to Claude, so it happens only where you asked for them.
      if (!wsConfig(wsPath).trails) return json({ error: 'Trails are off. Type /backstage trails on.' }, 409);
      const s = session(b.sid, wsPath);
      pollTranscript(s);
      try {
        const entry = await trails.write(wsPath, s.sid, s.rows, Number(b.id), loadedFrom(s.transcriptPath, wsPath));
        if (!entry) return json({ error: 'There is nothing to summarise: this request changed no screen.' }, 409);
        s.rev++; save(s);
        return json({ ok: true, cost: entry.cost });
      } catch (e) { return json({ error: 'Claude could not summarise it: ' + String(e.message || e).slice(0, 200) }, 409); }
    }
    if (u.pathname === '/api/privacy') return json(u.searchParams.has('posture') ? posture(u.searchParams.get('s')) : privacy(u.searchParams.get('s')));
    if (u.pathname === '/erase' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body();
      if (!['chat', 'project', 'all'].includes(b.scope)) return json({ error: 'scope must be chat, project or all' }, 400);
      if (b.scope !== 'all' && !wsOfChat(b.sid)) return json({ error: 'no such chat' }, 404);
      return json({ ok: true, ...erase(b.scope, safeSid(b.sid)) });
    }
    if (u.pathname === '/unpair' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      steer.unpair(req.headers['x-backstage-key']);
      return json({ ok: true });
    }
    if (u.pathname === '/api/versions') { const w = wsOfChat(u.searchParams.get('s')); return json(w ? versions.list(w, branchOfChat(u.searchParams.get('s'))) : { screens: {}, latest: null }); }
    if (u.pathname === '/version' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body(), w = wsOfChat(b.sid);
      if (!w) return json({ error: 'no such chat' }, 404);
      const v = versions.save(w, String(b.route || '/'), branchOfChat(b.sid));
      return v ? json({ ok: true, n: v.n }) : json({ error: 'nothing new to save' }, 409);
    }
    // The skills installed on this computer, for the "/" list in the note box: a name and one line each.
    // Notes you saved to use again (see saved.mjs).
    if (u.pathname === '/api/saved') return json({ notes: saved() });
    if ((u.pathname === '/saved' || u.pathname === '/saved/forget') && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      const b = await body();
      if (u.pathname === '/saved/forget') return json({ ok: true, notes: forget(String(b.id || '')) });
      const out = keep(b.text);
      if (!out.ok) return json({ error: out.why }, 409);
      usage.hit('note_saved');
      return json(out);
    }
    if (u.pathname === '/api/skills') {
      const sid = String(u.searchParams.get('s') || ''), wsPath = S.get(sid)?.ws || readJSON(p('sessions', safeSid(sid), 'rows.json'), {}).ws;
      return json({ skills: skillsFor(wsPath && wsConfig(wsPath).state === 'on' ? wsPath : null) });
    }
    // The Backstage button for one of your own pages (plugin/lib/fab.mjs): the page that holds the bookmark, and the
    // script the bookmark loads. The script is made for the page it was asked from, and only for a page on this computer.
    if (u.pathname === '/fab') return send(200, 'text/html; charset=utf-8', fabPage(`http://127.0.0.1:${server.address().port}`));
    if (u.pathname === '/fab.js') {
      usage.hit('fab');
      const js = o => send(200, 'text/javascript; charset=utf-8', fabScript(o));
      const host = String(u.searchParams.get('host') || '').toLowerCase(), port = Number(u.searchParams.get('port')) || 0;
      const there = String(u.searchParams.get('path') || '/'), page = there.startsWith('/') && !there.startsWith('//') ? there.slice(0, 500) : '/';
      if (!isLocalHost(host.includes(':') ? `[${host}]` : host)) return js({ open: null, why: 'Backstage only works on pages that run on this computer.' });
      for (const [wsPath, wc] of Object.entries(loadConfig().workspaces || {})) {
        if (wc.state !== 'on') continue;
        const t = await resolveTarget(ws(wsPath), {}).catch(() => null);
        let at = 0; try { at = Number(new URL(t?.url || '').port) || 0; } catch {}
        if (!at || at !== port) continue;
        let sid = ws(wsPath).latestSid;
        if (!sid) for (const x of S.values()) if (x.ws === wsPath && (!sid || x.lastActive > S.get(sid).lastActive)) sid = x.sid;
        if (!sid) return js({ open: null, why: 'Backstage is on for this project, but there is no chat to show yet. Start one in Claude Code.' });
        return js({ open: `http://127.0.0.1:${server.address().port}/s/${encodeURIComponent(sid)}?page=${encodeURIComponent(page)}`, why: '' });
      }
      return js({ open: null, why: 'Backstage is not on for the project that runs this page. Type /backstage in its Claude Code chat.' });
    }
    // The screen names its folder, and is told of that project's chats only: never another's beside them.
    if (u.pathname === '/api/agents') {
      const of = u.searchParams.get('ws'), repo = of && repoOf(of);
      return json({ now: Date.now(), agents: repo ? agents().filter(a => repoOf(a.ws) === repo) : agents() });
    }
    if (u.pathname === '/api/models') return json({ now: Date.now(), ...modelsAll() });
    // What is used and what is not: read by the Usage page.
    if (u.pathname === '/api/usage') return json(usage.report());
    // A press the screen saw and the daemon did not: only a name from the list counts, and only from a paired screen.
    if (u.pathname === '/usage' && req.method === 'POST') {
      if (!paired) return json({ error: 'not paired' }, 403);
      return usage.hit(String((await body()).feature || '')) ? json({ ok: true }) : json({ error: 'not a feature' }, 400);
    }
    if (u.pathname === '/api/feed') {
      const hint = u.searchParams.get('s'), pin = u.searchParams.get('pin') === '1', had = u.searchParams.get('rev'), cheap = had && cheapRev(hint, pin);
      if (cheap && cheap.rev === had) return json({ same: true, rev: had, sid: cheap.sid, now: Date.now() });
      const f = feedFor(hint, u.searchParams.get('full') === '1', pin); if (!f) return json({ changes: [], screens: [], rev: 0 });
      if (u.searchParams.get('rev') === String(f.rev)) return json({ same: true, rev: f.rev, sid: f.sid, now: Date.now() });
      return json(f);
    }
    if ((m = u.pathname.match(/^\/fonts\/((?:Geist|GeistMono)-Variable\.woff2)$/))) {
      res.writeHead(200, { 'content-type': 'font/woff2', 'cache-control': 'max-age=31536000, immutable' }); return res.end(fs.readFileSync(path.join(here, 'fonts', m[1])));
    }
    // A picture you sent with a comment, so the log can show it arrived.
    if ((m = u.pathname.match(/^\/shots\/([^/]+)\/([\w.-]+\.(png|jpg|webp))$/))) {
      const f = p('sessions', safeSid(decodeURIComponent(m[1])), 'shots', m[2]);
      if (m[2].startsWith('.') || !inSessions(f) || !fs.existsSync(f)) return send(404, 'text/plain', 'no picture');
      res.writeHead(200, { 'content-type': m[3] === 'jpg' ? 'image/jpeg' : `image/${m[3]}`, 'cache-control': 'max-age=86400, immutable' }); return res.end(fs.readFileSync(f));
    }
    if ((m = u.pathname.match(/^\/frames\/([^/]+)\/([\w.-]+\.webp\.json)$/))) {
      const f = p('sessions', safeSid(decodeURIComponent(m[1])), 'frames', m[2]);
      if (m[2].startsWith('.') || !inSessions(f)) return send(404, 'text/plain', 'no frame');
      return fs.existsSync(f) ? send(200, 'application/json', fs.readFileSync(f)) : json({ layers: [] });
    }
    if ((m = u.pathname.match(/^\/frames\/([^/]+)\/([\w.-]+\.webp)$/))) {
      const f = p('sessions', safeSid(decodeURIComponent(m[1])), 'frames', m[2]);
      if (m[2].startsWith('.') || !inSessions(f) || !fs.existsSync(f)) return send(404, 'text/plain', 'no frame');
      res.writeHead(200, { 'content-type': 'image/webp', 'cache-control': 'max-age=86400, immutable' }); return res.end(fs.readFileSync(f));
    }
    // The screen, built from screen/ in the repository.
    if (QA && u.pathname === '/qa/reload') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`data: ${qaState()}\n\n`); qaPages.add(res); req.on('close', () => qaPages.delete(res));
      return;
    }
    // QA mode also serves the design-system page, built beside the screen, so it can be critiqued the same way.
    if (QA && (m = u.pathname.match(/^\/design-system(?:\/(design\.(?:js|css))?)?$/))) {
      const f = m[1] || 'index.html';
      let body; try { body = fs.readFileSync(path.join(SCREEN_DIR, 'design', f), f === 'index.html' ? 'utf8' : undefined); } catch { return send(404, 'text/plain', 'not built yet'); }
      return send(200, f.endsWith('.js') ? 'text/javascript; charset=utf-8' : f.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8', f === 'index.html' ? body.replace('</body>', `${QA_SCRIPT}</body>`) : body);
    }
    if ((m = u.pathname.match(/^\/screen\/screen\.(js|css)$/))) return send(200, `${m[1] === 'js' ? 'text/javascript' : 'text/css'}; charset=utf-8`, fs.readFileSync(path.join(SCREEN_DIR, `screen.${m[1]}`)));
    // The page is stamped with the version that served it, so an open screen can tell when a newer one has taken over.
    if (u.pathname === '/' || u.pathname === '/usage' || /^\/(s|t)(\/|$)/.test(u.pathname)) return send(200, 'text/html; charset=utf-8', fs.readFileSync(path.join(SCREEN_DIR, 'index.html'), 'utf8').replace('<title>', `<meta name="backstage-version" content="${VERSION}">\n<title>`).replace('</body>', QA ? `${QA_SCRIPT}</body>` : '</body>'));
    send(404, 'text/plain', 'not found');
  } catch (e) {
    if (!(e instanceof Refused)) return send(500, 'text/plain', String(e && e.stack || e));
    // Say why, then hang up: the rest of what was being sent is not read.
    res.setHeader('connection', 'close'); res.once('finish', () => req.destroy());
    json({ error: e.message }, e.code);
  }
});
// One daemon per data folder, decided by the port itself. Binding is atomic, so when several start at once
// exactly one gets the port; the others find it answering for the same folder and exit.
const healthOf = async (port, ms = 700) => { try { return await (await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(ms) })).json(); } catch { return null; } };
const isTwin = j => !!j && j.ok === true && j.pid !== process.pid && j.home === p() && j.version === VERSION;
const isNewer = j => !!j && j.ok === true && j.pid !== process.pid && j.home === p() && compareVersions(j.version, VERSION) > 0;
// Stop older Backstage daemons on our ports, which would otherwise keep serving an old session.
async function stopOlder() {
  const found = await Promise.all(Array.from({ length: 10 }, (_, i) => healthOf(DEFAULT_PORT + i)));
  if (found.some(j => isTwin(j) || isNewer(j))) process.exit(0);
  await Promise.all(found.map(async (j, i) => {
    if (!j || !j.ok || !j.pid || j.pid === process.pid || !/-m\d/.test(j.version || '') || (j.home && j.home !== p())) return;
    try { process.kill(j.pid, 'SIGTERM'); } catch { return; }
    diag('older_daemon_stopped', { pid: j.pid, port: DEFAULT_PORT + i, version: j.version });
    for (let n = 0; n < 30 && alive(j.pid); n++) await sleep(100);
  }));
}
function listen(port, tries = 10) {
  server.once('error', async err => {
    if (err.code === 'EADDRINUSE') {
      if (isTwin(await healthOf(port, 1500))) process.exit(0); // lost the race for the port: let the winner serve
      if (tries > 1) return listen(port + 1, tries - 1);
    }
    diag('daemon_listen_failed', { port, error: String(err) }); process.exit(1);
  });
  server.listen(port, HOST, () => {
    const a = server.address();
    writeJSON(p('daemon.json'), { pid: process.pid, host: a.address, port: a.port, version: VERSION, startedAt: new Date().toISOString() });
    diag('daemon_listening', { address: a.address, port: a.port, family: a.family, version: VERSION });
  });
}
server.requestTimeout = 0; server.headersTimeout = 60000;
await stopOlder();
restoreHolds();
// §5.8: nothing is kept past 30 days. Swept before anything is served, then once a day.
const keepThirty = () => {
  try {
    const removed = sweep(Date.now(), { rewrite: trails.rewrite });
    for (const s of [...S.values()]) if (!fs.existsSync(s.dir)) forgetChat(s.sid);
    diag('retention', { removed });
  } catch (e) { diag('retention_failed', { why: String(e.message || e).slice(0, 200) }); }
};
keepThirty();
setInterval(keepThirty, 86400000).unref();
listen(DEFAULT_PORT);
const shutdown = async () => {
  // A hold that is written down waits for the next start, and the hook keeps asking for it. One that could not
  // be written stays in the file: the hook sees no decision and lets it through.
  for (const h of H.values()) if (h.state === 'held') {
    if (h.kept) writeRows(session(h.sid));
    else { h.state = 'abandoned'; for (const r of h.waiters.splice(0)) r(holdView(h)); }
  }
  try { await browser?.close(); } catch {}
  process.exit(0);
};
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
