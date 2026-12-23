// What the agent knew: what was loaded into it automatically, and what it went and looked up, before and
// after its first change. Shared by the daemon and the screen.
export const AREAS = ['design', 'log', 'contracts'];
export const AREA_NAMES = { design: 'Design system', log: 'Decision log', contracts: 'Contracts', other: 'Instructions and skills' };

const PATTERNS = {
  contracts: /(^|[\s/"'=])(contracts?\.md|contracts\/|contracts-[a-z-]+\.md)|\.claude\/rules\/contracts/i,
  log: /(^|[\s/"'=])(context\.md|decisions?\.md|backlog\.md|parent-sync\.md|context\/(decisions|reports))|context\/decisions/i,
  design: /(^|[\s/"'=])(design(-system)?\.md|gui\.md|gui\/|components\/|styles?\/tokens|theme\.(css|ts|json)|tailwind\.config|globals?\.css|typography\.css)|context\/design-system|component-inventory|figma|@base-ui|\btokens?\.(css|ts|json)\b/i,
};
export const areaOf = target => ['contracts', 'log', 'design'].find(a => PATTERNS[a].test(String(target || ''))) || null;

const LOOKING = /(^|[;&|(]\s*|\bthen\s+|\bdo\s+)(cat|sed -n|head|tail|grep|rg|ls|find|awk|less|wc)\b/;
const CHANGES = /\.(tsx|jsx|ts|js|mjs|vue|svelte|astro|html|css|scss)$/i;
const names = (target, area) => {
  const words = String(target).split(/[\s"'|;&<>()=]+/).filter(w => (w.includes('/') || /\.\w{2,4}$/.test(w)) && areaOf(' ' + w) === area);
  return words.map(w => w.replace(/\/+$/, '').split('/').slice(-2).join('/'));
};

// rows: one request's rows. loaded: [{ t, file }] for the whole chat, up to `until`.
export function knew(rows, loaded = [], until = Infinity) {
  const out = Object.fromEntries([...AREAS, 'other'].map(a => [a, { loaded: [], before: [], after: [] }]));
  const add = (list, item) => { if (item && !list.includes(item) && list.length < 12) list.push(item); };
  for (const x of loaded) {
    if (x.t > until) continue;
    const base = x.file.split('/').pop();
    add(out[areaOf(' ' + x.file) || 'other'].loaded, base);
  }
  let changed = false;
  for (const r of rows) {
    if ((r.type === 'edit' || r.type === 'change') && (r.files || []).some(f => CHANGES.test(f.rel) && !f.rel.startsWith('.context/'))) { changed = true; continue; }
    if (r.type !== 'tool' || r.failed) continue;
    const when = changed ? 'after' : 'before';
    if (r.tool === 'Skill') { add(out.other[when], 'skill: ' + String(r.label || '').replace(/[{}"]/g, '').replace(/^skill:/, '').split(',')[0].slice(0, 60)); continue; }
    const looking = r.tool === 'Read' || r.tool === 'Grep' || r.tool === 'Glob' || (r.tool === 'Bash' && LOOKING.test(r.label || '')) || /figma|design/i.test(r.tool || '');
    if (!looking) continue;
    const target = r.tool === 'Bash' || r.tool === 'Read' ? r.label : `${r.label} ${r.detail || ''}`;
    for (const area of AREAS) {
      if (/figma/i.test(r.tool || '')) { if (area === 'design') add(out.design[when], 'your Figma file'); continue; }
      for (const n of names(' ' + target, area)) add(out[area][when], n);
    }
  }
  return out;
}
