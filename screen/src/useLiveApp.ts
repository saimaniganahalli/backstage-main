// Your running app, shown inside the canvas: where it is, where you are in it, and pointing at things.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Layer } from './pick';
import { pathOf } from './story';
import { pairKey, post } from './useFeed';

export type LiveCopy = { path: string; html: string; scroll: number[]; base: string };
/** Something in your app, as measured: what it is and where its box sits in the view. */
export type Sized = Layer & { cls?: string; id?: string };
/** What stands at one end of a measured space: something on the page, a guide line, an area you marked, or the edge of the view. */
export type End = Sized | { guide: true } | { area: true } | null;
/** What you have measured in your app so far: spaces kept with a click, areas dragged, and guide lines. */
export type Measured = {
  path: string; view: { w: number; h: number };
  items: ({ kind: 'span'; x: number; y: number; l: number; r: number; t: number; b: number; left: End; right: End; top: End; bottom: End } | { kind: 'box'; x: number; y: number; w: number; h: number; holds: Sized[] })[];
  guides: { axis: 'x' | 'y'; at: number }[];
};
/** One moment of a recording: a kept copy of the app, when it was, and what you did just before. */
export type Moment = { id: string; at: number; why: { kind: string; name: string } };

/** A CSS variable your app sets on its root, as it was before anything was tried. */
export type Token = { name: string; value: string; kind: 'color' | 'size' | 'number' };
/** A token you are trying another value for. */
export type Tweak = { name: string; from: string; to: string };
// What the page says about itself is text from the page: only names and values of the plain shapes are kept.
const NAME = /^--[A-Za-z0-9_-]{1,60}$/, VALUE = /^[#A-Za-z0-9 .,%()/+*-]{1,80}$/;
const cleanTokens = (list: unknown): Token[] => (Array.isArray(list) ? list : []).slice(0, 400).filter((t): t is Token => !!t && NAME.test(t.name) && VALUE.test(t.value) && ['color', 'size', 'number'].includes(t.kind));
// A token pressed on the held X-ray card: its name, and which row it was on, are kept only if they are plain.
const ASKED = /^--[A-Za-z0-9_-]{1,60}( × [0-9.]{1,6})?$/, ROWS = ['Padding', 'Margin', 'Font', 'Size', 'Weight', 'Text colour', 'Background', 'Gap', 'Radius', 'Border'], SHOWN = /^[#A-Za-z0-9 .,%()/·+*-]{1,60}$/;
export type Asked = { token: string; label: string; value: string };
const cleanAsked = (m: { token?: unknown; label?: unknown; value?: unknown }): Asked | null => (typeof m.token === 'string' && ASKED.test(m.token) && typeof m.label === 'string' && ROWS.includes(m.label) ? { token: m.token, label: m.label, value: typeof m.value === 'string' && SHOWN.test(m.value) ? m.value : '' } : null);
// Pages in the app that look like its design system, from the app's own links and from route files. What the page
// says is text from the page (§5.4): only a plain path and a short label are kept, and the label is only shown.
/** `looks` is true for a link named plainly (design system, style guide, ui kit); false for one with an unusual name, which is only offered once Jev has judged it. */
export type Found = { href: string; label: string; looks: boolean };
const PLAIN_PATH = /^\/[A-Za-z0-9\-._~!$&()*+,;=:@%/?#]{0,298}$/;
const cleanLinks = (list: unknown): { path: string; label: string; looks: boolean }[] => (Array.isArray(list) ? list : []).slice(0, 10).filter((l): l is { path: string; label: string; looks?: unknown } => !!l && typeof l.path === 'string' && PLAIN_PATH.test(l.path)).map(l => ({ path: l.path, label: typeof l.label === 'string' ? l.label.replace(/[^A-Za-z0-9 .,&'()/+:–—-]/g, '').slice(0, 40) : '', looks: l.looks === true }));
const cleanTweaks = (list: unknown): Tweak[] => (Array.isArray(list) ? list : []).slice(0, 100).filter((t): t is Tweak => !!t && NAME.test(t.name) && VALUE.test(t.from) && VALUE.test(t.to));

export function useLiveApp(sid: string | undefined, onPicked: (el: Layer, path: string) => void, onFull: () => void = () => {}, onAsked: (t: Asked) => void = () => {}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  // Whether anything answers where the app is said to run.
  const [up, setUp] = useState(false);
  const [path, setPath] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const placed = useRef<string | null>(null);
  const picked = useRef(onPicked);
  const copied = useRef<((c: LiveCopy) => void) | null>(null);
  picked.current = onPicked;
  const askedRef = useRef(onAsked);
  askedRef.current = onAsked;
  // Recording: how many moments so far, or null when nothing is being recorded.
  const [recording, setRecording] = useState<number | null>(null);
  const began = useRef(0), taking = useRef<Promise<Moment | null>[]>([]), over = useRef(false), ended = useRef<(() => void) | null>(null), full = useRef(onFull);
  full.current = onFull;
  // Measuring: whether it is on, how it should be drawn, and what has been measured.
  const [measuring, setMeasuring] = useState(false);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const look = useRef<{ scale: number; color: string } | null>(null);
  // X-ray: whether it is on, and the thing you are holding it on, if any.
  const [xray, setXray] = useState(false);
  const [xrayed, setXrayed] = useState<{ el: Sized & { style?: string }; path: string } | null>(null);
  const xlook = useRef<{ scale: number; color: string } | null>(null);
  const noXray = () => { xlook.current = null; setXray(false); setXrayed(null); };
  // Tokens: the CSS variables your app sets, and the ones you are trying another value for. Nothing is saved:
  // a tried value lives in the page until you put it back or reload.
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [tweaks, setTweaks] = useState<Tweak[]>([]);
  const wanted = useRef<Record<string, string>>({});
  // Hide what your framework and helpers add while you develop (the Next.js badge, Agentation's toolbar). It is the
  // person's choice, kept in this browser, and told to each page as it loads.
  const [devHidden, setDevHidden] = useState(() => { try { return localStorage.getItem('backstage.hideDevTools') === '1'; } catch { return false; } });
  const hid = useRef(devHidden); hid.current = devHidden;
  // A design system this app seems to have: not connected until you say so.
  const [appAt, setAppAt] = useState<string | null>(null), [routes, setRoutes] = useState<string[]>([]), [pageLinks, setPageLinks] = useState<{ path: string; label: string; looks: boolean }[]>([]);
  // Every candidate, plainly named or not (the ones with a plain name first). Where Jev judges, all of them go to it.
  const designAll = useMemo<Found[]>(() => {
    let origin = ''; try { origin = appAt ? new URL(appAt).origin : ''; } catch { /* no address */ }
    if (!origin) return [];
    const all = [...pageLinks, ...routes.filter(r => PLAIN_PATH.test(r)).map(path => ({ path, label: 'Page in your project', looks: true }))], seen = new Set<string>(), out: Found[] = [];
    for (const l of all) { if (seen.has(l.path)) continue; seen.add(l.path); out.push({ href: origin + l.path, label: l.label, looks: l.looks }); }
    return out.sort((a, b) => Number(/design-?system/i.test(b.href)) - Number(/design-?system/i.test(a.href))).slice(0, 10);
  }, [appAt, routes, pageLinks]);
  // What is offered without Jev: the plainly named ones, as before.
  const designFound = useMemo<Found[]>(() => designAll.filter(f => f.looks).slice(0, 3), [designAll]);

  // Where the app is, asked every few seconds, and again straight after you connect it.
  const find = useCallback(async () => {
    if (!sid) return;
    try { const j = await (await fetch('/api/live?s=' + encodeURIComponent(sid))).json(); setUrl(j.url || null); setUp(!!j.url && j.up !== false); setAppAt(typeof j.app === 'string' ? j.app : null); setRoutes(Array.isArray(j.routes) ? j.routes.slice(0, 3).filter((r: unknown): r is string => typeof r === 'string') : []); } catch { /* the feed already says Backstage is not running */ }
  }, [sid]);
  useEffect(() => {
    find();
    const timer = setInterval(find, 5000);
    return () => clearInterval(timer);
  }, [find]);

  // The page the button on one of your own pages asked for. It is taken out of the address at once, so a refresh does not repeat it.
  const asked = useRef<string | null>(null);
  useState(() => {
    const q = new URLSearchParams(location.search).get('page');
    if (q && q.startsWith('/') && !q.startsWith('//')) { asked.current = q.slice(0, 500); history.replaceState(null, '', location.pathname + location.hash); }
  });
  // A new address for the app starts the frame afresh; with a page asked for, it starts on that page.
  useEffect(() => {
    placed.current = null; frame.current?.removeAttribute('src');
    if (asked.current && url && frame.current) { placed.current = ''; setPath(asked.current); frame.current.src = url + asked.current; }
  }, [url]);

  const open = useCallback((to: string) => {
    if (!frame.current || !url) return;
    placed.current = pathOf(to);
    setPath(to);
    frame.current.src = url + to;
  }, [url]);

  // You typed or chose a page yourself: go there, and stay there while the work carries on elsewhere.
  const go = useCallback((to: string) => { asked.current = null; open(to); placed.current = ''; }, [open]);

  // Where you were in your app, kept for this tab: refreshing Backstage is not a reason to send your app
  // back to its first page. A new tab starts afresh, on the page being changed.
  const keptAs = 'backstage-at:' + (sid || '');
  const kept = useCallback((): { path: string; placed: string | null } | null => {
    try {
      const k = JSON.parse(sessionStorage.getItem(keptAs) || 'null');
      return k && typeof k.path === 'string' && k.path.startsWith('/') && !k.path.startsWith('//') ? { path: k.path, placed: typeof k.placed === 'string' ? k.placed : null } : null;
    } catch { return null; }
  }, [keptAs]);

  // After a restart Backstage has forgotten which page is on your canvas: say so once, as the screen opens.
  useEffect(() => {
    const at = kept()?.path;
    if (sid && at && pairKey()) post('/view', { sid, path: at }, { 'x-backstage-key': pairKey() }).catch(() => {});
  }, [sid, kept]);

  // Take you to the page being changed, unless you have gone somewhere else yourself.
  const followPages = useCallback((pages: string[]) => {
    if (!frame.current?.getAttribute('src')) {
      // The button on one of your own pages opens this screen with that page asked for: go there, until you go elsewhere.
      if (asked.current && url) {
        placed.current = '';
        setPath(asked.current);
        frame.current!.src = url + asked.current;
        return;
      }
      const was = kept();
      // You were somewhere before the refresh: go back there, unless Backstage had put you there to follow
      // the work and the work has since moved to another page.
      if (was && url && !(was.placed === pathOf(was.path) && pages.length && !pages.includes(pathOf(was.path)))) {
        placed.current = was.placed ?? '';
        setPath(was.path);
        frame.current!.src = url + was.path;
        return;
      }
      return open(pages[0] || '/');
    }
    const here = pathOf(path || '/');
    if (pages.length && !pages.includes(here) && (here === placed.current || placed.current === null)) open(pages[0]);
  }, [open, path, kept, url]);

  const startPicking = useCallback((on: boolean) => {
    setPicking(on);
    // Pointing and measuring both take your clicks, so only one is on at a time.
    if (on) { look.current = null; setMeasuring(false); setMeasured(null); noXray(); }
    if (url) frame.current?.contentWindow?.postMessage({ bs: 'pick', on }, url);
  }, [url]);

  useEffect(() => {
    const heard = (e: MessageEvent) => {
      if (!url || e.origin !== url || e.source !== frame.current?.contentWindow) return;
      const m = e.data || {};
      if (m.bs === 'at') {
        setPath(m.path);
        // Only a paired screen is recorded (§5.3): an unpaired one watches and sends nothing.
        if (pairKey()) post('/view', { sid, path: m.path }, { 'x-backstage-key': pairKey() }).catch(() => {});
        try { sessionStorage.setItem(keptAs, JSON.stringify({ path: String(m.path), placed: placed.current })); } catch { /* private browsing: it opens where it starts */ }
        // A page that has just loaded knows nothing of the measuring: tell it, and hear back what it still holds.
        if (look.current) frame.current?.contentWindow?.postMessage({ bs: 'measure', on: true, ...look.current }, url);
        if (xlook.current) frame.current?.contentWindow?.postMessage({ bs: 'xray', on: true, ...xlook.current }, url);
        if (hid.current) frame.current?.contentWindow?.postMessage({ bs: 'devtools', hide: true }, url);
        // A new page has none of the values you were trying: give them back.
        if (Object.keys(wanted.current).length) frame.current?.contentWindow?.postMessage({ bs: 'tweak', set: wanted.current }, url);
        // A new page loaded in the middle of a recording carries it on.
        if (began.current && !over.current) frame.current?.contentWindow?.postMessage({ bs: 'record', on: true, t0: began.current, n: taking.current.length }, url);
      } else if (m.bs === 'moment' && began.current && m.html && pairKey()) {
        taking.current.push(post('/seen', { sid, path: m.path, html: m.html, scroll: m.scroll, base: url }, { 'x-backstage-key': pairKey() }).then(r => r.json()).then(j => (j.id ? { id: j.id, at: m.at, why: m.why } : null), () => null));
        setRecording(taking.current.length);
      } else if (m.bs === 'recorded') { over.current = true; ended.current?.(); if (m.full) full.current(); }
      else if (m.bs === 'seen' && pairKey()) post('/seen', { sid, path: m.path, html: m.html, scroll: m.scroll, base: url }, { 'x-backstage-key': pairKey() }).catch(() => {});
      // What the app keeps in this browser (your sign-in), so the camera opens the page the way you see it.
      // Only a paired screen is listened to, and Backstage holds it in memory on this computer, nowhere else.
      else if (m.bs === 'kept' && pairKey()) post('/kept', { sid, local: m.local, session: m.session }, { 'x-backstage-key': pairKey() }).catch(() => {});
      else if (m.bs === 'picked') { setPicking(false); picked.current(m.el, m.path); }
      else if (m.bs === 'cancelled') setPicking(false);
      else if (m.bs === 'measured' && look.current) setMeasured({ path: String(m.path || '/'), view: m.view, items: m.items || [], guides: m.guides || [] });
      else if (m.bs === 'unmeasured') { look.current = null; setMeasuring(false); setMeasured(null); }
      else if (m.bs === 'xrayed' && xlook.current) setXrayed(m.el ? { el: m.el, path: String(m.path || '/') } : null);
      else if (m.bs === 'unxrayed') noXray();
      else if (m.bs === 'xraytoken' && xlook.current) { const t = cleanAsked(m); if (t) askedRef.current(t); }
      else if (m.bs === 'links') setPageLinks(cleanLinks(m.list));
      else if (m.bs === 'tokens') { setTokens(cleanTokens(m.list)); setTweaks(cleanTweaks(m.tried)); }
      else if (m.bs === 'tweaked') setTweaks(cleanTweaks(m.tried));
      else if (m.bs === 'copy' && m.html) copied.current?.({ path: m.path, html: m.html, scroll: m.scroll, base: url });
    };
    addEventListener('message', heard);
    return () => removeEventListener('message', heard);
  }, [url, sid, keptAs]);

  // Your app exactly as it stands now, to cut a picture from. Held, it also keeps what the pointer was on and what had focus.
  const copy = useCallback((held = false) => new Promise<LiveCopy | null>(resolve => {
    if (!url) return resolve(null);
    const give = setTimeout(() => resolve(null), 3000);
    copied.current = c => { clearTimeout(give); resolve(c); };
    frame.current?.contentWindow?.postMessage({ bs: 'copy', held }, url);
  }), [url]);

  // Turn measuring on or off, or, while it is on, say how large to draw it now.
  const measure = useCallback((on: boolean, drawn?: { scale: number; color: string }) => {
    look.current = on ? drawn || look.current || { scale: 1, color: '' } : null;
    if (on) noXray();
    setMeasuring(on);
    if (!on) setMeasured(null);
    if (url) frame.current?.contentWindow?.postMessage({ bs: 'measure', on, ...look.current }, url);
  }, [url]);
  /** H or V pressed outside the app, or everything measured cleared. */
  const measureSay = useCallback((say: { key: 'h' | 'v' } | { clear: true }) => {
    if (url && look.current) frame.current?.contentWindow?.postMessage({ bs: 'measure', ...say }, url);
  }, [url]);

  // Turn X-ray on or off, or, while it is on, say how large to draw it now. It and the ruler take turns.
  const xrayMode = useCallback((on: boolean, drawn?: { scale: number; color: string }) => {
    xlook.current = on ? drawn || xlook.current || { scale: 1, color: '' } : null;
    setXray(on);
    if (!on) setXrayed(null); else { look.current = null; setMeasuring(false); setMeasured(null); }
    if (url) frame.current?.contentWindow?.postMessage({ bs: 'xray', on, ...xlook.current }, url);
  }, [url]);

  const startRecording = useCallback(() => {
    if (!url) return;
    look.current = null; setMeasuring(false); setMeasured(null); noXray();
    taking.current = []; over.current = false; began.current = Date.now();
    setRecording(0);
    frame.current?.contentWindow?.postMessage({ bs: 'record', on: true, t0: began.current }, url);
  }, [url]);
  // Stopping waits for the app to hand over the last moment, then gives them all back in order.
  const stopRecording = useCallback(async () => {
    if (!began.current) return [];
    if (!over.current && url) await new Promise<void>(done => {
      const give = setTimeout(done, 1500);
      ended.current = () => { clearTimeout(give); done(); };
      frame.current?.contentWindow?.postMessage({ bs: 'record', on: false }, url);
    });
    began.current = 0; ended.current = null;
    setRecording(null);
    return (await Promise.all(taking.current)).filter((m): m is Moment => !!m);
  }, [url]);

  /** Hide or show your framework's dev tools in the page, and keep the choice. */
  const hideDev = useCallback((hide: boolean) => {
    setDevHidden(hide);
    try { localStorage.setItem('backstage.hideDevTools', hide ? '1' : '0'); } catch { /* a private window keeps nothing */ }
    if (url) frame.current?.contentWindow?.postMessage({ bs: 'devtools', hide }, url);
  }, [url]);
  /** Ask the page which tokens it has. */
  const scanTokens = useCallback(() => { if (url) frame.current?.contentWindow?.postMessage({ bs: 'tokens' }, url); }, [url]);
  /** Try a value for one token in your app. Empty puts it back. */
  const tweak = useCallback((name: string, value: string) => {
    if (value.trim()) wanted.current[name] = value.trim(); else delete wanted.current[name];
    if (url) frame.current?.contentWindow?.postMessage({ bs: 'tweak', name, value }, url);
  }, [url]);
  /** Put one token back, or all of them. */
  const tweakReset = useCallback((name?: string) => {
    if (name) return tweak(name, '');
    wanted.current = {};
    if (url) frame.current?.contentWindow?.postMessage({ bs: 'tweak', reset: true }, url);
  }, [url, tweak]);

  return { designFound, designAll, frame, url, up, find, path, open, go, followPages, picking, startPicking, copy, recording, startRecording, stopRecording, measuring, measured, measure, measureSay, xray, xrayed, xrayMode, tokens, tweaks, scanTokens, tweak, tweakReset, devHidden, hideDev };
}
