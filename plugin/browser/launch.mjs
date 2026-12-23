// Opens Backstage as a browser: finds the one copy of Electron that every project shares (downloaded once, about
// 100 MB, into Backstage's own folder), then starts main.js from this plugin folder.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { p, ensureHome } from '../lib/common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

/** The Electron program, or null when it is not on this Mac yet. */
export function electronPath() {
  if (process.env.BACKSTAGE_ELECTRON) return fs.existsSync(process.env.BACKSTAGE_ELECTRON) ? process.env.BACKSTAGE_ELECTRON : null;
  const dir = p('browser', 'node_modules', 'electron');
  try { const rel = fs.readFileSync(path.join(dir, 'path.txt'), 'utf8').trim(); const bin = path.join(dir, 'dist', rel); return fs.existsSync(bin) ? bin : null; } catch { return null; }
}

/** Downloads Electron into Backstage's folder. Returns true when it is there afterwards. */
export function installElectron() {
  ensureHome(); fs.mkdirSync(p('browser'), { recursive: true });
  const r = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--prefix', p('browser'), 'electron@^39'], { stdio: 'inherit' });
  return r.status === 0 && !!electronPath();
}

/** Starts the browser and returns right away. `chat` is a chat id to open, or empty for the screen's own front page. */
export function openBrowser(chat = '') {
  let bin = electronPath();
  if (!bin) {
    console.log('Backstage as a browser needs Electron, which is not on this Mac yet. Downloading it now (about 100 MB, once, shared by every project).');
    if (!installElectron()) return { ok: false, line: 'Electron could not be downloaded. Check the network and type /backstage browser again.' };
    bin = electronPath();
  }
  const child = spawn(bin, [path.join(here, 'main.js'), ...(chat ? [chat] : [])], { detached: true, stdio: 'ignore', env: { ...process.env, ELECTRON_RUN_AS_NODE: '' } });
  child.unref();
  return { ok: true, line: 'Opened Backstage as a browser. It shows the same screen as the viewer, and it updates itself when Backstage is updated.' };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { const r = openBrowser(process.argv[2] || ''); console.log(r.line); process.exit(r.ok ? 0 : 1); }
