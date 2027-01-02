// Backstage as a browser: one window on the screen the daemon serves. It draws nothing of its own, so it looks exactly
// like the latest release; the plugin folder is where this file lives, so updating the plugin updates it too.
//   electron main.js [chat id]
// Every few seconds it checks the plugin on disk. A new version means the screen and this frame are both new, so it
// starts again from the files now on disk (which also replaces an older daemon) and opens the new screen.
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const plugin = path.join(__dirname, '..');
// Handed to the Mac: web pages, and your chat in Conductor (the screen's "Open chat"). Nothing else.
const outside = url => { if (/^(https?|conductor):/.test(url)) shell.openExternal(url); };
const onDisk = () => { try { return JSON.parse(fs.readFileSync(path.join(plugin, '.claude-plugin', 'plugin.json'), 'utf8')).version; } catch { return null; } };
const launched = onDisk();
const chat = process.argv.slice(2).find(a => /^[\w.-]{1,80}$/.test(a) && !a.startsWith('-') && !/main\.js$|^\.$/.test(a)) || '';
const WATCH_MS = Number(process.env.BACKSTAGE_BROWSER_WATCH_MS || 5000);

let win, origin = '';

async function daemon() {
  // The plugin's own starter: starts the daemon if it is not running, and replaces one left from an older version.
  const { ensureDaemon } = await import(pathToFileURL(path.join(plugin, 'lib', 'cli.mjs')).href);
  return ensureDaemon();
}

const health = async () => { try { const r = await fetch(`${origin}/health`, { signal: AbortSignal.timeout(1500) }); return r.ok ? r.json() : null; } catch { return null; } };

function open() {
  win = new BrowserWindow({
    width: 1440, height: 900, title: 'Backstage', backgroundColor: '#000000',
    // The browser keeps its own pairing, as a browser would keep its own cookies.
    webPreferences: { partition: 'persist:backstage', contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.js') },
  });
  win.loadURL(`${origin}/${chat ? 's/' + encodeURIComponent(chat) : ''}`);
  // Only the screen lives in this window. Anything else (a link out, a new tab) opens in the browser you already use.
  win.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(origin)) { e.preventDefault(); outside(url); } });
  win.on('page-title-updated', e => e.preventDefault());
}

// "Pair this screen", pressed in this window, pairs this window: there is no other browser to send a link to.
// Only Backstage's own screen may ask, never your app in its frame.
ipcMain.handle('pair', async e => {
  if (e.sender !== win?.webContents || e.senderFrame?.parent || !e.senderFrame?.url.startsWith(`${origin}/`)) return null;
  const { addPairKey } = await import(pathToFileURL(path.join(plugin, 'lib', 'common.mjs')).href);
  return addPairKey();
});

async function watch() {
  const now = onDisk();
  if (launched && now && now !== launched) { app.relaunch(); app.exit(0); return; }
  const h = await health();
  // A daemon that is down, or from another version, is started or replaced by the plugin's own starter.
  if (!h || (launched && h.version !== launched)) {
    // On the port it has now: a restarted daemon may not get the old one.
    try { const d = await daemon(); origin = `http://127.0.0.1:${d.port}`; if (win) { let at = '/'; try { at = new URL(win.webContents.getURL()).pathname; } catch {} win.loadURL(origin + at); } } catch { /* try again next time */ }
  }
}

// One window. Asked again from another chat or project, the second start hands over what it was asked for and quits.
if (!app.requestSingleInstanceLock({ chat })) app.quit();
else {
  app.on('second-instance', (_e, _argv, _dir, asked) => {
    if (!win) return;
    const to = asked?.chat && `/s/${encodeURIComponent(asked.chat)}`;
    // Not when it is there already: loading again would lose what you were writing.
    if (to && new URL(win.webContents.getURL() || origin).pathname !== to) win.loadURL(origin + to);
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(async () => {
    const d = await daemon();
    origin = `http://127.0.0.1:${d.port}`;
    open();
    setInterval(() => { watch().catch(() => {}); }, WATCH_MS);
  });
  app.on('window-all-closed', () => app.quit());
}
module.exports = { get win() { return win; } };
