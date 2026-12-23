// The skills installed on this computer, for the "/" list in the note box. Read from folders only: nothing is
// fetched, and only each skill's name and a one-line purpose leave this file (the agent is later told the name alone).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dirs = p => { try { return fs.readdirSync(p, { withFileTypes: true }).filter(d => d.isDirectory() || d.isSymbolicLink()).map(d => d.name); } catch { return []; } };
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

// The top of a SKILL.md: `name:` and `description:` (one line, or folded with > or |, or indented under it).
export function front(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text || '');
  if (!m) return {};
  const lines = m[1].split(/\r?\n/), out = {};
  for (let i = 0; i < lines.length; i++) {
    const k = /^(name|description):\s*(.*)$/.exec(lines[i]);
    if (!k) continue;
    let v = k[2].trim();
    if (/^[>|][+-]?$/.test(v) || v === '') {
      const rest = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) rest.push(lines[++i].trim());
      v = rest.join(' ');
    }
    out[k[1]] = v.replace(/^["']|["']$/g, '').trim();
  }
  return out;
}

// The first sentence, or the first 140 characters.
export const about = d => {
  const one = String(d || '').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
  const stop = one.search(/[.!?](\s|$)/);
  const cut = stop > 20 && stop < 160 ? one.slice(0, stop + 1) : one;
  return cut.length > 140 ? cut.slice(0, 137).trimEnd() + '…' : cut;
};

const newest = (a, b) => a.localeCompare(b, undefined, { numeric: true });

export function listSkills(ws, home = process.env.BACKSTAGE_USER_HOME || os.homedir()) {
  const found = new Map();
  const add = (name, text, where, order) => {
    const f = front(text), id = String(name || f.name || '').trim();
    if (!/^[\w][\w.:-]{0,80}$/.test(id) || found.has(id)) return;
    found.set(id, { name: id, about: about(f.description), where, order });
  };
  const flat = (root, where, order, plugin) => { for (const d of dirs(root).sort()) { const t = read(path.join(root, d, 'SKILL.md')); if (t) add(plugin ? `${plugin}:${d}` : d, t, where, order); } };
  // Closest first, so a project's own skill beats a personal one of the same name.
  if (ws) { flat(path.join(ws, '.claude', 'skills'), 'This project', 0); flat(path.join(ws, '.agents', 'skills'), 'This project', 0); }
  flat(path.join(home, '.claude', 'skills'), 'You', 1);
  flat(path.join(home, '.agents', 'skills'), 'You', 1);
  // A plugin's skills are called plugin:skill. Only the newest version of each plugin counts.
  const cache = path.join(home, '.claude', 'plugins', 'cache');
  for (const market of dirs(cache)) for (const plug of dirs(path.join(cache, market))) {
    const version = dirs(path.join(cache, market, plug)).sort(newest).at(-1);
    if (!version) continue;
    const root = path.join(cache, market, plug, version);
    let name = plug; try { name = JSON.parse(read(path.join(root, '.claude-plugin', 'plugin.json')) || '{}').name || plug; } catch {}
    flat(path.join(root, 'skills'), `Plugin ${name}`, 2, name);
  }
  return [...found.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)).map(({ order, ...s }) => s);
}

// Cached for half a minute: the list is read on each "/" and the folders hardly change.
const kept = new Map();
export function skillsFor(ws, home) {
  const key = `${ws || ''}|${home || process.env.BACKSTAGE_USER_HOME || ''}`, hit = kept.get(key);
  if (hit && Date.now() - hit.at < 30000) return hit.list;
  const list = listSkills(ws, home);
  kept.set(key, { at: Date.now(), list });
  return list;
}
