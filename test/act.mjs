// Backstage trying a change itself: it does what a person would, says what the page said back, and saves nothing.
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { act } from '../plugin/lib/act.mjs';

const require = createRequire(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin', 'package.json'));
const { chromium } = require('playwright-core');
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) failed++; };

const page = `<!doctype html><meta charset="utf-8"><title>t</title><style>body{font:16px sans-serif;margin:24px}.b{margin:12px 0}button:hover{background:#000;color:#fff}</style>
<form action="/sent" method="get">
  <div class="b"><label>Email <input type="email" id="email"></label> <span id="said"></span></div>
  <div class="b"><label><input type="checkbox" id="news"> Send me news</label> <span id="news-said"></span></div>
  <div class="b"><button type="button" id="save">Save draft</button> <span id="save-said"></span></div>
  <div class="b"><button id="go">Subscribe</button></div>
  <div class="b"><a href="/logout">Sign out</a></div>
</form>
<div class="b" style="position:absolute;top:700px"><button type="button" id="far">Far away</button></div>
<script>
  email.onblur = () => { said.textContent = /^[^@]+@[^@]+\\.[a-z]+$/.test(email.value) ? 'Looks good' : 'Enter a full email address'; };
  news.onchange = () => { document.getElementById('news-said').textContent = 'We will write on Fridays'; };
  save.onclick = async () => {
    fetch('/save', { method: 'POST', body: 'x' }).catch(() => {});
    navigator.sendBeacon('/beacon', 'x');
    try { new WebSocket('ws://' + location.host + '/socket').onopen = e => e.target.send('write'); } catch {}
    document.getElementById('save-said').textContent = 'Saving';
  };
</script>`;

const asked = [];
const server = http.createServer((req, res) => { asked.push(`${req.method} ${req.url.split('?')[0]}`); res.writeHead(200, { 'content-type': 'text/html' }); res.end(page); });
server.on('upgrade', (req, socket) => { asked.push(`UPGRADE ${req.url}`); socket.destroy(); });
await new Promise(done => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();

const out = await act(browser, { url, box: { x: 0, y: 0, w: 1440, h: 320 } });
const said = out.frames.map(f => `${f.kind} ${f.name}: ${f.said || ''}`);
check(out.frames[0]?.kind === 'start', 'it starts with how the page looked');
check(said.some(s => s.startsWith('tried_type Email') && s.includes('Enter a full email address')), 'a wrong value is typed, and what the page said is kept');
check(said.some(s => s.startsWith('tried_type Email') && s.includes('Looks good')), 'then a right one');
check(said.some(s => s.includes('We will write on Fridays')), 'a box is ticked');
check(said.some(s => s.startsWith('tried_click Save draft') && s.includes('Saving')), 'a button that sends no form is pressed');
check(!out.frames.some(f => f.name === 'Far away'), 'only what is where the page changed is tried');
check(!out.frames.some(f => f.kind === 'tried_click' && /Subscribe|Sign out/.test(f.name)), 'a form is never sent and a link never followed');
check(!asked.some(a => /^(POST|PUT|PATCH|DELETE|UPGRADE)/.test(a) || /\/(sent|logout|save|beacon|socket)/.test(a)), 'nothing that could save anything reached the app: ' + [...new Set(asked)].join(', '));
check(out.frames.every(f => f.image.startsWith('data:image/jpeg;base64,')), 'each thing tried has its picture');

const none = await act(browser, { url, box: { x: 900, y: 40, w: 100, h: 40 } });
check(none.frames.length === 0 && none.found === 0, 'nothing to try where nothing can be pressed');

await browser.close();
server.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
