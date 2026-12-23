// FR-49 bind test: the daemon must accept connections on 127.0.0.1 and refuse every other address.
// Usage: node bind-test.mjs   (reads daemon.json from the Backstage folder; starts nothing)
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { execSync } from 'node:child_process';

const home = process.env.BACKSTAGE_HOME || (process.platform === 'darwin'
  ? path.join(os.homedir(), 'Library/Application Support/Backstage') : path.join(os.homedir(), '.local/share/backstage'));
const d = JSON.parse(fs.readFileSync(path.join(home, 'daemon.json'), 'utf8'));
const tryConnect = (host, port) => new Promise(res => {
  const s = net.connect({ host, port, timeout: 1000 });
  s.on('connect', () => { s.destroy(); res('open'); });
  s.on('timeout', () => { s.destroy(); res('timeout'); });
  s.on('error', e => res(e.code));
});
const results = [];
let pass = true;
const check = (name, ok, detail) => { results.push({ name, ok, detail }); if (!ok) pass = false; };

check('daemon.json host is 127.0.0.1', d.host === '127.0.0.1', d.host);
check('127.0.0.1 accepts', (await tryConnect('127.0.0.1', d.port)) === 'open', d.port);
const v6 = await tryConnect('::1', d.port);
check('::1 refuses', v6 !== 'open', v6);
const addrs = Object.values(os.networkInterfaces()).flat().filter(a => !a.internal);
if (!addrs.length) results.push({ name: 'non-loopback interfaces', ok: true, detail: 'none on this machine, skipped' });
for (const a of addrs) {
  const r = await tryConnect(a.address, d.port);
  check(`${a.address} (${a.family}) refuses`, r !== 'open', r);
}
let listen = '';
try { listen = execSync(process.platform === 'darwin' ? `lsof -nP -iTCP:${d.port} -sTCP:LISTEN` : `ss -ltn sport = :${d.port}`, { encoding: 'utf8' }); } catch (e) { listen = String(e.stdout || e); }
const lines = listen.split('\n').filter(l => l.includes(String(d.port)));
check('socket table shows only 127.0.0.1 listeners', lines.length > 0 && lines.every(l => l.includes('127.0.0.1')), lines.map(l => l.trim().replace(/\s+/g, ' ')));
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  ${JSON.stringify(r.detail)}`);
console.log(pass ? 'BIND TEST PASSED' : 'BIND TEST FAILED');
process.exit(pass ? 0 : 1);
