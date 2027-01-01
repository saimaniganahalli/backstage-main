// A picture of the part you mean, for a note: cut from the screen copy you were looking at, or pasted in.
// It is saved inside the project so the agent can open it, in a folder that git ignores by itself.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { p, safeSid } from './common.mjs';

const KEEP = 60, MAX = 8 * 1024 * 1024;
const KINDS = { png: [0x89, 0x50, 0x4e, 0x47], jpeg: [0xff, 0xd8, 0xff], webp: [0x52, 0x49, 0x46, 0x46] };

// The view a picture is taken in: the size the canvas showed your app at. Desktop unless a sensible smaller one is asked for.
export const DESKTOP = { width: 1440, height: 900 };
export function viewIn(size) {
  const n = v => Math.round(Number(v) || 0), width = n(size?.w), height = n(size?.h);
  return width >= 320 && width < 1440 && height >= 300 && height <= 2400 ? { width, height } : DESKTOP;
}

// A box in that view, kept inside it.
export function boxIn(rect, view = DESKTOP) {
  const n = v => Math.round(Number(v) || 0);
  const x = Math.max(0, Math.min(view.width - 1, n(rect?.x))), y = Math.max(0, Math.min(view.height - 1, n(rect?.y)));
  const width = Math.min(view.width - x, n(rect?.w)), height = Math.min(view.height - y, n(rect?.h));
  return width >= 8 && height >= 8 ? { x, y, width, height } : null;
}

// Render a kept screen copy and cut the box out of it. The copy has no app scripts and no outside network.
export async function crop(browser, url, rect, view = DESKTOP) {
  const clip = boxIn(rect, view);
  if (!clip) return null;
  const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: 1, serviceWorkers: 'block' });
  try {
    await ctx.route(u => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), route => route.abort());
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load', timeout: 10000 });
    await page.evaluate(() => document.fonts.ready.then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))));
    return 'data:image/png;base64,' + (await page.screenshot({ clip })).toString('base64');
  } finally { await ctx.close().catch(() => {}); }
}

// The whole page from a kept copy, top to bottom, at twice the size so it holds up on a big screen or in a deck.
// A very long page is cut at this height rather than made into a picture no program can open.
export const LONGEST = 6000;
export async function whole(browser, url, view = DESKTOP) {
  const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: 2, serviceWorkers: 'block' });
  try {
    await ctx.route(u => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), route => route.abort());
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load', timeout: 10000 });
    await page.evaluate(() => document.fonts.ready.then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))));
    const tall = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0));
    const height = Math.min(LONGEST, Math.max(view.height, tall));
    return 'data:image/png;base64,' + (await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: view.width, height } })).toString('base64');
  } finally { await ctx.close().catch(() => {}); }
}

// The moments of a recording: several kept copies rendered in order, each as a whole picture.
export async function film(browser, urls, view = DESKTOP) {
  const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: 1, serviceWorkers: 'block' });
  try {
    await ctx.route(u => !/^(127\.0\.0\.1|localhost)$/.test(u.hostname), route => route.abort());
    const page = await ctx.newPage(), out = [];
    for (const url of urls) {
      await page.goto(url, { waitUntil: 'load', timeout: 10000 });
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))));
      out.push('data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 72 })).toString('base64'));
    }
    return out;
  } finally { await ctx.close().catch(() => {}); }
}

// What happened just before a moment, from what the page reported. The name of what was clicked comes from
// the page, so it is cut down to plain characters: it is a label, never a sentence the agent could take as an order.
const DID = { start: 'how it looked when the recording started', click: 'after they clicked', type: 'after they typed in', change: 'after they changed', key: 'after they pressed', scroll: 'after they scrolled', page: 'after the page changed by itself', tried_type: 'after Backstage typed in', tried_click: 'after Backstage pressed', tried_hover: 'with the pointer on' };
export function moment(m) {
  const kind = Object.hasOwn(DID, m?.why?.kind ?? m?.kind) ? (m.why?.kind ?? m.kind) : 'page';
  const raw = String(m?.why?.name ?? m?.name ?? '').replace(/[^\p{L}\p{N} .,'&()/+-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const name = kind === 'key' ? (/^(Enter|Escape|Tab|Arrow(Up|Down|Left|Right)|Backspace|Space)$/.test(raw) ? raw : '') : /^(start|scroll|page)$/.test(kind) ? '' : raw;
  return { kind, name, at: Math.max(0, Math.min(600000, Math.round(Number(m?.at) || 0))) };
}
export function caption({ kind, name, at }) {
  const what = DID[kind] + (name ? (kind === 'key' ? ` ${name}` : ` “${name}”`) : kind === 'key' ? ' a key' : /^(click|type|change)$/.test(kind) ? ' something' : '');
  return kind === 'start' ? what : `${(at / 1000).toFixed(1)}s in, ${what}`;
}

// Returns the saved file's full path, or null if what arrived is not a picture. A picture is kept with its chat
// in Backstage's own folder, readable by you alone, never in your project (§5.8).
export const shotsDir = sid => p('sessions', safeSid(sid), 'shots');
export function saveShot(sid, data) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(data || ''));
  if (!m) return null;
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > MAX || !KINDS[m[1]].every((b, i) => bytes[i] === b)) return null;
  const dir = shotsDir(sid);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, `${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`);
  fs.writeFileSync(file, bytes, { mode: 0o600 });
  for (const old of fs.readdirSync(dir).sort().slice(0, -KEEP)) fs.rmSync(path.join(dir, old), { force: true });
  return file;
}
