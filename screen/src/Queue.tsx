// Which request the agent is on, and what is waiting behind it.
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp } from 'lucide-react';
import { Button, Checkbox, Popover } from '../components/graphical';
import { dismissing } from './panel';
import { Alert } from './Alert';
import { Step, Steps } from './Steps';
import { standOf, type Feed, type Request } from './story';
import { tryPost } from './failure';
import { pairKey } from './useFeed';

export const tag = (n?: number) => (n ? `REQ-${n}` : '');
/** A request by its number, or by all of them when several comments were handed over together. */
export const tags = (q: { n?: number | null; ns?: number[] }) => {
  const ns = q.ns?.length ? q.ns : q.n ? [q.n] : [];
  if (ns.length < 3) return ns.map(tag).join(' and ');
  return ns.every((n, i) => !i || n === ns[i - 1] + 1) ? `${tag(ns[0])} to ${tag(ns.at(-1))}` : `${ns.slice(0, -1).map(tag).join(', ')} and ${tag(ns.at(-1))}`;
};
const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', fontSize: 'inherit' } as const;
const square = { width: 28, height: 28, minHeight: 0, padding: 0 } as const;

/** Whether this line is on screen. While it is, it says where every request and comment stands, so the box
 *  under it does not say it a second time. */
export const queueShows = (D: Feed | null, requests: Request[]) => !!D && !!requests.length && (D.idle === false || !!D.queue?.length);

export function Queue({ D, requests, open, paired, onToggle, onChoose, onChanged, children, hintRef }: {
  D: Feed | null; requests: Request[]; open: boolean; paired: boolean;
  /** The note box. It sits inside this card, between the request it is answering and where that request stands. */
  children: ReactNode;
  /** Where the box may put a short line beside the state, such as "This waits its turn". */
  hintRef?: (el: HTMLElement | null) => void;
  onToggle: (open: boolean) => void; onChoose: (id: number) => void; onChanged: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [ticked, setTicked] = useState<number[]>([]);
  const waiting = D?.queue || [];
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
  const coming = (D.notes || []).filter(n => n.state === 'queued' && n.req).map(n => tag(n.req));

  const change = async (path: string, body: object) => {
    setProblem(null);
    const r = await tryPost(path, { sid: D.sid, ...body }, { 'x-backstage-key': pairKey() });
    if (!r.ok) setProblem(r.say);
    onChanged();
  };

  return (
    <div className="notebox">
      {/* The request the agent is on, and the way into what waits behind it. */}
      {head && <div className="queue" id="queue" role="status">
        <span className="now">
          <Button variant="ghost" id="nowReq" style={{ height: 'auto', minHeight: 0, padding: '0 var(--space-xxs)', marginLeft: 'calc(-1 * var(--space-xxs))', fontSize: 'inherit' }} title="Look at this request's work" onClick={() => onChoose(current.id)}>{tags(current) || 'your request'}</Button>
          <span className="what">{current.text}</span>
        </span>
        {waiting.length > 0 && (
          <Button variant="secondary" id="queueBtn" ref={button} style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)', gap: 'var(--space-xxs)' }} aria-expanded={open} aria-label={`Queue, ${waiting.length} waiting`} title={`Up next: ${tag(waiting[0].req)}${waiting.length > 1 ? ` and ${waiting.length - 1} more` : ''}`} onClick={() => onToggle(!open)}>
            Queue <span className="count" aria-hidden="true">{waiting.length}</span>{open ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          </Button>
        )}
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
                {waiting.length > 1 && <Button variant="secondary" id="combine" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' }} disabled={!paired || chosen.length < 2} title={chosen.length < 2 ? 'Tick two or more to combine them' : undefined} onClick={async () => { await change('/note/combine', { ids: chosen }); setTicked([]); }}>{chosen.length > 1 ? `Combine ${chosen.length}` : 'Combine'}</Button>}
              </div>
              <Steps>
                {waiting.map((w, i) => (
                  <Step key={w.id} n={i + 1} data-req={w.req} title={<span className="ask"><b>{tag(w.req)}</b>{w.parts ? `\n${w.parts.map((words, k) => `${k + 1}. ${words}`).join('\n')}` : ` ${w.text}`}</span>} note={[w.parts ? `${w.parts.length} notes combined` : '', w.picture ? 'With a picture' : '', w.hard ? 'May be hard to undo, so it waits for you' : ''].filter(Boolean).join(' · ') || undefined}>
                    <span className="moves">
                      {waiting.length > 1 && (
                        <Checkbox.Row className="pick">
                          <Checkbox.Root aria-label={`Combine ${tag(w.req)} with others`} disabled={!paired} checked={chosen.includes(w.id)} onCheckedChange={(on: boolean) => setTicked(list => (on ? [...list, w.id] : list.filter(id => id !== w.id)))} />
                          Combine
                        </Checkbox.Row>
                      )}
                      {w.parts && <Button variant="secondary" className="apart" disabled={!paired} onClick={() => change('/note/split', { id: w.id })}>Take apart</Button>}
                      <Button variant="secondary" style={square} disabled={!paired || i === 0} aria-label={`Move ${tag(w.req)} up`} onClick={() => change('/note/move', { id: w.id, to: 'up' })}><ArrowUp size={14} aria-hidden="true" /></Button>
                      <Button variant="secondary" style={square} disabled={!paired || i === waiting.length - 1} aria-label={`Move ${tag(w.req)} down`} onClick={() => change('/note/move', { id: w.id, to: 'down' })}><ArrowDown size={14} aria-hidden="true" /></Button>
                      <Button variant="secondary" className="release" disabled={!paired} onClick={() => change('/note/release', { id: w.id })}>Release now</Button>
                    </span>
                  </Step>
                ))}
              </Steps>
              {problem && <Alert tone="error" live>{problem}</Alert>}
              <p className="muted">{waiting.length > 1 ? 'These go together, in this order, when the work in progress is finished.' : 'This goes when the work in progress is finished.'} Release now sends one in straight away.{waiting.length > 1 ? ' Tick two or more to combine them into one request.' : ''}{waiting.some(w => w.parts) ? ' A combined one can be taken apart again.' : ''}{waiting.some(w => w.hard) ? ' One that may be hard to undo goes only when you press Release now.' : ''}</p>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
