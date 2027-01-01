// Shipping from the screen: the version rules, and a real git repository with a stand-in for GitHub.
//   node test/ship.mjs [--shot DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { judge, suggest, bump } from '../plugin/lib/semver.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), plugin = path.join(here, '..', 'plugin');
const shots = process.argv.includes('--shot') ? process.argv[process.argv.indexOf('--shot') + 1] : null;
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

console.log('== which number moves');
const ch = (file, before, after, status = before === null ? 'A' : after === null ? 'D' : 'M', from = null) => ({ file, before, after, status, from });
const level = list => judge(list).level;
check(level([ch('app/page.tsx', '<h1>Hello</h1>', '<h1>Hi there</h1>')]) === 'patch', 'new wording is a fix');
check(level([ch('app/globals.css', 'a{color:red}', 'a{color:black}')]) === 'patch', 'a style change is a fix');
check(level([ch('app/form.tsx', '<Input/>', '<Input/><Input name="x"/>')]) === 'minor', 'a new field is an addition');
check(level([ch('app/reports/page.tsx', null, '<h1>Reports</h1>')]) === 'minor', 'a new screen is an addition');
check(level([ch('app/form.tsx', '<input/><input/>', '<input/>')]) === 'major', 'taking a field away is breaking');
check(level([ch('app/old/page.tsx', '<h1>Old</h1>', null)]) === 'major', 'removing a screen is breaking');
check(level([ch('app/people/page.tsx', '<h1>A</h1>', '<h1>A</h1>', 'R', 'app/users/page.tsx')]) === 'major', 'moving a screen is breaking');
check(level([ch('app/page.tsx', '<main><Button>Go</Button></main>', '<main><Actions/></main>'), ch('app/actions.tsx', null, '<Button>Go</Button>')]) === 'patch', 'moving a button to another file is not "removed and added"');
check(level([ch('app/proto/lab/page.tsx', null, '<input/>'), ch('context.md', 'a', 'b'), ch('test/x.test.ts', 'a', 'b')]) === 'none', 'labs, notes and tests need no new version');
check(suggest('0.4.2', 'major') === 'minor' && suggest('1.4.2', 'major') === 'major', 'before 1.0 a breaking change raises the middle number');
check(bump('1.4.2', 'patch') === '1.4.3' && bump('1.4.2', 'minor') === '1.5.0' && bump('1.4.2', 'major') === '2.0.0', 'numbers move as semantic versioning says');

console.log('\n== from the screen');
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-ship-')));
const home = path.join(root, 'home'), ws = path.join(root, 'ws'), origin = path.join(root, 'origin.git'), bin = path.join(root, 'bin'), pairFile = path.join(root, 'pair'), PORT = 47890;
fs.mkdirSync(home); fs.mkdirSync(bin);
fs.symlinkSync(path.join(here, 'fake-gh.cjs'), path.join(bin, 'gh')); fs.chmodSync(path.join(here, 'fake-gh.cjs'), 0o755);
// A stand-in for Claude: it records what it was sent and answers.
fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\necho x >> "${path.join(root, 'claude-calls')}"\ncat > "${path.join(root, 'sent-to-claude')}"\necho '{"result":"{\\"level\\":\\"minor\\",\\"title\\":\\"Let people give a phone number.\\",\\"why\\":\\"A phone number field was added.\\",\\"reasons\\":[\\"You can now give a phone number.\\"]}","total_cost_usd":0.01}'\n`, { mode: 0o755 });
const gitEnv = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_GLOBAL: '/dev/null' };
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', env: { ...process.env, ...gitEnv } }).trim();
const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(ws, f)), { recursive: true }); fs.writeFileSync(path.join(ws, f), t); };
execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
execFileSync('git', ['clone', '-q', origin, ws], { stdio: 'ignore' });
put('package.json', '{\n  "name": "shop",\n  "version": "1.2.0"\n}\n');
put('app/page.tsx', 'export default () => <main><h1>Shop</h1><input name="email"/></main>;\n');
put('context.md', '# Decisions\n');
put('.github/workflows/deploy.yml', 'name: Deploy to GitHub Pages\non:\n  push:\n    branches: [main]\njobs: {}\n');
git(ws, 'add', '-A'); git(ws, 'commit', '-qm', 'start'); git(ws, 'push', '-q', 'origin', 'HEAD:main'); git(ws, 'branch', '-q', '-u', 'origin/main');
fs.writeFileSync(path.join(home, 'config.json'), JSON.stringify({ workspaces: { [ws]: { state: 'on' } } }));
fs.writeFileSync(path.join(home, 'optin.list'), ws + '\n');
const env = { ...process.env, ...gitEnv, PATH: `${bin}:${process.env.PATH}`, FAKE_GH: root, BACKSTAGE_HOME: home, BACKSTAGE_PORT: String(PORT), BACKSTAGE_PAIR_FILE: pairFile, CLAUDE_PROJECT_DIR: ws, BACKSTAGE_CLAUDE: path.join(bin, 'claude') };
delete env.CONDUCTOR_PORT;
const daemon = spawn(process.execPath, [path.join(plugin, 'lib/daemon.mjs')], { cwd: root, env, stdio: 'ignore' });
const url = p => `http://127.0.0.1:${PORT}${p}`;
const hook = (mode, payload) => new Promise(res => {
  const c = spawn('sh', [path.join(plugin, 'scripts/hook.sh'), mode], { env, cwd: ws }); c.stdout.resume(); c.on('close', res);
  c.stdin.end(JSON.stringify({ cwd: ws, session_id: 'ship-chat', ...payload }));
});
let browser;
try {
  for (let i = 0; i < 60; i++) { try { await fetch(url('/health')); break; } catch { await sleep(100); } }
  await hook('session', { hook_event_name: 'SessionStart' });
  await hook('prompt', { prompt: '/aloi-backstage:backstage pair' });
  await hook('prompt', { prompt: 'Add a phone number field' });
  // the change: one new field, a decision, and two files that must never be committed
  put('app/page.tsx', 'export default () => <main><h1>Shop</h1><input name="email"/><input name="phone"/></main>;\n');
  put('context.md', '# Decisions\n- Phone is optional\n');
  put('.env.local', 'API_KEY=abc\n');
  await hook('tool', { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_use_id: 'b1', tool_input: { command: 'true' } });

  const bare = await fetch(url('/api/ship?s=ship-chat'));
  check(bare.status === 403, 'nothing about shipping without a paired browser', String(bare.status));
  check((await fetch(url('/ship/pr'), { method: 'POST', headers: { 'x-backstage': '1' }, body: '{"sid":"ship-chat","title":"x"}' })).status === 403, 'and no program can ship without one');

  await fetch(url('/pair'), { method: 'POST', headers: { 'x-backstage': '1' }, body: JSON.stringify({ sid: 'ship-chat' }) });
  const { chromium } = createRequire(path.join(plugin, 'node_modules/x.js'))('playwright-core');
  browser = await chromium.launch();
  const v = await browser.newPage({ viewport: { width: 1280, height: 860 } }), errors = [];
  v.on('pageerror', e => errors.push(e.message));
  // Ship opens "Guided" for someone new. The checks of the facts and settings are made in "Compact"; Guided has its own below.
  await v.addInitScript(() => { if (!localStorage.getItem('backstage-ship-view')) localStorage.setItem('backstage-ship-view', 'compact'); });
  await v.goto(fs.readFileSync(pairFile, 'utf8')); await sleep(1500);
  const options = await v.textContent('body');
  check(!options.includes('/aloi-backstage'), "Backstage's own commands are not listed as requests");
  await v.click('#shipBtn'); await v.waitForSelector('#createBtn', { timeout: 20000 });
  check((await v.textContent('#createBtn')) === 'Create pull request' && (await v.isDisabled('#createBtn')), 'shipping waits while the agent is working');
  await hook('stop', { hook_event_name: 'Stop' });
  await v.waitForSelector('#createBtn:not([disabled])', { timeout: 20000 });
  await v.waitForSelector('#lead', { timeout: 20000 });
  check((await v.textContent('#shipTitleText')) === 'Let people give a phone number' && (await v.textContent('#lead')).includes('You can now give a phone number'), 'opening Ship has Claude sum up the changes, without being asked', await v.textContent('#shipTitleText'));
  check((await v.innerText('#facts')).startsWith('Version 1.3.0 · a pull request into main · 2 files') && !(await v.$('#shipLines')) && !(await v.$('#reasons')) && !(await v.$('#shipVersion')) && (await v.textContent('#shipHow')) === 'Nothing is merged until you say so.' && (await v.locator('#ship').evaluate(el => el.scrollHeight <= el.clientHeight + 1)), 'the popup opens small: what it is, one line about it, one line of facts and the button, with nothing to scroll', await v.innerText('#ship'));
  await v.click('#detailsBtn');
  check((await v.innerText('#versionLine')).includes('Version 1.3.0') && (await v.innerText('#versionLine')).includes('new feature') && (await v.innerText('#versionLine')).includes('A phone number field was added.'), 'Details says what will happen in plain sentences', await v.innerText('#shipLines'));
  await v.click('#versionBtn');
  const minor = v.locator('#ship [data-level="minor"]');
  check(await minor.getByRole('radio').getAttribute('aria-checked') === 'true' && /New feature\s*1\.3\.0\s*Suggested/.test(await minor.innerText()), 'it suggests 1.3.0 for a new field', await minor.innerText());
  check((await minor.innerText()).includes('A phone number field was added.') && (await v.innerText('#ship [data-level="patch"]')).includes('Nothing new'), 'the suggestion gives the change that decided it; the other choices say what they mean', await minor.innerText());
  check((await v.textContent('#versionWhy')).includes('1.2.0') && !/patch|minor|major|semver/i.test(await v.innerText('#ship')), 'in plain words, with the last release');
  await v.click('#shipMoreBtn');
  check((await v.textContent('#reasons')).includes('You can now give a phone number') && (await v.textContent('#readNote')).includes('Claude wrote this'), 'Show the full summary opens the whole list and says who wrote it', await v.textContent('#shipSummary'));
  check((await v.textContent('#alsoBtn')).includes('1 decision and 1 request'), 'what was decided and asked is one click away', await v.textContent('#alsoBtn'));
  await v.click('#editNotes');
  const body = await v.inputValue('#shipBody');
  check(body.includes('## What changes') && body.includes('You can now give a phone number') && body.includes('Phone is optional') && body.includes('Add a phone number field'), 'the description is written from the summary, what was decided and what was asked', body);
  await v.click('#editNotes');
  await v.click('#filesBtn');
  const files = await v.textContent('#shipFiles');
  check(files.includes('.env.local') && files.includes('looks like a secret'), 'a secrets file is shown as left out', files);
  if (shots) await v.screenshot({ path: path.join(shots, 'ship-1.png') });
  const sent = fs.readFileSync(path.join(root, 'sent-to-claude'), 'utf8');
  check(sent.includes('name="phone"') && !sent.includes('API_KEY') && !sent.includes('Phone is optional'), 'only the product code is sent: no secrets, no notes', sent.slice(0, 200));
  await v.keyboard.press('Escape'); await sleep(300);
  check(!(await v.$('#shipFiles')) && !!(await v.$('#ship')), 'Escape closes the list of files first, and leaves Ship open');
  await v.keyboard.press('Escape');
  await v.waitForSelector('#ship', { state: 'detached', timeout: 20000 });
  await v.waitForSelector('#shipState', { timeout: 20000 });
  check((await v.textContent('#shipBtn')) === 'Ship2 files' && !(await v.$('#shipNews')), 'closed, the Ship button says what is waiting to be shipped', await v.textContent('#shipBtn'));
  check((await v.textContent('#branch')) === 'main' && (await (await fetch(url('/api/feed?s=ship-chat&pin=1'))).json()).branch === 'main', 'the screen says which workspace this is: the folder and the branch it is on', await v.textContent('#proj'));
  check((await v.textContent('#syncChip')) === 'Not connected' && (await v.getAttribute('#syncChip', 'title')).includes('not connected'), 'the chip by the project name says Backstage is not connected to an app here', await v.getAttribute('#syncChip', 'title'));
  await v.click('#shipBtn');
  await v.waitForSelector('#lead', { timeout: 20000 });
  check(fs.readFileSync(path.join(root, 'claude-calls'), 'utf8').trim().split('\n').length === 1, 'reopening does not pay for the same reading twice');
  await v.getByRole('button', { name: 'Guided' }).click();
  const journey = await v.innerText('#shipJourney');
  check(/Made on your computer[\s\S]*Send for review[\s\S]*Add to the project/.test(journey) && journey.includes('pull request') && journey.includes('Nothing live changes'), 'Guided says where the work is, what the button does and what comes after', journey);
  check((await v.textContent('#createBtn')) === 'Send for review' && !(await v.$('#facts')) && !(await v.$('#shipLines')), 'in plain words, with the settings out of the way', await v.textContent('#createBtn'));
  await v.getByRole('button', { name: 'Compact' }).click();
  check(await v.isVisible('#facts') && !(await v.$('#shipJourney')), 'and Compact is the facts alone');
  await v.click('#shipMoreBtn'); await v.click('#editNotes'); await v.fill('#shipTitle', 'Add a phone number');
  await v.click('#createBtn'); await v.waitForSelector('#mergeBtn', { timeout: 30000 });

  await v.waitForFunction(() => document.querySelector('#shipState')?.textContent === '#1 open', null, { timeout: 20000 }).catch(() => {});
  check((await v.textContent('#shipBtn')) === 'Ship#1 open', 'and then that the pull request is open', await v.textContent('#shipBtn'));
  const branch = git(ws, 'branch', '--show-current');
  const committed = git(ws, 'show', '--name-only', '--format=', 'HEAD').split('\n').sort().join(' ');
  check(branch.startsWith('change/add-a-phone-number'), 'it never commits to main: it made a branch', branch);
  check(committed === 'CHANGELOG.md app/page.tsx context.md package.json', 'one click committed the changes and the version', committed);
  check(git(ws, 'show', 'HEAD:package.json').includes('"version": "1.3.0"') && git(ws, 'show', 'HEAD:CHANGELOG.md').includes('## 1.3.0'), 'package.json and CHANGELOG.md carry 1.3.0');
  check(git(origin, 'rev-parse', branch) === git(ws, 'rev-parse', 'HEAD'), 'and pushed it');
  const state = () => JSON.parse(fs.readFileSync(path.join(root, 'state.json'), 'utf8'));
  check(state().prs[0].title === 'Add a phone number' && state().prs[0].body.includes('backstage-version: 1.3.0'), 'the pull request is open with your title');

  fs.writeFileSync(path.join(root, 'state.json'), JSON.stringify({ ...state(), checks: [{ status: 'IN_PROGRESS' }] }));
  await sleep(7000);
  check(await v.isDisabled('#mergeBtn') && (await v.textContent('#shipPr')).includes('still running'), 'merge waits for checks on GitHub');
  fs.writeFileSync(path.join(root, 'state.json'), JSON.stringify({ ...state(), checks: [] }));
  await v.waitForSelector('#mergeBtn:not([disabled])', { timeout: 20000 });
  await v.click('#mergeBtn');
  check((await v.textContent('#publishes')).includes('Deploy to GitHub Pages') && (await v.textContent('#confirmMerge')) === 'Merge and publish' && state().prs[0].state === 'OPEN', 'one confirm first, saying it publishes');
  check((await v.textContent('#mergeNotes')).includes('Phone is optional'), 'and showing the release notes it is about to publish', await v.textContent('#mergeNotes'));
  if (shots) await v.screenshot({ path: path.join(shots, 'ship-2.png') });
  await v.click('#confirmMerge'); await v.waitForSelector('#shipDone', { timeout: 30000 });
  const shipped = await v.innerText('#ship');
  check(shipped.startsWith('Shipped') && shipped.includes('Your work is on main, released as v1.3.0.') && shipped.includes('View release v1.3.0') && !/See it/.test(shipped), 'after merging, the popup says where your work went and each link says where it goes', shipped.slice(0, 200));
  const release = state().releases[0];
  check(state().prs[0].state === 'MERGED' && release?.tag === 'v1.3.0' && release.target === state().prs[0].sha && release.notes.includes('Phone is optional') && !release.notes.includes('backstage-version'), 'merged, and v1.3.0 released on that commit with the notes', JSON.stringify(release));
  await sleep(1000);

  git(ws, 'switch', '-q', 'main'); git(ws, 'pull', '-q', '--tags', 'origin', 'main');
  put('app/page.tsx', 'export default () => <main><h1>Shop</h1><input name="email"/></main>;\n');
  const status = async () => (await fetch(url('/api/ship?s=ship-chat&fetch=1'), { headers: { 'x-backstage-key': await v.evaluate(() => localStorage.getItem('backstage-key')) } })).json();
  const next = await status();
  check(next.version.current === '1.3.0' && next.version.from === 'the last release tag' && next.version.suggested === 'major' && next.version.next.major === '2.0.0', 'the next change counts from that release', JSON.stringify(next.version));
  const post = async (body) => (await fetch(url('/ship/pr'), { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': await v.evaluate(() => localStorage.getItem('backstage-key')) }, body: JSON.stringify({ sid: 'ship-chat', ...body }) })).json();
  put('package.json', fs.readFileSync(path.join(ws, 'package.json'), 'utf8').replace('"shop"', '"shop-experiment"'));
  const left = await post({ title: 'Drop the phone field', version: '2.0.0', exclude: ['package.json', '.env.local'] });
  const held = git(ws, 'show', '--name-only', '--format=', 'HEAD').split('\n').sort().join(' ');
  check(left.ok && held === 'CHANGELOG.md app/page.tsx' && git(ws, 'show', 'HEAD:package.json').includes('"shop"'), 'a file you leave out stays out, even when it holds the version', held);
  git(ws, 'switch', '-q', 'main'); git(ws, 'checkout', '-q', '--', 'package.json');
  put('app/page.tsx', 'export default () => <main><h1>Shop</h1></main>;\n');
  put('app/key.ts', 'export const k = "ghp_' + 'a'.repeat(36) + '";\n');
  const key = await v.evaluate(() => localStorage.getItem('backstage-key'));
  const refused = await (await fetch(url('/ship/pr'), { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': key }, body: JSON.stringify({ sid: 'ship-chat', title: 'oops' }) })).json();
  check(/password or key/.test(refused.error || '') && git(ws, 'log', '--oneline', '-1').includes('Merge #1'), 'a key inside a file stops the whole commit', refused.error);
  // A pull request merged on GitHub rather than from here: Ship has to notice by itself.
  fs.rmSync(path.join(ws, 'app/key.ts')); git(ws, 'checkout', '-q', '--', 'app/page.tsx');
  await v.keyboard.press('Escape'); await sleep(1500);
  const lookNow = async () => { await sleep(5200); await v.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); };
  check(!(await v.$('#shipNews')), 'a merge you made from Ship is not announced back to you');
  const quiet = async () => (await fetch(url('/api/ship?s=ship-chat'), { headers: { 'x-backstage-key': key } })).json();
  const onGitHub = change => { const s = state(); change(s); fs.writeFileSync(path.join(root, 'state.json'), JSON.stringify(s)); };
  put('app/page.tsx', 'export default () => <main><h1>Shop</h1><input name="email"/><input name="phone"/><input name="city"/></main>;\n');
  const city = await post({ title: 'Ask for a city', version: '1.4.0', exclude: ['.env.local'] });
  const third = state().prs.length;
  execFileSync(process.execPath, [path.join(here, 'fake-gh.cjs'), 'pr', 'merge', String(third), '--merge'], { env: { ...process.env, ...gitEnv, FAKE_GH: root } });
  onGitHub(s => { s.runs = [{ workflowName: 'Deploy to GitHub Pages', status: 'completed', conclusion: 'failure', url: 'https://example.test/runs/1', sha: s.prs[third - 1].sha }]; });
  const after = await quiet();
  check(city.ok && after.pr === null && after.ahead === 0 && after.merged?.number === third, 'a pull request merged on GitHub is seen as merged, with nothing left to ship', JSON.stringify({ ahead: after.ahead, merged: after.merged }));
  check(after.version.current === '1.4.0' && after.version.from === 'package.json' && after.version.next.minor === '1.5.0', 'and the next version counts from what was merged', JSON.stringify(after.version));
  check(after.recent[0]?.number === third && after.recent[0].here && after.recent[0].by === 'tester' && after.recent[0].files === 3 && after.behind === 0, 'what main took in is listed, and the branch is not called behind for its own merge', JSON.stringify({ recent: after.recent[0], behind: after.behind }));
  await lookNow(); await v.waitForSelector('#shipNews', { timeout: 20000 });
  const news = await v.innerText('#shipNews');
  check(news.includes('Merged into main on GitHub') && news.includes(`#${third} Ask for a city`) && news.includes('“Deploy to GitHub Pages” failed. See why') && !news.includes('does not have'), 'without opening anything, the screen says what was merged on GitHub and that the deploy failed', news);
  if (shots) { await sleep(400); await v.screenshot({ path: path.join(shots, 'ship-news.png') }); }
  await v.click('#seeNews'); await v.waitForSelector('#shipMerged', { timeout: 20000 });
  const landed = await v.innerText('#shipMerged');
  const recent = await v.innerText('#recent');
  check(recent.includes(`#${third} Ask for a city`) && /Merged (just now|\d+ minutes? ago) by tester · 3 files/.test(recent) && recent.includes('#1 Add a phone number') && recent.includes('Phone is optional') === false && recent.includes('You can now give a phone number'), 'Ship lists what was recently merged, with what changed in plain words', recent);
  check(landed.includes(`Pull request #${third} is merged into main`) && landed.includes('“Deploy to GitHub Pages” failed.') && landed.includes('See why') && landed.includes('The version on main is 1.4.0') && !(await v.$('#createBtn')), 'the popup says it is merged, that the deploy failed, and the version main is at', landed);
  if (shots) await v.screenshot({ path: path.join(shots, 'ship-3.png') });
  await v.keyboard.press('Escape'); await lookNow(); await sleep(1500);
  check(!(await v.$('#shipNews')), 'and says it once');
  // With changes of your own on the go, "See what changed" still lists what was merged.
  onGitHub(s => { s.runs = [{ ...s.runs[0], url: 'https://example.test/runs/2' }]; });
  put('app/page.tsx', 'export default () => <main><h1>Shop</h1></main>;\n');
  await lookNow(); await v.waitForSelector('#shipNews', { timeout: 20000 });
  await v.click('#seeNews'); await v.waitForSelector('#createBtn', { timeout: 30000 });
  check(await v.isVisible('#recent'), 'with changes of your own, "See what changed" still lists the merges');
  await v.keyboard.press('Escape'); git(ws, 'checkout', '-q', '--', 'app/page.tsx'); onGitHub(s => { s.runs = []; });
  // A squashed merge leaves the branch's commits looking unmerged.
  put('app/page.tsx', 'export default () => <main><h1>Shop</h1><input name="email"/><input name="phone"/><input name="city"/><input name="postcode"/></main>;\n');
  // The screen may still be at its own job in Ship; only one runs at a time, so ask until this one is taken.
  let asked = {};
  for (let i = 0; i < 20 && !asked.ok; i++) { asked = await post({ title: 'Ask for a postcode', version: '1.5.0', exclude: ['.env.local'] }); if (!asked.ok) await sleep(1000); }
  check(asked.ok, 'the change that will be squashed is sent', JSON.stringify(asked));
  const squash = path.join(root, 'squash'), head = git(ws, 'rev-parse', 'HEAD');
  execFileSync('git', ['clone', '-q', origin, squash]);
  git(squash, 'merge', '-q', '--squash', head); git(squash, 'commit', '-qm', 'Ask for a postcode (squashed)'); git(squash, 'push', '-q', 'origin', 'HEAD:main');
  onGitHub(s => Object.assign(s.prs.at(-1), { state: 'MERGED', sha: git(squash, 'rev-parse', 'HEAD'), headSha: head, mergedAt: new Date(Date.now() + 1000).toISOString() }));
  const squashed = await quiet();
  check(squashed.ahead === 0 && squashed.merged?.number === third + 1 && squashed.version.current === '1.5.0', 'a squashed merge is seen as merged too', JSON.stringify({ ahead: squashed.ahead, merged: squashed.merged, version: squashed.version.current }));
  // After a squash, the branch picks up main and carries on from it.
  const watching = await (await fetch(url('/api/ship/watch?s=ship-chat'), { headers: { 'x-backstage-key': key } })).json();
  check(squashed.stale === true && watching.stale === true, 'main now holds this work as its own commit, and the branch has not picked that up', JSON.stringify({ stale: squashed.stale, watch: watching.stale }));
  await v.waitForFunction(() => document.querySelector('#shipState')?.textContent === 'main has moved', null, { timeout: 5000 }).catch(() => {});
  await v.click('#shipBtn'); await v.waitForSelector('#refreshBtn', { timeout: 30000 });
  check((await v.textContent('#catchUp')).includes('Your work is now in main') && (await v.textContent('#refreshBtn')) === 'Get the latest from main', 'Ship offers to get the latest from main', await v.textContent('#catchUp'));
  if (shots) await v.screenshot({ path: path.join(shots, 'ship-latest.png') });
  await v.click('#refreshBtn'); await v.waitForSelector('#refreshBtn', { state: 'detached', timeout: 30000 });
  const caught = await quiet();
  check(caught.stale === false && caught.ahead === 0 && caught.merged?.number === third + 1 && git(ws, 'rev-list', '--count', 'HEAD..origin/main') === '0' && !git(ws, 'status', '--porcelain', '--untracked-files=no'), 'one press brings main into the branch, with nothing left over', JSON.stringify({ stale: caught.stale, ahead: caught.ahead, merged: caught.merged }));
  await v.keyboard.press('Escape'); await sleep(500);
  put('app/page.tsx', 'export default () => <main><h1>Shop!</h1><input name="email"/><input name="phone"/><input name="city"/><input name="postcode"/></main>;\n');
  const fresh = await quiet();
  check(fresh.chosen === 1 && fresh.merged === null && fresh.version.suggested === 'patch' && fresh.version.next.patch === '1.5.1', 'and a change made after it is judged on its own, not with what already merged', JSON.stringify({ chosen: fresh.chosen, version: fresh.version }));
  check(squashed.behind === 0 && fresh.overlap[0]?.number === 2 && fresh.overlap[0].files === 1, 'an open pull request that changes the same file is pointed out before you send yours', JSON.stringify({ behind: squashed.behind, overlap: fresh.overlap }));
  // The same work on a branch GitHub has never heard of: nothing to send a second time.
  git(ws, 'checkout', '-q', '--', 'app/page.tsx'); git(ws, 'switch', '-q', '-c', 'elsewhere');
  const twice = await quiet();
  check(twice.ahead === 0 && twice.already?.all && twice.chosen === 0 && twice.merged === null, 'saved work that is already in main is not offered again', JSON.stringify({ ahead: twice.ahead, already: twice.already }));
  put('app/help.tsx', 'export default () => <p>Help</p>;\n'); git(ws, 'add', 'app/help.tsx'); git(ws, 'commit', '-qm', 'Add help');
  git(squash, 'pull', '-q', 'origin', 'main'); git(squash, 'fetch', '-q', ws, 'elsewhere'); git(squash, 'cherry-pick', 'FETCH_HEAD'); git(squash, 'push', '-q', 'origin', 'HEAD:main');
  put('app/about.tsx', 'export default () => <p>About</p>;\n'); git(ws, 'add', 'app/about.tsx'); git(ws, 'commit', '-qm', 'Add about');
  const partly = await status();
  check(partly.ahead === 1 && partly.behind === 0, 'and when only some of it is, only what is new counts', JSON.stringify({ ahead: partly.ahead, already: partly.already, behind: partly.behind }));

  // Main and the branch both add the same file, differently: that needs a person, so nothing is changed.
  git(squash, 'pull', '-q', 'origin', 'main'); fs.writeFileSync(path.join(squash, 'app/about.tsx'), 'export default () => <p>About us</p>;\n'); git(squash, 'add', '-A'); git(squash, 'commit', '-qm', 'About, written on main'); git(squash, 'push', '-q', 'origin', 'HEAD:main');
  const mineBefore = git(ws, 'rev-parse', 'HEAD');
  const clash = await (await fetch(url('/ship/refresh'), { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': key }, body: JSON.stringify({ sid: 'ship-chat' }) })).json();
  check(/could not be put together automatically/.test(clash.error || '') && git(ws, 'rev-parse', 'HEAD') === mineBefore && !git(ws, 'status', '--porcelain', '--untracked-files=no') && fs.readFileSync(path.join(ws, 'app/about.tsx'), 'utf8').includes('<p>About</p>'), 'when main and the branch clash, getting the latest backs out and leaves everything as it was', clash.error || JSON.stringify(clash));

  // A second repository, the one that publishes the site. It keeps a history of its own: work is carried
  // over to its "wips" branch and merged from there.
  console.log('\n== a team repository that publishes');
  const team = path.join(root, 'team-shop.git'), seed = path.join(root, 'seed');
  git(ws, 'fetch', '-q', 'origin', 'main'); git(ws, 'switch', '-q', '-c', 'teamwork', 'origin/main');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', team]);
  execFileSync('git', ['clone', '-q', origin, seed]);
  git(seed, 'checkout', '-q', '--orphan', 'own'); git(seed, 'commit', '-qm', 'Brought over from the working copy');
  git(seed, 'push', '-q', team, 'HEAD:main', 'HEAD:wips');
  const seeded = git(team, 'rev-parse', 'main');
  fs.writeFileSync(path.join(root, 'repos.json'), JSON.stringify({ 'team/shop': { private: false, site: 'https://team.example/shop/' } }));
  fs.writeFileSync(path.join(root, 'state-team-shop.json'), JSON.stringify({ prs: [{ number: 1, url: 'https://example.test/team/pull/1', head: 'wips', base: 'main', title: 'Brought over', body: '', state: 'MERGED', sha: seeded, headSha: seeded, mergedAt: new Date(Date.now() - 86400000).toISOString(), files: [] }], releases: [], checks: [] }));
  git(ws, 'config', `url.${team}.insteadOf`, 'https://github.com/team/shop.git'); git(ws, 'remote', 'add', 'team', 'https://github.com/team/shop.git');
  const teamState = () => JSON.parse(fs.readFileSync(path.join(root, 'state-team-shop.json'), 'utf8'));
  const aim = body => fetch(url('/ship/target'), { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': key }, body: JSON.stringify({ sid: 'ship-chat', ...body }) }).then(async r => ({ status: r.status, ...(await r.json()) }));
  const where = await status();
  check(where.targets.length === 2 && where.target.remote === 'team' && where.target.repo === 'team/shop' && where.targets.find(t => t.remote === 'team').site === 'https://team.example/shop/', 'with two repositories, Ship aims at the one that publishes the site', JSON.stringify(where.target));
  check(where.target.branch === 'wips' && where.branches.includes('wips') && !where.branches.includes('main'), 'and at the branch its pull requests usually come from', JSON.stringify([where.target.branch, where.branches]));
  check(where.ahead === 0 && where.chosen === 0 && where.merged?.number === 1 && where.behind === 0, 'its history is its own, but it holds the same work, so there is nothing to ship', JSON.stringify({ ahead: where.ahead, merged: where.merged, behind: where.behind }));
  put('app/page.tsx', 'export default () => <main><h1>Shop</h1><input name="email"/><input name="phone"/><input name="city"/><input name="postcode"/><input name="country"/></main>;\n');
  await v.click('#shipBtn'); await v.waitForSelector('#facts', { timeout: 30000 }); await v.waitForSelector('#createBtn:not([disabled])', { timeout: 30000 });
  if (shots) await v.screenshot({ path: path.join(shots, 'ship-small.png'), fullPage: true });
  // Compact keeps Details as you left it, so it is pressed only if shut.
  await v.waitForSelector('#detailsBtn'); if ((await v.getAttribute('#detailsBtn', 'aria-expanded')) !== 'true') await v.click('#detailsBtn');
  check((await v.innerText('#whereLine')).includes('A pull request into main on team/shop') && (await v.innerText('#whereLine')).includes('From the branch wips.') && (await v.textContent('#createBtn')) === 'Create pull request', 'the popup says where it goes in one sentence', await v.innerText('#whereLine'));
  if (shots) await v.screenshot({ path: path.join(shots, 'ship-simple.png'), fullPage: true });
  await v.click('#whereBtn');
  if (shots) { await sleep(300); await v.screenshot({ path: path.join(shots, 'ship-change.png'), fullPage: true }); }
  check((await v.textContent('#shipRepo')).includes('team/shop · publishes the site') && (await v.textContent('#shipBranch')).includes('wips'), 'and Change opens the repository and branch to choose from', await v.textContent('#shipWhere'));
  if (shots) await v.screenshot({ path: path.join(shots, 'ship-where.png'), fullPage: true });
  await v.locator('#ship [data-stop="branch"]').getByRole('radio').click();
  await v.waitForFunction(() => document.querySelector('#createBtn')?.textContent === 'Save to wips', null, { timeout: 20000 }).catch(() => {});
  check((await v.textContent('#createBtn')) === 'Save to wips' && !(await v.$('#versionLine')) && (await v.innerText('#whereLine')).includes('no pull request') && (await v.textContent('#shipHow')) === 'Nothing is published.', 'you can stop at the branch: no pull request, no version', await v.innerText('#whereLine'));
  await v.locator('#ship [data-stop="pr"]').getByRole('radio').click();
  await v.waitForFunction(() => document.querySelector('#createBtn')?.textContent === 'Create pull request', null, { timeout: 20000 }).catch(() => {});
  await v.keyboard.press('Escape'); await sleep(500);
  const before = state().prs.length;
  const country = await post({ title: 'Ask for a country', body: '## What changes\n\n- You can now give a country.', version: '1.6.0', exclude: ['.env.local'] });
  const carried = git(team, 'log', '--format=%s', 'wips').split('\n');
  check(country.ok && carried.join('|') === 'Ask for a country|Brought over from the working copy' && git(team, 'rev-parse', 'wips^{tree}') === git(ws, 'rev-parse', 'HEAD^{tree}'), 'the new work is carried onto that branch as one commit, on top of what was there', carried.join('|'));
  check(teamState().prs[1]?.state === 'OPEN' && teamState().prs[1].head === 'wips' && state().prs.length === before && !git(ws, 'ls-remote', '--heads', 'origin', 'teamwork'), 'the pull request is opened on the team repository, and nothing goes to the other one', JSON.stringify(teamState().prs[1]));
  const opened = await status();
  check(opened.pr?.number === 2 && opened.saved === true && opened.ahead === 1, 'Ship then shows that pull request', JSON.stringify({ pr: opened.pr, saved: opened.saved, ahead: opened.ahead }));
  const merged2 = await (await fetch(url('/ship/merge'), { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': key }, body: JSON.stringify({ sid: 'ship-chat', number: 2 }) })).json();
  const done = await status();
  check(merged2.ok && teamState().releases[0]?.tag === 'v1.6.0' && done.merged?.number === 2 && done.ahead === 0 && done.version.current === '1.6.0' && state().releases.every(r => r.tag !== 'v1.6.0'), 'merging merges and releases there, and Ship sees it is done', JSON.stringify({ merged2, merged: done.merged, ahead: done.ahead, version: done.version.current }));
  git(ws, 'switch', '-q', '-c', 'older', 'HEAD~1');
  const older = await status();
  check(older.ahead === 0 && older.behind === 1 && older.chosen === 0 && older.stale === true, 'a branch that is behind is told main has moved on, not that everything in it is new', JSON.stringify({ ahead: older.ahead, behind: older.behind, stale: older.stale }));
  const upTo = await (await fetch(url('/ship/refresh'), { method: 'POST', headers: { 'x-backstage': '1', 'x-backstage-key': key }, body: JSON.stringify({ sid: 'ship-chat' }) })).json();
  const level = await status();
  check(upTo.ok && upTo.changed && level.behind === 0 && level.stale === false && level.ahead === 0 && git(ws, 'rev-parse', 'HEAD') === git(ws, 'rev-parse', 'teamwork'), 'and can get the latest even though that repository keeps its own history', JSON.stringify({ upTo, behind: level.behind, stale: level.stale }));
  git(ws, 'switch', '-q', 'teamwork'); git(ws, 'branch', '-q', '-D', 'older');
  // Somebody changes the team branch without this work knowing.
  git(seed, 'fetch', '-q', team, 'wips'); git(seed, 'checkout', '-q', 'FETCH_HEAD'); fs.writeFileSync(path.join(seed, 'NOTES.md'), 'from a colleague\n'); git(seed, 'add', '-A'); git(seed, 'commit', '-qm', 'A colleague adds notes'); git(seed, 'push', '-q', team, 'HEAD:wips');
  put('app/page.tsx', 'export default () => <main><h1>Shop!</h1><input name="email"/><input name="phone"/><input name="city"/><input name="postcode"/><input name="country"/></main>;\n');
  const unseen = await post({ title: 'Shout', version: '1.6.1', exclude: ['.env.local'] });
  check(/changes this work was not built on/.test(unseen.error || '') && git(team, 'log', '-1', '--format=%s', 'wips') === 'A colleague adds notes', 'work a colleague put on that branch is never overwritten', unseen.error);
  // Choosing somewhere else, and stopping at the branch.
  check((await aim({ remote: 'team', branch: 'main' })).status === 409 && (await aim({ remote: 'nowhere' })).status === 409, 'Ship will not aim straight at main, or at a repository the project does not have');
  check((await aim({ remote: 'origin', stop: 'branch' })).ok === true, 'you can choose another repository, and to stop at the branch');
  const mine = await status();
  check(mine.target.remote === 'origin' && mine.target.branch === 'teamwork' && mine.target.stop === 'branch' && mine.ahead >= 1 && !mine.saved, 'there, this branch goes up under its own name', JSON.stringify(mine.target));
  const only = await post({ title: 'Save my work', exclude: ['.env.local'] });
  const kept = await status();
  // A new branch in the same folder is a new workspace: what was chosen for the last one does not follow.
  git(ws, 'switch', '-q', '-c', 'another');
  const anew = await status();
  git(ws, 'switch', '-q', 'teamwork');
  const again = await status();
  check(anew.branch === 'another' && anew.target.remote === 'team' && anew.target.stop === 'pr' && again.target.remote === 'origin' && again.target.stop === 'branch', 'Ship\'s choices belong to the branch they were made on', JSON.stringify([anew.target, again.target]));
  check(only.ok && only.pr === null && state().prs.length === before && git(origin, 'rev-parse', 'teamwork') === git(ws, 'rev-parse', 'HEAD') && kept.saved === true && kept.pr === null, 'saving to a branch pushes it and opens no pull request', JSON.stringify({ only, saved: kept.saved }));
  // A Claude that stops before reading what it was sent used to take Backstage down with it.
  const broken = path.join(root, 'broken-claude');
  fs.writeFileSync(broken, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const { askJson } = await import(path.join(plugin, 'lib/ship.mjs'));
  process.env.BACKSTAGE_CLAUDE = broken;
  const why = await askJson('THE WHOLE PROMPT', 'changed lines\n'.repeat(200000)).then(() => '', e => e.message);
  delete process.env.BACKSTAGE_CLAUDE;
  check(!!why && !why.includes('THE WHOLE PROMPT'), 'when Claude cannot run, Backstage says so plainly and keeps going', why);
  const gone = fs.readFileSync(path.join(home, 'outbound.jsonl'), 'utf8'), lines = gone.split('\n').filter(Boolean).map(l => JSON.parse(l));
  check(['ship pr', 'ship merge', 'ship refresh'].every(k => lines.some(l => l.kind === k && l.destination === 'github' && l.outcome === 'done')), 'each thing Ship sends to GitHub is listed as having left', [...new Set(lines.map(l => l.kind + ' ' + l.outcome))].join(', '));
  check(!/Shout|Save my work/.test(gone), 'without the title or the words');
  // A merge that releases nothing says "Merged", not "Released"; with no notes written, it says so.
  git(ws, 'switch', '-q', '-c', 'tidy');
  await aim({ remote: 'origin', stop: 'pr' });
  put('app/tidy.tsx', 'export default () => <p>Tidy</p>;\n');
  const small = await post({ title: 'Tidy a page', body: '', exclude: ['.env.local'] });
  // A release step, set in Backstage's own config: the one press that adds the work runs it too.
  const config = path.join(home, 'config.json'), setStep = step => { const c = JSON.parse(fs.readFileSync(config, 'utf8')); c.workspaces[ws].release = step; fs.writeFileSync(config, JSON.stringify(c)); };
  const released = path.join(root, 'released');
  setStep('printf "%s %s" "$BACKSTAGE_PR" "$BACKSTAGE_MAIN" > "$FAKE_GH/released"');
  await v.keyboard.press('Escape'); await sleep(500); await v.click('#shipBtn');
  await v.waitForSelector('#mergeBtn:not([disabled])', { timeout: 30000 }); await v.click('#mergeBtn');
  check(small.ok && (await v.textContent('#mergeNotes')) === 'No release notes', 'a merge with no notes says so before you confirm', JSON.stringify(small));
  await v.waitForSelector('#releaseStep', { timeout: 15000 });
  if (shots) { await sleep(600); await v.locator('#ship').screenshot({ path: path.join(shots, 'ship-release.png') }); }
  check((await v.textContent('#releaseStep')).includes('$FAKE_GH/released') && (await v.textContent('#confirmMerge')).endsWith('and release') && !fs.existsSync(released), 'with a release step, the confirm shows what will run and the button says release', await v.textContent('#confirmMerge'));
  await v.click('#confirmMerge'); await v.waitForSelector('#shipDone', { timeout: 30000 });
  check((await v.textContent('#shipBtn')) === 'Merged', 'and one that releases nothing reads "Merged"', await v.textContent('#shipBtn'));
  const ran = await v.waitForFunction(() => document.querySelector('#stepRun')?.textContent === 'Release step finished.', null, { timeout: 20000 }).then(() => true, () => false);
  check(ran && fs.readFileSync(released, 'utf8') === `${state().prs.at(-1).number} main`, 'the one press ran the step once the work was in, and says so');
  setStep('echo no good; exit 3');
  process.env.BACKSTAGE_HOME = home;
  const { startRelease, releaseState } = await import(path.join(plugin, 'lib/releasestep.mjs'));
  startRelease(ws, ws, {}); await sleep(1500);
  check(releaseState(ws).state === 'failed' && fs.readFileSync(releaseState(ws).log, 'utf8').includes('no good'), 'a step that fails is known to have failed, with its log kept');
  delete process.env.BACKSTAGE_HOME;
  await v.keyboard.press('Escape'); await sleep(500); await v.click('#shipBtn');
  check(await v.waitForSelector('#stepRun', { timeout: 20000 }).then(async el => (await el.textContent()).includes('release step failed'), () => false), 'and Ship says so the next time it is opened');
  setStep(undefined);
  // What git itself said is kept apart from the sentence for you.
  git(ws, 'switch', '-q', '-c', 'nowhere-to-go'); put('app/lost.tsx', 'export default () => <p>Lost</p>;\n');
  await aim({ remote: 'origin', stop: 'pr' });
  git(ws, 'remote', 'set-url', '--push', 'origin', path.join(root, 'no-such.git'));
  const stuck = await post({ title: 'Lost', exclude: ['.env.local'] });
  check(/Ask the agent/.test(stuck.error || '') && !/fatal|no-such/.test(stuck.error) && /git push/.test(stuck.detail || ''), 'a git failure says what to do, with git\'s own words apart', JSON.stringify(stuck));
  // Every sentence Ship refuses with says what to do next.
  const refusals = fs.readFileSync(path.join(plugin, 'lib/ship.mjs'), 'utf8').split('\n').filter(l => /new Plain\(|const what = err|^\s+[?:] (signIn \? )?['`]/.test(l))
    .flatMap(l => (l.match(/'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g) || []).map(t => t.slice(1, -1))).filter(t => t.length > 25 && !t.startsWith('${name} ${args'));
  const dead = refusals.filter(s => !/\b(Install|Run|Add|Check|Ask|Finish|Give|Use|Take|Pick|Try|Reopen|Open|Choose|Ship or undo|run gh)\b/.test(s));
  check(refusals.length >= 15 && !dead.length, 'every refusal ends with a next step', dead.join(' | ') || String(refusals.length));
  check(errors.length === 0, 'no errors on the page', errors.join(' | '));
} catch (e) {
  check(false, 'run', e.stack);
} finally {
  await browser?.close(); daemon.kill();
  await sleep(300); fs.rmSync(root, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
