// Tokens: the CSS variables your app sets, to try another value for one and see it in the canvas at once.
// Nothing is saved or written: a tried value lives in the page until you put it back or reload. To change it
// for real, ask the agent: a token, or everything you tried, goes to the comment box as plain words.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { MessageSquare, Undo2 } from 'lucide-react';
import { Button, Input, Popover, ScrollArea, Tabs } from '../components/graphical';
import { Alert } from './Alert';
import type { Token, Tweak, useLiveApp } from './useLiveApp';

const KINDS = [['color', 'Colour'], ['size', 'Size'], ['number', 'Number']] as const;
type Kind = (typeof KINDS)[number][0];
const icon = { width: 'var(--btn)', height: 'var(--btn)', minHeight: 0, padding: 0 } as const;
const field = { height: 'var(--btn)', minHeight: 0, padding: '0 var(--space-s)' } as const;

// A colour is shown the short way, as hex, however the app wrote it: a compiled sheet says lab(96.5005% 4.185 1.52),
// which nobody can check by eye. Only what is shown changes: the app keeps its own value until you type another.
let pad: CanvasRenderingContext2D | null | undefined;
const seen = new Map<string, string>();
function hex(value: string) {
  const known = seen.get(value);
  if (known !== undefined) return known;
  let out = value;
  try {
    if (pad === undefined) pad = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    if (pad && CSS.supports('color', value)) {
      pad.clearRect(0, 0, 1, 1); pad.fillStyle = value; pad.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pad.getImageData(0, 0, 1, 1).data, two = (n: number) => n.toString(16).padStart(2, '0');
      // A see-through colour is not the dot it would paint, so it is left as written.
      if (a === 255) out = '#' + two(r) + two(g) + two(b);
    }
  } catch { /* shown as written */ }
  seen.set(value, out);
  return out;
}
const shown = (t: Token, value: string) => (t.kind === 'color' ? hex(value) : value);
const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', whiteSpace: 'nowrap', fontSize: 'inherit' } as const;

/** One token, as a line for the comment box: what it is now, and what it was if you have tried another. */
export const aboutToken = (t: Token, tried?: Tweak) => `About ${t.name} (${tried ? `${tried.from} → ${tried.to}` : t.value}): `;
/** Everything you tried, as lines for the comment box. */
export const triedWords = (list: Tweak[]) => `Please change these tokens (I tried them in my app, nothing is saved):\n${list.map(t => `${t.name}: ${t.from} → ${t.to}`).join('\n')}\n`;

// Up and Down step a number: by 1 for pixels and percentages, by 0.1 for the rest, ten times that with Shift.
function stepped(text: string, up: boolean, big: boolean) {
  const m = /^(-?[0-9]*[.]?[0-9]+)(px|rem|em|%|vw|vh|ch)?$/.exec(text.trim());
  if (!m) return null;
  const unit = m[2] || '', by = (unit === 'px' || unit === '%' ? 1 : 0.1) * (big ? 10 : 1), next = Math.round((parseFloat(m[1]) + (up ? by : -by)) * 100) / 100;
  return `${next}${unit}`;
}

function Row({ token, tried, onTry, onBack, onAsk }: { token: Token; tried?: Tweak; onTry: (value: string) => void; onBack: () => void; onAsk: () => void }) {
  const now = shown(token, tried?.to ?? token.value);
  const [text, setText] = useState(now);
  const wait = useRef(0);
  // Put back, or changed from outside: show what the app has.
  useEffect(() => setText(now), [now]);
  useEffect(() => () => clearTimeout(wait.current), []);
  // Typing the colour it already is, the short way, is putting it back, not a change.
  const change = (value: string) => { setText(value); clearTimeout(wait.current); wait.current = window.setTimeout(() => onTry(token.kind === 'color' && hex(value.trim()) === hex(token.value) ? token.value : value), 120); };
  const keys = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const next = stepped(text, e.key === 'ArrowUp', e.shiftKey);
    if (next) { e.preventDefault(); change(next); }
  };
  return (
    <li data-token={token.name} data-tried={tried ? '' : undefined}>
      {token.kind === 'color' && <i className="swatch" style={{ background: text }} aria-hidden="true" />}
      <span className="name">{token.name}</span>
      <Input aria-label={`${token.name}, value`} style={field} value={text} onChange={e => change(e.target.value)} onKeyDown={keys} spellCheck={false} />
      <span className="ask"><Button variant="ghost" style={icon} aria-label={`Ask about ${token.name}`} title="Ask about this" onClick={onAsk}><MessageSquare size={14} aria-hidden="true" /></Button></span>
      {tried && (
        <small className="was">
          was {shown(token, tried.from)}
          <Button variant="ghost" style={link} aria-label={`Put ${token.name} back`} onClick={onBack}><Undo2 size={12} aria-hidden="true" />Put back</Button>
        </small>
      )}
    </li>
  );
}

/** The panel only: it is opened from the Tokens button in the canvas bar. */
export function Tokens({ app, onAsk, open, onOpenChange: setOpen, beside }: {
  app: ReturnType<typeof useLiveApp>; onAsk: (draft: string) => void; open: boolean; onOpenChange: (open: boolean) => void;
  /** What the panel stands beside: the canvas, so you can watch your app change. */
  beside: () => Element | null;
}) {
  const [find, setFind] = useState('');
  const [kind, setKind] = useState<Kind>('color');
  const { tokens, tweaks, scanTokens, tweak, tweakReset, path } = app;
  // Looked at when it opens, and again on another page of your app.
  useEffect(() => { if (open) scanTokens(); }, [open, path, scanTokens]);

  const tried = new Map(tweaks.map(t => [t.name, t]));
  const q = find.trim().toLowerCase();
  const matching = (tokens || []).filter(t => !q || t.name.toLowerCase().includes(q) || t.value.toLowerCase().includes(q));
  const ask = (draft: string) => { onAsk(draft); setOpen(false); };
  // One kind at a time. The one you are on gives way when it has nothing to show and another has.
  const groups = KINDS.map(([k, label]) => ({ kind: k, label, these: matching.filter(t => t.kind === k) })).filter(g => (tokens || []).some(t => t.kind === g.kind));
  const on = groups.find(g => g.kind === kind && g.these.length) || groups.find(g => g.these.length) || groups.find(g => g.kind === kind) || groups[0];
  return (
    <>
      {/* A press on the Tokens button is that button's to answer: closing here as well would open it again. */}
      <Popover.Root open={open} onOpenChange={(next, details) => { if (!next && (details.reason === 'escape-key' || (details.reason === 'outside-press' && !(details.event.target as Element | null)?.closest?.('#tokens')))) setOpen(false); }}>
        <Popover.Portal>
          {/* Beside the canvas, not over it: you are watching your app change. */}
          <Popover.Positioner anchor={beside} side="right" align="start" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel tokens" id="tokensPanel" aria-label="Tokens">
              <Popover.Title>Tokens</Popover.Title>
              {/* In a box of its own: a field that is the panel's own child makes the system ring the whole panel when it has focus. */}
              {tokens && tokens.length > 0 && <div className="find"><Input id="tokenFind" type="search" aria-label="Search tokens" placeholder="Search tokens" value={find} onChange={e => setFind(e.target.value)} /></div>}
              {tweaks.length > 0 && (
                <p className="tried" id="tried">
                  <b>{tweaks.length} tried</b>
                  <Button variant="ghost" id="tokensReset" style={link} onClick={() => tweakReset()}>Put all back</Button>
                  <Button id="tokensAsk" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)' }} onClick={() => ask(triedWords(tweaks))}>Ask for these</Button>
                </p>
              )}
              {!tokens && <p className="muted" role="status">Looking…</p>}
              {tokens && !tokens.length && <Alert id="noTokens">No CSS variables found in this app.</Alert>}
              {tokens && tokens.length > 0 && !matching.length && <p className="muted" id="noMatch">Nothing matches.</p>}
              {groups.length > 1 && (
                <Tabs.Root value={on.kind} onValueChange={(value: unknown) => setKind(value as Kind)}>
                  <Tabs.List aria-label="Kind of token">
                    {groups.map(g => <Tabs.Tab key={g.kind} value={g.kind} data-kind={g.kind} disabled={!g.these.length}>{g.label}<small>{g.these.length}</small></Tabs.Tab>)}
                  </Tabs.List>
                </Tabs.Root>
              )}
              {on && on.these.length > 0 && (
                <ScrollArea.Root className="list">
                  <ScrollArea.Viewport>
                    <ScrollArea.Content>
                      <ul data-kind={on.kind} aria-label={on.label}>
                        {on.these.map(t => <Row key={t.name} token={t} tried={tried.get(t.name)} onTry={v => tweak(t.name, v)} onBack={() => tweakReset(t.name)} onAsk={() => ask(aboutToken(t, tried.get(t.name)))} />)}
                      </ul>
                    </ScrollArea.Content>
                  </ScrollArea.Viewport>
                  <ScrollArea.Scrollbar><ScrollArea.Thumb /></ScrollArea.Scrollbar>
                </ScrollArea.Root>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
