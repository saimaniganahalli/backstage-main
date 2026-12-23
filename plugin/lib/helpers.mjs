// Work handed to helpers, read from each helper's own record: when it started and finished, which steps
// were its own, and what it came back with. Claude Code keeps one beside the chat's transcript.
import fs from 'node:fs';
import path from 'node:path';

const cache = new Map();

function readOne(file) {
  const metaFile = file.replace(/\.jsonl$/, '.meta.json');
  let stamp, meta;
  try {
    stamp = `${fs.statSync(file).size}:${fs.statSync(metaFile).mtimeMs}`;
    if (cache.get(file)?.stamp === stamp) return cache.get(file).helper;
    meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  } catch { return null; }
  let start = 0, end = 0, last = null, report = '', calls = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    let j; try { j = JSON.parse(line); } catch { continue; }
    const t = Date.parse(j.timestamp) || 0;
    if (t) { start ||= t; end = t; }
    if (j.type !== 'assistant' || !Array.isArray(j.message?.content)) continue;
    if (j.message.id !== last?.id) report = '';
    last = j.message;
    for (const b of j.message.content) {
      if (b.type === 'tool_use') calls.push(b.id);
      if (b.type === 'text') report += b.text;
    }
  }
  if (!start) return null;
  const done = meta.finished === true || last?.stop_reason === 'end_turn';
  const helper = {
    id: path.basename(file, '.jsonl').replace(/^agent-/, ''), type: meta.agentType || '', task: meta.description || '', call: meta.toolUseId || null,
    start, end: done ? end : null, report: done ? report.trim().slice(0, 1200) : '', calls,
  };
  cache.set(file, { stamp, helper });
  return helper;
}

export function helpersOf(transcript) {
  if (!transcript) return [];
  const dir = path.join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  let files = [];
  try { files = fs.readdirSync(dir, { recursive: true }).map(String).filter(f => /(^|\/)agent-[^/]+\.jsonl$/.test(f)); } catch { return []; }
  return files.map(f => readOne(path.join(dir, f))).filter(Boolean).sort((a, b) => a.start - b.start);
}

// Rows recorded before helpers were told apart still say which call they were, so they can be given back.
export function attribute(rows, helpers) {
  const owner = new Map(helpers.flatMap(h => h.calls.map(id => [id, h])));
  return owner.size ? rows.map(r => (r.agent || !owner.has(r.toolUseId) ? r : { ...r, agent: owner.get(r.toolUseId).id, agentType: owner.get(r.toolUseId).type })) : rows;
}
