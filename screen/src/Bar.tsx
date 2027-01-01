// One card for anything that needs you. It sits in the header's spare middle and never moves the page.
import { Button } from '../components/graphical';
import type { Viewing } from './Canvas';
import { Clash, clashIn } from './Clash';
import { DOWN } from './failure';
import { when } from './History';
import { pairKey, post } from './useFeed';
import type { Feed } from './story';

/** Buttons in the notice are the small size, so the card is one line high. */
export const small = { height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' };

const runs = (D: Feed) => `Backstage is running this chat in the background${D.chat ? ', so it does not show in Conductor' : ''}.`;
const StopRun = ({ sid, label = 'Stop it' }: { sid: Feed['sid']; label?: string }) => <Button style={small} id="stopRun" variant="secondary" onClick={() => post('/note/stop', { sid }, { 'x-backstage-key': pairKey() })}>{label}</Button>;
const twice = (D: Feed) => `${runs(D)} You have also messaged it in Conductor, so two copies are running and neither sees what the other does.`;

/** Under your app, beside where the work has got to: Backstage is running this chat itself, and how to stop it. */
export function Ran({ D }: { D: Feed | null }) {
  if (!D?.wake?.running || D.wake.twice) return null;
  return (
    <span className="ran" role="status" title={runs(D)}>
      <span id="running" className="words">In the background<span className="sr">. {runs(D)}</span></span>
      <StopRun sid={D.sid} />
    </span>
  );
}

export function Bar({ away, D, held, until, offline, missing, viewing, recording, onStop, unpaired, asked, onPair, onDecide, onBack }: {
  /** The card under your app is not showing. */ away?: boolean; D: Feed | null; held: boolean; /** When a held edit is undone if nobody answers. */ until?: number; /** The chat in the address is not one Backstage has. */ missing: boolean; /** Backstage cannot be reached. */ offline?: boolean; viewing: Viewing | null; recording: number | null; onStop: () => void; unpaired: boolean; asked: boolean; onPair: () => void; onDecide: (d: 'approve' | 'reject') => void; onBack: () => void;
}) {
  const clash = clashIn(D?.rows);
  const link = (sid: string) => <a className="link" href={`/s/${encodeURIComponent(sid)}`}>Open chat</a>;
  // While you are recording, the way to stop comes first, and stays off your app so nothing on it is covered.
  const content = offline ? (
    <>
      <span className="pill-dot bad" aria-hidden="true" />
      <span id="down">{DOWN}</span>
    </>
  ) : recording !== null ? (
    <>
      <span className="pill-dot bad live" aria-hidden="true" />
      <span id="recBar">Recording · {recording} {recording === 1 ? 'moment' : 'moments'}. Use your app, then stop.</span>
      <Button style={small} id="stopRec" onClick={onStop}>Stop</Button>
    </>
  ) : D?.wake?.running && (D.wake.twice || away) ? (
    // A background run is said under your app (Ran, below). Up here only when it needs you, or that is out of sight.
    <>
      <span className="pill-dot on" aria-hidden="true" />
      {/* One short line, so the header stays one row on a tablet. The rest is on hover, and read aloud. */}
      <span id="running" title={D.wake.twice ? twice(D) : runs(D)}>
        {D.wake.twice ? 'Two copies of this chat are running' : 'Running in the background'}
        <span className="sr">. {D.wake.twice ? twice(D) : runs(D)}</span>
      </span>
      <StopRun sid={D.sid} label={D.wake.twice ? 'Stop Backstage’s copy' : undefined} />
    </>
  ) : missing ? (
    <><span id="missing">Nothing is kept for this chat. It may have been erased.</span><a className="link" href="/">Go to your latest chat</a></>
  ) : held && unpaired ? (
    // Only a paired screen can answer, so offer that in place of two buttons that would be refused.
    <>
      <span id="heldUnpaired">The agent is waiting for your OK on this change. {asked ? 'Pairing opened in your browser.' : 'Pair this screen to answer.'}</span>
      <Button style={small} id="pairBtn" variant={asked ? 'secondary' : undefined} onClick={onPair}>{asked ? 'Try again' : 'Pair this screen'}</Button>
    </>
  ) : held ? (
    <>
      <span>The agent is waiting for your OK on this change.{until ? ` If you say nothing, it is undone at ${new Date(until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.` : ''}</span>
      <Button style={small} data-d="approve" onClick={() => onDecide('approve')}>Keep it (A)</Button>
      <Button style={small} data-d="reject" variant="secondary" onClick={() => onDecide('reject')}>Undo it (R)</Button>
    </>
  ) : clash ? (
    <Clash row={clash} />
  ) : D?.heldIn && D.heldIn !== D.sid ? (
    <><span>Another chat is waiting for your OK.</span>{link(D.heldIn)}</>
  ) : viewing ? (
    <>
      <span>You are looking at v{viewing.n}, saved {when(viewing.savedAt)}.</span>
      <Button style={small} id="back" variant="secondary" onClick={onBack}>Jump to now</Button>
    </>
  ) : unpaired && D?.sid ? (
    <>
      <span id="unpaired">{asked ? 'Pairing opened in your browser.' : 'You can watch from here. To give a note, snap or ship, pair this screen.'}</span>
      <Button style={small} id="pairBtn" variant={asked ? 'secondary' : undefined} onClick={onPair}>{asked ? 'Try again' : 'Pair this screen'}</Button>
    </>
  ) : D?.newer ? (
    <><span>You have a newer chat in this project.</span>{link(D.newer)}</>
  ) : null;

  // An edit waiting for your OK takes a row of its own under the header, so it never crowds Ship or the rest.
  const row = held && !offline && recording === null;
  return <div className={row ? 'bar-slot hold' : 'bar-slot'}><div className="bar" id="bar" role="status" hidden={!content}>{content}</div></div>;
}
