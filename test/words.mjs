// The activity log's wording: every line it writes says who did what in plain past-tense words.
//   node test/words.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bs-words-'));
let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };

let esbuild;
try { esbuild = createRequire(path.join(repo, 'screen', 'package.json'))('esbuild'); } catch { console.log('SKIP  esbuild is not installed in screen/ (run npm install there)'); process.exit(0); }
fs.writeFileSync(path.join(dir, 'entry.ts'), `export { activity } from ${JSON.stringify(path.join(repo, 'screen/src/activity'))};\nexport { split } from ${JSON.stringify(path.join(repo, 'screen/src/story'))};\nexport * from ${JSON.stringify(path.join(repo, 'screen/src/copy'))};\n`);
await esbuild.build({ entryPoints: [path.join(dir, 'entry.ts')], bundle: true, platform: 'node', format: 'esm', outfile: path.join(dir, 'bundle.mjs'), logLevel: 'error' });
const { activity, split, pastTense, isPlain, humane, fileLabel, usedFor, gist, VERB, MAX_LINE } = await import(path.join(dir, 'bundle.mjs'));

console.log('== commands are described in the past tense');
const cases = {
  'rename the label, check, test and log': 'renamed the label, checked, tested and logged',
  'Serve the last commit\'s copy on port 3457': 'Served the last commit\'s copy on port 3457',
  'wire the new checks and imports into the editor': 'wired the new checks and imports into the editor',
  'Pick a species, save and edit': 'Picked a species, saved and edited',
  'dry-run the BCM patch against this app': 'dry-ran the BCM patch against this app',
  'Rerun the tests and screenshot the page': 'Reran the tests and screenshotted the page',
  'typecheck and lint the app': 'type-checked and linted the app',
  'Stop the temporary servers and remove their copies': 'Stopped the temporary servers and removed their copies',
  'Playwright check of the pricing page': 'Playwright check of the pricing page',
};
for (const [from, to] of Object.entries(cases)) check(pastTense(from) === to, `"${from}"`, pastTense(from));

console.log('\n== only plain sentences are kept');
check(isPlain('renamed the label and ran checks'), 'a plain sentence is kept');
check(!isPlain('p.on("console", m => errs.push(m.text()))'), 'code is not');
check(!isPlain('ran cat /Users/me/app/pages/x/y/page.tsx | grep -n foo'), 'a command line is not');
check(!isPlain('x'.repeat(MAX_LINE + 1)), 'a very long line is not');
check(humane('Playwright {"url": "x"}', 'ran a command') === 'ran a command', 'what is not plain falls back to a safe sentence');
check(fileLabel('console.log') === null && fileLabel('errs.push') === null && fileLabel('json.load') === null && fileLabel('d.get') === null, 'code that looks like a file name is not shown');
check(fileLabel('project-tab.tsx') === 'project-tab.tsx' && fileLabel('2026-12-08-01-each-methodology.md') !== null, 'real file names are');
check(usedFor('mcp__conductor__ListSessions') === 'checked on another chat' && usedFor('mcp__claude_ai_Figma__get_design_context') === 'used Figma' && usedFor('ToolSearch') === 'looked up what else it could use', 'extra features are named by what they were for');

console.log('\n== a whole request, read line by line');
const ws = '/work/app';
let t = 1000, id = 0;
const row = (r) => ({ id: ++id, t: (t += 1000), ...r });
const bash = (detail, label = detail) => row({ type: 'tool', tool: 'Bash', detail, label, toolUseId: 'u' + id });
const rows = [
  row({ type: 'prompt', text: 'Rename the Add menu' }),
  row({ type: 'thought', text: 'I need to look at /pages/bcm-site and the list' }),
  bash('rename the label, check, test and log'),
  bash('Serve a fresh copy of the current files on port 3458'),
  bash('Playwright {"url": "x"}', 'node -e "p.on(1); errs.push(2); console.log(3)"'),
  bash('Frobnicate {"a": 1}', 'node frob.mjs'),
  bash('', 'cat scripts/meth.mjs p.on errs.push console.log json.load'),
  row({ type: 'tool', tool: 'Read', label: ws + '/.context/attachments/assets/1/shot.png' }),
  row({ type: 'tool', tool: 'Read', label: ws + '/tmp/out.png' }),
  row({ type: 'tool', tool: 'mcp__conductor__ListSessions', label: '' }),
  row({ type: 'tool', tool: 'ToolSearch', label: '' }),
  row({ type: 'change', source: 'You', files: [{ rel: ws + '/.context/notes.txt', diff: '' }] }),
  row({ type: 'change', source: 'You', files: [{ rel: ws + '/app/menu.tsx', diff: '+<b>Add</b>' }], screens: ['/pages/dashboard'] }),
  row({ type: 'change', source: 'Claude', files: [{ rel: ws + '/lib/shared.ts', diff: '+export const a = 1' }] }),
  row({ type: 'said', text: 'Done: 1' }),
];
const D = { sid: 's', ws, rows, helpers: [], idle: true, rev: 1, now: t, loaded: [{ t: 1000, file: ws + '/contracts.md' }, { t: 1000, file: ws + '/CLAUDE.md' }], trails: { patterns: [], file: '', byRequest: {} } };
const q = split(rows)[0];
const events = activity(D, q, Infinity);
const writtenByUs = events.filter(e => e.actor !== 'You' || e.verb !== VERB.asked);
const free = new Set([VERB.thought, VERB.said, VERB.planned, VERB.decided, VERB.asked, VERB.commented, VERB.didNotCheck, VERB.corrected]);
const lines = writtenByUs.filter(e => !free.has(e.verb));
console.log(lines.map(e => `   ${e.actor} ${e.verb}${e.chips.length ? '  [' + e.chips.map(c => c.label).join(' | ') + ']' : ''}`).join('\n'));
check(lines.every(e => isPlain(e.verb) || Object.values(VERB).includes(e.verb) || /^(gave a note on|used |checked |asked |looked |published |sent |set |kept |started |finished |updated |edited |ran )/.test(e.verb)), 'every sentence reads as plain words', lines.filter(e => !isPlain(e.verb)).map(e => e.verb).join(' | '));
check(lines.every(e => e.chips.every(c => !/[(){}\[\]=$<>]|\w\.\w+\(/.test(c.label) && !/^(p|errs|console|json|d|r)\.\w+$/.test(c.label))), 'no chip shows a piece of code');
check(lines.some(e => e.verb === 'renamed the label, checked, tested and logged'), 'the command description reads in the past tense');
check(lines.some(e => e.verb === VERB.ranCommand), 'a command that does not read well becomes "ran a command"');
check(lines.some(e => e.verb === VERB.ranCheck && e.chips[0]?.label === 'in the browser'), 'and a browser check becomes "ran a check"');
check(lines.some(e => e.verb === VERB.pictureYours) && lines.some(e => e.verb === VERB.pictureOwn), 'a picture you sent is told apart from one Claude took');
check(lines.some(e => e.verb === 'checked on another chat') && lines.some(e => e.verb === 'looked up what else it could use'), 'extra features are named by what they were for');
check(!events.some(e => /notes\.txt/.test(e.chips.map(c => c.label).join())), 'a change to a scratch file is not shown');
const outside = events.filter(e => e.verb === VERB.changedOutside);
check(outside.length === 1 && outside[0].actor === 'You or another chat' && outside[0].chips[0].label === 'dashboard', 'changes made elsewhere are not all called yours', JSON.stringify(outside.map(e => [e.actor, e.chips])));
check(events.some(e => e.verb === VERB.changed && e.chips[0]?.label === 'shared.ts'), 'code on no screen is named by its file', JSON.stringify(events.filter(e => e.verb === VERB.changed)));
const started = events.find(e => e.verb === VERB.started);
check(started && started.chips.some(c => c.label === '1 contract') && started.chips.some(c => c.label === 'CLAUDE.md'), 'your rules are counted in words', JSON.stringify(started?.chips));
const banned = /\b(agents?|subagents?|bash|shell|stdout|stderr|regex|argv|payload|tool call|diffs?|routes?)\b/i;
check(Object.values(VERB).every(v => !banned.test(v)) && lines.every(e => !banned.test(e.actor)), 'none of our own jargon is in what the log says');
const sentence = gist(events);
check(/^Claude has changed 2 screens? /.test(sentence) || /^Claude has changed some code/.test(sentence) || /^Claude has changed/.test(sentence), 'the top of the log sums it up', sentence);
check(gist([]) === 'Claude has not changed anything yet.', 'and says so when nothing has changed');
// Where work is handed over, one of several helpers is named, so its task can be matched to its thread.
const helper = (id, start) => ({ id, type: 'general-purpose', task: 'Task ' + id, call: null, start, end: null, report: '' });
const handed = hs => activity({ ...D, helpers: hs }, q, Infinity).filter(e => e.forks).map(e => e.verb).join(' | ');
check(handed([helper('a', rows[1].t + 1), helper('b', rows[4].t + 1)]) === 'handed work to Helper 1 | handed work to Helper 2', 'a helper handed work beside others is named on that line', handed([helper('a', rows[1].t + 1), helper('b', rows[4].t + 1)]));
check(handed([helper('a', rows[1].t + 1)]) === VERB.handed && handed([helper('a', rows[1].t + 1), helper('b', rows[1].t + 2)]) === 'handed work to 2 helpers', 'one by itself is "a helper", and ones handed over together are counted', handed([helper('a', rows[1].t + 1)]));

fs.rmSync(dir, { recursive: true, force: true });
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
