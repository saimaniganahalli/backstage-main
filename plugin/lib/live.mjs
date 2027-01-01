// Your running app, on the canvas. A small loopback proxy in front of the dev server adds one script to
// each page so the screen can say which page you are on and let you point at things. Nothing is added to
// the project, and hot reload passes straight through.
import http from 'node:http';
import net from 'node:net';
import { DEV_TOOLS, ERROR_MARKS } from './devtools.mjs';

const SCRIPT = origins => `(() => {
  if (window.top === window) return;
  const allowed = ${JSON.stringify(origins)};
  const above = location.ancestorOrigins?.[0];
  if (above && !allowed.includes(above)) return;
  const parents = above ? [above] : allowed;
  const say = m => parents.forEach(o => parent.postMessage(m, o));
  // Commenting or snapping moves focus to Backstage. Your app is not told, so an open search or menu stays
  // up to be pointed at. It is only held back while your pointer is outside the app; the next time you press
  // inside it, the field gets focus back first, so clicking away closes things as it always did.
  let away = false, held = null;
  addEventListener('mouseout', e => { if (!e.relatedTarget) away = true; }, true);
  for (const type of ['mouseover', 'keydown']) addEventListener(type, () => { away = false; }, true);
  for (const type of ['blur', 'focusout']) addEventListener(type, e => {
    if (!away || e.relatedTarget) return;
    if (e.target !== window) held = e.target;
    e.stopImmediatePropagation();
  }, true);
  addEventListener('pointerdown', () => {
    const field = held; away = false; held = null;
    if (field?.isConnected && document.activeElement !== field) field.focus({ preventScroll: true });
  }, true);
  // Links in the app that look like its design system. Only the app's own address, plain, a few: the screen
  // shows them and the person says yes. Only a path is sent, so the screen can put the real address in front.
  const LOOKS = /design[- ]?system|style[- ]?guide|styleguide|ui[- ]?kit|storybook|design[- ]?tokens/i;
  // A wider net for links with an unusual name. These are only sent on with looks: false. The screen shows them
  // only where Jev is switched on to judge them; otherwise only the plainly named ones are offered.
  const WIDE = /(^|[^a-z])(tokens?|theme|brand|components?|patterns?|primitives|foundations|kitchen-?sink|playground|kit|dls|design)([^a-z]|$)/i;
  const plainOnly = t => ![...t].some(c => c.charCodeAt(0) <= 32 || [34, 39, 96, 60, 62, 91, 93, 92].includes(c.charCodeAt(0)));
  let linked = '';
  const links = () => {
    const out = [], maybe = [], had = new Set();
    for (const a of document.querySelectorAll('a[href]')) {
      let u; try { u = new URL(a.href, location.href); } catch (e) { continue; }
      const path = u.pathname + u.search + u.hash;
      if (u.origin !== location.origin || path.length > 300 || !plainOnly(path) || had.has(path)) continue;
      const label = [...String(a.getAttribute('aria-label') || a.innerText || '')].map(c => (c.charCodeAt(0) < 32 ? ' ' : c)).join('').split(' ').filter(Boolean).join(' ').slice(0, 40);
      const looks = LOOKS.test(path + ' ' + label);
      if (!looks && !WIDE.test(path + ' ' + label)) continue;
      had.add(path); (looks ? out : maybe).push({ path, label, looks });
      if (out.length >= 5 && maybe.length >= 5) break;
    }
    const list = [...out.slice(0, 5), ...maybe.slice(0, 5)];
    const key = JSON.stringify(list);
    if (key !== linked) { linked = key; say({ bs: 'links', list }); }
  };
  // The page you are on. An app that keeps its pages after a "#" ("/#/pricing") is on that page, not on "/".
  const page = () => location.pathname + location.search + (/^#!?\\/./.test(location.hash) ? location.hash : '');
  // What the app keeps in this browser (who you are signed in as, what you chose), told to the screen when a page
  // opens, so Backstage's camera can open the page the way you see it. It goes no further than Backstage on this
  // computer. The smallest values go first and the whole is kept under a megabyte: a sign-in is small, and what
  // is large is a store of data the camera can load for itself.
  const kept = () => {
    let room = 1000000;
    const take = store => { const out = []; try { for (let i = 0; i < store.length; i++) { const k = store.key(i), v = store.getItem(k); if (k != null && v != null) out.push([k, v]); } } catch (e) {} return out.sort((a, b) => a[1].length - b[1].length).filter(x => (room -= x[0].length + x[1].length) >= 0); };
    say({ bs: 'kept', local: take(localStorage), session: take(sessionStorage) });
  };
  const at = () => { say({ bs: 'at', path: location.pathname + location.search + location.hash }); kept(); setTimeout(links, 1200); setTimeout(links, 4000); };
  for (const k of ['pushState', 'replaceState']) { const f = history[k]; history[k] = function (...a) { const r = f.apply(this, a); setTimeout(at); return r; }; }
  addEventListener('popstate', at); addEventListener('hashchange', at); at();
  // Hide or show what your framework and helpers add while you develop (plugin/lib/devtools.mjs). A style rule
  // covers the ones that arrive late; Next.js's overlay is swept by hand so an error it shows stays in view.
  const tools = ${JSON.stringify(DEV_TOOLS)}, errorMarks = ${JSON.stringify(ERROR_MARKS)};
  let hush = null, sweeper = 0;
  const sweep = () => { for (const el of document.querySelectorAll('nextjs-portal')) el.style.setProperty('display', el.shadowRoot?.querySelector(errorMarks) ? '' : 'none', 'important'); };
  const devtools = hide => {
    hush?.remove(); hush = null; clearInterval(sweeper); sweeper = 0;
    for (const el of document.querySelectorAll('nextjs-portal')) el.style.removeProperty('display');
    if (!hide) return;
    hush = document.createElement('style'); hush.setAttribute('data-backstage', '');
    hush.textContent = tools.filter(t => t !== 'nextjs-portal').join(',') + '{display:none!important}';
    document.documentElement.append(hush); sweep(); sweeper = setInterval(sweep, 1000);
  };
  let picking = false, box = null;
  const stop = () => { picking = false; box?.remove(); box = null; document.documentElement.style.cursor = ''; };
  addEventListener('message', e => {
    if (!parents.includes(e.origin)) return;
    if (e.data?.bs === 'copy') { const c = e.data.held ? heldCopy() : copy(false, true); say({ bs: 'copy', path: page(), html: c?.html || '', scroll: c?.scroll || [0, 0] }); return; }
    if (e.data?.bs === 'devtools') { devtools(!!e.data.hide); return; }
    if (e.data?.bs === 'xray') { e.data.on ? xray(e.data) : unxray(); return; }
    if (e.data?.bs === 'tokens') { say({ bs: 'tokens', path: location.pathname + location.search, list: tokensIn(), tried: triedNow() }); return; }
    if (e.data?.bs === 'tweak') {
      if (e.data.reset) { for (const n of [...tried.keys()]) tryToken(n, ''); }
      else if (e.data.set && typeof e.data.set === 'object') { for (const [n, v] of Object.entries(e.data.set).slice(0, 100)) tryToken(n, v); }
      else tryToken(e.data.name, e.data.value);
      say({ bs: 'tweaked', tried: triedNow() }); return;
    }
    if (e.data?.bs === 'measure') {
      if (e.data.key) { if (e.data.key === 'h') guide('y'); if (e.data.key === 'v') guide('x'); return; }
      if (e.data.clear) { if (M) { M.kept = []; M.guides = []; told(); draw(); } return; }
      e.data.on ? measure(e.data) : unmeasure();
      return;
    }
    if (e.data?.bs === 'pick') { if (e.data.on) { unmeasure(); unxray(); picking = true; document.documentElement.style.cursor = 'crosshair'; } else stop(); }
    if (e.data?.bs === 'record') {
      if (e.data.on) { unmeasure(); unxray(); if (!rec) { rec = { t0: Number(e.data.t0) || Date.now(), n: Number(e.data.n) || 0, why: null, timer: 0, last: '' }; moment(rec.n ? 'page' : 'start', null, true); } }
      // Pressing Stop takes focus away from your app, and whatever it does about that is not part of what you were showing.
      else if (rec) { clearTimeout(rec.timer); rec = null; say({ bs: 'recorded' }); }
    }
  });
  addEventListener('mousemove', e => {
    if (!picking) return;
    const r = e.target.getBoundingClientRect();
    if (!box) { box = document.createElement('div'); box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #0d6efd;background:rgba(13,110,253,.12);border-radius:3px'; document.documentElement.append(box); }
    Object.assign(box.style, { left: r.x + 'px', top: r.y + 'px', width: r.width + 'px', height: r.height + 'px' });
  }, true);
  for (const type of ['pointerdown', 'mousedown', 'mouseup']) addEventListener(type, e => { if (picking || M || X) { e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('click', e => {
    if (!picking) return;
    e.preventDefault(); e.stopPropagation();
    const el = e.target, r = el.getBoundingClientRect();
    say({ bs: 'picked', path: page(), el: { tag: el.tagName.toLowerCase(), name: String(el.getAttribute('aria-label') || el.getAttribute('alt') || el.innerText || el.getAttribute('placeholder') || '').replace(/\\s+/g, ' ').trim().slice(0, 60), cls: String(el.getAttribute('class') || '').slice(0, 120), id: el.id || '', x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight, sx: Math.round(scrollX), sy: Math.round(scrollY) } });
    stop();
    // What you pointed at stays up while you write about it.
    away = true;
  }, true);
  addEventListener('keydown', e => { if (picking && e.key === 'Escape') { stop(); say({ bs: 'cancelled' }); } }, true);
  // Measuring, the way a screen ruler does it. Arms reach out from the pointer to the nearest edges and the
  // label gives the space between them; a click keeps it. Dragging measures an area and tightens round what
  // is inside. H or V drops a guide line, which can be dragged and which the arms stop at. It is all drawn
  // here, in your app's own pixels, and Backstage is told what was kept so a comment can carry it to the agent.
  let M = null, drawing = 0;
  const n = v => String(Math.round(v * 10) / 10);
  const f1 = v => Math.round(v * 10) / 10;
  // A card or a section is called by its first line, not by everything written in it.
  const titled = el => String(el.getAttribute('aria-label') || el.getAttribute('alt') || String(el.innerText || '').trim().split('\\n')[0] || el.getAttribute('placeholder') || el.getAttribute('name') || '').trim().slice(0, 60);
  const about = el => { const r = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), name: titled(el), cls: String(el.getAttribute('class') || '').slice(0, 120), id: el.id || '', x: f1(r.x), y: f1(r.y), w: f1(r.width), h: f1(r.height) }; };
  // Everything on the page that draws an edge you could see: text, pictures, controls, and boxes with a
  // background, a border or a shadow. Wrappers that draw nothing are not edges.
  const survey = () => {
    const out = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    const add = (r, el) => { if (r.width >= 1 && r.height >= 1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth) out.push({ x: r.left, y: r.top, r: r.right, b: r.bottom, el }); };
    let node, seen = 0;
    while ((node = walker.nextNode()) && seen++ < 5000) {
      if (M.root.contains(node)) continue;
      if (node.nodeType === 3) { if (node.nodeValue.trim()) { const range = document.createRange(); range.selectNodeContents(node); for (const r of range.getClientRects()) add(r, node.parentElement); } continue; }
      const cs = getComputedStyle(node);
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') continue;
      const lines = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderRightWidth) + parseFloat(cs.borderBottomWidth) + parseFloat(cs.borderLeftWidth);
      if (/^(img|svg|video|canvas|input|select|textarea|button|hr|iframe)$/i.test(node.tagName) || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none' || lines > 0 || cs.boxShadow !== 'none') add(node.getBoundingClientRect(), node);
    }
    return out;
  };
  const edges = () => { if (M.stale) { M.boxes = survey(); M.stale = false; } return M.boxes; };
  // From a point, how far the space runs each way before it meets an edge, a kept area or a guide line.
  const reach = (x, y) => {
    const s = { l: 0, r: innerWidth, t: 0, b: innerHeight, L: null, R: null, T: null, B: null };
    const across = (v, el) => { if (v < x - 0.5 && v > s.l) { s.l = v; s.L = el; } if (v > x + 0.5 && v < s.r) { s.r = v; s.R = el; } };
    const down = (v, el) => { if (v < y - 0.5 && v > s.t) { s.t = v; s.T = el; } if (v > y + 0.5 && v < s.b) { s.b = v; s.B = el; } };
    const box = k => { if (k.y <= y && y <= k.b) { across(k.x, k.el); across(k.r, k.el); } if (k.x <= x && x <= k.r) { down(k.y, k.el); down(k.b, k.el); } };
    edges().forEach(box);
    for (const k of M.kept) if (k.kind === 'box') box({ x: k.x - scrollX, y: k.y - scrollY, r: k.x + k.w - scrollX, b: k.y + k.h - scrollY, el: 'area' });
    for (const g of M.guides) g.axis === 'x' ? across(g.at - scrollX, 'guide') : down(g.at - scrollY, 'guide');
    return s;
  };
  const owner = el => (el === 'guide' ? { guide: true } : el === 'area' ? { area: true } : el && el.isConnected ? about(el) : null);
  const told = () => {
    if (!M) return;
    say({ bs: 'measured', path: page(), view: { w: innerWidth, h: innerHeight },
      items: M.kept.map(k => k.kind === 'box'
        ? { kind: 'box', x: f1(k.x - scrollX), y: f1(k.y - scrollY), w: f1(k.w), h: f1(k.h), holds: k.holds.filter(el => el.isConnected).slice(0, 3).map(about) }
        : { kind: 'span', x: f1(k.px - scrollX), y: f1(k.py - scrollY), l: f1(k.l - scrollX), r: f1(k.r - scrollX), t: f1(k.t - scrollY), b: f1(k.b - scrollY), left: owner(k.L), right: owner(k.R), top: owner(k.T), bottom: owner(k.B) }),
      guides: M.guides.map(g => ({ axis: g.axis, at: g.at })) });
  };
  const paint = () => {
    drawing = 0;
    if (!M) return;
    // The canvas shows your app smaller than it is, so lines and labels are drawn larger by as much.
    const k = 1 / M.scale, c = M.color, root = M.root;
    root.textContent = '';
    const add = css => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;box-sizing:border-box;' + css; root.append(d); return d; };
    const tag = (text, x, y, shift, fill) => { add('left:' + x + 'px;top:' + y + 'px;transform:translate(' + (shift || '-50%,-50%') + ');padding:' + 2 * k + 'px ' + 6 * k + 'px;border-radius:' + 10 * k + 'px;background:' + (fill || '#1c1c1c') + ';color:#fff;font:600 ' + 11 * k + 'px/1.3 ui-sans-serif,system-ui,sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 0 0 ' + k + 'px rgba(255,255,255,.6)').textContent = text; };
    const line = (x1, y1, x2, y2) => {
      const flat = y1 === y2;
      add(flat ? 'left:' + Math.min(x1, x2) + 'px;top:' + (y1 - k / 2) + 'px;width:' + Math.abs(x2 - x1) + 'px;height:' + k + 'px;background:' + c : 'left:' + (x1 - k / 2) + 'px;top:' + Math.min(y1, y2) + 'px;width:' + k + 'px;height:' + Math.abs(y2 - y1) + 'px;background:' + c);
      for (const [x, y] of [[x1, y1], [x2, y2]]) add(flat ? 'left:' + (x - k / 2) + 'px;top:' + (y - 4 * k) + 'px;width:' + k + 'px;height:' + 8 * k + 'px;background:' + c : 'left:' + (x - 4 * k) + 'px;top:' + (y - k / 2) + 'px;width:' + 8 * k + 'px;height:' + k + 'px;background:' + c);
    };
    // The two arms through a point, and the size of the space they span, said beside the point.
    const cross = (x, y, s, number) => {
      line(s.l, y, s.r, y); line(x, s.t, x, s.b);
      const right = x + 110 * k > innerWidth, low = y + 44 * k > innerHeight;
      tag(n(s.r - s.l) + ' × ' + n(s.b - s.t), x + (right ? -12 : 12) * k, y + (low ? -18 : 18) * k, (right ? '-100%' : '0') + ',-50%');
      if (number) tag(String(number), x, y, '-50%,-50%', c);
    };
    const area = (r, number) => {
      add('left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px;outline:' + k + 'px solid ' + c + ';outline-offset:' + -k + 'px;background:color-mix(in srgb,' + c + ' 14%,transparent)');
      tag(n(r.w) + ' × ' + n(r.h), r.x + r.w / 2, r.y + r.h / 2);
      if (number) tag(String(number), r.x, r.y, '-50%,-110%', c);
    };
    for (const g of M.guides) {
      const at = g.at - (g.axis === 'y' ? scrollY : scrollX);
      add(g.axis === 'y' ? 'left:0;top:' + (at - k / 2) + 'px;width:100%;height:' + k + 'px;background:' + c : 'top:0;left:' + (at - k / 2) + 'px;height:100%;width:' + k + 'px;background:' + c);
      // Named at the far end of the line, where a page usually has least on it.
      g.axis === 'y' ? tag(n(g.at) + ' down', innerWidth - 8 * k, at, '-100%,-50%') : tag(n(g.at) + ' across', at, innerHeight - 14 * k);
    }
    M.kept.forEach((m, i) => m.kind === 'box'
      ? area({ x: m.x - scrollX, y: m.y - scrollY, w: m.w, h: m.h }, i + 1)
      : cross(m.px - scrollX, m.py - scrollY, { l: m.l - scrollX, r: m.r - scrollX, t: m.t - scrollY, b: m.b - scrollY }, i + 1));
    if (M.drag) area({ x: Math.min(M.drag.x0, M.x), y: Math.min(M.drag.y0, M.y), w: Math.abs(M.x - M.drag.x0), h: Math.abs(M.y - M.drag.y0) });
    else if (M.over && M.moving === null) cross(M.x, M.y, reach(M.x, M.y));
  };
  const draw = () => { if (M && !drawing) drawing = requestAnimationFrame(paint); };
  const unmeasure = () => { if (!M) return; clearInterval(M.timer); M.root.remove(); M = null; document.documentElement.style.cursor = ''; };
  const measure = d => {
    if (!M) {
      stop(); unxray();
      const root = document.createElement('div');
      root.setAttribute('data-backstage-measure', '');
      root.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;overflow:hidden';
      document.documentElement.append(root);
      M = { root, kept: [], guides: [], x: 0, y: 0, over: false, drag: null, moving: null, boxes: [], stale: true };
      // The page can change under the ruler (a menu opens, something loads): look again every second.
      M.timer = setInterval(() => { if (M && !M.drag) { M.stale = true; draw(); } }, 1000);
      document.documentElement.style.cursor = 'crosshair';
    }
    M.scale = Math.min(4, Math.max(0.2, Number(d.scale) || 1));
    M.color = /^(#[0-9a-f]{3,8}|(rgb|hsl|oklch|oklab|lab|lch|color)\\([0-9a-z .,%/-]+\\))$/i.test(String(d.color || '')) ? String(d.color) : '#e935e9';
    told(); draw();
  };
  // A guide line near an edge takes that edge.
  const snapped = (axis, p) => {
    const near = edges().flatMap(k => (axis === 'y' ? [k.y, k.b] : [k.x, k.r])).sort((e, f) => Math.abs(e - p) - Math.abs(f - p))[0];
    // Where there is no edge to take, a whole pixel.
    return near !== undefined && Math.abs(near - p) <= 8 ? near : Math.round(p);
  };
  const guide = axis => {
    if (!M || M.guides.length >= 8) return;
    M.guides.push({ axis, at: f1(snapped(axis, axis === 'y' ? M.y : M.x) + (axis === 'y' ? scrollY : scrollX)) });
    told(); draw();
  };
  const guideAt = (x, y) => M.guides.findIndex(g => Math.abs((g.axis === 'y' ? y + scrollY : x + scrollX) - g.at) <= 5 / M.scale);
  const hold = m => { if (M.kept.length >= 6) M.kept.shift(); M.kept.push(m); };
  addEventListener('pointermove', e => {
    if (!M) return;
    M.x = e.clientX; M.y = e.clientY; M.over = true;
    if (M.moving !== null) { const g = M.guides[M.moving]; g.at = f1((g.axis === 'y' ? M.y + scrollY : M.x + scrollX)); }
    else if (M.press && !M.drag && Math.hypot(M.x - M.press.x, M.y - M.press.y) > 4) M.drag = { x0: M.press.x, y0: M.press.y };
    document.documentElement.style.cursor = M.moving !== null || guideAt(M.x, M.y) >= 0 ? (M.guides[M.moving !== null ? M.moving : guideAt(M.x, M.y)].axis === 'y' ? 'row-resize' : 'col-resize') : 'crosshair';
    draw();
  }, true);
  addEventListener('pointerdown', e => {
    if (!M || e.button !== 0) return;
    const g = guideAt(e.clientX, e.clientY);
    if (g >= 0) M.moving = g; else M.press = { x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('pointerup', e => {
    if (!M) return;
    if (M.moving !== null) { const g = M.guides[M.moving]; g.at = f1(snapped(g.axis, g.axis === 'y' ? e.clientY : e.clientX) + (g.axis === 'y' ? scrollY : scrollX)); M.moving = null; }
    else if (M.drag) {
      // The area you dragged tightens round what is wholly inside it, if anything is.
      const x0 = Math.min(M.drag.x0, e.clientX), y0 = Math.min(M.drag.y0, e.clientY), x1 = Math.max(M.drag.x0, e.clientX), y1 = Math.max(M.drag.y0, e.clientY);
      const inside = edges().filter(k => k.x >= x0 && k.y >= y0 && k.r <= x1 && k.b <= y1);
      const r = inside.length ? { x: Math.min(...inside.map(k => k.x)), y: Math.min(...inside.map(k => k.y)), r: Math.max(...inside.map(k => k.r)), b: Math.max(...inside.map(k => k.b)) } : { x: x0, y: y0, r: x1, b: y1 };
      // Named by the largest things in it, not by every word.
      const holds = [...new Set(inside.sort((p, q) => (q.r - q.x) * (q.b - q.y) - (p.r - p.x) * (p.b - p.y)).map(k => k.el))].filter(Boolean).slice(0, 3);
      if (r.r - r.x >= 2 && r.b - r.y >= 2) hold({ kind: 'box', x: r.x + scrollX, y: r.y + scrollY, w: r.r - r.x, h: r.b - r.y, holds });
    } else if (M.press) {
      const s = reach(e.clientX, e.clientY);
      hold({ kind: 'span', px: e.clientX + scrollX, py: e.clientY + scrollY, l: s.l + scrollX, r: s.r + scrollX, t: s.t + scrollY, b: s.b + scrollY, L: s.L, R: s.R, T: s.T, B: s.B });
    }
    M.press = null; M.drag = null;
    told(); draw();
  }, true);
  addEventListener('mouseout', e => { if (M && !e.relatedTarget) { M.over = false; draw(); } }, true);
  for (const type of ['scroll', 'resize']) addEventListener(type, () => { if (M) { M.stale = true; draw(); } }, true);
  // Nothing you press while measuring reaches your app.
  for (const type of ['click', 'dblclick', 'contextmenu', 'dragstart', 'selectstart']) addEventListener(type, e => { if (M || X) { e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('keydown', e => {
    if (!M || e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'escape') { unmeasure(); say({ bs: 'unmeasured' }); }
    else if (key === 'h') guide('y');
    else if (key === 'v') guide('x');
    else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  // X-ray: point at something to see through it. The space inside it (padding) is the darker band, the space
  // round it (margin) the lighter one, each side with its number; a card says how big it is and how its text
  // is set. A click holds it, so it can be commented on. It is a different thing from the ruler: the ruler
  // measures the space you see, this reads what the page was told to do.
  let X = null, xdrawing = 0;
  const px = v => Math.round(parseFloat(v) * 10) / 10 || 0;
  const four = (a, b, c, d) => (a === b && b === c && c === d ? String(a) : a === c && b === d ? a + ' ' + b : a + ' ' + b + ' ' + c + ' ' + d);
  // The token behind each value. The browser only says what a value came out as, so the page's own style
  // rules are searched for the line that set it, and that line is tried on a hidden box: a token is named
  // only when it gives exactly the value the thing has. A value set by a plain number says "no token". A
  // browser default, or anything that cannot be traced, says nothing rather than guess.
  const NONE = 'no token', WANT = {}, OVER = {}, RUNS = ['font-family', 'font-size', 'line-height', 'font-weight', 'color'];
  const sets = (names, over) => names.forEach(nm => { WANT[nm] = 1; OVER[nm] = over; });
  for (const p of ['padding', 'margin']) { sets(['top', 'right', 'bottom', 'left'].map(s => p + '-' + s), [p]); sets([p + '-inline-start', p + '-inline-end'], [p + '-inline']); sets([p + '-block-start', p + '-block-end'], [p + '-block']); }
  sets(['row-gap', 'column-gap'], ['gap', 'grid-gap']); sets(['border-top-left-radius'], ['border-radius']);
  for (const s of ['top', 'right', 'bottom', 'left']) { sets(['border-' + s + '-width'], ['border-' + s, 'border-width', 'border']); sets(['border-' + s + '-color'], ['border-' + s, 'border-color', 'border']); }
  sets(['font-family', 'font-size', 'line-height', 'font-weight'], ['font']); sets(['color'], []); sets(['background-color'], ['background']);
  // Split where nothing is open: a selector list at its commas, a value at its spaces.
  const cut = (text, by) => {
    const out = []; let depth = 0, from = 0;
    for (let i = 0; i <= text.length; i++) {
      const ch = text[i];
      if (ch === '(' || ch === '[') depth++; else if (ch === ')' || ch === ']') depth--;
      else if (i === text.length || (!depth && by(ch))) { if (i > from) out.push(text.slice(from, i)); from = i + 1; }
    }
    return out;
  };
  const comma = ch => ch === ',', blank = ch => ch === ' ' || ch === '\\n' || ch === '\\t', slash = ch => ch === '/';
  // How much a selector weighs against another: ids, then classes and states, then tag names.
  const weigh = sel => {
    let s = sel.replace(/\\\\./g, 'x'), at;
    while ((at = s.indexOf(':where(')) >= 0) { let d = 1, j = at + 7; for (; j < s.length && d; j++) { if (s[j] === '(') d++; else if (s[j] === ')') d--; } s = s.slice(0, at) + s.slice(j); }
    const take = re => { let c = 0; s = s.replace(re, () => { c++; return ' '; }); return c; };
    const attrs = take(/\\[[^\\]]*\\]/g), parts = take(/::[\\w-]+/g);
    s = s.replace(/:(is|not|has)\\(/g, ' (');
    const states = take(/:[\\w-]+(\\([^)]*\\))?/g), ids = take(/#[\\w-]+/g), classes = take(/\\.[\\w-]+/g);
    return ids * 1e6 + (classes + attrs + states) * 1e3 + take(/[a-zA-Z][\\w-]*/g) + parts;
  };
  // Every style rule on the page that sets something X-ray shows, in the order the page gives them. Rules
  // for another screen size are left out; sheets from another site cannot be read and are skipped.
  let T = null;
  const sheets = () => [...document.styleSheets, ...(document.adoptedStyleSheets || [])];
  const rules = () => {
    let mark = 0;
    for (const sh of sheets()) { try { mark += sh.cssRules.length + 1; } catch (e) { mark++; } }
    if (T && T.mark === mark && Date.now() - T.at < 2000) return T;
    const list = [], layers = new Map(), by = new Map(), loose = document.compatMode === 'BackCompat';
    let anon = 0;
    // A rule is filed under the class, id or tag its last part asks for, so a thing is only tried against
    // rules it could match. A rule whose last part asks for none of those is tried against everything.
    const keyOf = part => {
      if (loose || /\\\\[0-9a-fA-F]|[^\\x00-\\x7f]/.test(part)) return '*';
      let flat = '', depth = 0;
      const s = part.trim();
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === '\\\\') { if (!depth) flat += ch + (s[i + 1] || ''); i++; }
        else if (ch === '(' || ch === '[') depth++;
        else if (ch === ')' || ch === ']') depth--;
        else if (!depth) flat = ch === ' ' || ch === '>' || ch === '+' || ch === '~' ? '' : flat + ch;
      }
      const m = /[.#]((?:\\\\.|[\\w-])+)/.exec(flat), tag = /^[a-zA-Z][\\w-]*/.exec(flat);
      return m ? m[0][0] + m[1].replace(/\\\\/g, '') : tag ? 't:' + tag[0].toLowerCase() : '*';
    };
    const layer = name => { if (!layers.has(name)) layers.set(name, layers.size); return layers.get(name); };
    const under = (base, name) => (base ? base + '.' : '') + (name || 'anon' + anon++);
    const nest = (sel, parent) => cut(sel, comma).map(s => (s.includes('&') ? s.split('&').join(':is(' + parent + ')') : ':is(' + parent + ') ' + s.trim())).join(',');
    const walk = (rs, lay, parent) => {
      for (const r of rs) {
        const kind = r.constructor.name;
        if (r.style && (kind === 'CSSStyleRule' || kind === 'CSSNestedDeclarations')) {
          const sel = kind === 'CSSStyleRule' ? (parent ? nest(r.selectorText, parent) : r.selectorText) : parent;
          if (!sel) continue;
          const has = {}; let any = false, runs = false;
          for (let i = 0; i < r.style.length; i++) { const nm = r.style[i]; if (WANT[nm]) { has[nm] = any = true; if (RUNS.includes(nm)) runs = true; } }
          if (any) {
            const rule = { sel, style: r.style, has, runs, layer: lay == null ? 1e9 : layer(lay), order: list.length, parts: cut(sel, comma).map(s => ({ s, w: weigh(s) })) };
            list.push(rule);
            for (const p of rule.parts) { const key = keyOf(p.s); if (!by.has(key)) by.set(key, []); if (by.get(key).at(-1) !== rule) by.get(key).push(rule); }
          }
          if (r.cssRules && r.cssRules.length) walk(r.cssRules, lay, sel);
        } else if (kind === 'CSSLayerStatementRule') { for (const nm of r.nameList) layer(under(lay, nm)); }
        else if (kind === 'CSSLayerBlockRule') { const nm = under(lay, r.name); layer(nm); walk(r.cssRules, nm, parent); }
        else if (kind === 'CSSImportRule') { try { if (r.styleSheet && (!r.media.mediaText || matchMedia(r.media.mediaText).matches)) { const nm = r.layerName == null ? lay : under(lay, r.layerName); if (nm != null) layer(nm); walk(r.styleSheet.cssRules, nm, parent); } } catch (e) {} }
        else if (kind === 'CSSMediaRule') { if (matchMedia(r.media.mediaText).matches) walk(r.cssRules, lay, parent); }
        else if (kind === 'CSSSupportsRule') { if (CSS.supports(r.conditionText)) walk(r.cssRules, lay, parent); }
        else if (r.cssRules && kind !== 'CSSKeyframesRule' && kind !== 'CSSStartingStyleRule' && kind !== 'CSSFontFeatureValuesRule' && kind !== 'CSSPageRule') walk(r.cssRules, lay, parent);
      }
    };
    for (const sh of sheets()) { try { if (!sh.disabled && (!sh.media || !sh.media.mediaText || matchMedia(sh.media.mediaText).matches)) walk(sh.cssRules); } catch (e) {} }
    return (T = { mark, at: Date.now(), list, by, kept: new Map(), turn: 0 });
  };
  // The rules that apply to one thing, with what it carries in its own style attribute. For the things it
  // sits inside, only the rules that set what is handed down (type and text colour) are looked at.
  const matched = (N, own) => {
    const R = rules();
    if (!own && R.kept.has(N)) return R.kept.get(N);
    const out = [], turn = ++R.turn;
    for (const key of ['*', 't:' + N.tagName.toLowerCase(), ...(N.id ? ['#' + N.id] : []), ...[...N.classList].map(c => '.' + c)]) for (const r of R.by.get(key) || []) {
      if (r.turn === turn || (!own && !r.runs)) continue;
      r.turn = turn;
      try { if (!N.matches(r.sel)) continue; } catch (e) { continue; }
      let w = r.parts.length === 1 ? r.parts[0].w : 0;
      if (r.parts.length > 1) for (const p of r.parts) { try { if (p.w > w && N.matches(p.s)) w = p.w; } catch (e) {} }
      out.push({ style: r.style, has: r.has, rank: [r.layer, w, r.order] });
    }
    if (N.style && N.style.length) { const has = {}; for (let i = 0; i < N.style.length; i++) has[N.style[i]] = true; out.push({ style: N.style, has, rank: [2e9, 0, 0] }); }
    if (!own) R.kept.set(N, out);
    return out;
  };
  // The lines that set one value on one thing, the one that wins first.
  const declared = (rs, names) => {
    const out = [];
    for (const r of rs) for (const nm of names) {
      if (!r.has[nm]) continue;
      let set = nm, text = r.style.getPropertyValue(nm).trim();
      if (!text) for (const sh of OVER[nm]) { const t = r.style.getPropertyValue(sh).trim(); if (t) { set = sh; text = t; break; } }
      if (text) out.push({ nm, set, text, rank: [r.style.getPropertyPriority(nm) ? 1 : 0, ...r.rank] });
    }
    return out.sort((a, b) => { for (let i = 0; i < 4; i++) if (a.rank[i] !== b.rank[i]) return b.rank[i] - a.rank[i]; return 0; });
  };
  // A line with its tokens swapped for what they hold on this thing, or, with names, for the token each one
  // came from. A token that holds nothing gives way to the fallback written beside it.
  const swap = (text, cs, names) => {
    let out = '', i = 0;
    for (;;) {
      const at = text.indexOf('var(', i);
      if (at < 0) return out + text.slice(i);
      let depth = 1, j = at + 4, mid = -1;
      for (; j < text.length && depth; j++) { const ch = text[j]; if (ch === '(') depth++; else if (ch === ')') depth--; else if (ch === ',' && depth === 1 && mid < 0) mid = j; }
      const end = j - 1, name = text.slice(at + 4, mid < 0 ? end : mid).trim(), holds = cs.getPropertyValue(name).trim();
      out += text.slice(i, at) + (holds || mid < 0 ? (names ? name : holds) : swap(text.slice(mid + 1, end), cs, names));
      i = j;
    }
  };
  // The piece of a line that speaks for one value: the second of "8px 12px" for the right-hand side, the
  // size out of a whole "font" line.
  const piece = (d, cs, read) => {
    if (d.set === d.nm) return d.text;
    const ps = cut(d.set === 'border-radius' ? cut(d.text, slash)[0] : d.text.replace(/\\s*\\/\\s*/g, '/'), blank);
    if (ps.length < 2) return d.text;
    const fits = (p, as) => { const v = swap(p, cs); return !!v && v !== 'normal' && CSS.supports(as, v); };
    if (d.set === 'font') {
      let i = ps.findIndex(p => cut(p, slash).length > 1);
      if (i < 0) i = ps.findIndex(p => fits(p, 'font-size'));
      if (i < 0) return d.text;
      const [size, lead] = cut(ps[i], slash);
      return read === 'font-size' ? size : read === 'line-height' ? lead || '' : read === 'font-family' ? ps.slice(i + 1).join(' ') : ps.slice(0, i).find(p => fits(p, 'font-weight')) || '';
    }
    if (d.set === 'background' || (d.set.startsWith('border') && !/-(width|color|radius)$/.test(d.set))) return ps.find(p => fits(p, read)) || '';
    const at = [[0, 0, 0, 0], [0, 1, 0, 1], [0, 1, 2, 1], [0, 1, 2, 3]][ps.length - 1];
    return at ? ps[at[d.nm.includes('radius') ? 0 : /right|end$|column/.test(d.nm) ? 1 : /bottom/.test(d.nm) ? 2 : /left/.test(d.nm) ? 3 : 0]] : d.text;
  };
  const shown = (p, cs) => {
    if (!p) return '';
    let t = swap(p, cs, true).replace(/\\s+/g, ' ').trim();
    if (!t.includes('--')) return /^(0[a-z%]*|auto|none|normal|inherit|initial|unset|revert|revert-layer|transparent|currentcolor|100%)$/i.test(t) ? '' : NONE;
    if (t.startsWith('calc(') && t.endsWith(')')) { const inner = t.slice(5, -1); let d = 0, whole = true; for (const ch of inner) { if (ch === '(') d++; else if (ch === ')' && --d < 0) whole = false; } if (whole) t = inner; }
    return t.split(' * ').join(' × ').slice(0, 80);
  };
  const near = (a, b) => a === b || (a.endsWith('px') && b.endsWith('px') && Math.abs(parseFloat(a) - parseFloat(b)) < 0.06);
  const tokens = (el, cs, wants) => {
    const hold = document.createElement('div'), probe = document.createElement('div'), rtl = cs.direction === 'rtl';
    hold.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden'; hold.append(probe); X.root.append(hold);
    // What a line comes out as, with the tokens of the thing it was written for and the type size of the thing asked about.
    const tried = (N, d, read, size) => {
      const v = swap(d.text, getComputedStyle(N));
      if (!v) return undefined;
      hold.style.fontSize = getComputedStyle(size.parentElement || size).fontSize;
      probe.style.cssText = 'all:initial;border-style:solid;direction:' + cs.direction + ';font-size:' + getComputedStyle(size).fontSize;
      probe.style.setProperty(d.set, v);
      return probe.style.getPropertyValue(d.set) ? getComputedStyle(probe).getPropertyValue(read) : undefined;
    };
    const behind = (names, read = names[0]) => {
      const runs = RUNS.includes(read), want = cs.getPropertyValue(read);
      for (let N = el, hops = 0; N && hops < 60; N = runs ? N.parentElement : null, hops++) {
        const ncs = N === el ? cs : getComputedStyle(N), here = ncs.getPropertyValue(read);
        for (const d of declared(matched(N, N === el), names)) {
          if (/^(inherit|unset)$/i.test(d.text)) break;
          const got = tried(N, d, read, N);
          if (got === undefined || !near(got, here)) continue;
          if (N !== el && !near(here, want) && !near(tried(N, d, read, el) || '', want)) continue;
          return shown(piece(d, ncs, read), ncs);
        }
      }
      return '';
    };
    const sides = p => ['top', 'right', 'bottom', 'left'].map(s => behind([p + '-' + s, p + (s === 'top' ? '-block-start' : s === 'bottom' ? '-block-end' : (s === 'left') !== rtl ? '-inline-start' : '-inline-end')]));
    try {
      return { pad: sides('padding'), mar: sides('margin'), gap: wants.gap ? [behind(['row-gap']), behind(['column-gap'])] : ['', ''], rad: wants.rad ? behind(['border-top-left-radius']) : '', bw: wants.edge ? behind(['border-' + wants.edge + '-width']) : '', bc: wants.edge ? behind(['border-' + wants.edge + '-color']) : '',
        fam: behind(['font-family']), size: behind(['font-size']), lh: behind(['line-height']), wt: behind(['font-weight']), ink: behind(['color']), bg: wants.bg ? behind(['background-color']) : '' };
    } finally { hold.remove(); }
  };
  // A colour the way a designer writes it, whatever way the page wrote it.
  const hexes = new Map();
  let dot = null;
  const hex = v => {
    if (hexes.has(v)) return hexes.get(v);
    let out = v;
    try {
      const m = /^rgba?\\(([\\d.]+), ([\\d.]+), ([\\d.]+)(?:, ([\\d.]+))?\\)$/.exec(v);
      let rgb = m ? [+m[1], +m[2], +m[3]] : null, a = m ? (m[4] == null ? 1 : +m[4]) : 1;
      if (!m) {
        dot = dot || Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
        const drawn = fill => { dot.clearRect(0, 0, 1, 1); dot.fillStyle = fill; dot.fillRect(0, 0, 1, 1); return dot.getImageData(0, 0, 1, 1).data; };
        a = drawn(v)[3] / 255; rgb = [...drawn('rgb(from ' + v + ' r g b)')].slice(0, 3);
      }
      out = a ? '#' + rgb.map(x => Math.round(x).toString(16).padStart(2, '0')).join('') + (a < 0.995 ? ' ' + Math.round(a * 100) + '%' : '') : '';
    } catch (e) {}
    hexes.set(v, out);
    return out;
  };
  let read = null;
  const facts = el => {
    const cs = getComputedStyle(el);
    const pad = [px(cs.paddingTop), px(cs.paddingRight), px(cs.paddingBottom), px(cs.paddingLeft)], mar = [px(cs.marginTop), px(cs.marginRight), px(cs.marginBottom), px(cs.marginLeft)];
    const fam = String(cs.fontFamily).split(',')[0].replace(/["']/g, '').trim(), size = px(cs.fontSize), lh = cs.lineHeight === 'normal' ? 0 : px(cs.lineHeight), wt = cs.fontWeight;
    const gaps = /flex|grid/.test(cs.display) && px(cs.rowGap) + px(cs.columnGap) > 0 ? [px(cs.rowGap), px(cs.columnGap)] : null, rad = px(cs.borderTopLeftRadius);
    // A border on one side only (a rule under a heading) is still a border: the first side that has one is read.
    const edge = ['top', 'right', 'bottom', 'left'].find(s => px(cs.getPropertyValue('border-' + s + '-width'))) || '', bw = edge ? px(cs.getPropertyValue('border-' + edge + '-width')) : 0, bcAs = edge ? cs.getPropertyValue('border-' + edge + '-color') : '';
    const ink = hex(cs.color), bg = hex(cs.backgroundColor), bc = edge ? hex(bcAs) : '';
    // The tokens are only worked out again when the thing, or how it is set, has changed.
    const sig = [el.getAttribute('class'), cs.padding, cs.margin, cs.font, cs.gap, cs.borderRadius, cs.borderWidth, cs.borderColor, cs.color, cs.backgroundColor].join('|'), R = rules();
    if (!read || read.el !== el || read.sig !== sig || read.R !== R) read = { el, sig, R, tok: tokens(el, cs, { gap: gaps, rad, edge, bg }) };
    const t = read.tok;
    // Sides that match, in number and in token, are said once, the way CSS writes them.
    // One token that holds every side ("16px 24px") is named once too.
    const once = tk => (tk.every(p => p === tk[0]) ? [tk[0]] : tk);
    const quad = (v, tk) => { const same = (i, j) => v[i] === v[j] && tk[i] === tk[j], keep = same(0, 1) && same(1, 2) && same(2, 3) ? [0] : same(0, 2) && same(1, 3) ? [0, 1] : [0, 1, 2, 3]; return [keep.map(i => v[i]).join(' '), once(keep.map(i => tk[i]))]; };
    const duo = (v, tk) => (v[0] === v[1] && tk[0] === tk[1] ? [String(v[0]), [tk[0]]] : [v[0] + ' ' + v[1], once(tk)]);
    const told = all => { const tk = once(all); return !tk.some(Boolean) ? '' : tk.every(p => p === NONE) ? ' ' + NONE : ' token' + (tk.length > 1 ? 's ' : ' ') + tk.map(p => (p === NONE ? 'none' : p || '-')).join(' / ').split('×').join('x'); };
    const [padV, padT] = quad(pad, t.pad), [marV, marT] = quad(mar, t.mar), [gapV, gapT] = gaps ? duo(gaps, t.gap) : ['', []], sizeT = lh ? once([t.size, t.lh]) : [t.size];
    return { pad, mar, padV, padT, marV, marT, fam, famT: [t.fam], size, lh, sizeT, wt, wtT: [t.wt], ink, inkT: [t.ink], inkAs: cs.color, bg, bgT: [t.bg], bgAs: cs.backgroundColor, gap: gapV, gapT, rad, radT: [t.rad], bw, bc, bwT: once([t.bw, t.bc]), bcAs,
      words: ['padding ' + padV + told(padT), 'margin ' + marV + told(marT), 'font ' + fam + told([t.fam]), 'size ' + size + 'px/' + (lh ? lh + 'px' : 'normal') + told(sizeT), 'weight ' + wt + told([t.wt]), ...(ink ? ['colour ' + ink + told([t.ink])] : []), ...(bg ? ['background ' + bg + told([t.bg])] : []), ...(gaps ? ['gap ' + gapV + told(gapT)] : []), ...(rad ? ['radius ' + rad + told([t.rad])] : []), ...(bw ? ['border ' + bw + ' ' + bc + told([t.bw, t.bc])] : [])] };
  };
  const ASKABLE = /^--[A-Za-z0-9_-]{1,60}( × [0-9.]{1,6})?$/;
  const paintX = () => {
    xdrawing = 0;
    if (!X) return;
    const k = 1 / X.scale, c = X.color, root = X.root;
    root.textContent = '';
    const lit = document.createElement('style'); lit.textContent = '[data-ask]:hover{background:rgba(255,255,255,.16)}'; root.append(lit);
    if (X.pin && !X.pin.isConnected) X.pin = null;
    const el = X.pin || X.hover;
    if (!el || !el.isConnected || el === document.documentElement) return;
    const r = el.getBoundingClientRect(), f = facts(el), [pt, pr, pb, pl] = f.pad, [mt, mr, mb, ml] = f.mar.map(v => Math.max(0, v));
    const add = css => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;box-sizing:border-box;' + css; root.append(d); return d; };
    const dark = '#1c1c1c', light = '#fff', dim = 'rgba(255,255,255,.6)', hair = 'rgba(255,255,255,.18)';
    const band = (x, y, w, h, fill) => { if (w > 0.5 && h > 0.5) add('left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;background:' + fill); };
    const pill = (v, x, y, fill) => { if (v) add('left:' + x + 'px;top:' + y + 'px;transform:translate(-50%,-50%);padding:' + k + 'px ' + 5 * k + 'px;border-radius:' + 9 * k + 'px;background:' + fill + ';color:' + light + ';font:600 ' + 10 * k + 'px/1.3 ui-sans-serif,system-ui,sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 0 0 ' + k + 'px ' + dim).textContent = n(v); };
    const soft = 'color-mix(in srgb,' + c + ' 16%,transparent)', strong = 'color-mix(in srgb,' + c + ' 38%,transparent)', cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    // The margin, outside the box.
    band(r.left - ml, r.top - mt, r.width + ml + mr, mt, soft); band(r.left - ml, r.bottom, r.width + ml + mr, mb, soft); band(r.left - ml, r.top, ml, r.height, soft); band(r.right, r.top, mr, r.height, soft);
    // The padding, inside it.
    band(r.left, r.top, r.width, pt, strong); band(r.left, r.bottom - pb, r.width, pb, strong); band(r.left, r.top + pt, pl, r.height - pt - pb, strong); band(r.right - pr, r.top + pt, pr, r.height - pt - pb, strong);
    add('left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;outline:' + k * (X.pin ? 1.5 : 1) + 'px ' + (X.pin ? 'solid ' : 'dashed ') + c + ';outline-offset:' + -k + 'px');
    // Padding numbers are dark, margin numbers take the line colour, so the two are never mistaken.
    pill(pt, cx, r.top + pt / 2, dark); pill(pb, cx, r.bottom - pb / 2, dark); pill(pl, r.left + pl / 2, cy, dark); pill(pr, r.right - pr / 2, cy, dark);
    pill(mt, cx, r.top - mt / 2, c); pill(mb, cx, r.bottom + mb / 2, c); pill(ml, r.left - ml / 2, cy, c); pill(mr, r.right + mr / 2, cy, c);
    // The card. While you move over the page it stays small: what the thing is, how big, its spacing and
    // type, and how many of its values have no token. Hold the thing and it opens up: a row for each thing
    // the page was told, with the value it came out as and the token that set it.
    const tag = el.tagName.toLowerCase(), name = titled(el), weights = { 100: 'Thin', 200: 'Extra light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' };
    const full = el === X.pin, size = f.size + 'px' + (f.lh ? ' / ' + f.lh + 'px' : ''), weight = weights[f.wt] || f.wt;
    const rows = [['Padding', f.pad.some(Boolean) ? f.padV : 'none', f.padT, ' · ', strong, c], ['Margin', f.mar.some(Boolean) ? f.marV : 'none', f.marT, ' · ', soft, c]];
    if (full) rows.push(['Font', f.fam, f.famT], ['Size', size, f.sizeT, ' / '], ['Weight', weight, f.wtT]); else rows.push(['Type', f.fam + ' · ' + size + ' · ' + weight]);
    if (full && f.ink) rows.push(['Text colour', f.ink, f.inkT, '', f.inkAs, hair]);
    if (full && f.bg) rows.push(['Background', f.bg, f.bgT, '', f.bgAs, hair]);
    if (f.gap) rows.push(['Gap', f.gap, f.gapT, ' · ']);
    if (f.rad) rows.push(['Radius', String(f.rad), f.radT]);
    if (f.bw) rows.push(full ? ['Border', f.bw + ' · ' + f.bc, f.bwT, ' · ', f.bcAs, hair] : ['Border', String(f.bw)]);
    const bare = [f.padT, f.marT, f.famT, f.sizeT, f.wtT, f.inkT, f.bgT, f.gapT, f.radT, f.bwT].flat().filter(p => p === NONE).length;
    const card = add('left:0;top:0;max-width:' + (full ? 420 : 280) * k + 'px;display:grid;grid-template-columns:auto ' + (full ? 'auto ' : '') + 'minmax(0,1fr);align-items:baseline;column-gap:' + 12 * k + 'px;row-gap:' + 3 * k + 'px;padding:' + 10 * k + 'px ' + 12 * k + 'px;border-radius:' + 10 * k + 'px;background:' + dark + ';color:' + light + ';font:500 ' + 12 * k + 'px/1.35 ui-sans-serif,system-ui,sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums;box-shadow:0 0 0 ' + k + 'px ' + dim + ',0 ' + 6 * k + 'px ' + 18 * k + 'px rgba(0,0,0,.35)');
    const cell = (text, css, into) => { const d = document.createElement(into ? 'span' : 'div'); d.style.cssText = css || ''; d.textContent = text; (into || card).append(d); return d; };
    cell(name || '<' + tag + '>', 'grid-column:1/-1;font-weight:700;font-size:' + 13 * k + 'px;overflow:hidden;text-overflow:ellipsis');
    cell((name ? tag + ' · ' : '') + Math.round(r.width) + ' × ' + Math.round(r.height), 'grid-column:1/-1;color:' + dim + ';margin-bottom:' + 4 * k + 'px;padding-bottom:' + 6 * k + 'px;border-bottom:' + k + 'px solid ' + hair);
    for (const [label, value, toks, sep, swatch, ring] of rows) {
      const l = cell(label, 'color:' + dim + ';display:flex;align-items:center;gap:' + 6 * k + 'px');
      if (swatch) { const d = document.createElement('span'); d.style.cssText = 'flex:none;width:' + 8 * k + 'px;height:' + 8 * k + 'px;border-radius:' + 2 * k + 'px;background:' + swatch + ';box-shadow:0 0 0 ' + k + 'px ' + ring; l.prepend(d); }
      cell(value, 'overflow:hidden;text-overflow:ellipsis' + (value === 'none' ? ';color:' + dim : ''));
      if (!full) continue;
      // A token is a name, so it is set in the type names are set in. "no token" is in the line colour: it is what you are looking for.
      const tk = cell('', 'min-width:0;white-space:normal;overflow-wrap:anywhere');
      if (toks.some(Boolean)) toks.forEach((p, i) => {
        if (i) cell(sep, 'color:' + dim + ';white-space:pre', tk);
        const t = cell(p || '–', p === NONE ? 'color:' + c + ';white-space:nowrap' : p ? 'font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:' + 11 * k + 'px' : 'color:' + dim, tk);
        // A plain token name can be asked about: the card says which one, and the screen puts it in the comment box.
        if (ASKABLE.test(p)) { t.setAttribute('data-ask', p); t.setAttribute('data-about', label + '|' + value); t.setAttribute('role', 'button'); t.title = 'Ask about ' + p; t.style.cssText += ';pointer-events:auto;cursor:pointer;border-radius:' + 3 * k + 'px;text-decoration:underline dotted;text-underline-offset:' + 2 * k + 'px'; }
      });
    }
    if (!full && bare) cell(bare + (bare === 1 ? ' value has' : ' values have') + ' no token', 'grid-column:1/-1;color:' + c + ';margin-top:' + 4 * k + 'px;padding-top:' + 6 * k + 'px;border-top:' + k + 'px solid ' + hair);
    // Placed by its real size: under the box, above it when there is no room under, and otherwise against
    // the nearest edge, so it is never cut off by the edge of the app.
    const edge = 6 * k, w = card.offsetWidth, h = card.offsetHeight, under = r.bottom + mb + 8 * k, over = r.top - mt - 8 * k - h;
    const top = under + h <= innerHeight - edge ? under : over >= edge ? over : Math.max(edge, innerHeight - edge - h);
    card.style.left = Math.max(edge, Math.min(innerWidth - edge - w, r.left)) + 'px'; card.style.top = top + 'px';
  };
  const drawX = () => { if (X && !xdrawing) xdrawing = requestAnimationFrame(paintX); };
  const unxray = () => { if (!X) return; X.root.remove(); X = null; document.documentElement.style.cursor = ''; };
  const heldX = () => say({ bs: 'xrayed', path: page(), el: X && X.pin ? { ...about(X.pin), vw: innerWidth, vh: innerHeight, style: facts(X.pin).words.join(', ') } : null });
  const xray = d => {
    if (!X) {
      stop(); unmeasure();
      const root = document.createElement('div');
      root.setAttribute('data-backstage-xray', '');
      root.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;overflow:hidden';
      document.documentElement.append(root);
      X = { root, hover: null, pin: null };
      document.documentElement.style.cursor = 'help';
    }
    X.scale = Math.min(4, Math.max(0.2, Number(d.scale) || 1));
    X.color = /^(#[0-9a-f]{3,8}|(rgb|hsl|oklch|oklab|lab|lch|color)\\([0-9a-z .,%/-]+\\))$/i.test(String(d.color || '')) ? String(d.color) : '#e935e9';
    heldX(); drawX();
  };
  const onCard = e => !!(e.target && e.target.closest && e.target.closest('[data-backstage-xray]'));
  addEventListener('pointermove', e => { if (X && X.hover !== e.target && !onCard(e)) { X.hover = e.target; drawX(); } }, true);
  addEventListener('mouseout', e => { if (X && !e.relatedTarget) { X.hover = null; drawX(); } }, true);
  for (const type of ['scroll', 'resize']) addEventListener(type, drawX, true);
  addEventListener('click', e => {
    if (!X) return;
    const ask = e.target && e.target.closest && e.target.closest('[data-ask]');
    if (ask && X.root.contains(ask)) { e.preventDefault(); e.stopPropagation(); const [label, value] = String(ask.getAttribute('data-about')).split('|'); say({ bs: 'xraytoken', token: ask.getAttribute('data-ask'), label, value }); return; }
    if (onCard(e)) return;
    X.pin = X.pin === e.target ? null : e.target; heldX(); drawX(); }, true);
  addEventListener('keydown', e => {
    if (!X || e.key !== 'Escape') return;
    if (X.pin) { X.pin = null; heldX(); drawX(); } else { unxray(); say({ bs: 'unxrayed' }); }
    e.preventDefault(); e.stopPropagation();
  }, true);
  // Tokens: the CSS variables your app sets on its root, and trying another value for one without saving anything.
  // A tried value is set on the root element's own style, so it shows live and is gone when the page reloads.
  const TOKEN = /^--[A-Za-z0-9_-]{1,60}$/, TRIED = /^[#A-Za-z0-9 .,%()/+*-]{1,80}$/;
  const tried = new Map();
  const kindOf = v => (/^#[0-9a-f]{3,8}$/i.test(v) || /^(rgb|hsl|oklch|oklab|lab|lch|color)a?[(]/i.test(v) ? 'color' : /^-?[0-9]*[.]?[0-9]+(px|rem|em|%|vw|vh|ch)$/.test(v) ? 'size' : /^-?[0-9]*[.]?[0-9]+$/.test(v) ? 'number' : null);
  const namesOf = () => {
    const out = new Set();
    const walk = rules => {
      for (const r of rules) {
        try {
          if (r.cssRules) walk(r.cssRules);
          const sel = r.selectorText || '';
          if (r.style && (sel.indexOf(':root') > -1 || sel.indexOf(':host') > -1 || sel === 'html')) for (let i = 0; i < r.style.length; i++) if (r.style[i].slice(0, 2) === '--') out.add(r.style[i]);
        } catch (e) { /* a rule it cannot read */ }
      }
    };
    for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch (e) { /* a style sheet from another site cannot be read */ } }
    return [...out];
  };
  // What each token was before anything was tried, so a tried one still shows the value it started with.
  const tokensIn = () => {
    const cs = getComputedStyle(document.documentElement), list = [];
    for (const name of namesOf()) {
      if (!TOKEN.test(name) || list.length >= 400) continue;
      const t = tried.get(name), value = t ? t.from : cs.getPropertyValue(name).trim(), kind = kindOf(value);
      if (kind && value.length <= 80) list.push({ name, value, kind });
    }
    return list;
  };
  const triedNow = () => [...tried].map(([name, t]) => ({ name, from: t.from, to: t.to }));
  // Only a value of the same kind as the one it replaces is tried, so a half-typed one changes nothing.
  const tryToken = (name, value) => {
    if (!TOKEN.test(name)) return;
    const root = document.documentElement, was = tried.has(name) ? tried.get(name).from : getComputedStyle(root).getPropertyValue(name).trim();
    const v = String(value == null ? '' : value).trim();
    if (!v || v === was) { root.style.removeProperty(name); tried.delete(name); return; }
    if (!TRIED.test(v) || /url|expression/i.test(v) || kindOf(v) !== kindOf(was)) return;
    root.style.setProperty(name, v); tried.set(name, { from: was, to: v });
  };
  // A copy of what you are looking at: the page as it stands, with what you typed and where you scrolled.
  // It is how "picture at this step" can show a place you only reach by clicking.
  // A picture has no pointer, so hover and focus would be lost from it. Holding keeps them: what the pointer was resting
  // on, and what had focus, are marked in the copy, and the page's own hover and focus styles are made to match the marks.
  let inside = false, rested = null, restTimer = 0, left = null;
  const holding = () => {
    const hov = new Set(), foc = new Set(), up = (n, into) => { for (; n && n !== document.documentElement; n = n.parentElement) into.add(n); };
    if (inside) { for (const n of document.querySelectorAll(':hover')) hov.add(n); } else if (rested?.isConnected) up(rested, hov);
    // Pressing a button outside your app takes focus from it; the field that had it is remembered above, as "held".
    let f = document.activeElement;
    if ((!f || f === document.body || f === document.documentElement) && held?.isConnected && held !== document.body) f = held;
    if (f && f !== document.body && f !== document.documentElement) up(f, foc);
    return { hov, foc, f: f && foc.has(f) ? f : null };
  };
  // What each field held before anyone typed in it. Some apps write your typing into the field's own markup, so
  // the markup alone is no record of what the page put there.
  const before = new WeakMap();
  addEventListener('focusin', e => { const t = e.target; if (/^(INPUT|TEXTAREA)$/.test(t?.tagName) && !before.has(t)) before.set(t, t.tagName === 'INPUT' ? t.getAttribute('value') : t.defaultValue); }, true);
  // A copy that is saved holds what the page put in each field, never what you typed. A picture you asked for
  // (typed) shows the fields as they are; the copy it is drawn from is not saved.
  const copy = (keep, typed) => {
    if (!document.body) return null;
    const clone = document.documentElement.cloneNode(true), real = document.documentElement.getElementsByTagName('*'), twin = clone.getElementsByTagName('*');
    const scrolled = [], hold = keep ? holding() : null;
    for (let i = 0; i < real.length; i++) {
      const el = real[i], c = twin[i];
      if (!c) continue;
      if (hold) {
        if (hold.hov.has(el)) c.setAttribute('data-bs-hover', '');
        if (hold.foc.has(el)) c.setAttribute('data-bs-focus-within', '');
        if (el === hold.f) { c.setAttribute('data-bs-focus', ''); if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable || el.matches(':focus-visible')) c.setAttribute('data-bs-focus-visible', ''); }
      }
      if (el.scrollTop || el.scrollLeft) { c.setAttribute('data-bs-scroll', el.scrollTop + ',' + el.scrollLeft); scrolled.push(1); }
      if (el.tagName === 'INPUT') {
        if (el.type === 'checkbox' || el.type === 'radio') { el.checked ? c.setAttribute('checked', '') : c.removeAttribute('checked'); }
        else {
          const v = /^(password|file|hidden)$/.test(el.type) ? null : typed ? el.value : before.has(el) ? before.get(el) : el.getAttribute('value');
          v === null ? c.removeAttribute('value') : c.setAttribute('value', v);
        }
      } else if (el.tagName === 'TEXTAREA') c.textContent = typed ? el.value : before.has(el) ? before.get(el) : el.defaultValue;
      else if (el.tagName === 'OPTION') { el.selected ? c.setAttribute('selected', '') : c.removeAttribute('selected'); }
      for (const a of [...c.attributes]) if (/^on/i.test(a.name)) c.removeAttribute(a.name);
    }
    clone.querySelectorAll('script,noscript,style,link[rel=stylesheet],link[rel=preload],link[rel=modulepreload],nextjs-portal,vite-error-overlay,iframe').forEach(n => n.remove());
    let css = '';
    // Fonts and images in a stylesheet are named relative to that stylesheet, which the copy does not have.
    const from = base => (m, q, u) => /^(data:|blob:|#|https?:)/.test(u) ? m : 'url("' + new URL(u, base).pathname + '")';
    for (const sheet of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) { try { for (const r of sheet.cssRules) css += r.cssText.replace(/url\\((["']?)([^"')]+)\\1\\)/g, from(sheet.href || location.href)) + '\\n'; } catch {} }
    // A copy is never hovered or focused, so each such rule is also made to match what was marked above.
    if (keep) css = css.replace(/(?<!\\\\)(:hover|:focus-visible|:focus-within|:focus)(?![\\w-])/g, (m, p) => ':is(' + p + ',[data-bs-' + p.slice(1) + '])');
    const head = clone.querySelector('head') || clone;
    const style = document.createElement('style'); style.textContent = css; head.append(style);
    // A page with no doctype lays out by older rules. The copy says which it was, so it is drawn the same way.
    return { html: (document.compatMode === 'BackCompat' ? '<!--quirks-->' : '<!doctype html>') + clone.outerHTML, scroll: [scrollX, scrollY] };
  };
  // Where the pointer last rested. Pressing a button outside your app takes the pointer, and so the hover, away.
  addEventListener('pointermove', e => {
    if (!inside) rested = null;
    inside = true; left = null; clearTimeout(restTimer);
    const t = e.target; restTimer = setTimeout(() => { rested = t; }, 250);
  }, true);
  // The moment it leaves, before your app has reacted, how things looked is kept: a tooltip or menu that opens
  // on hover closes as the pointer goes, and a picture should show it open.
  addEventListener('mouseout', e => {
    if (e.relatedTarget) return;
    clearTimeout(restTimer); inside = false;
    if (rested?.isConnected) { const c = copy(true, true); left = c ? { c, at: Date.now() } : null; }
  }, true);
  const heldCopy = () => (!inside && left && Date.now() - left.at < 30000 ? left.c : copy(true, true));
  const sign = c => c.html.length + ':' + c.scroll + ':' + [...c.html].reduce((h, ch, i) => i % 97 ? h : (h * 31 + ch.charCodeAt(0)) | 0, 0);
  // Recording: while it is on, each time something happens and the page has settled, Backstage gets a copy
  // of how it looks and what you did to cause it. A handful of moments, not a film: that is what an agent can read.
  let rec = null;
  const named = el => String(el?.getAttribute?.('aria-label') || el?.getAttribute?.('alt') || el?.labels?.[0]?.innerText || el?.innerText || el?.getAttribute?.('placeholder') || el?.getAttribute?.('name') || '').replace(/\\s+/g, ' ').trim().slice(0, 60);
  function moment(kind, el, now) {
    if (!rec || picking || M || X) return;
    // The first thing you did in a burst is the cause; what follows it is the page reacting.
    if (!rec.why || (rec.why.kind === 'page' && kind !== 'page')) rec.why = { kind, name: kind === 'key' ? String(el) : el ? named(el) : '' };
    clearTimeout(rec.timer);
    const take = () => {
      if (!rec) return;
      const why = rec.why; rec.why = null;
      const c = copy();
      if (!c || c.html.length > 4000000) return;
      // What you typed is left out of the copy, so it is compared here and never sent: typing is still a moment.
      const sig = sign(c) + JSON.stringify(Array.from(document.querySelectorAll('input,textarea'), i => i.value));
      if (sig === rec.last) return;
      rec.last = sig;
      say({ bs: 'moment', n: ++rec.n, at: Date.now() - rec.t0, why, path: page(), html: c.html, scroll: c.scroll });
      if (rec.n >= 8) { rec = null; say({ bs: 'recorded', full: true }); }
    };
    if (now) take(); else rec.timer = setTimeout(take, 400);
  }
  for (const type of ['pointerdown', 'click']) addEventListener(type, e => moment('click', e.target), true);
  addEventListener('input', e => moment('type', e.target), true);
  addEventListener('change', e => moment('change', e.target), true);
  addEventListener('scroll', () => moment('scroll'), true);
  addEventListener('keydown', e => { if (/^(Enter|Escape|Tab|Arrow(Up|Down|Left|Right)|Backspace| )$/.test(e.key)) moment('key', e.key === ' ' ? 'Space' : e.key); }, true);
  let timer = null, last = '', since = 0;
  const keep = () => {
    // Wait for the page to settle, but never longer than three seconds: some pages are never still.
    since = since || Date.now();
    clearTimeout(timer);
    timer = setTimeout(() => {
      since = 0;
      if (picking || M || X) return;
      const c = copy();
      if (!c || c.html.length > 4000000) return;
      const sig = sign(c);
      if (sig === last) return;
      last = sig;
      say({ bs: 'seen', path: page(), html: c.html, scroll: c.scroll, w: innerWidth, h: innerHeight });
    }, Math.max(0, Math.min(900, since + 3000 - Date.now())));
  };
  const watch = () => { new MutationObserver(() => { keep(); moment('page'); }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true }); keep(); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', watch) : watch();
  for (const type of ['input', 'change', 'scroll', 'click', 'load']) addEventListener(type, keep, true);
})();`;

export function createLive({ diag, viewerPort }) {
  const proxies = new Map(); // dev server origin -> { port, server }
  const cookies = new Map(); // dev server origin -> the Cookie line your browser last opened a page with

  function start(origin) {
    const target = new URL(origin);
    const host = target.hostname === '[::1]' ? '::1' : target.hostname, port = Number(target.port || 80);
    let own = 0;
    // Who may reach your app through here. What is passed on carries the dev server's own address, so a page on
    // another site must be stopped first, or your app's check against forged requests is undone.
    const mine = () => new Set([`http://127.0.0.1:${own}`, `http://localhost:${own}`, `http://127.0.0.1:${viewerPort()}`, `http://localhost:${viewerPort()}`, target.origin]);
    const originOf = a => { try { return new URL(a).origin; } catch { return 'null'; } };
    // A saved copy of a page is sealed, so it asks for its pictures, fonts and styles from no address at all.
    // Those only read. They pass, and no address is claimed for them.
    const reading = req => /^(GET|HEAD)$/.test(req.method) && /^(image|font|style|audio|video)$/.test(req.headers['sec-fetch-dest'] || '');
    const may = req => {
      const { origin: from, referer } = req.headers;
      if (from !== undefined) return mine().has(from) || (from === 'null' && reading(req));
      if (referer !== undefined) return mine().has(originOf(referer));
      // Nothing says where it is from: an address you typed, or a program. From another site, only the canvas
      // frame opening a page, or a copy reading.
      return req.headers['sec-fetch-site'] !== 'cross-site' || (req.method === 'GET' && req.headers['sec-fetch-dest'] === 'iframe') || reading(req);
    };
    const upstream = req => {
      const h = { ...req.headers, host: target.host };
      if (h.origin === 'null') delete h.origin; else if (h.origin) h.origin = target.origin;
      if (h.referer) { try { const r = new URL(h.referer); h.referer = target.origin + r.pathname + r.search; } catch { delete h.referer; } }
      delete h['accept-encoding'];
      return h;
    };
    // Only requests addressed to the loopback name we serve on, so another site cannot reach through us.
    const local = req => String(req.headers.host || '') === `127.0.0.1:${own}` || String(req.headers.host || '') === `localhost:${own}`;
    const server = http.createServer((req, res) => {
      if (!local(req)) { res.writeHead(403); return res.end(); }
      if (req.url === '/__backstage.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' }); return res.end(SCRIPT([`http://127.0.0.1:${viewerPort()}`, `http://localhost:${viewerPort()}`])); }
      if (!may(req)) { res.writeHead(403, { 'content-type': 'text/plain' }); return res.end('Backstage does not pass on requests from other sites.'); }
      // The cookies your browser sent when it last opened a page of the app: the sign-in, when the app keeps it
      // there. Held in memory only, for the camera (see cookiesOf).
      if (String(req.headers.accept || '').includes('text/html')) cookies.set(origin, String(req.headers.cookie || ''));
      const out = http.request({ host, port, method: req.method, path: req.url, headers: upstream(req) }, up => {
        const headers = { ...up.headers };
        delete headers['x-frame-options']; delete headers['content-security-policy']; delete headers['content-security-policy-report-only'];
        if (headers.location) headers.location = headers.location.replace(target.origin, '');
        // A sealed copy of a page has no origin of its own, and browsers only give fonts to it if told they may.
        if (/font|woff|opentype|truetype/i.test(String(headers['content-type'] || '')) || /\.(woff2?|ttf|otf)(\?|$)/i.test(req.url)) headers['access-control-allow-origin'] = '*';
        if (!String(headers['content-type'] || '').includes('text/html')) { res.writeHead(up.statusCode, headers); return up.pipe(res); }
        const parts = [];
        up.on('data', d => parts.push(d));
        up.on('end', () => {
          const html = Buffer.concat(parts).toString('utf8'), tag = '<script src="/__backstage.js"></script>';
          const body = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + tag) : tag + html;
          delete headers['content-length']; delete headers['transfer-encoding'];
          res.writeHead(up.statusCode, headers); res.end(body);
        });
      });
      out.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/html; charset=utf-8' }); res.end('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="3"><p>Your dev server is not answering. This tries again by itself.</p>'); });
      req.pipe(out);
    });
    // Hot reload runs over a websocket: pass the bytes both ways.
    server.on('upgrade', (req, socket, head) => {
      if (!local(req) || !may(req)) return socket.destroy();
      const up = net.connect(port, host, () => {
        const lines = Object.entries(upstream(req)).flatMap(([k, v]) => [].concat(v).map(x => `${k}: ${x}`));
        up.write(`${req.method} ${req.url} HTTP/1.1\r\n${lines.join('\r\n')}\r\n\r\n`);
        if (head.length) up.write(head);
        up.pipe(socket); socket.pipe(up);
      });
      up.on('error', () => socket.destroy()); socket.on('error', () => up.destroy());
    });
    // The same address for the same dev server every time: what your app keeps in the browser (a half-filled
    // form, who you are signed in as) belongs to the address, and a new one each restart would lose it.
    const usual = 47600 + [...origin].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 199, 7);
    const listen = want => new Promise(resolve => {
      const failed = e => { diag('live_failed', { port: want, error: String(e) }); resolve(want ? listen(0) : null); };
      server.once('error', failed);
      server.listen(want, '127.0.0.1', () => { server.off('error', failed); own = server.address().port; server.unref(); const p = { port: own, server }; proxies.set(origin, p); diag('live', { origin, port: own }); resolve(p); });
    });
    return listen(usual);
  }

  // The address to put on the canvas for a dev server.
  async function urlFor(devUrl) {
    const origin = new URL(devUrl).origin;
    const p = proxies.get(origin) || await start(origin);
    return p ? `http://127.0.0.1:${p.port}` : null;
  }
  const ownsPort = port => [...proxies.values()].some(p => p.port === port);
  // The cookies your canvas last opened the app with, as name and value pairs.
  const cookiesOf = devUrl => {
    let origin; try { origin = new URL(devUrl).origin; } catch { return []; }
    return String(cookies.get(origin) || '').split(';').map(c => c.trim()).filter(c => c.includes('=')).map(c => ({ name: c.slice(0, c.indexOf('=')), value: c.slice(c.indexOf('=') + 1) })).filter(c => c.name).slice(0, 100);
  };
  return { urlFor, ownsPort, cookiesOf };
}
