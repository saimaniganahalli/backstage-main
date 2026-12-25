// Where this project's design system is kept: a link to a Figma file or a web page. Backstage keeps the link
// and never opens it. Claude is handed it, and is sent to read it before it changes the screen.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Input, Popover } from '../components/graphical';
import { dismissing } from './panel';
import type { Feed } from './story';
import type { Found } from './useLiveApp';
import { pairKey, post } from './useFeed';
import { Alert } from './Alert';
import { say } from './Update';
import { DOWN } from './failure';

const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', fontSize: 'var(--size-s)', alignSelf: 'flex-start' } as const;
type Kept = { href: string; name: string; auto?: boolean } | null;
type Verdict = 'connect' | 'suggest' | 'no';

// A page on this computer is not public: Claude can only open it while the app is running.
const onThisComputer = (href: string) => { try { return /^(localhost|127[.]0[.]0[.]1|\[::1\]|[\w-]+[.]localhost)$/i.test(new URL(href).hostname); } catch { return false; } };

// "Not this one" is remembered in this browser, so the chip does not ask again about the same page.
const NO = 'backstage.designNo';
const noted = (): string[] => { try { const l = JSON.parse(localStorage.getItem(NO) || '[]'); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string').slice(-30) : []; } catch { return []; } };

/** `found` is what is offered without Jev (the plainly named links). `all` is every candidate, for Jev to judge. */
export function Design({ D, open, paired, onToggle, onChanged, found = [], all = [] }: {
  D: Feed | null; open: boolean; paired: boolean; onToggle: (open: boolean) => void; onChanged: () => void; found?: Found[]; all?: Found[];
}) {
  const chip = useRef<HTMLButtonElement>(null), field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  // What was just saved shows at once, without waiting for the next look at the project.
  const [saved, setSaved] = useState<{ kept: Kept } | null>(null);
  const fromFeed = D?.setup?.design ?? null;
  useEffect(() => setSaved(null), [fromFeed?.href]);
  const kept = saved ? saved.kept : fromFeed;
  const [no, setNo] = useState<string[]>(noted);
  const notThis = (href: string) => { const next = [...no, href]; setNo(next); try { localStorage.setItem(NO, JSON.stringify(next.slice(-30))); } catch { /* private browsing: it asks again next time */ } };

  // Where Jev is on, it judges every candidate: connect it, offer it, or leave it. Until it has answered, or when it
  // cannot, the plainly named ones are offered, as without Jev. Nothing is connected on its own unless Jev was sure.
  const jev = !!D?.setup?.jev;
  const [judged, setJudged] = useState<Record<string, Verdict> | null>(null);
  const asked = useRef(''), tried = useRef(new Set<string>());
  const candidates = jev && paired && !kept ? all : [];
  const ask = JSON.stringify(candidates.map(f => [f.href, f.label, f.looks]));
  const place = (href: string) => { try { const u = new URL(href); return u.pathname + u.search + u.hash; } catch { return ''; } };
  useEffect(() => {
    if (!D?.sid || !candidates.length || asked.current === ask) return;
    asked.current = ask;
    post('/design/judge', { sid: D.sid, links: candidates.map(f => ({ path: place(f.href), label: f.label, looks: f.looks })) }, { 'x-backstage-key': pairKey() })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(j => {
        const by = new Map<string, Verdict>((j.list || []).map((l: { path: string; verdict: Verdict }) => [l.path, l.verdict]));
        setJudged(Object.fromEntries(candidates.map(f => [f.href, by.get(place(f.href)) ?? 'no'])));
      })
      .catch(() => setJudged(null));
  }, [ask, D?.sid]);
  const offered = kept ? [] : (jev && judged ? all.filter(f => judged[f.href] && judged[f.href] !== 'no').slice(0, 3) : found).filter(f => !no.includes(f.href));

  useEffect(() => { if (open) { setText(kept?.href || ''); setSaid(null); } }, [open]);

  const save = async (value: string, auto = false) => {
    if (!D?.sid) return;
    setBusy(true);
    try {
      const r = await post('/design', { sid: D.sid, link: value, ...(auto ? { auto: true } : {}) }, { 'x-backstage-key': pairKey() }), j = await r.json();
      if (!r.ok) setSaid({ ok: false, text: j.error });
      else if (auto && j.design?.auto) {
        setSaved({ kept: j.design }); setText(j.design.href);
        say(`Connected your design system, ${j.design.name}, because Jev was sure it is the one. Change it from "design system" at the top.`);
      } else {
        setSaved({ kept: j.design }); setText(j.design?.href || '');
        setSaid({ ok: true, text: j.design ? (onThisComputer(j.design.href) ? 'Saved. Claude opens it itself, so the app has to be running.' : 'Saved. Claude opens it itself, so it has to be public, or a Figma file with the Figma connector on.') : 'Removed. Claude is no longer sent to it.' });
      }
    } catch { setSaid({ ok: false, text: DOWN }); }
    setBusy(false);
    onChanged();
  };

  // Jev was sure: connect it, once for each link, unless it is one you said no to or removed.
  useEffect(() => {
    if (!judged || kept || !paired || busy) return;
    const sure = all.find(f => judged[f.href] === 'connect' && !no.includes(f.href) && !tried.current.has(f.href));
    if (!sure) return;
    tried.current.add(sure.href);
    save(sure.href, true);
  }, [judged, kept, paired, busy, no]);

  return (
    <>
      <button type="button" ref={chip} className={kept ? 'chip' : offered.length ? 'chip found' : 'chip none'} id="designChip" aria-expanded={open}
        title={kept ? `Claude reads your design system at ${kept.href} before it changes the screen.` : offered.length ? 'Backstage found a page that looks like your design system.' : 'Give Claude a link to your design system.'}
        onClick={() => onToggle(!open)}>{kept ? 'design system' : offered.length ? 'design system found' : 'add design system'}</button>
      <Popover.Root open={open} onOpenChange={dismissing(onToggle, chip)}>
        <Popover.Portal>
          <Popover.Positioner anchor={chip} side="bottom" align="start" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel connect" id="design" initialFocus={field} aria-label="Your design system">
              <Popover.Title>Your design system</Popover.Title>
              <p id="designSays">
                {kept ? <>Claude reads <a href={kept.href} target="_blank" rel="noreferrer">{kept.name}</a> before it changes the screen.</>
                  : offered.length ? 'Found in your app. Claude reads it before it changes the screen.'
                  : 'Paste a link to your Figma file or a web page. Claude reads it before it changes the screen.'}
              </p>
              {kept?.auto && <p className="muted" id="designAuto">Connected for you because Jev was sure this is your design system. Remove the link if it is not.</p>}
              {jev && <p className="muted" id="designJev">Jev checks send short words to TypeSafe.</p>}
              {offered.length > 0 && (
                <ul className="found" id="designFound">
                  {offered.map(f => (
                    <li key={f.href} data-href={f.href}>
                      <span className="what"><b>{f.label || 'Design system'}</b><small>{f.href.replace(/^https?:[/][/]/, '')}</small></span>
                      <Button variant="secondary" className="use" disabled={!paired || busy} onClick={() => save(f.href)}>Use it</Button>
                      <Button variant="ghost" className="no" style={link} onClick={() => notThis(f.href)}>Not this one</Button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (text.trim()) save(text.trim()); }}>
                <label htmlFor="designUrl">{offered.length ? 'Or paste a link' : 'Where it is kept'}</label>
                <div className="go">
                  <Input id="designUrl" ref={field} inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://www.figma.com/design/…" value={text} onChange={e => setText(e.target.value)} disabled={!paired} />
                  <Button id="designSave" type="submit" disabled={!paired || busy || !text.trim() || text.trim() === kept?.href}>Save</Button>
                </div>
              </form>
              {said && (said.ok ? <p className="muted" id="designResult" role="status">{said.text}</p> : <Alert tone="warning" live id="designResult">{said.text}</Alert>)}
              {kept && paired && <Button variant="ghost" id="designRemove" style={link} disabled={busy} onClick={() => { if (jev) notThis(kept.href); save(''); }}>Remove the link</Button>}
              {!paired && <p className="muted">Pair this screen to change this.</p>}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
