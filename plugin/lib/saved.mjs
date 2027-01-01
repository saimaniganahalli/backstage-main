// Notes you keep giving. One is kept only when you press Save on it (§5.10), in Backstage's private folder, until
// you forget it or erase everything. Like skills, they are yours on this computer, not one project's.
import fs from 'node:fs';
import { p, readJSON, writeJSON } from './common.mjs';

export const MOST_SAVED = 50;
const file = () => p('saved-notes.json');
const clean = text => String(text || '').replace(/\r\n/g, '\n').trim().slice(0, 5000);

export const saved = () => (readJSON(file(), { notes: [] }).notes || []);

/** Keeps a note, newest first. Saving the same words again only moves them to the top. */
export function keep(text) {
  const words = clean(text);
  if (!words) return { ok: false, why: 'There is nothing to save.' };
  const rest = saved().filter(n => n.text !== words);
  if (rest.length >= MOST_SAVED) return { ok: false, why: `You have ${MOST_SAVED} saved notes. Forget one first.` };
  const note = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: words };
  writeJSON(file(), { notes: [note, ...rest] });
  return { ok: true, notes: saved() };
}

export function forget(id) {
  writeJSON(file(), { notes: saved().filter(n => n.id !== id) });
  return saved();
}

export function forgetAll() {
  const count = saved().length;
  fs.rmSync(file(), { force: true });
  return count;
}
