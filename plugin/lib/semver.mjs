// Which part of the version number a set of changes should move, worked out from the code itself.
//   patch  wording, style or behaviour changed; the same screens and controls
//   minor  something was added: a screen, a field, a button, a section
//   major  something people already use was removed or moved
// Counts are summed over every changed file, so code moved between files is not read as removed and added.
// It reads screens and controls, not logic: the person can always pick a different number.
import { routeOfAppDir } from './route.mjs';

const UI = /\.(tsx|jsx|vue|svelte|astro|html)$/;
const STYLE = /\.(css|scss|sass|less)$/;
const CODE = /\.(tsx|jsx|ts|js|mjs|cjs|vue|svelte|astro|html|css|scss|sass|less|json)$/;
// Work that does not reach the people using the product.
const NOT_PRODUCT = /(^|\/)(proto|labs?|__tests__|__mocks__|tests?|stories|e2e|docs?|context|\.github|\.claude|\.agents|gui|scripts)\/|\.(test|spec|stories)\.[a-z]+$|\.md$|(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/i;

const KINDS = [
  // Native elements, and a design system's own components by how they are named (EmailInput, SpeciesPicker).
  ['form field', 'form fields', /<(input|textarea|select|[A-Za-z]*(?:Input|TextField|NumberField|DateField|Textarea|TextArea|Select|Picker|Checkbox|RadioGroup|Switch|Combobox|Upload|Slider)(?:\.Root)?)(?=[\s/>])/g],
  ['button or link', 'buttons and links', /<(button|a|[A-Za-z]*(?:Button|Btn|Link))(?=[\s/>])/g],
  ['section or heading', 'sections and headings', /<(h1|h2|h3|section|form|table|nav|dialog|[A-Za-z]*(?:Table|Section|Dialog|Modal|Drawer|Tabs|Accordion)(?:\.Root)?)(?=[\s/>])/g],
];
const count = (text, re) => (String(text || '').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').match(re) || []).length;

// The address of the screen a file is, if it is one.
export function screenOf(file) {
  let m;
  if ((m = file.match(/^(?:src\/)?app\/(?:(.*)\/)?page\.(tsx|jsx|ts|js)$/))) return routeOfAppDir(m[1] || '');
  if ((m = file.match(/^(?:src\/)?pages\/(.*)\.(tsx|jsx|ts|js)$/)) && !/(^|\/)_(app|document)$/.test(m[1]) && !m[1].startsWith('api/')) return '/' + m[1].replace(/(^|\/)index$/, '');
  if (/\.html$/.test(file)) return '/' + file.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '');
  return null;
}

// changes: [{ file, from, status: 'A'|'M'|'D'|'R', before, after }]
export function judge(changes) {
  const product = changes.filter(c => CODE.test(c.file) && !NOT_PRODUCT.test(c.file) && !(c.from && NOT_PRODUCT.test(c.from)));
  if (!product.length) return { level: 'none', title: 'Update notes, tests or settings', reasons: [changes.length ? 'Only notes, tests, labs or settings changed, which people using it never see.' : 'Nothing has changed.'] };
  const major = [], minor = [], patch = [], added = [], removed = [];
  for (const c of product) {
    const now = c.status === 'D' ? null : screenOf(c.file), was = c.status === 'A' ? null : screenOf(c.from || c.file);
    if (c.status === 'A' && now) { minor.push(`A new screen: ${now}`); added.push(now); }
    else if (c.status === 'D' && was) { major.push(`A screen is removed: ${was}`); removed.push(was); }
    else if (c.status === 'R' && was && now !== was) major.push(`A screen has moved: ${was} is now ${now || 'gone'}`);
  }
  const ui = product.filter(c => UI.test(c.file) || UI.test(c.from || ''));
  // A removed or added screen already says what happened to what was on it.
  const whole = c => (c.status === 'A' && screenOf(c.file)) || (c.status === 'D' && screenOf(c.file));
  let more = false, fewer = false;
  for (const [one, many, re] of KINDS) {
    const kept = ui.filter(c => !whole(c));
    const delta = kept.reduce((n, c) => n + count(c.after, re) - count(c.before, re), 0);
    if (delta < 0) { major.push(`${-delta} fewer ${delta === -1 ? one : many}`); fewer = true; }
    else if (delta > 0) { minor.push(`${delta} more ${delta === 1 ? one : many}`); more = true; }
  }
  const styled = product.some(c => STYLE.test(c.file));
  if (styled) patch.push('Styling has changed');
  const others = product.filter(c => !STYLE.test(c.file)).length;
  if (others) patch.push(`Wording or behaviour has changed in ${others} file${others > 1 ? 's' : ''}`);
  const level = major.length ? 'major' : minor.length ? 'minor' : 'patch';
  // A name for the change when nobody has read it: the biggest thing that was counted.
  const screen = route => (route === '/' ? 'home' : route.split('/').filter(Boolean).pop().replace(/[-_]+/g, ' ').replace(/^\[(.*)\]$/, '$1'));
  const named = (verb, list) => `${verb} the ${screen(list[0])} screen${list.length > 1 ? ` and ${list.length - 1} more` : ''}`;
  const title = removed.length ? named('Remove', removed) : added.length ? named('Add', added)
    : fewer ? 'Remove parts of existing screens' : more ? 'Add to existing screens'
    : styled && !others ? 'Update styling' : 'Update wording and behaviour';
  return { level, title, reasons: [...major, ...minor, ...(level === 'patch' ? patch : [])].slice(0, 8) };
}

// The changed lines of the product, for a reader that understands them.
export const productFiles = changes => changes.filter(c => CODE.test(c.file) && !NOT_PRODUCT.test(c.file)).map(c => c.file);

export const parse = v => { const m = String(v || '').match(/^v?(\d+)\.(\d+)\.(\d+)$/); return m ? [+m[1], +m[2], +m[3]] : null; };
export const compare = (a, b) => { const x = parse(a), y = parse(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
export function bump(version, level) {
  const [a, b, c] = parse(version) || [0, 0, 0];
  if (level === 'major') return `${a + 1}.0.0`;
  if (level === 'minor') return `${a}.${b + 1}.0`;
  if (level === 'patch') return `${a}.${b}.${c + 1}`;
  return null;
}
// Before 1.0 a breaking change raises the middle number, as semantic versioning intends.
export function suggest(version, level) {
  const before1 = (parse(version) || [0])[0] === 0;
  return level === 'major' && before1 ? 'minor' : level;
}
