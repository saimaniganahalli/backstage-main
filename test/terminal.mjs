// `backstage` typed in a terminal: one command turns capture on, opens the screen and pairs it.
//   node test/terminal.mjs
// Its own data folder, its own port and its own folder for the command; no browser window opens.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const plugin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugin');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-terminal-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), other = path.join(root, 'other'), bin = path.join(root, 'bin'), opened = path.join(root, 'opened'), PORT = 47996;
for (const d of [home, ws, other, bin]) fs.mkdirSync(d);
const env = { ...process.env, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_BIN_DIR: bin, BACKSTAGE_PAIR_FILE: opened, BACKSTAGE_SKILLS_DIR: path.join(root, 'skills') };
delete env.CLAUDE_PROJECT_DIR; delete env.CONDUCTOR_PORT;
let failed = 0, browser;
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

  // A project has its own address, so a terminal opens the project it was typed in.
  const here = 'ws-' + crypto.createHash('sha1').update(ws).digest('hex').slice(0, 8), address = `http://127.0.0.1:${PORT}/s/${here}`;
  backstage([]);
  const opens = last();
  check(opens === address, 'the next time it only opens the screen, on this project', opens);
  check(json(path.join(home, 'pair.json')).keys.length === 1, 'and pairs nothing new');

  // Another project is busy. Neither the link nor the screen may go to it.
  const hook = (mode, dir, sid, payload) => spawnSync('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env: { ...env, CLAUDE_PROJECT_DIR: dir }, cwd: dir, encoding: 'utf8', input: JSON.stringify({ cwd: dir, session_id: sid, transcript_path: path.join(root, sid + '.jsonl'), ...payload }) });
  const asks = (dir, sid, prompt) => { hook('session', dir, sid, { hook_event_name: 'SessionStart' }); hook('prompt', dir, sid, { prompt }); };
  const feed = async () => (await fetch(`http://127.0.0.1:${PORT}/api/feed?s=${here}&pin=1&full=1`)).json();
  backstage([], other); last();
  asks(other, 'theirs', 'Darken the sidebar');
  let f = await feed();
  check(f.ws === ws && f.sid === here, 'before a chat starts here, the address shows this project, empty, not the busy one', `${f.sid} in ${path.basename(f.ws || '?')}`);
  asks(ws, 'mine', 'Warm up the headline');
  asks(other, 'theirs', 'Darken the sidebar more');
  f = await feed();
  check(f.ws === ws && f.sid === 'mine', 'and then the chat started here, while the other project stays busy', `${f.sid} in ${path.basename(f.ws || '?')}`);
  browser = await createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core').chromium.launch();
  const tab = await browser.newPage();
  await tab.goto(address);
  await tab.getByText('Warm up the headline').first().waitFor({ timeout: 15000 }).catch(() => {});
  const text = await tab.locator('body').innerText();
  check(text.includes('Warm up the headline') && !text.includes('Darken the sidebar') && !text.includes('Nothing is kept'), 'the screen at that address shows this project\'s chat', text.slice(0, 120).replace(/\n/g, ' / '));

  backstage(['pair']);
  const to = await (await fetch(last())).text();
  check(to.includes(`"/s/${here}"`), '"backstage pair" lands on this project too');
  // Agents lists this project's chats, its other worktrees included, and nobody else's.
  const git = (...a) => spawnSync('git', ['-C', ws, '-c', 'user.name=t', '-c', 'user.email=t@t.test', ...a]);
  const sibling = path.join(root, 'sibling'), wait = ms => new Promise(r => setTimeout(r, ms));
  git('init', '-q'); git('commit', '-qm', 'one', '--allow-empty'); git('worktree', 'add', '-q', sibling);
  backstage([], sibling); last();
  asks(sibling, 'beside', 'Tighten the footer');
  await wait(1600);
  const listed = async dir => (await (await fetch(`http://127.0.0.1:${PORT}/api/agents?ws=${encodeURIComponent(dir)}`)).json()).agents.map(a => a.sid).sort().join();
  let sids = await listed(ws);
  check(sids === 'beside,mine', 'Agents lists this project and its other worktrees, not the other project', sids);
  sids = await listed(other);
  check(sids === 'theirs', 'and the other project lists only its own', sids);

  // The bare address takes the project it first shows, so a busy one elsewhere cannot take the screen.
  const bare = await browser.newPage();
  asks(ws, 'mine', 'Warm up the headline again');
  await bare.goto(`http://127.0.0.1:${PORT}/`);
  await bare.waitForURL(`**/s/${here}`, { timeout: 10000 }).catch(() => {});
  asks(other, 'theirs', 'Darken the sidebar again');
  await wait(2500);
  const stayed = await bare.locator('body').innerText();
  check(bare.url() === address && stayed.includes('Warm up the headline again') && !stayed.includes('Darken the sidebar'), 'the bare address stays on the project it first showed', bare.url());
  await bare.locator('#agentsBtn').click();
  await bare.locator('#agents .agent').first().waitFor({ timeout: 10000 }).catch(() => {});
  const list = await bare.locator('#agents').innerText();
  check(list.includes('Tighten the footer') && !list.includes('Darken the sidebar'), 'and its Agents list has no other project in it', list.replace(/\n/g, ' / ').slice(0, 160));

  backstage(['pair'], path.join(root, 'bin'));
  check(last().includes('/pair?code='), '"backstage pair" pairs another browser from any folder');
} finally {
  await browser?.close();
  try { process.kill(json(path.join(home, 'daemon.json')).pid); } catch {}
}
console.log(failed ? `\n${failed} failed` : '\nALL PASS');
process.exit(failed ? 1 : 0);
