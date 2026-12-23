// Find the dev server that belongs to a workspace: a listening process whose working folder is inside it.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const PREFERRED = [3000, 5173, 4321, 8080, 8000];

// lsof exits 1 when some processes cannot be read, but still prints the rest.
function lsof(args) {
  try { return execFileSync('lsof', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }); }
  catch (e) { return e.stdout ? String(e.stdout) : null; }
}
function fields(out, key) {
  const m = [];
  let pid = null;
  for (const line of out.split('\n')) {
    if (line[0] === 'p') pid = Number(line.slice(1));
    else if (line[0] === key) m.push([pid, line.slice(1)]);
  }
  return m;
}

// Returns the ports served from inside wsPath, best first, or null when lsof is not available.
export function workspacePorts(wsPath, conductorPort) {
  const listening = lsof(['-nP', '-iTCP', '-sTCP:LISTEN', '-Fpn']);
  if (listening === null) return null;
  const socks = fields(listening, 'n').map(([pid, name]) => [pid, Number(name.slice(name.lastIndexOf(':') + 1))]).filter(([pid, port]) => pid !== process.pid && port);
  if (!socks.length) return [];
  const cwds = lsof(['-a', '-p', [...new Set(socks.map(s => s[0]))].join(','), '-d', 'cwd', '-Fpn']);
  if (cwds === null) return null;
  let root = wsPath; try { root = fs.realpathSync(wsPath); } catch {}
  const mine = new Set(fields(cwds, 'n').filter(([, dir]) => dir === root || dir.startsWith(root + '/')).map(([pid]) => pid));
  const rank = port => conductorPort && port >= conductorPort && port < conductorPort + 10 ? port - conductorPort : PREFERRED.includes(port) ? 100 + PREFERRED.indexOf(port) : 1000 + port;
  return [...new Set(socks.filter(([pid]) => mine.has(pid)).map(s => s[1]))].sort((a, b) => rank(a) - rank(b));
}

export const isLocalHost = h => h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h.endsWith('.localhost');
