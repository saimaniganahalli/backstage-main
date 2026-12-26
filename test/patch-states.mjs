// Three states the screen used to leave you guessing in: a step that failed (backlog 11), an older request on
// screen (9), and a note with nobody to hear it (8). Real daemon and browser, sandbox.
//   node test/patch-states.mjs [--shots DIR]
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { check, done, plugin, sandbox, sleep } from './sandbox.mjs';

const shots = process.argv.includes('--shots') ? path.resolve(process.argv[process.argv.indexOf('--shots') + 1]) : null;
const box = sandbox(47965);
const file = path.join(box.ws, 'index.html');
fs.writeFileSync(file, '<!doctype html><h1>Pricing</h1><button>Go</button>\n');
execFileSync('git', ['init', '-q'], { cwd: box.ws });
const app = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html'});r.end(require('fs').readFileSync('index.html'))}).listen(0,'127.0.0.1')"], { cwd: box.ws, stdio: 'ignore' });
let browser, n = 0;
const request = async (words, from, to, and) => {
  const input = { file_path: file, old_string: from, new_string: to }, id = 'e' + n++;
  await box.hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: words });
  await sleep(1500);
  await box.hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_use_id: id, tool_input: input });
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(from, to));
  await box.hook('post', { hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_use_id: id, tool_input: input });
  await sleep(5000);
  await and?.();
  await box.hook('stop', { hook_event_name: 'Stop' });
  await sleep(500);
};
try {
  await box.start();
  await request('Call the button Start', 'Go', 'Start');
  await request('Call the page Plans', 'Pricing', 'Plans', () => box.hook('tool', {
    hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', tool_use_id: 'b1', tool_input: { command: 'npm run build' },
    error: "npm ERR! code 1\nError: Cannot find module 'left-pad'\n    at resolve (node:internal/modules)\n",
  }));
  await box.post('/pair', { sid: 'chat-a' });

  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' })).newPage();
  await v.goto(fs.readFileSync(path.join(box.root, 'pair-url'), 'utf8')); await sleep(800);
  await v.goto(`http://127.0.0.1:${box.env.BACKSTAGE_PORT}/s/chat-a`);
  await v.locator('#send').waitFor({ timeout: 20000 });
  const shown = l => l.waitFor({ timeout: 8000 }).then(() => true, () => false);
  const gone = l => l.waitFor({ state: 'detached', timeout: 8000 }).then(() => true, () => false);
  const shot = async name => { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await sleep(600); await v.screenshot({ path: path.join(shots, name + '.png') }); };

  console.log('== a step that failed says what failed');
  const line = v.locator('.fail-line').first();
  check(await shown(line) && /Cannot find module 'left-pad'/.test(await line.innerText()) && !/code 1/.test(await line.innerText()), 'the line says the error, past what npm puts first');
  await line.click();
  const all = v.locator('.went-wrong pre').first();
  check(await shown(all) && /npm ERR! code 1[\s\S]*left-pad[\s\S]*at resolve/.test(await all.innerText()), 'pressing it shows all of it');
  await shot('failed-step');

  console.log('\n== an older request on screen');
  await v.locator('#req').click();
  await v.getByRole('option', { name: /Call the button Start/ }).click();
  const ribbon = v.locator('#older');
  check(await shown(ribbon) && /Viewing older turn/.test(await ribbon.innerText()), 'it says you are looking at an older turn');
  check(await v.locator('#modeLive').isDisabled() && (await v.locator('#modeLive').getAttribute('title')).startsWith('Available on the current turn'), 'Live app waits for the current turn, and says so');
  check((await v.getByRole('button', { name: 'Jump to now' }).count()) === 1, 'there is one way back, not two');
  check(await v.evaluate(() => { const foot = document.querySelector('#foot'), card = foot?.closest('.frame'); return !!foot && foot.getBoundingClientRect().bottom <= card.getBoundingClientRect().bottom + 1; }), 'the ribbon leaves the line under your app inside its card');
  await shot('older-turn');
  await v.locator('#olderNow').click();
  check(await gone(ribbon) && await v.locator('#modeLive').isEnabled() && await shown(v.locator('#following')), 'Jump to now goes back to the latest');

  console.log('\n== a note with nobody to hear it');
  await v.locator('#text').fill('Make the button teal');
  await v.locator('#send').click();
  const parked = v.locator('#parked');
  check(await shown(parked) && /1 note waiting/.test(await parked.innerText()), 'the note is counted above the box', await parked.innerText().catch(() => ''));
  check(!/Kept until|goes with that message/.test(await v.locator('#composer').innerText()) && (await v.locator('#composer').getByRole('button', { name: /delete/i }).count()) === 0, 'and it is said once, with one way to throw it away');
  check(!/on its way/.test(await v.locator('body').innerText()), 'nothing calls it on its way');
  await shot('parked-note');
  await v.getByRole('button', { name: 'Discard this note' }).click();
  await v.getByRole('button', { name: 'Press again to discard this note' }).click();
  check(await gone(parked), 'and it can be thrown away from there');

  console.log('\n== an edit held for you');
  const config = path.join(box.home, 'config.json'), held = JSON.parse(fs.readFileSync(config, 'utf8'));
  held.workspaces[box.ws].hold = true;
  fs.writeFileSync(config, JSON.stringify(held));
  const input = { file_path: file, old_string: 'Plans', new_string: 'Tiers' };
  await box.hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: 'Call the page Tiers' });
  await box.hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_use_id: 'h1', tool_input: input });
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Plans', 'Tiers'));
  const answer = box.hook('post', { hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_use_id: 'h1', tool_input: input });
  const row = v.locator('.bar-slot.hold');
  check(await shown(row.locator('[data-d="approve"]')), 'a held edit asks on the screen');
  const at = await row.boundingBox(), ship = await v.locator('#shipBtn').boundingBox(), agents = await v.locator('#agentsBtn').boundingBox();
  check(at.y >= ship.y + ship.height && ship.height <= 40 && Math.abs(ship.y - agents.y) < 4, 'on its own row under the top bar, which keeps its shape', JSON.stringify({ at, ship, agents }));
  await shot('held-edit');
  await row.locator('[data-d="approve"]').click();
  await answer;
  check(await gone(row), 'Keep it answers, and the row goes');
} finally {
  await browser?.close();
  app.kill();
  await box.stop();
}
done();
