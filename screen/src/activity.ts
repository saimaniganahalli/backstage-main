// A request's record as an activity log: one line per thing done, in plain words, with chips for what it
// touched and notes for what was said or reasoned.
import type { ReadPart } from './ReadText';
import { areaOf } from '../../plugin/lib/knew.mjs';
import { errorLine, plainError, fileLabel, gist, helperName, humane, usedFor, VERB, OUTSIDE } from './copy';
import { tagsFor } from './tags';
import { split, YOUR_SHOT, type Feed, type Helper, type Request, type Row } from './story';

export type ChipKind = 'design' | 'contracts' | 'log' | 'file' | 'search' | 'screen' | 'check' | 'failed' | 'figma' | 'tag' | 'helper';
/** `path` is where a file chip's file is in the project, so the chip can say what was read. */
export type Chip = { kind: ChipKind; label: string; route?: string; path?: string; /** What was read of it, each time. */ reads?: ReadPart[] };
export type Event = {
  t: number; lane: number; actor: string; verb: string; chips: Chip[]; note?: string; tone?: 'bad' | 'you';
  group: 'Read' | 'Plan' | 'Build' | 'Check'; more?: number;
  /** What a failed step printed, as printed. Shown as its first useful line, opened in full by pressing it. */
  error?: string;
  // Threads that split off after this line, and threads that rejoin at it.
  forks?: number[]; joins?: number[];
  /** Set on a line that stands for several folded away: how many. */
  fold?: number;
  /** Your comment as it was sent: each note in it, with what it was about and its pictures. */
  sent?: Sent[];
  /** Your comment, still waiting its turn. */
  waiting?: boolean;
};
const LANES = 4;

/** One comment as you sent it: its words, what it was about and the pictures that went with it. */
export type Sent = { text: string; where: string; pictures: string[] };
type Part = NonNullable<Row['parts']>[number] | Row;
const sentAs = (n: Part): Sent => {
  const files = n.images?.length ? n.images.map(i => i.file) : n.image ? [n.image] : [];
  const spot = n.spot && n.spot !== 'Whole screen' ? n.spot : n.images?.some(i => i.area) ? 'the part you marked' : n.spot ? 'whole screen' : '';
  return { text: n.text, where: [(n as { screen?: string | null }).screen, spot].filter(Boolean).join(' · '), pictures: files.map(f => f.split('/').pop()!) };
};
/** A comment's row as the notes you sent: one, or each of those combined into it. */
export const sentIn = (r: Row): Sent[] => (r.type === 'note' ? (r.parts || [r]).map(sentAs) : []);
/** The notes a request is made of. Found by number too: a comment that woke the chat is filed under the message that woke it. */
export const notesOf = (rows: Row[] | undefined, q: Request): Sent[] =>
  (rows || []).filter(r => r.id === q.id || (!!r.req && (r.req === q.n || !!q.ns?.includes(r.req)))).flatMap(sentIn);

const CODE = /\.(tsx|jsx|ts|js|mjs|vue|svelte|astro|html|css|scss)$/i;
const LOOKING = /(^|[;&|(]\s*|\bthen\s+|\bdo\s+)(cat|sed -n|head|tail|grep|rg|ls|find|awk|less|wc)\b/;
const CHECKING = /playwright|puppeteer|screenshot|browser|vitest|jest|\btsc\b|\blint|\btest\b|\bcheck|\bverify|curl [^|]*localhost/i;
const plain = (t: string) => String(t || '').replace(/[*`#]+/g, '').replace(/\s+/g, ' ').trim();
const relTo = (ws: string, f: string) => { const w = ws.replace(/^\/private/, '') + '/'; return String(f || '').replace(/^\/private/, '').split(w).join(''); };
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const nameOf = (file: string) => file.split('/').pop()!;
const screenName = (route: string) => (route === '/' ? 'Home' : route.replace(/^\/(pages\/)?/, ''));
const AREA_WORD = { design: 'Design system', contracts: 'Contracts', log: 'Decision log' } as const;
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const RULES: ChipKind[] = ['design', 'contracts', 'log'];
const BROWSER = /browser|playwright|puppeteer|screenshot|localhost/i;

// What a command or read was looking at, as chips.
function lookedAt(ws: string, r: Row): Chip[] {
  const target = relTo(ws, r.label || '');
  if (/figma/i.test(r.tool || '')) return [{ kind: 'figma', label: 'your Figma file' }];
  const paths = r.tool === 'Read' ? [target] : target.split(/[\s"'`|;&<>()=]+/).filter(w => /\.\w{2,4}$/.test(w) || /^[\w.-]+\/[\w./\[\]-]+/.test(w)).filter(w => !w.startsWith('-') && !w.startsWith('/dev') && !w.includes('*'));
  const seen = new Set<string>();
  return paths.flatMap(p => {
    const area = areaOf(' ' + p) as 'design' | 'contracts' | 'log' | null;
    const label = fileLabel(nameOf(p.replace(/\/+$/, '')));
    if (!label || seen.has(label)) return [];
    seen.add(label);
    // A file that was opened keeps a copy of what was in it; a command keeps what it printed.
    const text = r.tool === 'Read' ? r.peek : r.output;
    const from = r.tool === 'Read' ? Number(/from line (\d+)/.exec(r.detail || '')?.[1] || 1) : undefined;
    return [{ kind: (area || 'file') as ChipKind, label, path: p.replace(/\/+$/, ''), reads: text ? [{ from, text }] : [] }];
  });
}
const searchTerm = (command: string) => {
  const m = command.match(/\b(?:grep|rg)\b(?:\s+-{1,2}[\w-]+(?:=\S+)?)*\s+(?:-e\s+)?(?:"([^"]{2,60})"|'([^']{2,60})')/);
  return m ? (m[1] || m[2]).split(/\\?\|/).slice(0, 3).join(', ').replace(/\\/g, '') : null;
};

// Code that is not on any screen is named by its files.
const namedFiles = (files: { rel: string }[]): Chip[] => {
  const names = [...new Set(files.map(f => fileLabel(nameOf(f.rel))).filter(Boolean))] as string[];
  return names.length ? [{ kind: 'file', label: names.length > 1 ? `${names[0]} and ${names.length - 1} more` : names[0] }] : [{ kind: 'file', label: 'a shared part' }];
};

export function activity(D: Feed, q: Request, until: number): Event[] {
  const ws = D.ws || '', out: Event[] = [];
  const rows = q.rows.filter(r => r.t <= until);
  const next = split(D.rows || []).find(x => x.t > q.t)?.t ?? Infinity;
  const helpers: Helper[] = (D.helpers || []).filter(h => h.start >= q.t - 2000 && h.start < next);
  // A helper with no record of its own is known only by the steps it took.
  for (const r of q.rows) {
    if (!r.agent || helpers.some(h => h.id === r.agent)) continue;
    const mine = q.rows.filter(x => x.agent === r.agent);
    helpers.push({ id: r.agent, type: r.agentType || '', task: '', call: null, start: mine[0].t, end: q.closed || D.idle || next < Infinity || q.rows.some(x => !x.agent && x.t > mine.at(-1)!.t) ? mine.at(-1)!.t : null, report: '' });
  }
  helpers.sort((a, b) => a.start - b.start);
  const kindOf = (h: Helper) => helperName(h.type);
  const nameFor = (h: Helper) => {
    const same = helpers.filter(x => kindOf(x) === kindOf(h));
    return same.length > 1 ? `${kindOf(h)} ${same.indexOf(h) + 1}` : kindOf(h);
  };
  const lanes = new Map<string, number>();
  const who = (r: Row) => {
    const h = r.agent ? helpers.find(x => x.id === r.agent) : null;
    return h ? { lane: lanes.get(h.id) || 1, actor: nameFor(h) } : { lane: 0, actor: 'Claude' };
  };
  let group: Event['group'] = 'Read';
  const lastEdit = q.rows.reduce((last, r, i) => (r.type === 'edit' || r.type === 'change') && (r.files || []).some(f => CODE.test(f.rel) && !relTo(ws, f.rel).startsWith('.context/')) ? i : last, -1);
  const push = (e: Omit<Event, 'group' | 'lane' | 'actor' | 'chips'> & Partial<Pick<Event, 'lane' | 'actor' | 'chips' | 'group'>>) => out.push({ group, lane: 0, actor: 'Claude', chips: [], ...e });

  push({ t: q.t, actor: 'You', verb: q.comment ? VERB.commented : VERB.asked, note: q.text, tone: 'you', sent: notesOf(D.rows, q) });
  // Rules that came with the chat, before anything was looked up.
  const loaded = (D.loaded || []).filter(x => x.t <= Math.max(q.t, rows[0]?.t || q.t));
  if (loaded.length) {
    const by = (area: string) => loaded.filter(x => areaOf(' ' + x.file) === area).length;
    const noun = { contracts: 'contract', log: 'decision log', design: 'design file' } as const;
    const chips: Chip[] = (['contracts', 'log', 'design'] as const).flatMap(a => by(a) ? [{ kind: a, label: many(by(a), noun[a]) }] : []);
    const other = loaded.filter(x => !areaOf(' ' + x.file));
    if (other.length) chips.push({ kind: 'file', label: other.length > 2 ? `${nameOf(other[0].file)} and ${other.length - 1} more` : other.map(x => nameOf(x.file)).join(', ') });
    push({ t: q.t, verb: VERB.started, chips });
  }

  // The call that hands work over is told by the hand-off itself.
  const handing = new Set(helpers.map(h => h.call).filter(Boolean));
  type Moment = { t: number; order: number; row?: Row; off?: Helper; back?: Helper };
  const moments: Moment[] = [
    ...rows.filter(r => !(r.type === 'tool' && handing.has(r.toolUseId || null) && !r.failed)).map(r => ({ t: r.t, order: 1, row: r })),
    ...helpers.filter(h => h.start <= until).map(h => ({ t: h.start, order: 0, off: h })),
    ...helpers.filter(h => h.end !== null && h.end <= until).map(h => ({ t: h.end!, order: 2, back: h })),
  ].sort((a, b) => a.t - b.t || a.order - b.order);

  // Helpers handed over together split off at one line and rejoin at one line.
  type Batch = { at: Event; open: Set<string>; all: Helper[] };
  const batches: Batch[] = [];
  const handOff = (h: Helper) => {
    const used = new Set(batches.flatMap(b => b.all.map(x => lanes.get(x.id))));
    let lane = 1; while (lane < LANES && used.has(lane)) lane++;
    lanes.set(h.id, lane);
    let batch = batches.at(-1);
    if (!batch || batch.at !== out.at(-1)) {
      // One of several helpers is named, so the task beside it can be matched to its thread.
      push({ t: h.start, verb: nameFor(h) === kindOf(h) ? VERB.handed : `handed work to ${nameFor(h)}`, forks: [] });
      batch = { at: out.at(-1)!, open: new Set(), all: [] };
      batches.push(batch);
    }
    batch.open.add(h.id); batch.all.push(h);
    if (!batch.at.forks!.includes(lane)) batch.at.forks!.push(lane);
    if (batch.all.length > 1) batch.at.verb = `handed work to ${batch.all.length} helpers`;
    if (h.task) batch.at.chips.push({ kind: 'helper', label: h.task });
  };
  const comeBack = (h: Helper) => {
    const batch = batches.find(b => b.open.has(h.id));
    if (!batch) return;
    push({ t: h.end!, lane: lanes.get(h.id)!, actor: nameFor(h), verb: VERB.reported, chips: h.task ? [{ kind: 'helper', label: h.task }] : [], note: plain(h.report) || undefined });
    batch.open.delete(h.id);
    if (batch.open.size) return;
    push({ t: h.end!, verb: batch.all.length > 1 ? `used what the ${batch.all.length} helpers found` : VERB.tookIn, joins: batch.all.map(x => lanes.get(x.id)!) });
    batches.splice(batches.indexOf(batch), 1);
  };

  moments.forEach(({ row: r, off, back }) => {
    if (off) return handOff(off);
    if (back) return comeBack(back);
    if (!r) return;
    const index = q.rows.indexOf(r), me = who(r);
    if (index > lastEdit && lastEdit >= 0 && r.type === 'tool' && CHECKING.test(`${r.detail} ${r.label}`)) group = 'Check';
    const previous = out.at(-1)!;
    // A comment still waiting its turn has not reached the agent, so it is not yet something that was said to it.
    if (r.type === 'note') { const tag = r.req ? ` REQ-${r.req}` : ''; push({ t: r.t, actor: 'You', verb: r.state === 'held' ? VERB.queued + (tag || ' a note') : (r.spot ? `gave a note on ${r.spot}` : VERB.commented) + (tag ? ` ·${tag}` : ''), note: r.text, tone: 'you', waiting: r.state === 'held', sent: sentIn(r) }); return; }
    // Backstage's own doing: an edit sent back until the project's rules had been read.
    if (r.type === 'gate') {
      const chips: Chip[] = (r.docs || []).map(d => ({ kind: d.area, label: nameOf(d.name) }));
      push({ t: r.t, lane: me.lane, actor: 'Backstage', verb: r.through ? VERB.letThrough : r.agent ? VERB.sentHelperToRead : VERB.sentToRead, chips, tone: r.through ? 'bad' : undefined });
      return;
    }
    if (r.type === 'thought') {
      const note = plain(r.text);
      if (previous.verb === VERB.thought && previous.actor === me.actor) previous.note += ' ' + note;
      else push({ t: r.t, ...me, verb: VERB.thought, note });
      return;
    }
    if (r.type === 'said') {
      const text = String(r.text || '');
      const decisions = [...text.matchAll(/^\s*(?:[-*]\s*)?\**decision\**\s*:\**\s*(.+)$/gim)].map(m => plain(m[1]));
      const plan = text.match(/^\s*\**plan\**\s*:\**\s*\n((?:\s*(?:\d+[.)]|[-*])\s+.+\n?)+)/im);
      if (plan) { if (group === 'Read') group = 'Plan'; push({ t: r.t, ...me, verb: VERB.planned, note: plan[1].trim().split('\n').map(l => plain(l)).join('\n') }); }
      for (const d of decisions) { if (group === 'Read') group = 'Plan'; push({ t: r.t, ...me, verb: VERB.decided, note: d }); }
      const rest = plain(text.replace(plan?.[0] || '', '').replace(/^\s*(?:[-*]\s*)?\**(decision|done)\**\s*:.*$/gim, ''));
      if (rest) push({ t: r.t, ...me, verb: VERB.said, note: rest });
      return;
    }
    if (r.type === 'tool') {
      const failed = r.failed;
      const said = failed && errorLine(r.output, Infinity) ? plainError(r.output) : undefined;
      const wrong: Chip[] = failed && !said ? [{ kind: 'failed', label: 'did not work' }] : [];
      if (r.tool === 'Skill') { push({ t: r.t, ...me, verb: VERB.usedSkill, chips: [{ kind: 'design', label: String(r.label || '').replace(/[{}"]/g, '').replace(/^skill:/, '').split(',')[0].slice(0, 40) }] }); return; }
      if (r.tool === 'WebFetch' || r.tool === 'WebSearch') {
        const verb = r.tool === 'WebFetch' ? VERB.readWeb : VERB.searchedWeb, said = String(r.label || '');
        const chip: Chip = { kind: 'search', label: (said.match(/https?:\/\/(?:www\.)?([^/\s"]+)/)?.[1] || said.replace(/[{}"]|\b(url|query):/g, '')).slice(0, 48) };
        if (!r.failed && previous.verb === verb && previous.actor === me.actor) { if (!previous.chips.some(x => x.label === chip.label)) previous.chips.push(chip); }
        else push({ t: r.t, ...me, verb, chips: [chip, ...wrong], tone: r.failed ? 'bad' : undefined, error: said });
        return;
      }
      if (r.tool === 'Task' || r.tool === 'Agent') { push({ t: r.t, ...me, verb: `${VERB.helpedBy} ${lower(String(r.label || 'help'))}` }); return; }
      // The design system this project keeps by link, opened: your rules being read, like DESIGN.md. Its name is Backstage's own, never page text.
      if (r.design && r.tool !== 'Task' && r.tool !== 'Agent') {
        const chip: Chip = { kind: 'design', label: r.design };
        if (failed) push({ t: r.t, ...me, verb: VERB.read, chips: [chip, ...wrong], tone: 'bad', error: said });
        else if (previous.verb === VERB.read && previous.actor === me.actor && !previous.tone) { if (!previous.chips.some(x => x.label === chip.label)) previous.chips.push(chip); }
        else push({ t: r.t, ...me, verb: VERB.read, chips: [chip] });
        return;
      }
      // A design kept in Figma is not in the project, so it is not "looked around the project". Calls in a row are one line.
      if (!failed && /figma/i.test(r.tool || '')) { if (previous.verb !== VERB.lookedAtFigma || previous.actor !== me.actor) push({ t: r.t, ...me, verb: VERB.lookedAtFigma }); return; }
      const looking = r.tool === 'Read' || r.tool === 'Grep' || r.tool === 'Glob' || /figma/i.test(r.tool || '') || (r.tool === 'Bash' && LOOKING.test(r.label || '') && !CHECKING.test(r.detail || ''));
      // A command that says what it is for is quoted as it is. Only your rules are picked out of it.
      if (r.tool === 'Bash' && r.detail) {
        const rules = lookedAt(ws, r).filter(c => RULES.includes(c.kind));
        const browser = BROWSER.test(`${r.detail} ${r.label}`), check = !looking && (browser || (group !== 'Read' && CHECKING.test(`${r.detail} ${r.label}`)));
        const result: Chip[] = failed ? wrong : check ? [{ kind: 'check', label: browser ? 'in the browser' : 'checks' }] : [];
        push({ t: r.t, ...me, verb: humane(r.detail, check ? VERB.ranCheck : VERB.ranCommand), chips: [...rules, ...result], tone: failed ? 'bad' : undefined, error: said });
        return;
      }
      if (!failed && r.tool === 'Read' && /\.(png|jpe?g|webp)$/i.test(r.label || '')) {
        const verb = YOUR_SHOT.test(r.label || '') || /\.context\/attachments\//.test(r.label || '') ? VERB.pictureYours : VERB.pictureOwn;
        if (previous.verb !== verb || previous.actor !== me.actor) push({ t: r.t, ...me, verb });
        return;
      }
      const search = r.tool === 'Grep' ? String(r.label || '') : r.tool === 'Bash' ? searchTerm(r.label || '') : null;
      if (!failed && looking && search !== null) {
        // A pattern full of symbols means nothing to read.
        if (/[\^$\[\](){}*+?]/.test(search)) { if (previous.verb !== VERB.searchedCode || previous.actor !== me.actor) push({ t: r.t, ...me, verb: VERB.searchedCode }); return; }
        const chip: Chip = { kind: 'search', label: search.slice(0, 48) };
        if (previous.verb === VERB.searchedFor && previous.actor === me.actor) { if (!previous.chips.some(x => x.label === chip.label)) previous.chips.push(chip); }
        else push({ t: r.t, ...me, verb: VERB.searchedFor, chips: [chip] });
        return;
      }
      if (!failed && looking) {
        const chips = lookedAt(ws, r);
        if (!chips.length) { push({ t: r.t, ...me, verb: VERB.lookedAround }); return; }
        // Reads in a row become one line.
        if (previous.verb === VERB.read && previous.actor === me.actor) { for (const c of chips) { const had = previous.chips.find(x => x.label === c.label); if (!had) previous.chips.push(c); else had.reads = [...(had.reads || []), ...(c.reads || [])]; } }
        else push({ t: r.t, ...me, verb: VERB.read, chips });
        return;
      }
      const check = CHECKING.test(`${r.detail} ${r.label}`);
      const verb = r.detail ? humane(r.detail, check ? VERB.ranCheck : VERB.ranCommand) : check ? VERB.ranCheck : r.tool === 'Bash' ? VERB.ranCommand : usedFor(r.tool || '');
      push({ t: r.t, ...me, verb, chips: failed ? wrong : check ? [{ kind: 'check', label: BROWSER.test(`${r.detail} ${r.label}`) ? 'in the browser' : 'checks' }] : [], tone: failed ? 'bad' : undefined, error: said });
      return;
    }
    if (r.type !== 'edit' && r.type !== 'change') return;
    if (r.source === 'You') {
      // Changes are told apart by project, not by chat, so this may be you or another chat in the same project.
      const named = (r.files || []).map(f => relTo(ws, f.rel)).filter(f => !f.startsWith('.context/'));
      if ((r.files || []).length && !named.length) return;
      const chips: Chip[] = (r.screens || []).slice(0, 3).map(s => ({ kind: 'screen' as const, label: screenName(s), route: s }));
      if (!chips.length) for (const f of named.slice(0, 2)) { const label = fileLabel(nameOf(f)); if (label) chips.push({ kind: 'file', label }); }
      if (previous.verb === VERB.changedOutside && previous.actor === OUTSIDE) { for (const c of chips) { const had = previous.chips.find(x => x.label === c.label); if (!had) previous.chips.push(c); else had.reads = [...(had.reads || []), ...(c.reads || [])]; } }
      else push({ t: r.t, actor: OUTSIDE, verb: VERB.changedOutside, chips, tone: 'you' });
      return;
    }
    const files = (r.files || []).map(f => ({ ...f, rel: relTo(ws, f.rel) })).filter(f => !f.rel.startsWith('.context/'));
    const code = files.filter(f => CODE.test(f.rel));
    const docs = files.filter(f => /\.md$/i.test(f.rel) && !/(^|\/)(index|agent-patterns)\.md$/i.test(f.rel));
    if (code.length) {
      if (group !== 'Check' || index <= lastEdit) group = 'Build';
      const screens = (r.screens || []).slice(0, 3);
      const chips: Chip[] = screens.map(s => ({ kind: 'screen', label: screenName(s), route: s }));
      chips.push(...tagsFor(code).slice(0, 4).map(t => ({ kind: 'tag' as const, label: t.toLowerCase().replace(/ component$/, '') })));
      const same = previous.verb === VERB.changed && previous.actor === me.actor;
      if (same) { for (const c of chips) { const had = previous.chips.find(x => x.label === c.label); if (!had) previous.chips.push(c); else had.reads = [...(had.reads || []), ...(c.reads || [])]; } }
      else push({ t: r.t, ...me, verb: VERB.changed, chips: chips.length ? chips : namedFiles(code), more: r.also || undefined });
      if (r.overlay?.present) push({ t: r.t, ...me, verb: VERB.broke, chips: errorLine(r.overlay.text) ? [] : [{ kind: 'failed', label: 'error on screen' }], tone: 'bad', error: errorLine(r.overlay.text) ? plainError(r.overlay.text) : undefined });
    }
    for (const f of docs) {
      const area = areaOf(' ' + f.rel) as 'log' | 'contracts' | 'design' | null;
      const added = String(f.diff || '').split('\n').filter(l => l[0] === '+' && !l.startsWith('+++')).map(l => l.slice(1));
      const title = added.find(l => /^#{1,4}\s|^title:/i.test(l)) || added.find(l => l.trim()) || '';
      push({ t: r.t, ...me, verb: area === 'contracts' ? VERB.updatedYour : area ? VERB.addedTo : VERB.updated, chips: [{ kind: area || 'file', label: area ? AREA_WORD[area].toLowerCase() : fileLabel(nameOf(f.rel)) || 'a document' }], note: plain(title.replace(/^title:\s*/i, '').replace(/^[-*]\s*/, '')).replace(/^[|\s]*(\d{4}-\d{2}-\d{2})?[\s|·:,—-]*|\s*\|\s*$/g, '') || undefined });
    }
  });

  // What was not checked, and what you corrected, once the trail is written.
  const trail = D.trails?.byRequest[q.id];
  const finished = rows.length === q.rows.length && !!trail;
  if (finished && trail.not_checked) push({ t: rows.at(-1)?.t || q.t, verb: VERB.didNotCheck, note: trail.not_checked, tone: 'bad' });
  if (finished && trail.corrected) push({ t: rows.at(-1)?.t || q.t, actor: 'You', verb: VERB.corrected, note: trail.corrected, tone: 'you' });
  return out;
}

export { gist };

// What a design review needs to see: what you asked, your rules being read, the plan, each decision and
// change, what was checked or missed, and how it ended. The rest is the agent working things out: reading
// code, searching, thinking aloud. It is real, and it is not the design, so it folds away.
const KEPT = [VERB.started, VERB.planned, VERB.decided, VERB.changed, VERB.changedOutside, VERB.broke, VERB.finished, VERB.handed, VERB.helpedBy, VERB.reported, VERB.tookIn, VERB.addedTo, VERB.updatedYour, VERB.updated, VERB.ranCheck, VERB.didNotCheck, VERB.corrected];
const YOURS: ChipKind[] = ['design', 'contracts', 'log'];
const LOOKED = /^(read|searched|looked|used|found|opened|fetched|listed|checked out)\b/;
export const isWorking = (e: Event, last: boolean) => e.lane === 0 && e.actor === 'Claude' && !e.tone && !e.forks?.length && !e.joins?.length
  && !KEPT.some(v => e.verb === v || e.verb.startsWith(v + ' ')) && !e.chips.some(c => YOURS.includes(c.kind)) && !(last && e.verb === VERB.said);
/** The same log with each stretch of working things out as one line. `closing` says the last line may be the agent's final words. */
export function folded(events: Event[], closing: boolean): Event[] {
  const out: Event[] = [];
  let run: Event[] = [];
  const close = () => {
    if (!run.length) return;
    const looked = run.some(e => LOOKED.test(e.verb)), thought = run.some(e => e.verb === VERB.thought || e.verb === VERB.said);
    const verb = looked && thought ? 'looked things up and thought it through' : looked ? 'looked things up' : thought ? 'thought it through' : 'worked on it';
    out.push({ t: run[0].t, lane: 0, actor: 'Claude', verb, chips: [], group: run[0].group, fold: run.length });
    run = [];
  };
  // What the agent said to finish is how the request ended, wherever in the last lines it falls.
  const lastWords = closing ? events.map(e => e.lane === 0 && e.verb === VERB.said).lastIndexOf(true) : -1;
  events.forEach((e, i) => { if (isWorking(e, i === lastWords)) run.push(e); else { close(); out.push(e); } });
  close();
  return out;
}
