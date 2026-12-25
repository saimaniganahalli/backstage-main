// What this request cost: one figure under the canvas, and behind it each part explained in plain words.
import { useRef, useState } from 'react';
import { Button, Popover } from '../components/graphical';
import { Alert } from './Alert';
import { modelName, money, share, tokens, words, type Cost as Sum } from './spend';

const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', whiteSpace: 'nowrap', fontSize: 'inherit' } as const;

export function Cost({ cost, state, tally, priced, label, id = 'costBtn' }: {
  cost: Sum; state: 'working' | 'changed' | 'nothing';
  tally: { requests: number; usd: number; nothing: number; wasted: number }; priced?: string;
  /** Words for the button in place of the figure: "Track usage", under Done in the log. */
  label?: string; id?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  if (!cost.replies) return null;
  const all = cost.wrote + cost.fresh + cost.reread;
  const figure = cost.usd ? `about ${money(cost.usd.total)}` : tokens(all);
  const part = (d?: number) => (cost.usd && d !== undefined ? `${money(d)} · ` : '');
  // One thing worth doing differently, when the numbers point at one.
  const tip = state !== 'nothing' && cost.usd && cost.usd.reread > cost.usd.total * 0.5 ? 'Mostly re-reading a long chat. A new chat for new work costs less.' : null;
  const when = priced ? new Date(priced + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  return (
    <>
      <Button variant="ghost" id={id} ref={button} style={label ? { height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' } : link} aria-expanded={open} title="What this request cost, and what each part means" onClick={() => setOpen(!open)}>
        {label || <>{figure}{state === 'working' ? ' so far' : ''}</>}
      </Button>
      <Popover.Root open={open} onOpenChange={next => setOpen(next)}>
        <Popover.Portal>
          <Popover.Positioner anchor={button} side="top" align="start" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel cost" id="cost" aria-label="What this request cost">
              <Popover.Title>{state === 'working' ? 'What this request has cost so far' : 'What this request cost'}</Popover.Title>
              <p className="sum" id="costSum"><b>{figure}</b> for {cost.replies} {cost.replies === 1 ? 'reply' : 'replies'} from Claude{cost.helpers.n > 0 && <span id="costHelpers">, including {cost.helpers.usd !== null ? `about ${money(cost.helpers.usd)}` : tokens(cost.helpers.tokens)} for {cost.helpers.n === 1 ? 'a helper' : `${cost.helpers.n} helpers`} it sent off</span>}.</p>
              {state === 'nothing'
                ? <Alert tone="warning" id="costDid">Nothing changed on screen. Spotlight, Snap or Measure to aim the agent.</Alert>
                : <p className="muted" id="costDid">{state === 'working' ? 'Still working.' : 'It changed what is on screen.'}</p>}
              <dl>
                <div id="costWrote">
                  <dt>Writing <span>{part(cost.usd?.wrote)}{tokens(cost.wrote)}</span></dt>
                  <dd>Replies, edits and thinking: {words(cost.wrote)}{cost.think > 0 ? `, ${share(cost.think, cost.wrote)} of it thinking` : ''}.</dd>
                </div>
                <div id="costFresh">
                  <dt>New reading <span>{part(cost.usd?.fresh)}{tokens(cost.fresh)}</span></dt>
                  <dd>Read for the first time: your message, files and tool results.</dd>
                </div>
                <div id="costReread">
                  <dt>Re-reading <span>{part(cost.usd?.reread)}{tokens(cost.reread)}</span></dt>
                  <dd>The chat so far, re-read on every reply. Cheap per token, but it grows.</dd>
                </div>
              </dl>
              {tip && <Alert id="costTip">{tip}</Alert>}
              {tally.requests > 0 && (
                <p className="muted" id="costToday">
                  Today in this chat: {money(tally.usd)} over {tally.requests} {tally.requests === 1 ? 'request' : 'requests'}.
                  {tally.nothing > 0 && ` ${money(tally.wasted)} of it went on ${tally.nothing === 1 ? 'one that' : `${tally.nothing} that`} changed nothing on screen.`}
                </p>
              )}
              <p className="muted small">
                {cost.usd
                  ? <>List prices{when ? ` as of ${when}` : ''} for {cost.models.map(m => modelName(m)).join(' and ')}. On a subscription, read them as size, not a bill.</>
                  : <>No price for {cost.models.map(m => modelName(m)).join(' or ')}: counted in tokens only.</>}
              </p>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
