// Every route the daemon answers carries the safety headers, and no address climbs out of its folder. The
// routes are read from the daemon's source, so a new one is covered the day it is written.
//   node test/guard-security-headers.mjs
import fs from 'node:fs';
import path from 'node:path';
import { check, done, plugin, sandbox } from './sandbox.mjs';

const box = sandbox(47961);
const source = fs.readFileSync(path.join(plugin, 'lib/daemon.mjs'), 'utf8');
const exact = [...new Set([...source.matchAll(/u\.pathname [!=]== '([^']+)'/g)].map(m => m[1]))];
const patterns = [...source.matchAll(/u\.pathname\.match\(\/(.*?)\/\)/g)].map(m => new RegExp(m[1]));
// One real address for each pattern route.
const samples = ['/hold/x', '/hold/x/wait','/seen/chat-a/x.html', '/fonts/Geist-Variable.woff2', '/shots/chat-a/x.png', '/frames/chat-a/x.webp', '/frames/chat-a/x.webp.json', '/design-system', '/screen/screen.js', '/screen/screen.css'];
const more = ['/', '/s/chat-a', '/api/feed?s=chat-a&full=1', '/api/privacy?s=chat-a', '/nothing-here'];

// The reasons one of these may be kept by the browser: it is a picture or a font, never a page or an answer.
function headers(label, r) {
  const h = r.headers, wrong = [];
  if (h['x-content-type-options'] !== 'nosniff') wrong.push('nosniff');
  if (h['referrer-policy'] !== 'no-referrer') wrong.push('referrer-policy');
  if (h['cross-origin-resource-policy'] !== (label.includes('/fab.js') ? 'cross-origin' : 'same-origin')) wrong.push('resource-policy');
  if (/json|html/.test(h['content-type'] || '') && !/no-store/.test(h['cache-control'] || '')) wrong.push(`no-store (${h['cache-control'] || 'none'})`);
  return wrong.length ? `${label}: ${wrong.join(', ')}` : '';
}

try {
  await box.start();
  const files = { seen: 'x.html', shots: 'x.png', frames: 'x.webp' };
  for (const [dir, name] of Object.entries(files)) {
    fs.mkdirSync(path.join(box.home, 'sessions', 'chat-a', dir), { recursive: true });
    fs.writeFileSync(path.join(box.home, 'sessions', 'chat-a', dir, name), '<p>x</p>');
  }
  fs.writeFileSync(path.join(box.home, 'sessions', 'chat-a', 'frames', 'x.webp.json'), '{"layers":[]}');
  const key = await box.pair();
  check(!!key, 'a browser is paired');

  check(exact.length > 30 && patterns.length >= 8, 'the routes were found in the source', `${exact.length} exact, ${patterns.length} patterns`);
  const unsampled = patterns.filter(re => !samples.some(s => re.test(s)));
  check(!unsampled.length, 'every pattern route has an address to try', unsampled.join(' '));
  for (const s of samples.filter(s => /seen|shots|frames/.test(s))) check((await box.get(s)).status === 200, `${s} is served`);

  const bad = [];
  let tried = 0;
  for (const at of [...exact.filter(a => a !== '/design-system'), ...samples, ...more]) {
    for (const [label, r] of [[`GET ${at}`, await box.get(at)], [`GET ${at} paired`, await box.get(at, { 'x-backstage-key': key })]]) {
      tried++; if (!r.status) bad.push(`${label}: no answer (${r.text})`); else if (headers(label, r)) bad.push(headers(label, r));
    }
  }
  for (const at of exact) {
    for (const [label, r] of [[`POST ${at}`, await box.post(at, {})], [`POST ${at} without the header`, await box.raw('POST', at, { body: '{}' })]]) {
      tried++; if (!r.status) bad.push(`${label}: no answer (${r.text})`); else if (headers(label, r)) bad.push(headers(label, r));
    }
  }
  check(!bad.length, `all ${tried} answers carry the headers`, bad.slice(0, 6).join(' | '));
  check((await box.raw('POST', '/note', { body: '{}' })).status === 403, 'a POST without the header is refused');

  console.log('\n== no address climbs out');
  fs.writeFileSync(path.join(box.home, 'outside.html'), 'OUTSIDE');
  for (const at of ['/frames/..%2F..%2F..%2F..%2Fetc/passwd', '/frames/chat-a/..%2F..%2F..%2Fconfig.json', '/seen/..%2F..%2Fetc/x.html', '/seen/chat-a/..%2F..%2Foutside.html', '/shots/chat-a/..%2F..%2Fconfig.json', '/screen/..%2F..%2Fconfig.json']) {
    const r = await box.get(at);
    check(r.status === 404 && !/OUTSIDE|workspaces/.test(r.text), `${at} is not served`, String(r.status));
  }
} finally { await box.stop(); }
done();
