// Where the agent stands, said once (N2): the canvas, the queue line and the note box take their word from the daemon.
// story.ts is bundled and run on made-up requests: no browser, no daemon.
//   node test/stand.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'screen', 'package.json'));
const esbuild = require('esbuild');
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bs-stand-')), 'story.mjs');
await esbuild.build({ entryPoints: [path.join(here, '..', 'screen', 'src', 'story.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent' });
const { stepsOf, standOf, QUIET_MS } = await import(pathToFileURL(out).href);
const outF = path.join(path.dirname(out), 'failure.mjs');
await esbuild.build({ entryPoints: [path.join(here, '..', 'screen', 'src', 'failure.ts')], bundle: true, format: 'esm', platform: 'node', outfile: outF, logLevel: 'silent' });
const { whyNot, tryPost, DOWN } = await import(pathToFileURL(outF).href);

let failed = 0;
const check = (ok, name, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : '  (' + detail + ')'}`); };
const MIN = 60000, T0 = 1_800_000_000_000;
const row = (id, type, extra = {}) => ({ id, type, t: T0 + id * 1000, text: '', tool: '', label: '', ...extra });
const D = (over = {}) => ({ sid: 's', rev: 1, now: T0 + 60 * 1000, idle: false, ws: '/w', ...over });
const ask = (rows, over = {}) => ({ id: 1, n: 1, text: 'Make the heading bigger', t: T0, rows, ...over });
const last = steps => steps.at(-1);

console.log('\n== one word for where the agent stands');
check(standOf(D({ idle: false })) === 'working', 'a turn going on is working');
check(standOf(D({ idle: false, now: T0 + 19 * MIN }), T0) === 'working', 'nineteen quiet minutes is still working');
check(standOf(D({ idle: false, now: T0 + 21 * MIN }), T0) === 'quiet', 'over twenty quiet minutes is quiet: it may still be working, it is not done');
check(QUIET_MS === 20 * MIN, 'the line is the daemon\'s own, twenty minutes');
check(standOf(D({ idle: true })) === 'finished', 'a turn that ended is finished');
check(standOf(D({ idle: true, stopped: true })) === 'stopped', 'a turn you stopped is stopped');
check(standOf(D({ idle: false, stopped: true })) === 'working', 'a stopped flag left over does not outrank a turn going on');
check(standOf(null) === 'finished', 'with no chat there is nothing working');

console.log('\n== the canvas does not say Done while the daemon says it is working (backlog 2)');
{
  const q = ask([row(2, 'tool', { tool: 'Read', label: '/w/a.css' }), row(3, 'tool', { tool: 'Bash', label: 'npm run build', detail: 'Running a command' })]);
  const quiet = stepsOf(q, true, D({ idle: false, now: T0 + 10 * MIN }));
  check(last(quiet).phase !== 3, 'a build that says nothing for ten minutes is not Done', last(quiet).doing);
  const done = stepsOf(q, true, D({ idle: true, now: T0 + 10 * 1000 }));
  check(last(done).phase === 3, 'the moment the daemon says the turn is over it is Done, however fresh');
  const rehearsal = stepsOf(q, true, D({ idle: undefined, now: T0 + 10 * MIN }));
  check(last(rehearsal).phase === 3, 'a chat the daemon says nothing about (a rehearsal) still falls back on two quiet minutes');
}

console.log('\n== a request answered in words alone is finished (backlog 2)');
{
  const q = ask([row(2, 'said', { text: 'The heading is already 32px, so I left it.' })]);
  const open = stepsOf(q, true, D({ idle: false }));
  check(open.length === 1 && open[0].phase === 0, 'while it works it is just "You asked"');
  const done = stepsOf(q, true, D({ idle: true }));
  check(last(done).phase === 3 && last(done).doing === 'Answered in words', 'when the turn ends it says it answered in words, not "Reading"', last(done).doing);
  check(/already 32px/.test(last(done).why || ''), 'and shows what the agent said');
  const none = stepsOf(ask([]), true, D({ idle: true }));
  check(none.length === 1, 'a request with no word and no work has no closing step to invent');
}

console.log('\n== a request stopped with Esc is not Done (backlog 4)');
{
  const q = ask([row(2, 'tool', { tool: 'Read', label: '/w/a.css' }), row(3, 'edit', { tool: 'Edit', label: '/w/a.css', files: [{ rel: '/w/a.css' }], region: { changed: true } }), row(4, 'end', { stopped: true })]);
  const s = stepsOf(q, true, D({ idle: true, stopped: true }));
  check(last(s).phase === 3 && last(s).doing === 'Stopped before it finished' && last(s).stopped === true, 'it says stopped before it finished', last(s).doing);
  const old = stepsOf({ ...q, closed: true }, false, D({ idle: true, stopped: false }));
  check(last(old).doing === 'Stopped before it finished', 'and still says so when you look back at it later');
  const fine = stepsOf(ask([row(2, 'tool', { tool: 'Read', label: '/w/a.css' }), row(3, 'end')]), true, D({ idle: true }));
  check(last(fine).stopped !== true && last(fine).doing !== 'Stopped before it finished', 'a turn that ended by itself is not called stopped');
}
console.log('\n== the browser\'s own error page is not a change (backlog 20)');
{
  const change = url => ask([row(2, 'edit', { tool: 'Edit', label: '/w/a.css', files: [{ rel: '/w/a.css' }], after: { sid: 's', file: 'f.webp', url } })]);
  const real = stepsOf(change('http://127.0.0.1:3000/'), true, D({ idle: true }));
  check(real.some(x => x.visible) && last(real).doing === 'Done', 'a picture of the app is a change you can see');
  const err = stepsOf(change('chrome-error://chromewebdata/'), true, D({ idle: true }));
  check(!err.some(x => x.visible) && last(err).doing === 'Done, but nothing on screen changed', 'a picture of the browser\'s error page is not, and the request does not say Done on it', last(err).doing);
}

console.log('\n== a note that did not go says why, and what to do (backlog 1, 13)');
{
  const reply = (status, body) => { globalThis.fetch = async () => ({ ok: status < 400, status, json: async () => body }); };
  globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
  const down = await tryPost('/note', { text: 'hi' });
  check(!down.ok && down.say === DOWN && down.again === true, 'Backstage not running is said in the one way, and a retry can work', down.say);
  check(/\/backstage/.test(DOWN) && /not running/.test(DOWN), 'and it says what to type');
  reply(403, { error: 'not paired' });
  const unpaired = await tryPost('/note', {});
  check(!unpaired.ok && /not paired/.test(unpaired.say) && /Pair this screen/.test(unpaired.say) && unpaired.again === false, 'an unpaired screen is told to pair, not to try again', unpaired.say);
  reply(404, { error: 'no such chat' });
  const gone = await tryPost('/note', {});
  check(/not watching that chat/.test(gone.say) && gone.again === false, 'a chat Backstage is not watching says so', gone.say);
  reply(400, { error: 'that picture could not be read' });
  check(/picture could not be read/.test((await tryPost('/note', {})).say), 'a picture that could not be read says so');
  reply(409, { error: 'that picture can no longer be pointed at' });
  check(/Point at it again/.test((await tryPost('/note', {})).say), 'something pointed at that has gone says to point again');
  reply(500, { error: 'boom' });
  const bad = await tryPost('/note', {});
  check(/hit a problem/.test(bad.say) && bad.again === true && !/boom/.test(bad.say), 'a fault on its side says to try again, and does not show a stack', bad.say);
  reply(400, { error: 'Pair this screen first.' });
  check((await tryPost('/note', {})).say === 'Pair this screen first.', 'a sentence the daemon wrote for a person is kept');
  reply(418, {});
  const odd = await tryPost('/note', {});
  check(/did not say why/.test(odd.say) && odd.again === true, 'a refusal with no reason says it has none');
  reply(200, { ok: true, state: 'approved' });
  const fine = await tryPost('/note', {});
  check(fine.ok && fine.json.state === 'approved', 'a note that went comes back with what the daemon said');
  check(whyNot(403).again === false && whyNot(502).again === true, 'only a problem on its side is worth trying again as it is');
}
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
fs.rmSync(path.dirname(out), { recursive: true, force: true });
process.exit(failed ? 1 : 0);
