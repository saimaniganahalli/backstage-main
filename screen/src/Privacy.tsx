// What Backstage keeps, where, and what left this computer. Each erase asks once before it happens.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Button, Dialog } from '../components/graphical';
import { ConfirmDialog } from './kit/settings';
import './kit/kit.css';
import { DialogHead } from './DialogHead';
import { pairKey, post } from './useFeed';

type Sent = { t: string; destination: string; kind: string; outcome: string };
type About = { days: number; home: string; old: boolean; oldElsewhere: boolean; outbound: Sent[] };
type Scope = 'chat' | 'project' | 'all';

const SENT: Record<string, string> = {
  'jev design check': 'A design check, sent to TypeSafe',
  'jev hard check': 'A check for a hard-to-undo step, sent to TypeSafe',
  'ship refresh': 'Checked your branch on GitHub',
  'ship pr': 'Sent your work to GitHub for review',
  'ship merge': 'Added your work to the project on GitHub',
  'release step': 'Ran your release step',
};
const worked = (outcome: string) => outcome === 'sent' || outcome === 'done';
const when = (t: string) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const ASK: Record<Scope, { button: string; title: string; says: (about: About | null) => string }> = {
  chat: { button: 'Erase this chat', title: 'Erase this chat?', says: () => 'Its pictures, page copies and notes are removed. This cannot be undone.' },
  project: {
    button: 'Erase this project', title: 'Erase this project?',
    says: about => (about?.old ? 'Every chat here is erased, and the old .backstage folder is removed. This cannot be undone.' : 'Every chat in this project is erased. This cannot be undone.'),
  },
  all: {
    button: 'Erase everything', title: 'Erase everything?',
    says: about => (about?.old || about?.oldElsewhere ? 'Every chat and saved note is erased, and old .backstage folders in your projects are removed. This cannot be undone.' : 'Every chat in every project is erased, and your saved notes. This cannot be undone.'),
  },
};

export function Privacy({ open, onOpenChange, sid, paired, onPair, asked: pairingAsked, onErased, onUnpaired, back }: {
  open: boolean; onOpenChange: (open: boolean) => void; sid?: string; paired: boolean;
  onPair: () => void; /** A pairing link has been sent to your browser. */ asked: boolean; onErased: () => void; onUnpaired: () => void; back: RefObject<HTMLButtonElement | null>;
}) {
  const [about, setAbout] = useState<About | null>(null);
  const [asking, setAsking] = useState<Scope | null>(null);
  const [said, setSaid] = useState<'' | 'Erased.' | 'That did not work. Try again.'>('');
  const [turn, setTurn] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    if (!open) return setSaid('');
    let gone = false;
    fetch('/api/privacy?s=' + encodeURIComponent(sid || '')).then(r => r.json()).then(j => { if (!gone) setAbout(j); }, () => { if (!gone) setSaid('That did not work. Try again.'); });
    return () => { gone = true; };
  }, [open, sid, turn]);

  const send = async (path: string, body: object) => {
    const r = await post(path, body, { 'x-backstage-key': pairKey() });
    if (!r.ok) throw new Error(String(r.status));
  };
  const erase = async (scope: Scope) => {
    if (busy.current) return;
    busy.current = true; setSaid('');
    try { await send('/erase', { scope, sid }); setSaid('Erased.'); setTurn(n => n + 1); onErased(); }
    catch { setSaid('That did not work. Try again.'); }
    busy.current = false;
  };
  const unpair = async () => {
    setSaid('');
    try { await send('/unpair', {}); localStorage.removeItem('backstage-key'); onUnpaired(); }
    catch { setSaid('That did not work. Try again.'); }
  };
  const asked = asking && ASK[asking];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Popup className="doc-dialog privacy" id="privacy" finalFocus={back}>
          <DialogHead title="Privacy" about={`Kept for ${about?.days ?? 30} days`} />
          <div className="doc-body">
            {about && <p className="muted">In {about.home.replace(/^\/(Users|home)\/[^/]+/, '~')}</p>}
            <h4>What left this computer</h4>
            {about && (about.outbound.length ? (
              <div className="rows" id="sent">
                {about.outbound.map((x, i) => <p key={i}><span>{SENT[x.kind] || x.kind}{!worked(x.outcome) && ' (did not work)'}</span><small>{when(x.t)}</small></p>)}
              </div>
            ) : <p className="muted">Nothing listed in the last {about.days} days.</p>)}
          </div>
          {said && <p className={said === 'Erased.' ? 'muted' : 'warn'} role="status">{said}</p>}
          {!paired && <p className="muted" role="status">{pairingAsked ? 'Pairing opened in your browser. Finish it there.' : 'Pair this screen to erase.'}</p>}
          <div className="doc-foot">
            {(['chat', 'project', 'all'] as const).map(scope => (
              <Button key={scope} variant="secondary" id={'erase-' + scope} disabled={!paired || (scope !== 'all' && !sid)} onClick={() => setAsking(scope)}>{ASK[scope].button}</Button>
            ))}
            {paired ? <Button variant="ghost" id="unpair" onClick={unpair}>Unpair this screen</Button> : <Button id="pairAgain" onClick={onPair}>Pair this screen</Button>}
          </div>
          <ConfirmDialog open={!!asked} onOpenChange={next => { if (!next) setAsking(null); }}
            title={asked?.title || ''} description={asked?.says(about) || ''} confirm="Erase" onConfirm={() => { if (asking) erase(asking); }} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
