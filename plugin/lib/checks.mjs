// Design checks run before each edit. One so far: an edit that brings in a colour nothing else in the
// project uses is told so. The daemon decides whether that only advises or sends the edit back.
import fs from 'node:fs';
import path from 'node:path';

const SKIP = /^(node_modules|\.next|\.git|\.turbo|\.vercel|\.cache|\.context|\.claude|dist|build|out|coverage|\.svelte-kit|\.nuxt|\.output|test|tests)$/;
const UI = /\.(css|scss|sass|less|html|jsx|tsx|js|ts|mjs|vue|svelte|astro)$/;
const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const NOT_A_COLOUR = new Set(['inherit', 'initial', 'unset', 'revert', 'transparent', 'currentcolor', 'none', 'white', 'black', 'var', 'url', 'linear', 'radial', 'conic', 'color', 'rgb', 'rgba', 'hsl', 'hsla', 'oklch', 'oklab', 'lab', 'lch']);

export function coloursIn(text) {
  const out = new Set(), s = String(text || '');
  for (const m of s.matchAll(/(?<![\w&#/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) out.add(m[0].toLowerCase());
  for (const m of s.matchAll(/\b(?:rgba?|hsla?|oklch|oklab)\([^)]*\)/g)) out.add(m[0].replace(/\s+/g, ' ').toLowerCase());
  for (const m of s.matchAll(/(?<![-\w])(?:color|background|background-color|backgroundColor|border-color|borderColor|fill|stroke)\s*:\s*["']?([a-zA-Z]{3,})\b(?![-(.])/g)) { const c = m[1].toLowerCase(); if (!NOT_A_COLOUR.has(c)) out.add(c); }
  for (const m of s.matchAll(new RegExp(`(?<![\\w])(?:bg|text|border|ring|fill|stroke|from|to|via|decoration|outline|divide|accent)-((?:${PALETTE})-\\d{2,3})\\b`, 'g'))) out.add(m[1]);
  return out;
}

let cache = { ws: null, at: 0, colours: new Set() };
function projectColours(ws) {
  if (cache.ws === ws && Date.now() - cache.at < 3000) return cache.colours;
  const colours = new Set();
  let n = 0;
  const walk = dir => {
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (n > 600) return;
      const f = path.join(dir, e.name);
      if (e.isDirectory()) { if (!SKIP.test(e.name)) walk(f); }
      else if (UI.test(e.name)) { try { if (fs.statSync(f).size < 200000) { n++; for (const c of coloursIn(fs.readFileSync(f, 'utf8'))) colours.add(c); } } catch {} }
    }
  };
  walk(ws);
  cache = { ws, at: Date.now(), colours };
  return colours;
}

// Call before the edit lands. `asked` is what the user has typed this chat, so a colour they named is left alone.
export function colourCheck(ws, file, input, asked) {
  if (!UI.test(file) || path.relative(ws, file).startsWith('..')) return null;
  const have = projectColours(ws);
  if (!have.size) return null;
  const added = coloursIn([input?.new_string, input?.content, ...(input?.edits || []).map(e => e.new_string)].filter(Boolean).join('\n'));
  const words = String(asked || '').toLowerCase();
  const fresh = [...added].filter(c => !have.has(c) && !words.includes(c.replace(/-\d+$/, ''))).slice(0, 4);
  if (!fresh.length) return null;
  return { colours: fresh, text: `Backstage check: this edit brings in ${fresh.join(', ')}, which nothing else in this project uses. Colours already here: ${[...have].slice(0, 8).join(', ')}. Use one of those unless the user asked for something new, and if you keep the new one, say so.` };
}
