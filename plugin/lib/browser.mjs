// The screenshot browser: Google Chrome if present, else Playwright's headless shell. Also the one-time install.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { p, ensureHome } from './common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const BASES = () => [path.join(here, '..', 'node_modules'), p('node_modules')];

export function loadPlaywright() {
  for (const base of BASES()) {
    try { return createRequire(path.join(base, 'x.js'))('playwright-core'); } catch {}
  }
  return createRequire(import.meta.url)('playwright-core');
}

export async function launchBrowser(args = []) {
  const { chromium } = loadPlaywright();
  const tries = [];
  if (process.env.BACKSTAGE_CHROME) tries.push({ how: 'BACKSTAGE_CHROME', opts: { executablePath: process.env.BACKSTAGE_CHROME } });
  if (process.env.BACKSTAGE_BROWSER !== 'bundled') tries.push({ how: 'google-chrome', opts: { channel: 'chrome' } });
  tries.push({ how: 'playwright-headless-shell', opts: {} });
  const errors = [];
  for (const t of tries) {
    try { return { browser: await chromium.launch({ headless: true, args, ...t.opts }), how: t.how }; }
    catch (e) { errors.push(`${t.how}: ${String(e.message || e).split('\n')[0]}`); }
  }
  throw Object.assign(new Error('No browser: ' + errors.join(' | ')), { errors });
}

// Downloads the headless shell that matches the bundled playwright-core. Detached, so /backstage returns at once.
export function installBrowser() {
  ensureHome();
  const base = BASES().find(b => fs.existsSync(path.join(b, 'playwright-core', 'cli.js')));
  if (!base) return false;
  const log = fs.openSync(p('diag', 'browser-install.log'), 'a');
  spawn(process.execPath, [path.join(base, 'playwright-core', 'cli.js'), 'install', 'chromium-headless-shell'], { detached: true, stdio: ['ignore', log, log] }).unref();
  return true;
}
