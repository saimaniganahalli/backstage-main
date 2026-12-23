// A small button that sits on one of your own pages and opens that page in Backstage. It is put there by a bookmark
// the user presses (nothing is added to the project), and only for a page on this computer. It asks for nothing and
// sends nothing: pressing it opens a Backstage tab at an address that was written into the button when it loaded.

// What the bookmark runs: press it on a page to put the button there, press it again to take it away.
export function bookmarklet(base) {
  const src = `(()=>{var o=document.getElementById('backstage-fab');if(o){o.remove();return}var s=document.createElement('script');s.src=${JSON.stringify(base)}+'/fab.js?host='+encodeURIComponent(location.hostname)+'&port='+encodeURIComponent(location.port)+'&path='+encodeURIComponent(location.pathname+location.search);s.onerror=()=>alert('Backstage could not be reached from this page. It may not be running (type /backstage in Claude Code), or the page may block it.');document.head.append(s)})()`;
  return 'javascript:' + encodeURIComponent(src);
}

// The script for one page. `open` is where the button goes (a Backstage address), or null with a plain sentence
// saying why Backstage cannot open this page.
export function fabScript({ open, why }) {
  return `(()=>{
if (top !== self || document.getElementById('backstage-fab')) return;
const host = document.createElement('div'); host.id = 'backstage-fab';
host.style.cssText = 'all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483646';
const root = host.attachShadow({ mode: 'open' });
root.innerHTML = '<style>' +
  ':host{font:13px/1.4 system-ui,sans-serif}' +
  'button{all:unset;box-sizing:border-box;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;cursor:pointer;background:CanvasText;color:Canvas;box-shadow:0 1px 3px rgb(0 0 0 / .3),0 4px 12px rgb(0 0 0 / .18);transition:transform 120ms ease-out}' +
  'button:hover{transform:scale(1.05)}button:active{transform:scale(.96)}' +
  'button:focus-visible{outline:2px solid Highlight;outline-offset:2px}' +
  'p{all:unset;display:block;position:absolute;right:0;bottom:52px;width:max-content;max-width:260px;padding:8px 10px;border-radius:8px;background:Canvas;color:CanvasText;border:1px solid GrayText;box-shadow:0 4px 12px rgb(0 0 0 / .18);text-wrap:pretty}' +
  'p[hidden]{display:none}' +
  '@media (prefers-reduced-motion:reduce){button{transition:none}}' +
  '</style>' +
  '<p role="status" hidden></p>' +
  '<button type="button" aria-label="Open this page in Backstage" title="Open this page in Backstage">' +
  '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V4a1 1 0 0 1 1-1h3M13 3h3a1 1 0 0 1 1 1v3M17 13v3a1 1 0 0 1-1 1h-3M7 17H4a1 1 0 0 1-1-1v-3"/><circle cx="10" cy="10" r="2.5"/></svg>' +
  '</button>';
const note = root.querySelector('p'), button = root.querySelector('button');
const open = ${JSON.stringify(open)}, why = ${JSON.stringify(why || '')};
button.addEventListener('click', () => {
  if (open) { note.hidden = true; window.open(open, 'backstage'); return; }
  note.textContent = why; note.hidden = false;
  clearTimeout(button.t); button.t = setTimeout(() => { note.hidden = true; }, 6000);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') note.hidden = true; });
document.documentElement.append(host);
})()`;
}

// The page that holds the bookmark. Plain on purpose: it is read once.
export function fabPage(base) {
  const link = bookmarklet(base).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Backstage button</title>
<style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:34rem;margin:4rem auto;padding:0 1.25rem;text-wrap:pretty}h1{font-size:1.25rem;margin:0 0 .75rem}ol{padding-left:1.25rem}li{margin:.5rem 0}a.mark{display:inline-block;padding:.4rem .8rem;border-radius:.5rem;background:CanvasText;color:Canvas;text-decoration:none;font-weight:600;cursor:grab}a.mark:focus-visible{outline:2px solid Highlight;outline-offset:2px}p.small{color:GrayText;font-size:.875rem}</style></head><body>
<h1>A Backstage button on your own pages</h1>
<p>One bookmark puts a small button on any page of your app that is running on this computer. Pressing the button opens that page in Backstage.</p>
<ol>
<li>Drag this to your bookmarks bar: <a class="mark" href="${link}">Backstage</a></li>
<li>Open your app, then press that bookmark. The button appears at the bottom right.</li>
<li>Press the bookmark again to take the button away.</li>
</ol>
<p class="small">Nothing is added to your project. It only works on pages on this computer, and only while Backstage is running for that project.</p>
</body></html>`;
}
