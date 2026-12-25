// What you actually looked at on the canvas, kept per chat so a step on the timeline can show it again.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { safeSid } from './common.mjs';

const KEEP = 150;
// Put scrolled areas back where they were. This is the only script a copy runs.
const RESTORE = `<script>addEventListener('load',()=>{for(const e of document.querySelectorAll('[data-bs-scroll]')){const[t,l]=e.getAttribute('data-bs-scroll').split(',');e.scrollTop=+t;e.scrollLeft=+l}scrollTo(...window.__scroll)})</script>`;
// A copy is a picture: no network beyond this machine, no forms, no way out of its box.
export const CSP = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src http://127.0.0.1:* data: blob:; font-src http://127.0.0.1:* data:; media-src http://127.0.0.1:*; base-uri http://127.0.0.1:*; form-action 'none'";

export function createSeen({ p, readJSON, writeJSON }) {
  const dir = sid => p('sessions', safeSid(sid), 'seen');
  const list = sid => readJSON(path.join(dir(sid), 'index.json'), []);

  // The page as it is served: what the screen sent, made safe to open again.
  function page({ path: at, html, scroll, base }) {
    if (typeof html !== 'string' || !html || html.length > 4000000) return null;
    const xy = [Number(scroll?.[0]) || 0, Number(scroll?.[1]) || 0];
    const route = typeof at === 'string' && at.startsWith('/') && !at.startsWith('//') ? at.slice(0, 500) : '/';
    const origin = /^http:\/\/127\.0\.0\.1:\d+$/.test(base || '') ? base : '';
    const head = `<base href="${origin}${route.replace(/["<>]/g, '')}"><script>window.__scroll=[${xy}]</script>`;
    // Drawn by the same rules as the page it was copied from: with a doctype unless that page had none.
    const quirks = html.startsWith('<!--quirks-->');
    const clean = html.replace(/^(<!--quirks-->|<!doctype html>)/i, '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<base[^>]*>/gi, '');
    return { route, y: xy[1], text: (quirks ? '' : '<!doctype html>') + (/<head[^>]*>/i.test(clean) ? clean.replace(/<head[^>]*>/i, m => m + head) : head + clean) + RESTORE };
  }
  function add(sid, shown) {
    const made = page(shown);
    if (!made) return null;
    const items = list(sid), hash = crypto.createHash('sha1').update(shown.html + String(shown.scroll)).digest('hex');
    if (items.at(-1)?.hash === hash) return items.at(-1);
    fs.mkdirSync(dir(sid), { recursive: true, mode: 0o700 });
    const t = Date.now(), id = t + '-' + hash.slice(0, 8) + '.html';
    fs.writeFileSync(path.join(dir(sid), id), made.text, { mode: 0o600 });
    const item = { id, t, path: made.route, hash, y: made.y };
    items.push(item);
    for (const old of items.splice(0, Math.max(0, items.length - KEEP))) { try { fs.rmSync(path.join(dir(sid), old.id), { force: true }); } catch {} }
    writeJSON(path.join(dir(sid), 'index.json'), items);
    return item;
  }
  const read = (sid, id) => { if (!/^[\w.-]+\.html$/.test(id) || id.startsWith('..')) return null; if (held.has(id)) return Buffer.from(held.get(id)); try { return fs.readFileSync(path.join(dir(sid), id)); } catch { return null; } };
  // A page to take one picture of. It can hold what you typed, so it stays in memory and is dropped after.
  const held = new Map();
  const hold = shown => { const made = page(shown); if (!made) return null; const id = 'once-' + crypto.randomBytes(16).toString('hex') + '.html'; held.set(id, made.text); return id; };
  return { add, list, read, hold, drop: id => held.delete(id) };
}
