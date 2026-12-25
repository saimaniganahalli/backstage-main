// What the pass-through in front of your app lets by. A stand-in dev server writes down what reaches it.
//   node test/patch-proxy.mjs
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-proxy-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), PORT = 47988, APP = 47989;
fs.mkdirSync(home); fs.mkdirSync(ws);
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on', url: `http://127.0.0.1:${APP}` } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), CLAUDE_PROJECT_DIR: ws };
delete env.CONDUCTOR_PORT; delete env.BACKSTAGE_PREVIEW;

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };

const got = [], upgraded = [];
const app = http.createServer((req, res) => { got.push({ method: req.method, url: req.url, headers: req.headers }); res.writeHead(200, { 'content-type': req.url.endsWith('.woff2') ? 'font/woff2' : 'text/html' }); res.end('<html><head></head><body>app</body></html>'); });
app.on('upgrade', (req, socket) => { upgraded.push(req.headers); socket.end('HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: upgrade\r\n\r\n'); });

const hook = () => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), 'session'], { env, cwd: ws }); c.on('close', res);
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'chat-a', hook_event_name: 'SessionStart', source: 'startup', transcript_path: path.join(root, 'chat-a.jsonl') }));
});
const raw = (port, method, at, headers = {}) => new Promise(res => {
  const r = http.request({ host: '127.0.0.1', port, method, path: at, headers }, m => { let text = ''; m.on('data', d => text += d); m.on('end', () => res({ status: m.statusCode, headers: m.headers, text })); });
  r.on('error', e => res({ status: 0, headers: {}, text: String(e.code || e) })); r.end();
});
const socket = (port, headers) => new Promise(res => {
  const s = net.connect(port, '127.0.0.1', () => s.write(`GET /hmr HTTP/1.1\r\n${Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\nconnection: upgrade\r\nupgrade: websocket\r\n\r\n`));
  let text = ''; s.on('data', d => text += d); s.on('close', () => res(text)); s.on('error', () => res(text)); setTimeout(() => { s.destroy(); res(text); }, 3000);
});

try {
  await new Promise(r => app.listen(APP, '127.0.0.1', r));
  await hook();
  const live = JSON.parse((await raw(PORT, 'GET', '/api/live?s=chat-a', { host: `127.0.0.1:${PORT}` })).text);
  const P = Number(new URL(live.url).port), own = `http://127.0.0.1:${P}`, viewer = `http://127.0.0.1:${PORT}`, dev = `http://127.0.0.1:${APP}`;
  check(P > 0, 'the pass-through is up', JSON.stringify(live));
  // Ask through the pass-through and say whether it reached the app, and as what.
  const send = async (method, at, headers = {}) => { got.length = 0; const r = await raw(P, method, at, { host: `127.0.0.1:${P}`, ...headers }); return { status: r.status, headers: r.headers, reached: got[0] }; };

  console.log('\n== another site cannot speak through it');
  for (const [name, headers] of [
    ['a form posted from another site', { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }],
    ['another port of this computer that is not yours', { origin: 'http://127.0.0.1:9999' }],
    ['a page with no origin of its own that posts', { origin: 'null', 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'empty' }],
    ['one with only a referrer from elsewhere', { referer: 'https://evil.example/page' }],
    ['a post that only says it is cross-site', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'document' }],
    ['a post into a frame from elsewhere', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'iframe' }],
  ]) { const r = await send('POST', '/save', headers); check(r.status === 403 && !r.reached, `${name} is refused`, `${r.status}${r.reached ? ', reached the app' : ''}`); }
  const fetched = await send('GET', '/data', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'empty' });
  check(fetched.status === 403 && !fetched.reached, 'so is a script elsewhere fetching from it', String(fetched.status));

  console.log('\n== your app, and Backstage, still can');
  for (const [name, origin] of [['your app itself', own], ['your app by the name localhost', `http://localhost:${P}`], ['the Backstage screen', viewer], ['the dev server', dev]]) {
    const r = await send('POST', '/save', { origin, referer: origin + '/page?a=1' });
    check(r.status === 200 && r.reached?.headers.origin === dev && r.reached.headers.referer === dev + '/page?a=1', `${name} reaches it, under the dev server's own address`, `${r.status} ${r.reached?.headers.origin}`);
  }
  const nav = await send('GET', '/');
  check(nav.status === 200 && !!nav.reached, 'a page opened by typing its address reaches it');
  const framed = await send('GET', '/', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'iframe' });
  check(framed.status === 200 && !!framed.reached, 'so does the canvas frame', String(framed.status));

  console.log('\n== a saved copy of a page still gets its pictures and fonts');
  const image = await send('GET', '/logo.png', { 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'image' });
  check(image.status === 200 && !!image.reached, 'a picture', String(image.status));
  const font = await send('GET', '/type.woff2', { origin: 'null', 'sec-fetch-site': 'cross-site', 'sec-fetch-dest': 'font' });
  check(font.status === 200 && font.headers['access-control-allow-origin'] === '*' && font.reached && !font.reached.headers.origin, 'a font, without an origin put in its mouth', `${font.status} ${font.reached?.headers.origin}`);

  console.log('\n== hot reload');
  upgraded.length = 0;
  const bad = await socket(P, { host: `127.0.0.1:${P}`, origin: 'https://evil.example' });
  check(!bad.includes('101') && !upgraded.length, 'another site cannot open the socket', bad.split('\r\n')[0]);
  const good = await socket(P, { host: `127.0.0.1:${P}`, origin: own });
  check(good.includes('101') && upgraded[0]?.origin === dev, 'your app can', `${good.split('\r\n')[0]} ${upgraded[0]?.origin}`);
} catch (e) { check(false, 'the run finished', String(e?.stack || e)); }
finally {
  app.close(); app.closeAllConnections?.();
  try { process.kill(JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'))).pid); } catch {}
  await new Promise(r => setTimeout(r, 300));
  fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
