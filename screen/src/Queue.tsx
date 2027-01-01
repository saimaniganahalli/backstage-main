// Which request the agent is on, and what is waiting behind it.
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Pencil } from 'lucide-react';
import { Button, Checkbox, Popover } from '../components/graphical';
import { dismissing } from './panel';
import { Alert } from './Alert';
import { Delete } from './Delete';
import { Textarea } from './kit/forms';
import { Pictures } from './Pictures';
import { worked } from '../../plugin/lib/turns.mjs';
import { Step, Steps } from './Steps';
import { standOf, type Feed, type Request } from './story';
import { tryPost } from './failure';
import { pairKey } from './useFeed';

export const tag = (n?: number) => (n ? `REQ-${n}` : '');
/** A request by its number, or by all of them when several comments were handed over together. */
export const tags = (q: { n?: number | null; ns?: number[] }) => {
  const ns = q.ns?.length ? q.ns : q.n ? [q.n] : [];
  if (ns.length < 3) return ns.map(tag).join(' and ');
  // Four or more that do not run on from each other are counted, or the line is nothing but numbers.
  if (ns.length > 3 && !ns.every((n, i) => !i || n === ns[i - 1] + 1)) return `${tag(ns[0])} and ${ns.length - 1} more`;
  return ns.every((n, i) => !i || n === ns[i - 1] + 1) ? `${tag(ns[0])} to ${tag(ns.at(-1))}` : `${ns.slice(0, -1).map(tag).join(', ')} and ${tag(ns.at(-1))}`;
};
const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', fontSize: 'inherit' } as const;
/** A wait or a duration in the words you would use. */
const span = (ms: number) => (ms < 60000 ? 'under a minute' : ms < 3600000 ? `${Math.round(ms / 60000)} min` : `${Math.round(ms / 360000) / 10} h`);
const square = { width: 28, height: 28, minHeight: 0, padding: 0 } as const;
const press = { height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' } as const;

/** Whether this line is on screen. While it is, it says where every request and comment stands, so the box
 *  under it does not say it a second time. */
export const queueShows = (D: Feed | null, requests: Request[]) => !!D && !!requests.length && (D.idle === false || !!D.queue?.length);

export function Queue({ D, requests, open, paired, onToggle, onChoose, onChanged, onKeep, children, hintRef }: {
  D: Feed | null; requests: Request[]; open: boolean; paired: boolean;
  /** The note box. It sits inside this card, between the request it is answering and where that request stands. */
  children: ReactNode;
  /** Where the box may put a short line beside the state, such as "This waits its turn". */
  hintRef?: (el: HTMLElement | null) => void;
  onToggle: (open: boolean) => void; onChoose: (id: number) => void; onChanged: () => void; /** Words that no longer have a waiting note to go to. */ onKeep: (words: string) => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [ticked, setTicked] = useState<number[]>([]);
  const waiting = D?.queue || [];
  // The comment being rewritten, and the words so far. One at a time.
  const [draft, setDraft] = useState<{ id: number; text: string; was: string } | null>(null);
  // The agent took the note while you were rewriting it: your new words go to the note box rather than being lost.
  const gone = !!draft && !waiting.some(w => w.id === draft.id);
  useEffect(() => { if (!gone || !draft) return; if (draft.text.trim() && draft.text !== draft.was) onKeep(draft.text); setDraft(null); }, [gone]); // eslint-disable-line react-hooks/exhaustive-deps
  // The queue closes with its last item, so the keys are not left waiting on a list nobody can see.
  const empty = open && !!D && !waiting.length;
  useEffect(() => { if (empty) onToggle(false); }, [empty]); // eslint-disable-line react-hooks/exhaustive-deps
  // Ticked to be combined, less any that have gone to the agent since.
  const chosen = waiting.filter(w => ticked.includes(w.id)).map(w => w.id);
  const current = requests.at(-1);
  // The same word the canvas uses (standOf): the daemon's, with how long it has been quiet.
  const stand = standOf(D, current?.rows.at(-1)?.t ?? current?.t);
  const busy = stand === 'working' || stand === 'quiet';
  // Without a feed there is nothing to say about the agent, so the card is just the box.
  if (!D) return <div className="notebox"><Fragment key="box">{children}</Fragment></div>;
  // The request line is only for work in progress or waiting; whether the agent is busy or idle is always said below the box.
  const head = !!current && queueShows(D, requests);
  // Comments released into the work in progress, and ones still on their way there.
  const into = (current?.rows ?? []).filter(r => r.type === 'note' && r.req && r.deliveredAt).map(r => tag(r.req));
  // A note to a chat that has gone quiet is waiting, not on its way: the strip above the box says so.
  const coming = D.idle !== false && D.listening === false ? [] : (D.notes || []).filter(n => n.state === 'queued' && n.req).map(n => tag(n.req));

  // The one thing that can be known about the wait is what has happened before: the middle one of the finished requests.
  // It is an estimate and says so, and with fewer than three to go on it says nothing.
  const took = requests.slice(0, -1).map(worked).filter(ms => ms > 0).slice(-20).sort((a, b) => a - b);
  const usual = took.length >= 3 ? took[Math.floor(took.length / 2)] : null;

  const change = async (path: string, body: object) => {
    setProblem(null);
    const r = await tryPost(path, { sid: D.sid, ...body }, { 'x-backstage-key': pairKey() });
    if (!r.ok) setProblem(r.say);
    onChanged();
    return r.ok;
  };
  const save = async () => { if (draft?.text.trim() && await change('/note/edit', draft)) setDraft(null); };

  // Waiting with nothing working on them: sent to a chat that has since gone quiet, or held in the queue.
  const kept = !busy && D.listening === false ? (D.notes || []).filter(n => n.state === 'queued') : [];
  const parked = busy ? [] : [...kept, ...waiting];
  const act = kept.length ? (D.wake?.can ? () => change('/note/wake', {}) : null) : D.listening || D.wake?.can ? () => change('/note/release', { id: waiting[0]?.id }) : null;
  const notes = parked.length === 1 ? '1 note' : `${parked.length} notes`;

  return (
    <div className="notebox">
      {/* The request the agent is on, and the way into what waits behind it. */}
      {head && <div className="queue" id="queue" role="status">
        <span className="now">
          <Button variant="ghost" id="nowReq" style={{ height: 'auto', minHeight: 0, padding: '0 var(--space-xxs)', marginLeft: 'calc(-1 * var(--space-xxs))', fontSize: 'inherit' }} title="Look at this request's work" onClick={() => onChoose(current.id)}>{tags(current) || 'your request'}</Button>
          <span className="what">{current.text}</span>
        </span>
        {waiting.length > 0 && (
          <Button variant="secondary" id="queueBtn" ref={button} style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)', gap: 'var(--space-xxs)' }} aria-expanded={open} aria-label={`Queue, ${waiting.length} waiting`} title={`${busy ? 'Up next' : 'Waiting'}: ${tag(waiting[0].req) || waiting[0].text.slice(0, 35) || 'your next comment'}${waiting.length > 1 ? ` and ${waiting.length - 1} more` : ''}`} onClick={() => onToggle(!open)}>
            Queue <span className="count" aria-hidden="true">{waiting.length}</span>{open ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          </Button>
        )}
      </div>}
      {/* One short row above the box: what is waiting on you, and the two things to do about it. */}
      {parked.length > 0 && <div className="parked" id="parked" role="status">
        <span className="pill-dot on" aria-hidden="true" />
        <span id="kept">{D.wake?.running ? 'Backstage is starting this chat…'
          : D.preview ? `${notes} waiting. Nothing in a rehearsal picks ${parked.length === 1 ? 'it' : 'them'} up.`
          : <>{D.stopped ? 'Chat stopped. ' : ''}{notes} waiting{act ? '.' : ' for your next message.'}</>}</span>
        {!D.wake?.running && !D.preview && <span className="acts">
          {act ? <Button variant="secondary" id="wakeNow" style={press} disabled={!paired} onClick={act}>Run now</Button>
            : D.chat && <a className="link" id="wakeBar" href={D.chat}>Open chat</a>}
          {parked.length === 1 && <Delete what="this note" verb="Discard" disabled={!paired} onDelete={() => change('/note/delete', { id: parked[0].id })} />}
        </span>}
      </div>}
      {/* Keyed, so the box (and what is typed in it) is the same box whether or not the card has a header and a footer. */}
      <Fragment key="box">{children}</Fragment>
      {/* Where that request stands, and what has gone into it. */}
      <div className="state" id="state" role="status">
        {/* Only busy is lit: idle and stopped are the same quiet grey. */}
        <span className={`pill-dot ${busy ? 'on' : ''}`} aria-hidden="true" />
        <span>{stand === 'quiet' ? 'Agent quiet' : busy ? 'Agent busy' : stand === 'stopped' ? 'Stopped' : 'Agent idle'}</span>
        {into.length > 0 && <span className="doing" id="into">· with {into.join(', ')}</span>}
        <span className="stateHint" id="stateHint" ref={hintRef} />
        {coming.length > 0 && <span className="doing" id="coming">· {coming.join(', ')} on {coming.length === 1 ? 'its' : 'their'} way</span>}
      </div>
      <Popover.Root open={open && waiting.length > 0} onOpenChange={dismissing(onToggle, button)}>
        <Popover.Portal>
          <Popover.Positioner anchor={button} side="bottom" align="end" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel waiting" id="waiting" aria-label="Requests waiting in the queue">
              <div className="queue-head">
                <Popover.Title>Queue <span className="count">({waiting.length})</span></Popover.Title>
                {chosen.length > 0 && <Button variant="secondary" id="combine" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' }} disabled={!paired || chosen.length < 2} title={chosen.length < 2 ? 'Tick two or more to combine them' : undefined} onClick={async () => { await change('/note/combine', { ids: chosen }); setTicked([]); }}>{chosen.length > 1 ? `Combine ${chosen.length}` : 'Combine'}</Button>}
              </div>
              <Steps>
                {waiting.map((w, i) => (
                  <Step key={w.id} n={i + 1} data-req={w.req} title={draft?.id === w.id ? <b>{tag(w.req)}</b> : <span className="ask"><b>{tag(w.req)}</b>{w.parts ? <span className="combined">{w.parts.map((words, k) => <span key={k}>{k + 1}. {words} </span>)}</span> : ` ${w.text}`}</span>} note={[w.parts ? `${w.parts.length} notes combined` : '', w.t && D.now - w.t >= 60000 ? `Waiting ${span(D.now - w.t)}` : '', w.hard ? 'May be hard to undo, so it waits for you' : ''].filter(Boolean).join(' · ') || undefined}>
                    {!!w.pictures?.length && <Pictures sid={D.sid} names={w.pictures} words={w.text} />}
                    {draft?.id === w.id ? (
                      <span className="editing">
                        <Textarea autoFocus aria-label={`New words for ${tag(w.req)}`} maxLength={5000} value={draft.text} onChange={(e: { target: { value: string } }) => setDraft({ ...draft, text: e.target.value })}
                          onKeyDown={(e: KeyboardEvent) => {
                            // Escape leaves the words as they were and keeps the queue open.
                            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setDraft(null); }
                            else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
                            else e.stopPropagation();
                          }} />
                        <span className="acts">
                          <Button variant="ghost" style={press} onClick={() => setDraft(null)}>Cancel</Button>
                          <Button className="save" style={press} disabled={!paired || !draft.text.trim()} onClick={save}>Save</Button>
                        </span>
                      </span>
                    ) : (
                      <span className="acts">
                        <Button variant="secondary" className="release" style={press} disabled={!paired} onClick={() => change('/note/release', { id: w.id })}>Run now</Button>
                        {w.parts
                          ? <Button variant="ghost" className="apart" style={press} disabled={!paired} onClick={() => change('/note/split', { id: w.id })}>Take apart</Button>
                          : <Button variant="ghost" className="edit" style={square} disabled={!paired} aria-label={`Edit ${tag(w.req)}`} title="Edit" onClick={() => { setProblem(null); setDraft({ id: w.id, text: w.text, was: w.text }); }}><Pencil size={14} aria-hidden="true" /></Button>}
                        <Delete what={tag(w.req)} disabled={!paired} onDelete={() => change('/note/delete', { id: w.id })} />
                        {waiting.length > 1 && (
                          <span className="order">
                            <Checkbox.Row className="pick">
                              <Checkbox.Root aria-label={`Combine ${tag(w.req)} with others`} disabled={!paired} checked={chosen.includes(w.id)} onCheckedChange={(on: boolean) => setTicked(list => (on ? [...list, w.id] : list.filter(id => id !== w.id)))} />
                              Combine
                            </Checkbox.Row>
                            <Button variant="ghost" style={square} disabled={!paired || i === 0} aria-label={`Move ${tag(w.req)} up`} onClick={() => change('/note/move', { id: w.id, to: 'up' })}><ArrowUp size={14} aria-hidden="true" /></Button>
                            <Button variant="ghost" style={square} disabled={!paired || i === waiting.length - 1} aria-label={`Move ${tag(w.req)} down`} onClick={() => change('/note/move', { id: w.id, to: 'down' })}><ArrowDown size={14} aria-hidden="true" /></Button>
                          </span>
                        )}
                      </span>
                    )}
                  </Step>
                ))}
              </Steps>
              {problem && <Alert tone="error" live>{problem}</Alert>}
              <p className="muted">{busy ? <>{waiting.length > 1 ? 'These go together, in this order, when this work finishes' : 'Goes when this work finishes'}{usual !== null && <span id="usual">, usually {usual < 60000 ? 'in' : 'about'} {span(usual)}</span>}.</> : `The agent is not working. ${waiting.length > 1 ? 'These go' : 'This goes'} after your next message.`}{waiting.some(w => w.hard) ? ' Hard-to-undo ones wait for Run now.' : ''}</p>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
