// The chapter tags under the timeline: what part of the design each step touched.
// An aspect counts only if its values differ between the lines removed and the lines added, so a line that
// was merely reworded does not read as a colour or spacing change.

const COLOURS = 'primary|secondary|tertiary|quaternary|brand|error|warning|success|disabled|placeholder|white|black|transparent|gray|grey|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';

const ASPECTS: [string, RegExp][] = [
  ['TYPOGRAPHY', new RegExp(`(?<![\\w-])(?:font-(?:[a-z]+)|text-(?:xs|sm|md|base|lg|xl|[2-9]xl|display-[a-z]+)|leading-[\\w.\\[\\]-]+|tracking-[\\w.\\[\\]-]+)(?![\\w-])|(?:font-size|font-family|font-weight|line-height|letter-spacing|fontSize|fontWeight|fontFamily|lineHeight)\\s*:\\s*["']?[^;,}"'<>]+`, 'g')],
  ['COLOURS', new RegExp(`(?<![\\w-])(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline)-(?:${COLOURS})(?:[_-][\\w]+)?(?:\\/\\d+)?(?![\\w-])|(?<![\\w-])(?:color|background|background-color|border-color|backgroundColor|borderColor)\\s*:\\s*["']?[^;,}"'<>]+|(?<![\\w&])#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![\\w-])|(?:oklch|rgba?|hsla?)\\([^)]*\\)`, 'g')],
  ['SPACING', /(?<![\w-])-?(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)-(?:\d+(?:\.\d+)?|px|auto|\[[^\]]+\])(?![\w-])|(?<![\w-])(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z]+)?\s*:\s*["']?[^;,}"'<>]+/g],
  ['CORNERS', /(?<![\w-])rounded(?:-[\w\[\]]+)?(?![\w-])|border-radius\s*:\s*["']?[^;}"'<>]+/g],
];
// Words people read: text between tags, text on a line of its own, and labels passed as text.
const WORDS = /(?<=>)\s*[^<>{}\n]*[A-Za-z]{2}[^<>{}\n]*(?=<)|^\s*[A-Z][^<>{}()=;:"'`\n]*\s[^<>{}()=;"'`\n]*$|(?:label|title|placeholder|description|heading|name|text|note|alt)\s*[:=]\s*["'`][^"'`\n]*[A-Za-z]{2}[^"'`\n]*["'`]/gm;
const PLAIN = new Set(['Fragment', 'React', 'Suspense', 'Image', 'Link', 'Script', 'Head', 'Meta', 'Provider', 'Context', 'T', 'Props', 'Record', 'Array', 'Set', 'Map', 'Promise', 'HTMLElement', 'HTMLDivElement', 'HTMLInputElement']);

const found = (text: string, re: RegExp) => (text.match(re) || []).map(x => x.trim()).sort().join('|');
// Icons and plumbing are not parts of the design anyone would look for.
const NOT_A_PART = /(Provider|Context|Boundary|Portal|Icon|\d{2}|Fields|Details)(\.|$)|^Icon/;
const spaced = (name: string) => name.replace(/\.(Root|Trigger|Content|Item|Popup|Panel)$/, '').replace(/\./g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').toUpperCase();

export function tagsFor(files: { rel: string; diff?: string; created?: boolean }[]) {
  const tags = new Set<string>();
  for (const f of files) {
    if (!/\.(tsx|jsx|ts|js|vue|svelte|astro|html|css|scss)$/i.test(f.rel) || /\.(test|spec|stories)\./.test(f.rel)) continue;
    const lines = String(f.diff || '').split('\n');
    const side = (mark: string) => lines.filter(l => l[0] === mark && !l.startsWith(mark.repeat(3))).map(l => l.slice(1)).join('\n').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    const added = side('+'), removed = side('-');
    if (!added && !removed) continue;
    const markup = /\.(tsx|jsx|vue|svelte|astro|html)$/i.test(f.rel);
    for (const [name, re] of ASPECTS) if (found(added, re) !== found(removed, re)) tags.add(name);
    if (markup && found(added, WORDS) !== found(removed, WORDS)) tags.add('CONTENT');
    if (/(^|\/)[\w-]*(content|copy|sample|seed|data)[\w-]*\.(ts|js|json)$/i.test(f.rel)) tags.add('CONTENT');
    if (markup) {
      // Components brought in by this change, such as a badge from the design system.
      const used = (text: string) => new Set([...text.matchAll(/(?<![\w)\]])<([A-Z][A-Za-z0-9]*(?:\.[A-Z][A-Za-z]+)?)(?=[\s/>])/g)].filter(m => !NOT_A_PART.test(m[1]) && !PLAIN.has(m[1]) && m[1].length > 2).map(m => spaced(m[1])));
      const had = used(removed), now = [...used(added)].filter(c => !had.has(c));
      if (f.created) tags.add(spaced(f.rel.split('/').pop()!.replace(/\.[a-z]+$/i, '').replace(/^(page|index)$/, f.rel.split('/').at(-2) || 'page')) + ' COMPONENT');
      else for (const c of now.slice(0, 2)) tags.add(c + ' COMPONENT');
    }
  }
  return [...tags];
}
