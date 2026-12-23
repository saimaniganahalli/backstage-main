// Versions are yours to declare. Every visible change is a draft step; "save as v1" turns the screen as it
// stands into a version, and records where it came from: what you asked, what you commented, what you
// edited by hand, and a copy of the files behind it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GIT_ASK } from './chores.mjs';

const WAKE = /^\s*<(task-notification|system-reminder)/;
const tidy = t => String(t || '').replace(/<(system_instruction|command-[a-z]+)>[\s\S]*?<\/\1>/g, '').replace(/\S*\.context\/attachments\/[^\n]*?\.(png|jpe?g|gif|webp|pdf|mp4|txt|md|json|csv)\b/gi, '(attachment)').replace(/\s+/g, ' ').trim().slice(0, 200);
export const routeOf = frame => { try { return new URL(frame.url).pathname || '/'; } catch { return '/'; } };

export function createVersions({ p, S, readJSON, writeJSON, seen }) {
  const store = () => readJSON(p('screens.json'), {});
  // Versions belong to a folder on a branch. A folder that is not a repository has no branch, and is itself.
  const key = (ws, branch) => (branch ? `${ws}#${branch}` : ws);

  // Every chat that has touched this project, from memory where it is live and from disk otherwise.
  function chats(ws, branch = '') {
    const out = new Map();
    let dirs = []; try { dirs = fs.readdirSync(p('sessions')); } catch {}
    for (const sid of dirs) {
      if (S.has(sid)) continue;
      const saved = readJSON(p('sessions', sid, 'rows.json'), null);
      if (saved?.ws === ws && (saved.branch ?? '') === branch) out.set(sid, saved.rows);
    }
    for (const s of S.values()) if (s.ws === ws && (s.branch ?? '') === branch) out.set(s.sid, s.rows);
    return out;
  }

  // Visible changes per screen, each with what led to it.
  function changes(ws, branch) {
    const out = [];
    for (const [sid, rows] of chats(ws, branch)) {
      let why = null, notes = [];
      for (const r of rows) {
        if (r.type === 'prompt') {
          if (!WAKE.test(r.text)) { why = { kind: 'request', text: tidy(r.text) || 'A message with attachments' }; notes = []; }
          else if (notes.length) why = { kind: 'comment', text: notes.at(-1) };
        } else if (r.type === 'note') notes.push(tidy(r.text));
        else if ((r.type === 'edit' || r.type === 'change') && r.after && (!r.region || r.region.changed) && r.state !== 'rejected' && r.state !== 'timeout') {
          const from = r.type === 'change' && r.source === 'You' ? [{ kind: 'hand', text: 'Edited by you' }] : [why, ...notes.slice(-3).map(text => ({ kind: 'comment', text }))].filter(Boolean);
          out.push({ sid, t: r.t, route: routeOf(r.after), frame: { sid: r.after.sid, file: r.after.file }, from, files: (r.files || []).map(f => f.file).filter(Boolean) });
        }
      }
    }
    return out.sort((a, b) => a.t - b.t);
  }
  const unique = list => [...new Map(list.map(x => [x.kind + x.text, x])).values()];

  function list(ws, branch = '') {
    const saved = store()[key(ws, branch)] || {}, all = changes(ws, branch), screens = {};
    for (const route of new Set([...Object.keys(saved), ...all.map(c => c.route)])) {
      const versions = saved[route] || [], since = versions.at(-1)?.upTo || 0;
      const fresh = all.filter(c => c.route === route && c.t > since);
      screens[route] = { versions, draft: { changes: fresh.length, frame: fresh.at(-1)?.frame || null, from: unique(fresh.flatMap(c => c.from)) } };
    }
    return { screens, latest: all.at(-1)?.route || null };
  }

  function save(ws, route, branch = '') {
    const data = store(), versions = (data[key(ws, branch)] ||= {})[route] ||= [];
    const since = versions.at(-1)?.upTo || 0;
    const fresh = changes(ws, branch).filter(c => c.route === route && c.t > since);
    if (!fresh.length) return null;
    const n = versions.length + 1;
    // A copy of the files behind this version, so what it was can always be recovered.
    const dir = p('versions', crypto.createHash('sha1').update(key(ws, branch) + route).digest('hex').slice(0, 12), 'v' + n);
    const files = [];
    for (const f of [...new Set(fresh.flatMap(c => c.files))].slice(0, 100)) {
      const rel = path.relative(ws, f);
      if (rel.startsWith('..') || path.isAbsolute(rel)) continue;
      try {
        if (fs.statSync(f).size > 500000) continue;
        fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true, mode: 0o700 });
        fs.copyFileSync(f, path.join(dir, rel));
        fs.chmodSync(path.join(dir, rel), fs.statSync(f).mode & 0o700);
        files.push(rel);
      } catch {}
    }
    // What you last had on the canvas, across the chats that touched this screen.
    const looked = [...new Set([...chats(ws, branch).keys()])].flatMap(sid => (seen?.list(sid) || []).map(x => ({ sid, id: x.id, t: x.t }))).sort((a, b) => a.t - b.t).at(-1);
    const v = { seen: looked && looked.t > since ? { sid: looked.sid, id: looked.id } : null, n, savedAt: Date.now(), upTo: fresh.at(-1).t, changes: fresh.length, frame: fresh.at(-1).frame, from: unique(fresh.flatMap(c => c.from)), chats: [...new Set(fresh.map(c => c.sid))], files, copy: dir };
    versions.push(v);
    writeJSON(p('screens.json'), data);
    return v;
  }

  // What you asked for and commented since a moment, oldest first: the release notes' "asked for".
  function asked(ws, since, branch = '') {
    const out = [];
    for (const rows of chats(ws, branch).values()) for (const r of rows) {
      if (r.t < since) continue;
      if (r.type === 'prompt' && !WAKE.test(r.text) && !/^\s*\/|<command-name>/.test(r.text)) out.push([r.t, tidy(r.text)]);
      else if (r.type === 'note') out.push([r.t, tidy(r.text)]);
    }
    return [...new Set(out.sort((a, b) => a[0] - b[0]).map(x => x[1]).filter(x => x && !/^\(attachment\)$/.test(x) && !GIT_ASK.test(x)))];
  }

  return { list, save, asked };
}
