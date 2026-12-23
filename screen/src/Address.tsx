// Where you are in your app, as an address you can change: type a page or paste a link and press Enter,
// or pick one of the pages offered under it.
import { useEffect, useRef, useState } from 'react';
import { Autocomplete } from '../components/graphical';
import { pageFrom } from './pages';

const MOST = 8;
const kept = (key: string): string[] => { try { const list = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(list) ? list.filter(p => typeof p === 'string' && p.startsWith('/') && !p.startsWith('//')).slice(0, MOST) : []; } catch { return []; } };

export function Address({ host, also, path, changed, named, onGo }: {
  /** Where your app runs, as you would type it, and any other address that also reaches it. */
  host: string; also: string[];
  /** The page on the canvas now. */
  path: string;
  /** Pages changed in this request, and pages the agent named in what it said. */
  changed: string[]; named: string[];
  onGo: (path: string) => void;
}) {
  const hosts = [host, ...also], shown = host + (path === '/' ? '' : path);
  const [typed, setTyped] = useState(shown), [editing, setEditing] = useState(false), [other, setOther] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Whether one of the pages on offer is lit, by the arrow keys or the pointer: Enter then means that page.
  const lit = useRef(false);
  useEffect(() => { if (!editing) setTyped(shown); }, [shown, editing]);

  // Pages you have been on in this app, remembered in this browser, so going back to one is a click.
  const key = 'backstage-been:' + host;
  const [been, setBeen] = useState(() => kept(key));
  useEffect(() => {
    setBeen(() => {
      const next = [path, ...kept(key).filter(p => p !== path)].slice(0, MOST);
      try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private browsing: nothing is remembered */ }
      return next;
    });
  }, [path, key]);

  const why = new Map<string, string>();
  for (const [list, note] of [[changed, 'changed here'], [named, 'Claude mentioned'], [been, 'you were here']] as const) {
    for (const p of list) if (p !== path && !why.has(p) && why.size < MOST) why.set(p, note);
  }
  // Untouched, the field offers every page; once you type, only the ones that match.
  const asked = typed === shown ? '' : (pageFrom(typed, hosts) ?? typed).replace(/^\//, '').toLowerCase();
  const offered = [...why.keys()].filter(p => p.toLowerCase().includes(asked));

  const go = (text: string) => {
    const to = pageFrom(text, hosts);
    if (to === null) return setOther(true);
    setOther(false);
    input.current?.blur();
    if (to) onGo(to);
  };

  return (
    <form className="address" onSubmit={e => { e.preventDefault(); go(typed); }}>
      <Autocomplete.Root items={[...why.keys()]} filteredItems={offered} value={typed} openOnInputClick
        onItemHighlighted={page => { lit.current = page !== undefined; }}
        onValueChange={(next, details) => { setTyped(next); setOther(false); if (details.reason === 'item-press') go(next); }}>
        <Autocomplete.Input id="address" ref={input} aria-label="Page of your app on the canvas" title="Type a page of your app, then press Enter"
          spellCheck={false} autoComplete="off" autoCapitalize="off" autoCorrect="off"
          onFocus={e => { setEditing(true); e.currentTarget.select(); }} onBlur={() => setEditing(false)}
          onKeyDown={e => { if (e.key === 'Enter' && !lit.current) { e.preventDefault(); go(typed); } }} />
        {offered.length > 0 && (
          <Autocomplete.Portal>
            <Autocomplete.Positioner sideOffset={8} collisionPadding={12}>
              <Autocomplete.Popup className="address-pages">
                <Autocomplete.List>
                  {(page: string) => (
                    <Autocomplete.Item key={page} value={page}>
                      <span className="address-page">{page === '/' ? 'Home' : page}</span>
                      <span className="address-why">{why.get(page)}</span>
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        )}
      </Autocomplete.Root>
      {other && <span className="hint" id="addressHint" role="status">Only pages of your app open here.</span>}
    </form>
  );
}
