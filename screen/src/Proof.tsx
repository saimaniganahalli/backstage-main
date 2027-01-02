// Proof for a note that pointed at a spot: that spot before and after, and what you want to do if it looks the
// same. It says only what the pictures show: changed, or not. Whether it is fixed is for you to say.
import { Button } from '../components/graphical';
import { frameUrl } from './Canvas';
import { pairKey, post } from './useFeed';
import type { Frame, Request, Row } from './story';

// A window on a 1440 by 900 picture: the spot with some of what is round it, so you can tell where you are.
export function Crop({ frame, src, box, label, alt = `The spot you pointed at, ${label.toLowerCase()}` }: { /** A kept picture, or one held by the screen (`src`). */ frame?: Frame; src?: string; box: NonNullable<Row['proof']>['box']; label: string; alt?: string }) {
  const w = Math.min(1440, Math.max(box.w + 80, 320)), h = Math.min(900, Math.max(box.h + 80, w * 0.6));
  const x = Math.min(1440 - w, Math.max(0, box.x + box.w / 2 - w / 2)), y = Math.min(900 - h, Math.max(0, box.y + box.h / 2 - h / 2));
  return (
    <figure>
      <span className="proof-crop" style={{ aspectRatio: `${w} / ${h}` }}>
        <img src={src ?? frameUrl(frame!)} alt={alt} style={{ width: `${(1440 / w) * 100}%`, left: `${(-x / w) * 100}%`, top: `${(-y / h) * 100}%` }} />
      </span>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

// Every note this request answered: the one that began it, and any handed over while it ran.
export const proved = (rows: Row[], q: Request) => {
  const inside = new Set([q.id, ...q.rows.map(r => r.id)]);
  return rows.filter(r => r.type === 'note' && r.proof && (r.proof.after || r.proof.missed) && inside.has(r.id));
};

export function Proofs({ rows, q, sid }: { rows: Row[]; q: Request; sid: string }) {
  const mine = proved(rows, q);
  if (!mine.length) return null;
  const answer = (path: '/note/fine' | '/note/again', id: number) => void post(path, { sid, id }, { 'x-backstage-key': pairKey() });
  return (
    <ul className="proofs" id="proofs" aria-label="The spots you pointed at">
      {mine.map(r => {
        const p = r.proof!, same = !p.missed && !p.changed;
        return (
          <li key={r.id} className="proof" data-same={same || undefined}>
            <p className="proof-note" title={r.text}>{r.text}</p>
            {p.after && <div className="proof-pair"><Crop frame={p.before} box={p.box} label="Before" /><Crop frame={p.after} box={p.box} label="After" /></div>}
            <p className="proof-say">{p.missed === 'moving' ? 'Couldn’t check this spot: it keeps moving.' : p.missed ? 'Couldn’t check this spot: the page would not load.' : same ? 'This spot looks the same.' : 'This spot changed.'}</p>
            {same && pairKey() && (p.said
              ? <p className="proof-said">{p.said === 'again' ? 'Sent back.' : 'You said it’s fine.'}</p>
              : <div className="proof-acts"><Button variant="secondary" onClick={() => answer('/note/again', r.id as number)}>Send it back</Button><Button variant="ghost" onClick={() => answer('/note/fine', r.id as number)}>It’s fine</Button></div>)}
          </li>
        );
      })}
    </ul>
  );
}
