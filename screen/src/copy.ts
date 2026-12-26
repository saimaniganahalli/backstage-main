// The words the activity log uses, in one place. A line says who did what, in the past tense, in words about
// your design. Anything the agent wrote that does not read that way is replaced by a plain sentence.


// Every sentence the log writes by itself.
export const VERB = {
  asked: 'asked', commented: 'gave a note', queued: 'queued', finished: 'finished', working: 'is handling it', thought: 'thought', said: 'said', planned: 'made a plan', decided: 'decided',
  started: 'started with', read: 'read', searchedFor: 'searched for', searchedCode: 'searched the code', lookedAround: 'looked around the project',
  pictureYours: 'looked at the picture you sent', pictureOwn: 'looked at a screenshot of the app',
  changed: 'changed', changedOutside: 'changed files', broke: 'left an error on the page', usedSkill: 'used the skill',
  readWeb: 'read the web', searchedWeb: 'searched the web', lookedAtFigma: 'looked at Figma', helpedBy: 'had a helper', handed: 'handed work to a helper',
  reported: 'reported back', tookIn: 'used what the helper found', addedTo: 'added to your', updatedYour: 'updated your', updated: 'updated',
  ranCheck: 'ran a check', ranCommand: 'ran a command', didNotCheck: 'did not check', corrected: 'corrected this afterwards',
  sentToRead: 'sent Claude to read first', sentHelperToRead: 'sent a helper to read first', letThrough: 'let Claude go on without reading',
} as const;

// The people who changed files this chat did not make: you, or another chat in the same project.
export const OUTSIDE = 'You or another chat';

// What a hover on one of your rules says, since not everyone knows the word.
export const HINT = {
  design: 'Your design system: the components and values the work should use.',
  contracts: 'Your contracts: rules the work must follow, kept in contracts.md.',
  log: 'Your decision log: decisions written down so the next chat knows why.',
} as const;

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// --- Past tense -------------------------------------------------------------------------------------------

const IRREGULAR: Record<string, string> = {
  run: 'ran', rerun: 'reran', find: 'found', read: 'read', reread: 'reread', write: 'wrote', rewrite: 'rewrote', make: 'made', build: 'built',
  rebuild: 'rebuilt', see: 'saw', get: 'got', set: 'set', keep: 'kept', send: 'sent', put: 'put', take: 'took', give: 'gave', begin: 'began',
  hide: 'hid', split: 'split', let: 'let', cut: 'cut', go: 'went', do: 'did', undo: 'undid', redo: 'redid', have: 'had', bring: 'brought',
  choose: 'chose', draw: 'drew', hold: 'held', leave: 'left', lose: 'lost', meet: 'met', say: 'said', think: 'thought', spin: 'spun',
  override: 'overrode', shrink: 'shrank', sit: 'sat', stand: 'stood', win: 'won', show: 'showed', 'dry-run': 'dry-ran', typecheck: 'type-checked', shut: 'shut', swap: 'swapped',
};
// Words whose last letter doubles before -ed.
const DOUBLE = new Set(['log', 'plan', 'stop', 'drop', 'scan', 'skip', 'strip', 'pin', 'trim', 'clip', 'ship', 'map', 'tag', 'zip', 'wrap', 'grab', 'tap', 'commit', 'submit', 'refer', 'permit', 'admit', 'control', 'prep', 'step', 'slip', 'flip', 'chop', 'shop', 'screenshot', 'fit', 'wrap', 'rub', 'jam', 'quit']);
const VERBS = new Set(`
  run check test retest rerun build rebuild verify fix add remove hide show log record summarise summarize screenshot restart start stop install commit push
  deploy tidy keep release apply update name delete read reread find list compare wire retry repeat measure count pull extract typecheck lint inspect confirm
  scroll pick clear rename locate reproduce trace outline collect serve soften shorten scan wait generate move finish look open close create write rewrite
  make set get see use try review load save print capture download fetch render copy merge watch rehearse port index search clean turn switch change replace
  swap restore revert reset refactor split join sort filter group convert format parse validate sync compile bundle publish upload send gather prepare enable
  disable toggle ensure guard handle debug diagnose investigate explore examine analyse analyze audit assess evaluate decide draft design draw sketch mock
  prototype demo present explain document describe note mark flag tag label tick launch kill spawn poll ping probe diff patch revisit crop resize scale align
  center centre tighten loosen trim shrink grow expand collapse stage amend sweep prune wipe reload refresh relaunch reopen recheck rescan retrace redo undo
  override rework tweak adjust cut paste drop pin unpin mount unmount stub simulate emulate exercise click type press hover drag select deselect focus
  navigate visit browse submit approve reject accept decline remember forget learn teach migrate upgrade downgrade bump pin lock unlock unblock block
  isolate separate combine merge dedupe deduplicate normalise normalize localise localize translate reword rephrase simplify clarify polish improve
  restructure reorganise reorganize reorder rearrange relabel resolve settle wire stitch graft cherry-pick rebase tag untag release ship stash dry-run
  keep leave bring take put give hold meet pay spin split shut spot notice catch miss skip ignore include exclude limit cap raise lower hold slow speed
  edit view type-check double-check re-run re-test reveal display tap point pass fail throw wrap unwrap parse stringify decode encode escape unescape quote unquote sanitise sanitize scrub clean redact mask unmask
`.split(/\s+/).filter(Boolean));

function ed(word: string): string {
  const w = word.toLowerCase();
  const done = IRREGULAR[w] ?? (/(ed|ing)$/.test(w) ? w
    : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ied'
    : /e$/.test(w) ? w + 'd'
    : DOUBLE.has(w) ? w + w.at(-1) + 'ed'
    : w + 'ed');
  return word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase() ? done.charAt(0).toUpperCase() + done.slice(1) : done;
}

const DETERMINER = /^(the|a|an|all|it|its|this|that|each|every|both|more|one|two|three|my|your|our|how|why|what|whether|if|any|some|both|these|those|them)$/i;

// "rename the label, check and rerun" -> "renamed the label, checked and reran". Commands are described in the
// imperative; a log of things done reads better in the past.
export function pastTense(description: string): string {
  const parts = String(description || '').trim().split(/(,\s*(?:and\s+)?|\s+and\s+|\s+then\s+|;\s*)/i);
  return parts.map((part, i) => {
    if (i % 2) return part;
    return part.replace(/^([A-Za-z][A-Za-z-]*)(\s+\S+)?/, (whole, word: string, next?: string) => {
      const w = word.toLowerCase();
      const verb = VERBS.has(w) || w in IRREGULAR || (i === 0 && !!next && DETERMINER.test(next.trim()) && !/(ed|ing|s)$/.test(w));
      return verb ? ed(word) + (next || '') : whole;
    });
  }).join('');
}

// --- Plain words ------------------------------------------------------------------------------------------

const PAST = /^(?:[a-z-]+ed|ran|reran|read|reread|found|wrote|rewrote|made|built|rebuilt|saw|got|set|kept|sent|put|took|gave|began|hid|split|let|cut|went|did|had|brought|chose|drew|held|left|lost|met|said|thought|spun|overrode|shrank|sat|stood|won|dry-ran|undid|redid|showed|shut|was|were|is|are|will|started|did)\b/i;
const CODE_SHAPE = /[\\{}\[\]<>=$|*^]|\w\.\w+\(|\w\/[\w.[\]-]+\/\w|\/\.[a-z]|`/;
export const MAX_LINE = 90;

// Whether a sentence the agent wrote reads like something a person would say.
export const isPlain = (text: string) => {
  const t = String(text || '').trim();
  return t.length > 0 && t.length <= MAX_LINE && !CODE_SHAPE.test(t) && PAST.test(t) && !/\s{2,}/.test(t);
};

// The agent's own description of what it did, in the past tense, or the fallback when it would not read well.
export const humane = (description: string, fallback: string) => {
  const said = pastTense(description);
  return isPlain(said) ? said.charAt(0).toLowerCase() + said.slice(1) : fallback;
};

// A file name worth showing: it has a real extension and is not a piece of code that merely looks like one.
const SHOWN = /^[\w][\w .-]*\.(tsx?|jsx?|mjs|cjs|css|scss|md|json|html?|ya?ml|txt|png|jpe?g|webp|svg|sh|py|sql|csv|pdf)$/i;
export const fileLabel = (name: string) => {
  const n = String(name || '').replace(/[,.:;]+$/, '');
  return SHOWN.test(n) && !/^(console|process|window|document|JSON|Math|Object|Array)\./.test(n) && n.length <= 48 ? n : null;
};

// --- Names ------------------------------------------------------------------------------------------------

// What a feature of the agent's toolbox was for, in your words.
export function usedFor(tool: string): string {
  const t = String(tool || '');
  if (t.startsWith('mcp__')) {
    const [, server = '', name = ''] = t.split('__');
    if (/session|workspace|chat/i.test(name)) return 'checked on another chat';
    if (/artifact/i.test(name)) return 'published a page';
    const app = server.replace(/^claude_ai_/, '').replace(/[_-]+/g, ' ').replace(/^\w/, c => c.toUpperCase());
    return app ? `used ${app}` : 'used another app';
  }
  const known: Record<string, string> = {
    ToolSearch: 'looked up what else it could use', AskUserQuestion: 'asked you a question', TodoWrite: 'updated its to-do list',
    EnterPlanMode: 'started planning', ExitPlanMode: 'finished planning', NotebookEdit: 'edited a notebook', Monitor: 'kept an eye on something',
    ScheduleWakeup: 'set itself a reminder', SendMessage: 'sent a message', Workflow: 'ran a set of helpers',
  };
  return known[t] || 'used an extra feature';
}

const HELPER_NAME: Record<string, string> = { Explore: 'Search helper', Plan: 'Planning helper', 'web-fetch': 'Web helper' };
export const helperName = (type: string) => (!type || /general|claude|fork/i.test(type) ? 'Helper' : HELPER_NAME[type] || 'Helper');

// --- The gist ---------------------------------------------------------------------------------------------

type Line = { actor: string; verb: string; chips: { kind: string; label: string }[]; tone?: string };

// One sentence for the top of the log: what has happened so far.
/** `also` are pages that changed without being the one worked on: they count as changed screens too. */
export function gist(events: Line[], also: string[] = []) {
  const mine = events.filter(e => e.actor === 'Claude' || /helper/i.test(e.actor));
  const screens = new Set(mine.filter(e => e.verb === VERB.changed).flatMap(e => e.chips.filter(c => c.kind === 'screen').map(c => c.label)));
  const changed = mine.some(e => e.verb === VERB.changed);
  for (const route of also) screens.add(route.replace(/^\//, '') || 'Home');
  const decisions = mine.filter(e => e.verb === VERB.decided).length;
  const logged = mine.filter(e => e.verb === VERB.addedTo && e.chips.some(c => c.kind === 'log')).length;
  const checks = mine.filter(e => e.chips.some(c => c.kind === 'check')).length;
  const helpers = events.filter(e => e.verb === VERB.reported).length;
  const failed = mine.filter(e => e.tone === 'bad' && e.verb !== VERB.didNotCheck).length;
  const parts = [
    screens.size ? `changed ${plural(screens.size, 'screen')}` : changed ? 'changed some code' : '',
    decisions ? `made ${plural(decisions, 'decision')}` : '',
    logged ? `added to the decision log` : '',
    checks ? `run ${plural(checks, 'check')}` : '',
    helpers ? `used ${plural(helpers, 'helper')}` : '',
  ].filter(Boolean);
  const said = parts.length ? parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : 'not changed anything yet';
  const more = [failed ? `${plural(failed, 'step')} did not work.` : '', mine.some(e => e.verb === VERB.didNotCheck) ? 'Something was not checked.' : ''].filter(Boolean);
  return [`Claude has ${said}.`, ...more].join(' ');
}

/** An error as it was printed, without the colour codes a terminal would have turned into colour. */
export const plainError = (text?: string | null) => String(text || '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').trim();
// Lines that wrap an error without saying what it was.
const WRAPPER = /^(npm (ERR!|error)\s*((code|errno|syscall|path|command)\b.*|A complete log.*)?$|>|at |exit code \d+$|command failed( with exit code \d+)?[.:]?$|traceback \(most recent call last\):$|file ".*", line \d+|[\^~=-]+$)/i;
const HEADING = /^(build error|runtime error|unhandled runtime error|failed to compile)\s*[:.-]?\s*/i;

/** The first line of an error that says something. For an error left on your page this is the framework's overlay
 *  text: the error that showed, not a layout problem. With `max` it is cut at a word; where CSS can end it with
 *  "…" at whatever width there is, pass Infinity. */
export const errorLine = (text?: string | null, max = 110) => {
  const lines = plainError(text).split(/\r?\n/).map(l => l.trim()).filter(l => !WRAPPER.test(l));
  const t = (lines.map(l => l.replace(/^npm (ERR!|error)\s*/i, '').replace(HEADING, '').replace(/\s+/g, ' ').trim()).find(Boolean)) || '';
  // Rows kept before this change hold Vite's whole overlay, its stylesheet included: that is not a message.
  if (!t || /:host|\.backdrop|\.window\b/.test(t)) return '';
  return t.length <= max ? t : t.slice(0, max).replace(/\s+\S*$/, '') + '…';
};
