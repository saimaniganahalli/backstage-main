// Versions: you decide when the screen is v1.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Popover } from '../components/graphical';
import { frameUrl, seenUrl, type Viewing } from './Canvas';
import { rowStyle } from './Record';
import { askedWords, type Feed } from './story';
import { pairKey, post } from './useFeed';

type From = { kind: string; text: string };
type Version = Viewing & { changes: number; from: From[] };
type Screen = { versions: Version[]; draft: { changes: number; frame?: Viewing['frame']; from: From[] } };
type Versions = { screens: { [route: string]: Screen }; latest: string | null };

export const when = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
// Versions saved earlier may still carry the path of an attached file.
const origin = (x: From) => {
  if (x.kind === 'hand') return 'You edited it by hand';
  return `${x.kind === 'comment' ? 'You gave a note' : 'You asked'}: ${askedWords(x.text.replace(/\(attachment\)/g, ''))}`;
};

function Row({ id, title, sub, version, from, onClick }: { id: string | number; title: string; sub: string; version: Pick<Version, 'frame' | 'seen'>; from: From[]; onClick: () => void }) {
  return (
    <li>
      <Button variant="ghost" data-v={id} style={rowStyle} onClick={onClick}>
        <span className="ver">
          {version.seen ? <span className="thumb"><iframe sandbox="allow-scripts" tabIndex={-1} title="" src={seenUrl(version.seen.sid, version.seen.id)} /></span>
            : version.frame ? <img className="thumb" src={frameUrl(version.frame)} alt="" /> : null}
          <span><b>{title}</b><small>{sub}</small></span>
        </span>
      </Button>
      <ul className="from">{from.slice(-6).map((x, i) => <li key={i} title={origin(x)}>{origin(x)}</li>)}</ul>
    </li>
  );
}

export function History({ D, open, paired, onToggle, onView }: { D: Feed | null; open: boolean; /** Only a paired screen can save a version. */ paired: boolean; onToggle: (open: boolean) => void; onView: (v: Viewing | null) => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const [V, setV] = useState<Versions>({ screens: {}, latest: null });
  const [saving, setSaving] = useState(false);
  const sid = D?.sid;

  const load = useCallback(async () => {
    if (!sid) return;
    try { setV(await (await fetch(`/api/versions?s=${encodeURIComponent(sid)}`)).json()); } catch {}
  }, [sid]);
  useEffect(() => { load(); }, [load, D?.rev]);

  const route = V.latest || '/', screen = V.screens[route];
  if (!screen) return null;
  const last = screen.versions.at(-1), n = screen.draft.changes, next = (last?.n || 0) + 1;
  const name = route === '/' ? 'Home' : route.replace(/^\/(pages\/)?/, '');
  const changes = (count: number) => `${count} change${count > 1 ? 's' : ''}`;

  const save = async () => {
    setSaving(true);
    await post('/version', { sid, route }, { 'x-backstage-key': pairKey() });
    await load();
    setSaving(false);
    onToggle(true);
  };

  return (
    <>
      <Button id="histBtn" ref={button} variant="secondary" title="History" aria-expanded={open} onClick={() => onToggle(!open)}>
        {!last ? 'Unsaved changes' : `v${last.n}`}{last && n > 0 && <span className="ship-state">edited</span>}
      </Button>
      <Popover.Root open={open} onOpenChange={(value, details) => { if (!value && details.reason === 'escape-key') onToggle(false); }}>
        <Popover.Portal>
          <Popover.Positioner anchor={button} side="bottom" align="end" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel" id="history" aria-label="History">
              <Popover.Title>History of {name}</Popover.Title>
              {/* Only when there is something to save: the button already names the version you are on. */}
              {(n > 0 || !last) && <Button id="saveBtn" disabled={!paired || !n || saving} onClick={save}>{`Save as v${next}`}</Button>}
              {!paired && (n > 0 || !last) && <p className="muted">Pair this screen to change this.</p>}
              <ol>
                {n > 0 && <Row id="now" title="Unsaved changes" sub={changes(n) + (last ? ` since v${last.n}` : '')} version={{ frame: screen.draft.frame }} from={screen.draft.from} onClick={() => onView(null)} />}
                {screen.versions.slice().reverse().map(v => (
                  <Row key={v.n} id={v.n} title={`v${v.n}`} sub={`Saved ${when(v.savedAt)} · ${changes(v.changes)}`} version={v} from={v.from} onClick={() => onView(v)} />
                ))}
              </ol>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
