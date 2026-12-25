// The shape of contracts.md and context.md, and that past log entries have not been edited (§6.2).
//   node scripts/verify/docs.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => fs.readFileSync(path.join(repo, f), 'utf8');
// From this day on, entries follow the daily-log shape.
const SINCE = '2026-12-25';
const problems = [];
const bad = text => problems.push(text);
const repeats = list => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

const contracts = read('contracts.md');
const clauses = contracts.split(/^(?=\*\*~*§\d)/m).slice(1).map(c => c.split(/^(?:## |---)/m)[0]);
const ids = clauses.map(c => c.match(/§\d+\.\d+/)[0]);
for (const id of repeats(ids)) bad(`contracts.md: ${id} is used twice`);
clauses.forEach((c, i) => { if (!c.startsWith('**~~') && !c.includes('*Source:')) bad(`contracts.md: ${ids[i]} names no source`); });

// { day, heading, body } for every "### " entry under a dated section.
function entries(text) {
  const out = [];
  for (const section of text.split(/^(?=## )/m)) {
    const day = section.match(/^## (\d{4}-\d{2}-\d{2})/)?.[1];
    if (!day) continue;
    for (const e of section.split(/^(?=### )/m).slice(1)) out.push({ day, heading: e.split('\n')[0].slice(4), body: e.trim() });
  }
  return out;
}

const log = read('context.md');
for (const h of ['## Now', '## Open']) if (!log.split('\n').includes(h)) bad(`context.md: no "${h}" section`);
const days = [...log.matchAll(/^## (\d{4}-\d{2}-\d{2})/gm)].map(m => m[1]);
days.forEach((d, i) => { if (i && d >= days[i - 1]) bad(`context.md: ${d} is out of order or repeated (newest first)`); });
for (const id of repeats([...log.matchAll(/^\| (O-\d+) \|/gm)].map(m => m[1]))) bad(`context.md: ${id} is used twice`);
for (const section of log.split(/^(?=## )/m)) {
  const day = section.match(/^## (\d{4}-\d{2}-\d{2})/)?.[1];
  if (day >= SINCE && !section.includes('**Working on:**')) bad(`context.md: ${day} has no "Working on:" line`);
}
for (const e of entries(log)) {
  if (e.day >= SINCE && !/\*\*(Decided|Agent call)/.test(e.body)) bad(`context.md: "${e.heading}" (${e.day}) has no status`);
}

// Compared with main as last fetched, or with the last commit where there is no remote.
let base = null, from = '';
for (const ref of ['origin/main', 'HEAD']) {
  try { base = execFileSync('git', ['show', `${ref}:context.md`], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16e6 }); from = ref; break; } catch {}
}
if (base) {
  const now = new Set(entries(log).map(e => `${e.day}\n${e.body}`));
  for (const e of entries(base)) if (!now.has(`${e.day}\n${e.body}`)) bad(`context.md: "${e.heading}" (${e.day}) was changed or removed since ${from} (§6.2)`);
}

for (const p of problems) console.log(p);
console.log(`${ids.length} clauses, ${entries(log).length} log entries, ${problems.length} problem(s)`);
process.exit(problems.length ? 1 : 0);
