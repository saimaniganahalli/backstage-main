// `backstage` typed in a terminal: one command turns capture on, opens the screen and pairs it.
//   node test/terminal.mjs
// Its own data folder, its own port and its own folder for the command; no browser window opens.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-terminal-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), other = path.join(root, 'other'), bin = path.join(root, 'bin'), opened = path.join(root, 'opened'), PORT = 47996;
for (const d of [home, ws, other, bin]) fs.mkdirSync(d);
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_BIN_DIR: bin, BACKSTAGE_PAIR_FILE: opened, BACKSTAGE_SKILLS_DIR: path.join(root, 'skills') };
delete env.CLAUDE_PROJECT_DIR; delete env.CONDUCTOR_PORT;
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); };
const run = (cmd, args, cwd = ws) => spawnSync(cmd, args, { env, cwd, encoding: 'utf8' }).stdout;
const file = path.join(bin, 'backstage');
const backstage = (args, cwd) => run(file, args, cwd);
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const json = f => { try { return JSON.parse(read(f)); } catch { return {}; } };
const last = () => { const url = read(opened); fs.rmSync(opened, { force: true }); return url; };
const inChat = () => run('sh', [path.join(plugin, 'scripts/backstage'), 'skill', '--project', other, '--session', 's', 'status'], other);

try {
  inChat();
  check((fs.statSync(file).mode & 0o111) !== 0, 'running Backstage in a chat leaves a backstage command', read(file));
  fs.writeFileSync(file, '#!/bin/sh\necho mine\n');
  inChat();
  check(read(file) === '#!/bin/sh\necho mine\n', 'a command of that name that is not ours is left alone');
  fs.rmSync(file);
  inChat();

  check(/Run this in the folder/.test(backstage(['help'])) && !json(path.join(home, 'config.json')).workspaces?.[ws], 'a word it does not know prints help and turns nothing on');

  const first = backstage([]);
  const link = last();
  check(json(path.join(home, 'config.json')).workspaces?.[ws]?.state === 'on', 'one command turns capture on for this folder');
  check(link.startsWith(`http://127.0.0.1:${PORT}/pair?code=`), 'the first time it opens a pairing link', link.split('=')[0]);
  check(/Backstage is open in your browser/.test(first) && /start claude/.test(first) && !/\/backstage|Checking hooks/.test(first), 'and says so in terminal words', first);
  const page = await (await fetch(link)).text();
  const key = page.match(/'backstage-key',"([0-9a-f]+)"/)?.[1] || '';
  check(json(path.join(home, 'pair.json')).keys?.includes(crypto.createHash('sha256').update(key).digest('hex')), 'which pairs the browser that opens it');

  backstage([]);
  check(last() === `http://127.0.0.1:${PORT}/`, 'the next time it only opens the screen');
  check(json(path.join(home, 'pair.json')).keys.length === 1, 'and pairs nothing new');

  backstage(['pair'], other);
  check(last().includes('/pair?code='), '"backstage pair" pairs another browser from any folder');
} finally {
  try { process.kill(json(path.join(home, 'daemon.json')).pid); } catch {}
}
console.log(failed ? `\n${failed} failed` : '\nALL PASS');
process.exit(failed ? 1 : 0);
