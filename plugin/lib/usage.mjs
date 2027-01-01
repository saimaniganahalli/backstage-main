// How much each part of Backstage is used, to tell what is used a lot and what is not used at all.
// Only the name of a feature, from the closed list below, and a count for each day. Never what someone wrote,
// which pages or files, which chat, or any picture. It stays on this computer, in Backstage's own folder.

const g = (group, label) => ({ group, label });
/** Every feature that is counted. Anything not in this list is ignored, so nothing else can get into the file. */
export const FEATURES = {
  note: g('Notes', 'A note sent'),
  note_pointed: g('Notes', 'A note about a spot you pointed at'),
  note_picture: g('Notes', 'A note with a picture'),
  note_measurement: g('Notes', 'A note with measurements'),
  note_recording: g('Notes', 'A note with a recording'),
  proof_again: g('Notes', 'A note sent back because its spot looked the same'),
  acted: g('Notes', 'Backstage tried a change itself'),
  note_saved: g('Notes', 'A note saved to use again'),
  tried_yes: g('Notes', 'Tried a change: it behaves how you wanted'),
  tried_no: g('Notes', 'Tried a change and sent back what to fix'),
  spotlight: g('Notes', 'Spotlight pressed'),
  skill_picked: g('Notes', 'A note with a skill picked from the / list'),
  snap: g('Pictures', 'Snap: a section taken'),
  record: g('Pictures', 'Record: a recording taken'),
  screenshot: g('Pictures', 'Screenshot: the whole page saved'),
  measure: g('Look closer', 'Measure turned on'),
  xray: g('Look closer', 'X-ray turned on'),
  tokens: g('Look closer', 'Tokens opened'),
  device: g('Look closer', 'Tablet or phone width chosen'),
  changed_regions: g('Look back', 'Where it changed'),
  before_after: g('Look back', 'Before and after'),
  spread: g('Look back', 'Another page a change reached, opened'),
  timeline: g('Look back', 'Timeline played or stepped'),
  history: g('Look back', 'History opened (the Draft button)'),
  queue: g('The queue', 'Waiting requests opened'),
  move: g('The queue', 'A waiting request moved'),
  release: g('The queue', 'A waiting request released now'),
  combine: g('The queue', 'Waiting requests combined'),
  uncombine: g('The queue', 'A combined request taken apart'),
  jev_hard: g('The queue', 'A request held as hard to undo'),
  ship: g('Around the work', 'Ship opened'),
  models: g('Around the work', 'Models opened'),
  agents: g('Around the work', 'Agents opened'),
  connect: g('Around the work', 'Connect opened'),
  design: g('Around the work', 'Design system opened'),
  fab: g('Around the work', 'The Backstage button put on one of your own pages'),
  update: g('Around the work', 'Update pressed'),
  usage: g('Around the work', 'Usage opened'),
  shortcut: g('Around the work', 'A keyboard shortcut pressed'),
};

const KEEP_DAYS = 400;
const WEEK = 7, MONTH = 30;
export const dayOf = (t = Date.now()) => new Date(t).toLocaleDateString('sv');
const back = (from, n) => dayOf(from - n * 86400000);

export function createUsage({ p, readJSON, writeJSON, now = () => Date.now() }) {
  const file = () => p('usage.json');
  const load = () => {
    const d = readJSON(file(), null);
    return d && typeof d === 'object' && d.days && typeof d.days === 'object' ? d : { since: dayOf(now()), days: {} };
  };

  /** Count one use. Returns false for anything that is not on the list. */
  function hit(feature) {
    if (typeof feature !== 'string' || !Object.hasOwn(FEATURES, feature)) return false;
    const d = load(), today = dayOf(now());
    const row = (d.days[today] ||= {});
    row[feature] = (row[feature] || 0) + 1;
    const oldest = back(now(), KEEP_DAYS);
    for (const k of Object.keys(d.days)) if (k < oldest) delete d.days[k];
    writeJSON(file(), d);
    return true;
  }

  /** Each feature's use over the last week and month, and all of the time counted. */
  function report() {
    const d = load(), t = now(), week = back(t, WEEK - 1), month = back(t, MONTH - 1);
    const days = Object.keys(d.days).sort();
    const counted = Math.max(1, Math.round((new Date(dayOf(t)) - new Date(d.since || days[0] || dayOf(t))) / 86400000) + 1);
    const features = Object.entries(FEATURES).map(([id, f]) => {
      let total = 0, last7 = 0, last30 = 0, used = 0, last = null;
      for (const day of days) {
        const n = d.days[day]?.[id] || 0;
        if (!n) continue;
        total += n; used++; last = day;
        if (day >= month) last30 += n;
        if (day >= week) last7 += n;
      }
      return { id, ...f, total, last7, last30, daysUsed: used, lastUsed: last };
    });
    const all30 = features.reduce((n, f) => n + f.last30, 0);
    for (const f of features) f.share = all30 ? Math.round(f.last30 / all30 * 100) : 0;
    return { since: d.since || null, counted, enough: counted >= 14, features, last30: all30 };
  }

  return { hit, report, file };
}

/** The report as plain lines, for /backstage usage. */
export function usageLines(r) {
  const out = [`Counting since ${r.since || 'today'} (${r.counted} ${r.counted === 1 ? 'day' : 'days'}) on this computer. Only the name of a feature and how many times it was used is kept.`];
  if (!r.enough) out.push('That is too few days to judge what is not used: give it two weeks.');
  const pad = (s, n) => String(s).padEnd(n);
  let group = '';
  // Groups in the order they are listed above, and within a group the most used first.
  const order = [...new Set(r.features.map(f => f.group))];
  for (const f of [...r.features].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || b.last30 - a.last30)) {
    if (f.group !== group) { group = f.group; out.push('', group); }
    out.push(`  ${pad(f.label, 38)} ${pad(f.last7, 5)} last 7 days ${pad(f.last30, 5)} last 30 days ${pad(f.total, 6)} in all${f.lastUsed ? `, last used ${f.lastUsed}` : ', not used yet'}`);
  }
  return out.join('\n');
}
