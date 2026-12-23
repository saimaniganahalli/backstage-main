// Pages of your app, as you would type them: what a typed address means, and which pages the agent named.
const LOCAL = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i;
const parts = (host: string) => { const m = host.match(/^(.*?)(?::(\d+))?$/)!; return { name: m[1].toLowerCase(), port: m[2] || '' }; };
// Your own machine has several names, so only the port tells two local apps apart.
const sameHost = (a: string, b: string) => { const x = parts(a), y = parts(b); return x.port === y.port && (x.name === y.name || (LOCAL.test(x.name) && LOCAL.test(y.name))); };

/**
 * What was typed, as a page of the app that runs at one of `hosts`: "/proto", "proto/dashboard",
 * "localhost:5173/proto" and a whole pasted link all mean a page. '' when nothing was typed, and null when
 * it names some other site, which the canvas never opens.
 */
export function pageFrom(text: string, hosts: string[]): string | null {
  let t = text.trim();
  if (!t) return '';
  const link = t.match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)(.*)$/i);
  if (link) {
    if (!hosts.some(h => sameHost(link[1], h))) return null;
    t = link[2];
  } else {
    const own = hosts.find(h => t.toLowerCase().startsWith(h.toLowerCase()) && /^([/?#]|$)/.test(t.slice(h.length)));
    if (own) t = t.slice(own.length);
    else if (/^(localhost|[\w.-]+:\d+)([/?#]|$)/i.test(t)) return null;
  }
  // One slash at the front, always: the page stays inside your app whatever was typed.
  return '/' + t.replace(/^[/\\]+/, '');
}

/** Pages of your app named in what the agent said, the latest first. */
export function mentioned(said: string[], hosts: string[]): string[] {
  const out: string[] = [];
  for (const text of [...said].reverse()) {
    for (const m of String(text || '').matchAll(/https?:\/\/[^\s<>"'`)\]]+/gi)) {
      const page = pageFrom(m[0].replace(/[.,;:!?]+$/, ''), hosts);
      if (page && !out.includes(page)) out.push(page);
    }
  }
  return out;
}
