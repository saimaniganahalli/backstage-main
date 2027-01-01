// §5.8: what Backstage records about your work is kept 30 days at most, and can be erased. This is the one
// place that deletes it. It only ever removes things under Backstage's own folder, never follows a link, and
// leaves what is not a record: saved versions, what was learned to check, your settings, pairing and keys.
import fs from 'node:fs';
import path from 'node:path';
import { p, readJSON, writeJSON } from './common.mjs';

export const KEEP_DAYS = 30;
// What an earlier version wrote into a project. Backstage no longer writes there; it says so and can remove the
// folder when you erase. Your own patterns file is only mentioned.
export function leftInProject(ws) {
  const here = f => stat(path.join(ws, f));
  return [here('.backstage')?.isDirectory() && '.backstage', ...['agent-patterns.md', 'context/agent-patterns.md'].map(f => here(f)?.isFile() && f)].filter(Boolean);
}
export const removeFolderLeft = ws => { const f = path.join(ws, '.backstage'); return !!stat(f)?.isDirectory() && drop(f); };
const DAY = 86400000;

const stat = f => { try { return fs.lstatSync(f); } catch { return null; } };
const list = d => { try { return fs.readdirSync(d); } catch { return []; } };
// A real folder: not a link to one, so nothing is reached through it.
const folder = d => !!stat(d)?.isDirectory();
const drop = f => { try { fs.rmSync(f, { recursive: true, force: true }); return true; } catch { return false; } };

// When anything in a folder was last written. Links do not count: their age is not the chat's.
function newest(dir) {
  let at = 0;
  for (const name of list(dir)) {
    const f = path.join(dir, name), s = stat(f);
    if (!s || s.isSymbolicLink()) continue;
    at = Math.max(at, s.isDirectory() ? newest(f) : s.mtimeMs);
  }
  return at || stat(dir)?.mtimeMs || 0;
}

// The old pictures and page copies of a chat that is otherwise still in use.
function thin(chat, cutoff) {
  let removed = 0;
  for (const kind of ['frames', 'shots', 'seen']) {
    const dir = path.join(chat, kind);
    if (!folder(dir)) continue;
    for (const name of list(dir)) {
      if (name === 'index.json') continue;
      const f = path.join(dir, name), s = stat(f);
      if (s?.isFile() && s.mtimeMs < cutoff && drop(f)) removed++;
    }
  }
  const index = path.join(chat, 'seen', 'index.json'), items = readJSON(index, null);
  if (Array.isArray(items)) {
    const left = items.filter(x => fs.existsSync(path.join(chat, 'seen', String(x.id))));
    // Writing it again must not make an idle chat look new.
    if (left.length !== items.length) { const was = stat(index); writeJSON(index, left); if (was) fs.utimesSync(index, was.atime, was.mtime); }
  }
  return removed;
}

// Lines of a list that say when they were written.
function trim(file, cutoff) {
  if (!stat(file)?.isFile()) return 0;
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
  const left = lines.filter(l => { try { return !(Date.parse(JSON.parse(l).t) < cutoff); } catch { return true; } });
  if (left.length === lines.length) return 0;
  fs.writeFileSync(file, left.map(l => l + '\n').join(''), { mode: 0o600 });
  return lines.length - left.length;
}

/**
 * Delete what is older than 30 days. Returns how many things went. `rewrite(ws, data)` is told of each project
 * whose summaries changed, so their readable file can be written again (or removed when none are left).
 */
export function sweep(now = Date.now(), { rewrite } = {}) {
  const cutoff = now - KEEP_DAYS * DAY;
  let removed = 0;
  const sessions = p('sessions');
  if (folder(sessions)) for (const name of list(sessions)) {
    const chat = path.join(sessions, name);
    if (!folder(chat)) continue;
    if (newest(chat) < cutoff) { if (drop(chat)) removed++; } else removed += thin(chat, cutoff);
  }
  const trails = readJSON(p('trails.json'), null);
  if (trails) {
    let changed = false;
    for (const [ws, data] of Object.entries(trails)) {
      const old = Object.entries(data.requests || {}).filter(([, e]) => !(e.t >= cutoff));
      if (!old.length) continue;
      const before = { ...data, requests: { ...data.requests } };
      for (const [key] of old) { delete data.requests[key]; removed++; }
      if (!Object.keys(data.requests).length) delete trails[ws];
      changed = true;
      rewrite?.(ws, trails[ws] || null, before);
    }
    if (changed) writeJSON(p('trails.json'), trails);
  }
  // What a release step printed.
  if (folder(p('release'))) for (const name of list(p('release'))) {
    const f = p('release', name), s = stat(f);
    if (s?.isFile() && s.mtimeMs < cutoff && drop(f)) removed++;
  }
  // The record of what Backstage did, and the list of what left this computer.
  removed += trim(p('diag', 'm0.jsonl'), cutoff) + trim(p('outbound.jsonl'), cutoff);
  for (const f of [p('diag', 'm0.1.jsonl'), p('diag', 'm0.2.jsonl'), p('diag', 'daemon.log'), p('diag', 'daemon.1.log')]) {
    const s = stat(f);
    if (s?.isFile() && s.mtimeMs < cutoff && drop(f)) removed++;
  }
  return removed;
}
