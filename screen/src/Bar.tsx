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

export function Bar({ D, held, until, offline, viewing, recording, onStop, unpaired, asked, onPair, onDecide, onBack }: {
  D: Feed | null; held: boolean; /** When a held edit is undone if nobody answers. */ until?: number; /** Backstage cannot be reached. */ offline?: boolean; viewing: Viewing | null; recording: number | null; onStop: () => void; unpaired: boolean; asked: boolean; onPair: () => void; onDecide: (d: 'approve' | 'reject') => void; onBack: () => void;
}) {
  const kept = (D?.notes || []).filter(n => n.state === 'queued').length;
  const clash = clashIn(D?.rows);
  const link = (sid: string) => <a className="link" href={`/s/${encodeURIComponent(sid)}`}>Show it</a>;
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
  ) : D?.wake?.running ? (
    // Backstage is running this chat itself. Say so plainly: it is the only place that shows it, and the only place to stop it.
    <>
      <span className="pill-dot on" aria-hidden="true" />
      <span id="running">
        Backstage is running this chat in the background{D.chat ? ', so it does not show in Conductor' : ''}.
        {D.wake.twice && ' You have also messaged it in Conductor: two copies of the chat are now running, and neither sees what the other does.'}
      </span>
      <Button style={small} id="stopRun" variant="secondary" onClick={() => post('/note/stop', { sid: D.sid }, { 'x-backstage-key': pairKey() })}>Stop it</Button>
    </>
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
      <Button style={small} id="back" variant="secondary" onClick={onBack}>Back to now</Button>
    </>
  ) : unpaired && D?.sid ? (
    <>
      <span id="unpaired">{asked ? 'Pairing opened in your browser.' : 'You can watch from here. To give a note, snap or ship, pair this screen.'}</span>
      <Button style={small} id="pairBtn" variant={asked ? 'secondary' : undefined} onClick={onPair}>{asked ? 'Try again' : 'Pair this screen'}</Button>
    </>
  ) : kept > 0 && D?.idle && D.listening === false ? (
    // A comment parked on you: say so where it cannot be missed, with the way to hand it over.
    <>
      <span id="kept">
        {D.wake?.running ? 'Backstage is starting this chat…'
          : D.preview ? `${kept === 1 ? 'A note is' : `${kept} notes are`} waiting, and nothing here will pick ${kept === 1 ? 'it' : 'them'} up. This is a rehearsal, with no real chat behind it. Write notes for your chat in your own Backstage.`
          : `${kept === 1 ? 'A note is' : `${kept} notes are`} waiting for this chat, which had gone quiet.${D.wake?.can ? '' : ` It gets ${kept === 1 ? 'it' : 'them'} with the next message you send it.`}`}
      </span>
      {D.wake?.can && !D.wake.running ? <Button style={small} id="wakeNow" onClick={() => post('/note/wake', { sid: D.sid }, { 'x-backstage-key': pairKey() })}>Run it now</Button>
        : !D.wake?.can && D.chat && <a className="link" id="wakeBar" href={D.chat}>Open the chat</a>}
    </>
  ) : D?.newer ? (
    <><span>You have a newer chat in this project.</span>{link(D.newer)}</>
  ) : null;

  return <div className="bar-slot"><div className="bar" id="bar" role="status" hidden={!content}>{content}</div></div>;
}
