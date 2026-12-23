import { isChore } from '../../plugin/lib/chores.mjs';
import { pageOf } from '../../plugin/lib/page.mjs';
import { lastWorked, turns, worked } from '../../plugin/lib/turns.mjs';
import { errorLine } from './copy';
import { tagsFor } from './tags';
// Turns what the daemon recorded into requests and steps, in plain words.

export type Frame = { sid: string; file: string; url: string; /** The browser's own error page: the app was down. */ down?: boolean };
export type FileChange = { rel: string; diff?: string; created?: boolean };
export type Row = {
  type: string; t: number; id: number; text: string;
  tool: string; label: string; detail?: string; output?: string; peek?: string; failed?: boolean; design?: string;
  files?: FileChange[]; routes?: string[]; screens?: string[]; also?: number; after?: Frame; before?: Frame;
  region?: { changed?: boolean; x?: number; y?: number; w?: number; h?: number; spots?: { x: number; y: number; w: number; h: number }[] }; overlay?: { present?: boolean; text?: string };
  req?: number; via?: string; deliveredAt?: number; element?: { tag?: string; text?: string };
  /** On the message that began a request: the page as it was then, as it was when the request finished, and whether they differ. */
  began?: Frame; ended?: Frame; overall?: { changed?: boolean };
  /** On the same message: the other pages the request reached, pictured before and after (see Spread.tsx). */
  spread?: unknown;
  /** On a note that pointed at a spot: that spot when it was sent and when the request was done (see Proof.tsx). */
  proof?: { box: { x: number; y: number; w: number; h: number }; before: Frame; after?: Frame; changed?: boolean; missed?: boolean; said?: 'fine' | 'again' };
  state?: string; stopped?: boolean; deadline?: number; revert?: string | null; toolUseId?: string; agent?: string | null; agentType?: string | null; source?: string; spot?: string | null;
  /** On a line of Backstage's own: what it sent the agent to read before an edit, or let through unread. */
  docs?: { area: 'contracts' | 'log' | 'design'; name: string }[]; through?: boolean;
};
export type Note = { id: number; req?: number; text: string; state: string; image?: string | null; images?: { file: string }[]; clip?: { file: string }[]; measured?: string[] };
export type Waiting = { id: number; req?: number; text: string; picture: boolean; /** Read as hard to undo: it waits for the user's own Release now. */ hard?: boolean; /** The notes that were combined into this one, when any were. */ parts?: string[] };
export type Seen = { t: number; id: string };
export type Helper = { id: string; type: string; task: string; call: string | null; start: number; end: number | null; report: string };
export type Feed = {
  loaded?: { t: number; file: string }[]; trailsOn?: boolean;
  helpers?: Helper[];
  trails?: { patterns: { pattern: string; seen: number }[]; file: string; byRequest: Record<string, Record<'looked_for' | 'found' | 'chose' | 'why' | 'not_checked' | 'corrected', string>> };
  same?: boolean; preview?: boolean; sid: string; ws?: string; branch?: string; rev: number; now: number; idle?: boolean; stopped?: boolean; problem?: string;
  /** What each of Claude's replies used, priced, and the date the prices were looked up. */
  spend?: import('./spend').Spent[]; priced?: string;
  rows?: Row[]; seen?: Seen[]; notes?: Note[]; queue?: Waiting[]; newer?: string; heldIn?: string;
  canReceive?: boolean; listening?: boolean;
  /** A link that opens this chat where it lives (Conductor), when Backstage knows it. */
  chat?: string | null;
  /** Whether Backstage can run this chat itself when it has gone quiet; why not; whether it is starting it; and why the last try failed. */
  wake?: { can: boolean; why: string | null; running: boolean; failed: string | null; /** You have also messaged this chat elsewhere while Backstage runs it. */ twice?: boolean }; setup?: { server: { url: string; how?: string } | null; /** The design system this project keeps by link: where it is, and what the log calls it. */ design?: { href: string; name: string; /** Connected for the user, because Jev was sure. */ auto?: boolean } | null; /** Jev is switched on for this project. */ jev?: boolean; /** The command that starts this project's app, when Backstage can tell. */ start?: string | null };
};
export type Request = { closed?: boolean; id: number; n?: number; /** Every number, when several comments were handed over together. */ ns?: number[]; text: string; t: number; /** When the agent got it, when that is later than when you wrote it. */ from?: number; comment?: boolean; rows: Row[] };
export type Entry = { kind: 'contract' | 'log'; file: string; who: string | null; text: string; body: string; date: string | null };
export type Step = {
  t: number; phase: number; doing: string; why?: string; mine?: boolean; stepNo?: number; doneNos?: number[];
  edit?: boolean; check?: boolean; tags?: string[]; screens?: string[]; also?: number;
  plan?: string[]; decision?: string; records?: Entry[]; readContract?: string | null;
  routes?: string[] | null; shotAt?: string | null; broke?: boolean; /** What the error on the page said, when one showed. */ error?: string; visible?: boolean;
  frame?: Frame | null; before?: Frame | null; detail?: [string, string | undefined];
  /** The words on the thing that was changed, when Backstage could tell which thing it was. */
  touched?: string;
  /** Where the picture differed after this edit, on the 1440 by 900 canvas. */
  box?: { x: number; y: number; w: number; h: number };
  /** The places inside the box that really changed, when the daemon could tell them apart. */
  spots?: { x: number; y: number; w: number; h: number }[];
  /** On the last step of a finished request: how long the agent worked on it, leaving out time it sat stopped. */
  took?: number;
  /** On the last step of a request that was stopped before it finished (Esc, or Stop on the screen). */
  stopped?: boolean;
};

export const PHASES = ['Reading', 'Planning', 'Building', 'Done'];

/** Where the agent stands. The daemon's word is the only word: `idle` says whether a turn is going on. The one thing the
 *  screen adds is how long it has been since the agent last did anything, so a chat that has gone silent is said to be
 *  quiet (it may still be working) and is not called done. 20 minutes is where the daemon calls a chat silent too. */
export const QUIET_MS = 20 * 60000;
export type Stand = 'working' | 'quiet' | 'stopped' | 'finished';
export function standOf(D: Pick<Feed, 'idle' | 'stopped' | 'now'> | null | undefined, lastAt?: number): Stand {
  if (!D) return 'finished';
  if (D.idle === false) return lastAt && D.now - lastAt > QUIET_MS ? 'quiet' : 'working';
  return D.stopped ? 'stopped' : 'finished';
}

// The page an address is on. An app that keeps its pages after a "#" ("/#/pricing") is on that page, not on "/".
export const pathOf = pageOf;

const relTo = (ws: string, p: string) => String(p || '').replace(/^\/private/, '').replace(ws.replace(/^\/private/, '') + '/', '');
const words = (f: string) => f.split('/').pop()!.replace(/\.[a-z]+$/i, '').replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
const plain = (t: unknown) => String(t || '').replace(/[*`#]+/g, '').replace(/\s+/g, ' ').trim();
// A message with a file attached starts with its path: show that something was attached, then your words.
export const askedWords = (t: string) => {
  const s = String(t || '').replace(/<(system_instruction|command-[a-z]+)>[\s\S]*?<\/\1>/g, '');
  const cut = s.replace(/\S*\.context\/attachments\/[^\n]*?\.(png|jpe?g|gif|webp|pdf|mp4|txt|md|json|csv)\b/gi, '');
  return plain(cut) || 'A message with attachments';
};

const CONTRACT = /(^|\/)contracts?(\.md$|\/.+\.md$)/i, LOG = /(^|\/)(context|decisions?|backlog|design)\.md$|(^|\/)decisions\/.+\.md$/i;
// An index is rebuilt from the entries it lists, so its lines are not new decisions.
const kindOfDoc = (f: string) => /(^|\/)index\.md$/i.test(f) ? null : CONTRACT.test(f) ? 'contract' as const : LOG.test(f) ? 'log' as const : null;

function reading(f: string): string {
  let m;
  if (/\.backstage\/shots\//.test(f)) return 'Looking at your picture';
  if (CONTRACT.test(f)) return 'Reading your contracts';
  if (/(^|\/)(context|decisions?|backlog)\.md$|(^|\/)decisions\//i.test(f)) return 'Reading your decision log';
  if ((m = f.match(/@base-ui(?:-components)?\/react\/([a-z-]+)/))) return `Learning how Base UI’s ${m[1].replace(/-/g, ' ')} works`;
  if (/node_modules\/next\/.*docs/.test(f)) return `Checking the Next.js guide on ${words(f)}`;
  if (/design(-system)?\.md$/i.test(f)) return 'Reading your design rules';
  if (/token|theme|tailwind\.config/i.test(f)) return 'Reading your colours, type and spacing';
  if (/(^|\/)components?\//i.test(f)) return `Looking at your ${words(f)} component`;
  if (/\.(css|scss)$/.test(f)) return 'Looking at the current styles';
  if (/package\.json$/.test(f)) return 'Checking what is installed';
  if (/(^|\/)(page|layout|index)\.(t|j)sx?$|\.html$/.test(f)) return 'Looking at the current page';
  return `Reading ${f.split('/').pop()}`;
}

function writing(ws: string, r: Row): string {
  const f = r.files?.[0], name = f ? relTo(ws, f.rel) : '';
  if (/\.(css|scss)$/.test(name)) return 'Setting up the styles';
  if (/(^|\/)page\.(t|j)sx?$|(^|\/)index\.(t|j)sx?$|\.html$/.test(name)) return 'Putting it on the page';
  if (/(^|\/)layout\.(t|j)sx?$/.test(name)) return 'Setting up the page frame';
  if (/\.md$/.test(name)) return 'Writing notes';
  if (/\.(ts|js|json)$/.test(name)) return `Writing the ${words(name)} content`;
  return `${f?.created ? 'Building' : 'Changing'} the ${words(name)}`;
}

function describe(ws: string, r: Row): Omit<Step, 't'> {
  const rel = (p: string) => relTo(ws, p);
  if (r.type === 'tool') {
    if (r.failed) return { phase: 0, doing: 'Something did not work', detail: [r.tool, r.output || r.label] };
    if (r.tool === 'Read') return { phase: 0, doing: reading(rel(r.label)), detail: [rel(r.label), r.peek], readContract: CONTRACT.test(rel(r.label)) ? rel(r.label) : null };
    if (r.tool === 'Glob' || r.tool === 'Grep') { const base = /base-ui/.test(r.label + r.detail); return { phase: 0, doing: base ? 'Looking through Base UI’s parts' : 'Looking through the project', detail: ['what it found', r.output] }; }
    if (r.tool === 'Skill') return { phase: 0, doing: 'Loading a skill', detail: ['the skill', r.label] };
    if (r.tool === 'Bash') return { phase: 0, doing: r.detail || 'Running a command', detail: ['the command', r.label] };
    if (/figma/i.test(r.tool)) return { phase: 0, doing: /screenshot/i.test(r.tool) ? 'Looking at your Figma frame' : 'Reading your Figma frame', detail: ['the request', r.label] };
    return { phase: 0, doing: `Using ${r.tool.split('__').pop()}`, detail: ['the request', r.label] };
  }
  // The browser's own error page (the app was down) is not a picture of the app, so it is never a change. Older pictures carry no flag, only the address.
  const visible = !!(r.after && !r.after.down && !/^chrome-error:/.test(r.after.url || '') && (!r.region || r.region.changed));
  const broke = !!r.overlay?.present;
  const files = r.files || [];
  // A change to your contracts or decision log is a record, with its new lines shown beside the screen.
  const records: Entry[] = files.flatMap(change => {
    const file = rel(change.rel), kind = kindOfDoc(file);
    if (!kind) return [];
    const added = String(change.diff || '').split('\n').filter(l => l[0] === '+' && !l.startsWith('+++')).map(l => l.slice(1));
    // What was written, without any front matter, and when: from the file's name or its text.
    const body = added.join('\n').replace(/^\s*---\n[\s\S]*?\n---\n/, '').trim().slice(0, 8000);
    const date = (file + '\n' + body).match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] || null;
    const undated = (t: string) => t.replace(/^\d{4}-\d{2}-\d{2}\s*[·:—-]*\s*/, '');
    // Each list entry, heading or table row is its own record; otherwise the change is summed up in one.
    // A file that is one decision is named by its heading, not listed line by line.
    const title = /(^|\/)decisions\//i.test(file) && added.find(l => /^#{1,4}\s/.test(l) || /^title:/i.test(l));
    if (title) return [{ kind, file, who: null, body, date, text: undated(plain(title.replace(/^title:\s*/i, '')).replace(/^["']|["']$/g, '')) }];
    const entries = added.filter(l => /^\s*([-*]\s|\d+\.\s|#{1,4}\s|\|)/.test(l) && !/^[\s|:-]+$/.test(l));
    return (entries.length ? entries : [added.filter(l => l.trim()).slice(0, 2).join(' ') || 'Changed']).slice(0, 20).map(l => {
      let text = plain(l.replace(/^\s*([-*]|\d+\.|#{1,4})\s+/, '').replace(/\|/g, ' · ').replace(/^[\s·]+|[\s·]+$/g, ''));
      text = undated(text);
      const who = text.match(/^(Decided|Agent call|Open)\s*[·:—-]+\s*/i);
      return { kind, file, body, date, who: who ? who[1] : null, text: who ? text.slice(who[0].length) : text };
    });
  });
  const notes = files.filter(f => /\.md$/i.test(f.rel)).length;
  const onlyDocs = records.length > 0 && notes === files.length;
  const title = onlyDocs ? (records[0].kind === 'contract' ? 'Updating your contracts' : 'Writing down a decision') : writing(ws, r);
  return {
    phase: onlyDocs ? 1 : 2, records, routes: r.routes?.length ? r.routes : null, shotAt: r.after ? pathOf(r.after.url) : null,
    doing: broke ? `${title}. An error showed on the page` : title, broke, error: broke ? errorLine(r.overlay?.text) || undefined : undefined, visible, frame: r.after || null, before: r.before || null,
    touched: String(r.element?.text || '').replace(/\s+/g, ' ').trim().slice(0, 48) || undefined,
    box: r.after && r.region?.changed && r.region.w && r.region.h ? { x: r.region.x || 0, y: r.region.y || 0, w: r.region.w, h: r.region.h } : undefined,
    spots: r.after && r.region?.changed && r.region.spots?.length ? r.region.spots : undefined,
    detail: ['the code: ' + files.map(f => rel(f.rel)).join(', '), files.map(f => String(f.diff || '').split('\n').filter(l => !/^(---|\+\+\+|@@)/.test(l)).join('\n')).join('\n').slice(0, 4000)],
  };
}

// One request, one timeline: everything between what you asked and what you asked next.
// Git chores are not requests either.
/** A finished request's before and after: the same page when you asked and when the agent was done. */
export function compareOf(q: Request | undefined, rows: Row[], steps: Step[]): { before: Frame; after: Frame } | null {
  if (!q || steps.at(-1)?.phase !== 3) return null;
  // The message that began it, or the comment, when it waited its turn in the queue.
  const head = rows.find(r => r.id === q.id && (r.type === 'prompt' || r.type === 'note'));
  if (head?.began && head.ended && head.overall?.changed) return { before: head.began, after: head.ended };
  // With no picture from the start and the end: the page before its first change and after its last.
  const seen = steps.filter(s => s.visible && s.frame), last = seen.at(-1);
  const first = last && seen.find(s => s.before && pathOf(s.before.url) === pathOf(last.frame!.url));
  return first && last ? { before: first.before!, after: last.frame! } : null;
}

/** The pictures for the moment you are on: that change's before and after, or, at the end, the whole request's. */
/** Where a change is lit, on the 1440 by 900 canvas, biggest first. Each spot gets a little room round it and is never
 *  smaller than a fingertip (a one-pixel change must still be seen), and windows that touch are made one, so the
 *  outlines never lie over each other. A change with no spots lights its one box. */
export function lightOf(s: Pick<Step, 'box' | 'spots'>): { x: number; y: number; w: number; h: number }[] {
  const W = 1440, H = 900, PAD = 6, MIN = 32;
  let win = (s.spots?.length ? s.spots : s.box ? [s.box] : []).map(p => {
    const w = Math.max(MIN, p.w + 2 * PAD), h = Math.max(MIN, p.h + 2 * PAD);
    const x = Math.min(Math.max(0, p.x + p.w / 2 - w / 2), Math.max(0, W - w)), y = Math.min(Math.max(0, p.y + p.h / 2 - h / 2), Math.max(0, H - h));
    return { x, y, w: Math.min(w, W), h: Math.min(h, H) };
  });
  for (let again = true; again;) {
    again = false;
    outer: for (let i = 0; i < win.length; i++) for (let j = i + 1; j < win.length; j++) {
      const a = win[i], b = win[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
        const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        win = win.filter((_, k) => k !== i && k !== j).concat({ x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y });
        again = true; break outer;
      }
    }
  }
  return win.sort((a, b) => b.w * b.h - a.w * a.h);
}

export function pairAt(q: Request | undefined, rows: Row[], steps: Step[], at: number): { before: Frame; after: Frame; box?: Step['box']; whole: boolean } | null {
  if (steps[at]?.phase === 3) { const all = compareOf(q, rows, steps); if (all) return { ...all, whole: true }; }
  for (let k = Math.min(at, steps.length - 1); k >= 0; k--) { const s = steps[k]; if (s.visible && s.frame && s.before) return { before: s.before, after: s.frame, box: s.box, whole: false }; }
  return null;
}
/** "40 s", "2 min 5 s", "1 h 12 min". */
export function lasted(ms: number) {
  const s = Math.round(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : m ? `${m} min${s % 60 ? ` ${s % 60} s` : ''}` : `${Math.max(1, s)} s`;
}

export function split(rows: Row[]): Request[] {
  const out: Request[] = turns(rows).map(q => (q.comment ? q : { ...q, text: askedWords(q.text) }));
  // A chore closes whatever came before it, then drops out of the list.
  const kept = out.filter((q, i) => {
    if (!isChore(q.text, q.rows)) return true;
    if (i > 0) out[i - 1].closed = true;
    return false;
  });
  return kept.filter((q, i) => i === kept.length - 1 || q.rows.some(r => r.type === 'tool' || r.type === 'edit'));
}

const DECISION = /^\s*(?:[-*]\s*)?\**decision\**\s*:\**\s*(.+?)\s*$/i;
const CODE = /\.(tsx|jsx|ts|js|mjs|vue|svelte|astro|html|css|scss)$/i;
const CHECKING = /playwright|puppeteer|screenshot|browser|vitest|jest|\btsc\b|\blint|\btest|\bcheck|\bverify|curl [^|]*localhost/i;

export type PlanItem = { text: string; state: 'done' | 'current' | 'todo' | 'missed' };
// What a step of a plan would leave behind if it were done.
function needs(text: string) {
  if (/^\s*(read|look|inspect|find|understand|review|explore|study|gather|see|learn)\b/i.test(text)) return ['read'];
  const out: string[] = [];
  if (/\b(check|verify|test|confirm|browser|screenshot|make sure)\b/i.test(text)) out.push('check');
  if (/\b(log|record|decision|changelog|document|write (it|this) (up|down))\b/i.test(text)) out.push('log');
  if (!/^\s*(check|verify|test|confirm|log|record)\b/i.test(text) && (!out.length || /\b(add|build|create|make|put|change|update|implement|wire|fix|remove|move|style|replace)\b/i.test(text))) out.push('build');
  return out;
}
// Ticks come from what happened (files changed, checks run, decisions logged), helped by what the agent says.
export function planProgress(steps: Step[], at: number): PlanItem[] {
  const seen = steps.slice(0, at + 1), pi = seen.map(s => !!s.plan).lastIndexOf(true);
  if (pi < 0) return [];
  const now = seen.at(-1)!, finished = now.phase === 3, saidDone = new Set(now.doneNos || []), stepNo = now.stepNo || 0;
  const first = seen.findIndex(s => s.edit);
  const edited = first >= 0, checked = edited && seen.slice(first + 1).some(s => s.check);
  const logged = seen.slice(pi).some(s => s.records?.some(r => r.kind === 'log'));
  // Building is only over once something else has started, or the work has finished.
  const evidence: Record<string, boolean> = { read: edited || checked || logged, check: checked, log: logged, build: edited && (checked || logged || finished) };
  let current = false;
  return seen[pi].plan!.map((text, k) => {
    const n = k + 1;
    if (saidDone.has(n) || n < stepNo || needs(text).every(x => evidence[x])) return { text, state: 'done' as const };
    if (finished) return { text, state: 'missed' as const };
    if (!current) { current = true; return { text, state: 'current' as const }; }
    return { text, state: 'todo' as const };
  });
}

function readSaid(text: string) {
  const lines = String(text || '').split('\n'), rest: string[] = [], decisions: string[] = [];
  let plan: string[] | null = null, inPlan = false;
  for (const line of lines) {
    const d = line.match(DECISION);
    if (d) { decisions.push(plain(d[1])); inPlan = false; continue; }
    const head = line.match(/^\s*[#*\s]*(?:the |my )?plan\**\s*:\**\s*(.*)$/i);
    if (head) { plan = []; inPlan = true; if (head[1].trim()) rest.push(head[1]); continue; }
    const item = inPlan && line.match(/^\s*(?:\d+[.)]|[-*•])\s+(.+)$/);
    if (item) { plan!.push(plain(item[1])); continue; }
    if (inPlan && line.trim() && plan!.length) inPlan = false;
    rest.push(line);
  }
  const stepNos = [...String(text || '').matchAll(/\bstep\s+(\d+)\s*[:.\u2014-]/gi)].map(m => Number(m[1]));
  const doneNos = [...String(text || '').matchAll(/^\s*\**done\**\s*:\**\s*(?:step\s*)?(\d+)/gim)].map(m => Number(m[1]));
  return { plan: plan && plan.length ? plan : null, decisions, step: stepNos.length ? Math.max(...stepNos) : null, doneNos, rest: plain(rest.join(' ')) };
}

export function stepsOf(q: Request, latest: boolean, D: Feed): Step[] {
  const ws = D.ws || '';
  const out: Step[] = [{ t: q.t, phase: 0, doing: q.comment ? 'You commented' : 'You asked', why: q.text, mine: q.comment }];
  let said = '', phase = 0, stepNo = 0;
  const doneNos: number[] = [];
  for (const r of q.rows) {
    if (r.type === 'thought') { said = plain(r.text); continue; }
    if (r.type === 'said') {
      const w = readSaid(r.text);
      if (w.step) stepNo = w.step;
      doneNos.push(...w.doneNos);
      if (w.plan) { phase = Math.max(phase, 1); out.push({ t: r.t, phase, doing: 'Planning', why: w.plan.join(' · '), plan: w.plan, stepNo }); }
      for (const d of w.decisions) { phase = Math.max(phase, 1); out.push({ t: r.t, phase, doing: 'Made a decision', why: d, decision: d, stepNo }); }
      said = w.rest; if (said && out.length > 1 && !out.at(-1)!.why) out.at(-1)!.why = said;
      continue;
    }
    if (r.type === 'note') { out.push({ t: r.t, phase, doing: 'You gave a note', why: r.text, mine: true }); continue; }
    // Edits made by a command count too. Scratch files in .context are not the product.
    const touched = (r.files || []).map(f => relTo(ws, f.rel)).filter(f => !f.startsWith('.context/'));
    if (r.type !== 'tool' && r.type !== 'edit' && !(r.type === 'change' && (r.region?.changed || touched.some(f => kindOfDoc(f) || CODE.test(f))))) continue;
    const s = describe(ws, r); phase = Math.max(phase, s.phase);
    const edit = r.type !== 'tool' && touched.some(f => CODE.test(f) && !kindOfDoc(f));
    const check = r.type === 'tool' && !r.failed && ((r.tool === 'Bash' && CHECKING.test(`${r.detail} ${r.label}`)) || (r.tool === 'Read' && /\.(png|jpe?g|webp)$/i.test(r.label || '') && !/\.backstage\/shots\//.test(r.label)));
    // What part of the design this step touched: the system it read, or what it changed.
    const looked = r.type === 'tool' && (r.tool === 'Read' || /figma/i.test(r.tool || '')) && /design(-system)?\.md$|(^|\/)GUI\.md$|token|theme|tailwind\.config|globals?\.css|@base-ui|(^|\/)components?\/|figma/i.test(r.tool === 'Read' ? relTo(ws, r.label || '') : r.tool || '');
    const tags = looked ? ['DESIGN SYSTEM'] : r.type === 'tool' ? [] : tagsFor((r.files || []).map(f => ({ ...f, rel: relTo(ws, f.rel) })).filter(f => !f.rel.startsWith('.context/')));
    out.push({ ...s, t: r.t, phase, why: said, stepNo, doneNos: [...doneNos], edit, check, tags, screens: r.screens, also: r.also });
    said = '';
  }
  // The daemon says whether a turn is going on (`idle`). A turn that has ended is finished, and one that has not is
  // not, however quiet it has been: a long build says nothing for minutes (see `standOf`). Only a chat the daemon
  // says nothing about (a rehearsal) falls back on two minutes of quiet.
  const quiet = D.idle === undefined && D.now - (q.rows.at(-1)?.t || q.t) > 120000;
  const last = [...q.rows].reverse().find(r => r.type === 'said');
  if ((!latest || q.closed || D.idle || quiet) && (out.length > 1 || !!last)) {
    const stopped = !![...q.rows].reverse().find(r => r.type === 'end')?.stopped || (latest && !!D.stopped);
    const doing = stopped ? 'Stopped before it finished'
      : out.some(s => s.visible) ? 'Done'
      : out.some(s => s.phase === 2) ? 'Done, but nothing on screen changed'
      : out.length === 1 ? 'Answered in words'
      : 'Finished without changing anything';
    out.push({ stepNo, doneNos: [...doneNos], t: lastWorked(q), phase: 3, took: worked(q), doing, stopped, why: last ? plain(last.text) : '' });
  }
  return out;
}
