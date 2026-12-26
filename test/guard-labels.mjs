// One action, one name. The old names must not come back.
//   node test/guard-labels.mjs
import fs from 'node:fs';
import path from 'node:path';
import { check, done, repo } from './sandbox.mjs';

const src = path.join(repo, 'screen/src');
// Comments may talk about anything; only what can reach the screen is read.
const read = f => fs.readFileSync(path.join(src, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const files = fs.readdirSync(src, { recursive: true }).filter(f => /\.tsx?$/.test(f));
const all = files.map(f => [f, read(f)]);
const saying = re => all.filter(([, t]) => re.test(t)).map(([f]) => f);

for (const [old, now] of [['Send now', 'Run now'], ['Release now', 'Run now'], ['Send it now', 'Run now'], ['Run it now', 'Run now'], ['Back to now', 'Jump to now'], ['Now, not saved', 'Unsaved changes'], ['Current, not saved', 'Unsaved changes'], ['Show it', 'Open chat'], ['Open that chat', 'Open chat'], ['in sync', 'Connected']]) {
  const found = saying(new RegExp(`(?<![\\w-])${old}(?![\\w-])`, 'i'));
  check(!found.length, `"${old}" is now "${now}"`, found.join(', '));
}
for (const [old, now] of [['Fix', 'Send comment'], ['Send', 'Send comment'], ['Draft', 'Unsaved changes'], ['Expand', 'Show panel'], ['Show activity', 'Hide panel'], ['Live', 'Live app']]) {
  // As a whole label: the text of an element, or a quoted string.
  const found = saying(new RegExp(`>\\s*${old}\\s*<|['"\`]${old}['"\`]`));
  check(!found.length, `"${old}" alone is not a label; it is "${now}"`, found.join(', '));
}
// Only the switch beside "Live app": the walk-through's last step is still called what it is, before and after.
check(/id="modeBoth"[^\n]*>Captured<\/Toggle>/.test(read('Canvas.tsx')), 'the switch beside "Live app" reads "Captured"');
check(!/>\s*Done\s*<|['"`]Done['"`]/.test(read('Ship.tsx')), 'Ship closes with "Close"; "Done" is the last stage of the timeline');
check(/tag\(waiting\[0\]\.req\)\s*\|\|/.test(read('Queue.tsx')), 'the queue title has words to fall back on, never "Up next:" alone');
done();
