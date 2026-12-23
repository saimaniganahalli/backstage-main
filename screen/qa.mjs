// QA mode: polish the Backstage screen inside a Backstage. Run: npm run qa [port]
// Two rehearsal instances start from this working tree, beside the installed Backstage and without touching it:
//   the shell under test (port + 1), which shows the screen with made-up data, and
//   the Backstage you critique it with (port), which shows that screen as the app on its canvas, so Spotlight,
//   Measure, X-ray, Tokens and Snap all work on the shell.
// The design-system page (npm run design) is built beside it and served at /design-system/ by the shell under test,
// so it can be critiqued in the same canvas too.
// Save a file under screen/ and both reload by themselves. A build that fails leaves the last good one on screen
// and says so. Nothing is released and plugin/lib/screen/ is not touched: builds go to .context/qa/screen/.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { context } from 'esbuild';
import { daemonInfo, loadConfig, normWs, p as homePath, readJSON, saveConfig, writeJSON } from '../plugin/lib/common.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const repo = path.join(here, '..');
const port = Number(process.argv[2]) || 47920;
const out = path.resolve(process.env.BACKSTAGE_QA_OUT || path.join(repo, '.context', 'qa', 'screen'));
fs.mkdirSync(out, { recursive: true });

// The screen and the design-system page are built side by side. Either one failing leaves its last good build in place.
let n = 0;
const errors = { screen: null, design: null };
const say = () => fs.writeFileSync(path.join(out, 'qa.json'), JSON.stringify({ n, error: errors.screen || errors.design }));
const plain = m => String(m).replace(/\s+/g, ' ').slice(0, 240);
const watcher = (name, then) => ({
  name: 'qa',
  setup(b) {
    const t0 = { at: 0 };
    b.onStart(() => { t0.at = Date.now(); });
    // esbuild writes nothing when a build has errors, so the last good build stays where it was.
    b.onEnd(r => {
      if (r.errors.length) {
        const e = r.errors[0];
        errors[name] = `${e.location ? `${path.relative(repo, e.location.file)}:${e.location.line} ` : ''}${plain(e.text)}`;
        say();
        console.log(`The ${name} did not build, keeping the last good one: ${plain(e.text)}`);
      } else {
        then();
        errors[name] = null; n++; say();
        console.log(`Built the ${name} in ${Date.now() - t0.at} ms (build ${n}); open pages reload.`);
      }
    });
  },
});
const common = { bundle: true, minify: false, sourcemap: 'inline', format: 'esm', jsx: 'automatic', target: 'es2022', define: { 'process.env.NODE_ENV': '"production"' }, external: ['/fonts/*'], logLevel: 'silent' };
const ctx = await context({
  ...common, entryPoints: { screen: path.join(here, 'src/main.tsx') }, outdir: out,
  plugins: [watcher('screen', () => fs.copyFileSync(path.join(here, 'src/index.html'), path.join(out, 'index.html')))],
});
// The design system page (what `npm run design` shows), served by the shell under test at /design-system/.
const designOut = path.join(out, 'design');
const designCtx = await context({
  ...common, entryPoints: { design: path.join(here, 'design/main.tsx') }, outdir: designOut,
  plugins: [watcher('design system', () => fs.writeFileSync(path.join(designOut, 'index.html'), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Design system</title><link rel="stylesheet" href="/design-system/design.css"></head><body><div id="root"></div><script type="module" src="/design-system/design.js"></script></body></html>'))],
});
await ctx.rebuild().catch(() => {});
await designCtx.rebuild().catch(() => {});
await ctx.watch();
await designCtx.watch();

// The shell under test and the Backstage that critiques it. Each rehearsal keeps its own folder and port.
const inner = port + 1;
const base = { ...process.env, BACKSTAGE_SCREEN_DIR: out, BACKSTAGE_QA: '1' };
const children = [
  spawn(process.execPath, [path.join(repo, 'test', 'demo.mjs'), String(inner)], { env: base, stdio: 'ignore' }),
  spawn(process.execPath, [path.join(repo, 'test', 'demo.mjs'), String(port)], { env: { ...base, BACKSTAGE_QA_TARGET: `http://127.0.0.1:${inner}`, BACKSTAGE_QA_APP_PORT: String(port + 1000) }, stdio: 'ignore' }),
];

// Your own Backstage, the one already paired with the chat working in this folder, is the screen to critique with:
// notes written there go to that chat with all the usual steering. QA only has to put the screen under test on its
// canvas, by setting this project's app address, and put the old address back afterwards. The old one is kept in a
// file, so a QA run that was killed is put right the next time. Nothing is done when Backstage is not on here.
const folder = process.env.BACKSTAGE_QA_WORKSPACE ? normWs(process.env.BACKSTAGE_QA_WORKSPACE) : normWs(repo);
const pointed = path.join(repo, '.context', 'qa', 'pointed.json');
const putBack = () => {
  const m = readJSON(pointed, null);
  if (!m) return;
  const c = loadConfig(), w = c.workspaces[m.ws];
  // Only if it is still the address QA set: one you changed yourself meanwhile is yours.
  if (w && w.url === m.set) { if (m.had) w.url = m.had; else delete w.url; saveConfig(c); }
  fs.rmSync(pointed, { force: true });
  return m.ws;
};
// Your Backstage remembers where the app is for half a minute. This is the nudge its own hooks give it ("look for
// the app again now"); it needs no pairing and only makes it look again.
const nudge = ws => { const info = ws && daemonInfo(); return info?.port ? fetch(`http://127.0.0.1:${info.port}/setup`, { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ ws }), signal: AbortSignal.timeout(3000) }).catch(() => {}) : Promise.resolve(); };
const pointAt = url => {
  nudge(putBack());
  const c = loadConfig(), at = [folder, (() => { try { return fs.realpathSync(folder); } catch { return folder; } })()].find(k => c.workspaces[k]?.state === 'on');
  if (!at) return null;
  const w = c.workspaces[at];
  writeJSON(pointed, { ws: at, had: w.url || null, set: url });
  w.url = url; saveConfig(c);
  nudge(at);
  return at;
};
// The newest chat of this folder, and where the installed Backstage is.
const yourChat = ws => {
  const info = daemonInfo(); if (!info?.port) return null;
  let best = null;
  try {
    for (const d of fs.readdirSync(homePath('sessions'))) {
      const f = homePath('sessions', d, 'rows.json'); const r = readJSON(f, null);
      if (r?.ws && normWs(r.ws) === ws) { const t = fs.statSync(f).mtimeMs; if (!best || t > best.t) best = { sid: d, t }; }
    }
  } catch { /* no chats yet */ }
  return best ? `http://127.0.0.1:${info.port}/s/${best.sid}` : `http://127.0.0.1:${info.port}/`;
};
putBack();
process.on('exit', putBack);
const stop = () => { nudge(putBack()); for (const c of children) { try { c.kill('SIGINT'); } catch { /* gone */ } } setTimeout(() => process.exit(0), 900); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);

const up = async p => { for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${p}/health`)).ok) return true; } catch { /* not yet */ } await new Promise(r => setTimeout(r, 500)); } return false; };
if (!(await up(inner)) || !(await up(port))) { console.log('The QA instances did not start.'); stop(); }
else {
  const at = pointAt(`http://127.0.0.1:${inner}/s/demo`);
  if (at) console.log(`\nYour Backstage for this project now shows the screen under test on its canvas (its old app address is put back when QA stops):\n  Critique and send notes here: ${yourChat(at)}\n  Notes written there go to that chat, as always. It can take up to half a minute to notice the new address.`);
  console.log(`\nQA mode is on, from this working tree.\n  ${at ? 'A rehearsal to try things in' : 'Critique here'}:   http://127.0.0.1:${port}/s/demo\n  The shell alone: http://127.0.0.1:${inner}/s/demo\n  The design system:  http://127.0.0.1:${inner}/design-system/  (in the first, type /design-system/ in the canvas address bar)\nIn the first, the canvas shows the shell: use Spotlight, Measure, X-ray, Tokens and Snap on it.\nSave a file under screen/ and both reload. Ctrl+C stops everything. ${at ? 'Your Backstage keeps everything except that one app address.' : 'The installed Backstage is not touched.'}`);
}
