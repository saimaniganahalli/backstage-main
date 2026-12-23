// Read first: before an agent changes a project, it has read the project's contracts, its decision log
// and, for a file that draws the screen, its design system. A project that keeps none of these is left
// alone, and so is any file outside the project.
import fs from 'node:fs';
import path from 'node:path';
import { wsConfig } from './common.mjs';

const NAMES = {
  contracts: [/^contracts?\.md$/i],
  log: [/^context\.md$/i, /^decisions?\.md$/i, /^decision-log\.md$/i],
  design: [/^gui\.md$/i, /^design\.md$/i, /^design-system\.md$/i],
};
const PLACES = ['', 'docs', '.claude', '.claude/rules'];
const WHAT = { contracts: "this project's rules", log: 'its decision log', design: 'its design system' };
const SCREEN = /\.(css|scss|sass|less|html|jsx|tsx|vue|svelte|astro)$/i;
const SCRATCH = /^(\.context|\.git|\.backstage|\.claude\/plans|node_modules)(\/|$)/;
// Commands that put a file's words in front of the agent. A search or a listing does not.
const PRINTS = /(^|[;&|(]\s*|\bthen\s+|\bdo\s+)(cat|bat|nl|sed -n|head|tail|awk|less|more)\b/;
export const ROUNDS = 3, ROUND_MS = Number(process.env.BACKSTAGE_ROUND_MS || 10000);

const same = (a, b) => { const real = f => { try { return fs.realpathSync(f); } catch { return path.resolve(f); } }; return real(a).toLowerCase() === real(b).toLowerCase(); };

// A design system kept somewhere else, a Figma file or a web page, set with /backstage design. Backstage
// never opens it. It hands the link to the agent, who reads it with its own tools. Only a plain web address
// is taken, since it is put in front of the agent as written.
export function designLink(text) {
  let u; try { u = new URL(String(text || '').trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.href.length > 300 || /[\s"'`<>[\]\\]/.test(u.href)) return null;
  const host = u.host.replace(/^www\./, ''), figma = /(^|\.)figma\.com$/.test(host) && u.pathname.match(/^\/[a-z]+\/([A-Za-z0-9]{10,})/);
  // What a tool call has to name for the link to count as opened: a Figma file's key, or the page's address.
  return { href: u.href, key: figma ? figma[1] : (host + u.pathname).replace(/\/+$/, ''), name: figma ? 'your Figma file' : host };
}
// An address as someone types or pastes it: "design.example.com/tokens", "localhost:5173/#/design-system". With no
// scheme, https is assumed, and http for this computer, since a dev server is not served over https. A word
// before a colon and then a number is a host and a port, not a scheme. A bare word is not an address: it needs
// a dot in it, or to be this computer.
const LOCAL = /^(localhost|127[.]0[.]0[.]1|\[::1\]|[\w-]+[.]localhost)(:|\/|#|[?]|$)/i;
export function designAddress(text) {
  let t = String(text || '').trim();
  if (!t) return null;
  if (!/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(t)) t = (LOCAL.test(t) ? 'http://' : 'https://') + t;
  const link = designLink(t);
  return link && /[.]|^localhost(:|$)|^\[::1\]/.test(new URL(link.href).host) ? link : null;
}
// Pages in the project that are named like a design system: a route file or folder (app/design-system/page.tsx,
// pages/styleguide.tsx), as a path on the app. Only a few places are looked in, a few levels down, and not
// again for ten seconds. A (group) folder is not part of the address, and a route with a changing part is skipped.
const ROUTE_ROOTS = ['app', 'src/app', 'pages', 'src/pages', 'src/routes', 'routes'], ROUTE_NAME = /^(design-?system|style-?guide|styleguide|ui-?kit)$/i;
let routed = { ws: null, at: 0, list: [] };
export function designRoutes(ws) {
  if (routed.ws === ws && Date.now() - routed.at < 10000) return routed.list;
  const out = [];
  const walk = (dir, route, depth) => {
    let items = []; try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of items) {
      if (e.isDirectory() && !/^(node_modules|[.])/.test(e.name)) {
        const seg = /^[(].*[)]$/.test(e.name) ? '' : '/' + e.name;
        if (ROUTE_NAME.test(e.name)) out.push(route + seg);
        if (depth < 3) walk(path.join(dir, e.name), route + seg, depth + 1);
      } else if (e.isFile() && /[.](jsx?|tsx?|vue|svelte|astro|mdx?|html)$/i.test(e.name) && ROUTE_NAME.test(e.name.replace(/[.][a-z]+$/i, ''))) out.push(route + '/' + e.name.replace(/[.][a-z]+$/i, ''));
    }
  };
  for (const root of ROUTE_ROOTS) walk(path.join(ws, root), '', 0);
  const list = [...new Set(out)].filter(r => /^[\/A-Za-z0-9._-]+$/.test(r)).slice(0, 3);
  routed = { ws, at: Date.now(), list };
  return list;
}
export const linkFor = ws => designLink(wsConfig(ws).design);

let cache = { ws: null, at: 0, docs: [] };
/** Look again on the next ask: the link was just changed from the screen. */
export const lookAgain = () => { cache.at = 0; };
// The docs a project keeps, one for each kind: [{ area, file, name }].
export function docsOf(ws) {
  if (cache.ws === ws && Date.now() - cache.at < 3000) return cache.docs;
  const docs = [];
  for (const area of Object.keys(NAMES)) {
    search: for (const place of PLACES) {
      let names = []; try { names = fs.readdirSync(path.join(ws, place)); } catch { continue; }
      for (const pattern of NAMES[area]) {
        const name = names.find(n => pattern.test(n));
        if (name) { docs.push({ area, file: path.join(ws, place, name), name: path.join(place, name) }); break search; }
      }
    }
  }
  const link = linkFor(ws);
  if (link) docs.push({ area: 'design', link: link.href, key: link.key, name: link.name });
  cache = { ws, at: Date.now(), docs };
  return docs;
}

// Has this agent had the file in front of it since the chat started or was last summarised?
function hasRead(doc, rows, loaded, ws, agent) {
  const from = rows.findLastIndex(r => r.type === 'session' && /compact|clear/i.test(r.text || '')) + 1;
  // A link counts once the agent has gone to it with any tool. A try that failed counts too: a page behind
  // a login cannot be opened by asking again, and the agent is told to say so.
  // The chat itself may send a helper to fetch the page, so a helper's visit counts for the chat. A helper
  // that edits has to have gone there itself.
  if (doc.link) return rows.slice(from).some(r => r.type === 'tool' && (!agent || r.agent === agent) && `${r.label || ''} ${r.links || ''}`.includes(doc.key));
  if (!agent && loaded.some(x => x.path && same(x.path, doc.file))) return true;
  const base = path.basename(doc.file).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const named = new RegExp(`(^|[\\s/"'=])${base}(?=$|[\\s"';|&)>])`, 'i');
  return rows.slice(from).some(r => {
    if ((r.agent || null) !== (agent || null)) return false;
    // Whoever wrote the file knows what is in it.
    if (r.type === 'edit') return (r.files || []).some(f => f.created && same(f.file || path.resolve(ws, f.rel), doc.file));
    if (r.type !== 'tool' || r.failed) return false;
    if (r.tool === 'Read') return same(path.resolve(ws, r.label || ''), doc.file);
    return r.tool === 'Bash' && PRINTS.test(r.label || '') && named.test(r.label || '');
  });
}

const list = names => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

// Call before an edit lands. Returns null when it may go ahead, or what has to be read first.
export function readFirst(ws, file, rows, loaded = [], agent = null) {
  const rel = path.relative(ws, file);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || SCRATCH.test(rel)) return null;
  const unread = docsOf(ws)
    .filter(d => d.area !== 'design' || SCREEN.test(file))
    .filter(d => (d.link || !same(d.file, file)) && !hasRead(d, rows, loaded, ws, agent));
  if (!unread.length) return null;
  const them = unread.length > 1 ? 'them' : 'it', files = unread.filter(d => !d.link), link = unread.find(d => d.link);
  const open = [files.length ? `Open ${files.length > 1 ? 'them' : 'it'} with the Read tool` : '', link ? `${files.length ? 'and open' : 'Open'} the design system with a web or Figma tool (if it will not open, tell the user so)` : ''].filter(Boolean).join(', ');
  return {
    docs: unread.map(({ area, name }) => ({ area, name })),
    text: `Backstage: read ${list([...files.map(d => `${d.name} (${WHAT[d.area]})`), ...(link ? [`the design system kept at ${link.link}`] : [])])} before changing anything in this project. You have not read ${them} since this chat started or was last summarised, so this edit was not applied. ${open}, then make the edit again.`,
  };
}
