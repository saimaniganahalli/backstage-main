// Backstage tries a change itself: it opens the page in a copy of its own, types in and presses what changed, and
// pictures each thing. Nothing it does can save anything: only reading requests leave the page, forms cannot be
// sent, sockets go nowhere, and it never presses a button that sends a form or follows a link.
import { isLocalHost } from './target.mjs';

const VIEW = { width: 1440, height: 900 };
const MOST = 4;
const READING = /^(GET|HEAD|OPTIONS)$/;

// Made-up values. An email address is typed wrong first, so that what the page says about a wrong one is seen.
const TYPED = { email: ['sam', 'sam@example.com'], number: ['3'], tel: ['555 0100'], url: ['https://example.com'], password: ['a-long-passphrase-9'], search: ['fern'], text: ['Sam'] };

// Runs in the page: the things under the change that can be tried, each marked so it can be found again.
const find = box => {
  const hits = r => !box || (r.left < box.x + box.w && r.right > box.x && r.top < box.y + box.h && r.bottom > box.y);
  const words = el => (el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.getAttribute('placeholder') || el.innerText || el.getAttribute('title') || el.getAttribute('name') || '').replace(/\s+/g, ' ').trim();
  const out = [];
  for (const el of document.querySelectorAll('input, textarea, button, summary, a[href], [role=button], [role=tab], [role=switch]')) {
    const r = el.getBoundingClientRect(), css = getComputedStyle(el);
    if (!r.width || !r.height || css.visibility === 'hidden' || el.disabled || r.top >= innerHeight || r.bottom <= 0 || !hits(r)) continue;
    const tag = el.tagName, type = (el.getAttribute('type') || '').toLowerCase();
    let kind = null;
    if (tag === 'TEXTAREA' || (tag === 'INPUT' && /^(|text|email|password|number|tel|url|search)$/.test(type))) kind = el.readOnly ? null : 'field';
    else if ((tag === 'INPUT' && /^(checkbox|radio)$/.test(type)) || tag === 'SUMMARY' || /^(tab|switch)$/.test(el.getAttribute('role') || '')) kind = 'toggle';
    else if (tag === 'A') kind = 'point';
    else if (tag === 'BUTTON' || el.getAttribute('role') === 'button') kind = el.form && type !== 'button' && type !== 'reset' ? 'send' : 'press';
    else if (tag === 'INPUT' && /^(submit|image)$/.test(type)) kind = 'send';
    if (!kind) continue;
    el.setAttribute('data-bs-act', String(out.length));
    out.push({ n: out.length, kind, type: type || 'text', name: words(el).slice(0, 40) });
  }
  return out;
};

const lines = page => page.evaluate(() => (document.body?.innerText || '').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)).catch(() => []);
const quiet = page => page.waitForTimeout(600);

/** `box` is where the page changed, on a 1440 by 900 canvas. `kept` is how you are signed in, when Backstage has it. */
export async function act(browser, { url, box, allow = [], kept = null, cookies = [] }) {
  const origin = new URL(url).origin;
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, serviceWorkers: 'block', acceptDownloads: false });
  try {
    await ctx.route('**/*', route => {
      const request = route.request(), u = new URL(request.url());
      if (/^https?:$/.test(u.protocol) && !isLocalHost(u.hostname) && !allow.includes(u.hostname)) return route.abort();
      return READING.test(request.method()) ? route.continue() : route.abort();
    });
    // Answered by nobody: the page believes it is connected, and nothing it sends arrives.
    await ctx.routeWebSocket(() => true, () => {});
    await ctx.addInitScript(([local, session]) => {
      addEventListener('submit', e => e.preventDefault(), true);
      HTMLFormElement.prototype.submit = HTMLFormElement.prototype.requestSubmit = () => {};
      navigator.sendBeacon = () => false;
      window.open = () => null;
      try { for (const [name, value] of local) localStorage.setItem(name, value); for (const [name, value] of session) sessionStorage.setItem(name, value); } catch {}
    }, [kept?.local || [], kept?.session || []]);
    if (cookies.length) await ctx.addCookies(cookies.map(c => ({ ...c, url: origin + '/' }))).catch(() => {});
    const page = await ctx.newPage(), t0 = Date.now(), frames = [], skipped = [];
    const open = async () => {
      await page.goto(url, { waitUntil: 'load', timeout: 15000 });
      await page.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {});
      await quiet(page);
    };
    const picture = () => page.screenshot({ type: 'jpeg', quality: 72, animations: 'disabled' });
    const keep = (bytes, kind, name, said) => frames.push({ image: 'data:image/jpeg;base64,' + bytes.toString('base64'), kind, name, at: Date.now() - t0, said });
    await open();
    const found = await page.evaluate(find, box || null);
    const order = { field: 0, toggle: 1, press: 2, point: 3, send: 3 };
    const chosen = found.sort((a, b) => order[a.kind] - order[b.kind] || a.n - b.n).slice(0, MOST);
    if (chosen.length) keep(await picture(), 'start', '', null);
    for (const thing of chosen) {
      const el = page.locator(`[data-bs-act="${thing.n}"]`);
      if (!(await el.count())) continue;
      // What the page said that it had not said before, which is usually what an answer looks like.
      const after = async (kind, before, typed = '') => {
        await quiet(page);
        const fresh = (await lines(page)).filter(l => !before.includes(l) && l !== typed).slice(0, 2).join(' · ').slice(0, 120);
        const went = new URL(page.url()).pathname !== new URL(url).pathname ? `Went to ${new URL(page.url()).pathname}` : '';
        keep(await picture(), kind, thing.name, went || fresh || null);
      };
      try {
        if (thing.kind === 'field') {
          for (const value of TYPED[thing.type] || TYPED.text) {
            const before = await lines(page);
            await el.fill(value, { timeout: 3000 });
            await el.press('Tab');
            await after('tried_type', before, value);
          }
        } else if (thing.kind === 'toggle' || thing.kind === 'press') {
          const before = await lines(page);
          await el.click({ timeout: 3000 });
          await after('tried_click', before);
          if (new URL(page.url()).pathname !== new URL(url).pathname) { await open(); await page.evaluate(find, box || null); }
        } else {
          if (thing.kind === 'send') skipped.push(thing.name);
          await page.mouse.move(0, 0);
          await quiet(page);
          const rest = await picture(), before = await lines(page);
          await el.hover({ timeout: 3000 });
          await quiet(page);
          const over = await picture();
          // A thing that looks the same under the pointer has nothing to show.
          if (!over.equals(rest)) keep(over, 'tried_hover', thing.name, (await lines(page)).filter(l => !before.includes(l)).slice(0, 2).join(' · ') || null);
          await page.mouse.move(0, 0);
        }
      } catch { /* it moved or went away while being tried: the rest are still tried */ }
    }
    return { frames: frames.length > 1 ? frames : [], skipped, found: found.length };
  } finally { await ctx.close().catch(() => {}); }
}
