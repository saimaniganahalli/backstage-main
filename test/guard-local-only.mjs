// Backstage is reachable from this computer only, asks for no new places on the network, and keeps nothing of
// yours inside your project.
//   node test/guard-local-only.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { check, done, plugin, sandbox, sleep } from './sandbox.mjs';

// Every place the plugin may reach. Adding one is the user's call, so it is written here too.
const HOSTS = ['127.0.0.1', 'localhost', 'api.typesafe.ai', 'github.com', 'cdn.playwright.dev', 'playwright.download.prss.microsoft.com'];
// Addresses the built screen may mention: XML namespaces, this computer, links inside the libraries' error
// messages, and the example in the box where you paste a Figma link. None of them is ever fetched.
const MENTIONS = [/^http:\/\/www\.w3\.org\//, /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/, /^http:\/\/x$/, /^http:\/\/\$\{/, /^https:\/\/react\.dev\/errors\//, /^https:\/\/base-ui\.com\/production-error/, /^https:\/\/motion\.dev\/troubleshooting\//, /^https:\/\/www\.figma\.com\/design\//];

const manifest = JSON.parse(fs.readFileSync(path.join(plugin, '.claude-plugin/plugin.json'), 'utf8'));
check(JSON.stringify(manifest.network?.hosts) === JSON.stringify(HOSTS), 'the plugin asks for the same places as before', JSON.stringify(manifest.network?.hosts));

const lib = fs.readdirSync(path.join(plugin, 'lib')).filter(f => f.endsWith('.mjs')).map(f => [f, fs.readFileSync(path.join(plugin, 'lib', f), 'utf8')]);
const listens = lib.flatMap(([f, src]) => [...src.matchAll(/\.listen\(([^\n]*)/g)].map(m => `${f}: ${m[1]}`));
check(listens.length >= 2 && listens.every(l => /, (HOST|'127\.0\.0\.1'),/.test(l)), 'every server is told to listen on this computer only', listens.join(' | '));
check(/export const HOST = '127\.0\.0\.1'/.test(lib.find(([f]) => f === 'common.mjs')[1]), 'and HOST is 127.0.0.1');

const screen = path.join(plugin, 'lib/screen');
const stray = fs.readdirSync(screen, { recursive: true }).filter(f => /\.(js|css|html)$/.test(f))
  .flatMap(f => [...fs.readFileSync(path.join(screen, f), 'utf8').matchAll(/\bhttps?:\/\/[^"'`\s)<>\\]+/g)].map(m => m[0]))
  .filter(u => !MENTIONS.some(re => re.test(u)));
check(!stray.length, 'the built screen names no address outside this computer', [...new Set(stray)].join(' '));

const box = sandbox(47962, { config: { trails: true }, env: { BACKSTAGE_TRAIL_WAIT: '500' } });
const fake = path.join(box.root, 'claude');
fs.writeFileSync(path.join(box.root, 'answer.json'), JSON.stringify({ result: JSON.stringify({ title: 'Rename the button', looked_for: 'a', found: 'b', chose: 'c', why: 'd', not_checked: '', patterns: [{ pattern: 'It reads before it builds.', seen: 1 }] }) }));
fs.writeFileSync(fake, `#!/bin/sh\ncat > /dev/null\ncat "${path.join(box.root, 'answer.json')}"\n`, { mode: 0o755 });
box.env.BACKSTAGE_CLAUDE = fake;
try {
  await box.start();
  const key = await box.pair();

  const pid = (await box.get('/health')).j.pid;
  const open = execFileSync('lsof', ['-a', '-p', String(pid), '-iTCP', '-sTCP:LISTEN', '-nP', '-Fn'], { encoding: 'utf8' }).split('\n').filter(l => l.startsWith('n'));
  check(open.length > 0 && open.every(l => l.startsWith('n127.0.0.1:')), 'what is listening is on 127.0.0.1', open.join(' '));
  for (const host of ['evil.example', '192.168.1.20:47962', '127.0.0.1.evil.example']) {
    check((await box.get('/api/feed', { host })).status === 403, `a request addressed to ${host} is refused`);
  }
  check((await box.post('/note', { sid: 'chat-a', text: 'x' }, key, { host: 'evil.example' })).status === 403, 'and so is a note sent that way');

  const file = path.join(box.ws, 'index.html'), input = { file_path: file, old_string: 'Go', new_string: 'Start' };
  await box.hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: 'Call the button Start' });
  await box.hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_use_id: 'e1', tool_input: input });
  fs.writeFileSync(file, '<button>Start</button>\n');
  await box.hook('post', { hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_use_id: 'e1', tool_input: input });
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  check((await box.post('/note', { sid: 'chat-a', text: 'see the picture', images: [{ image: png }] }, key)).status === 200, 'a note with a picture is taken');
  await box.hook('steer', { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_use_id: 'r1', tool_input: {} });
  await box.hook('stop', { hook_event_name: 'Stop' });
  const kept = () => fs.readdirSync(box.home, { recursive: true }).some(f => f.endsWith('agent-patterns.md'));
  for (let i = 0; i < 60 && !kept(); i++) await sleep(250);
  check(kept(), 'the trail and its patterns file were written');
  const inside = fs.readdirSync(box.ws, { recursive: true }).filter(f => /(^|\/)(\.backstage|agent-patterns\.md)(\/|$)/.test(f));
  check(!inside.length, 'and none of it is in your project', inside.join(', '));
} finally { await box.stop(); }
done();
