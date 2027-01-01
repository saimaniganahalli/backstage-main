// The walk-through of a request: what you asked, then each change on screen in turn, then the whole before and
// after. It is how a finished request's before and after opens. A cursor travels to each change, the card beside it
// says what was done, and nothing moves until you press. It can be skipped at any point.
import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ArrowRight, MousePointer2, X } from 'lucide-react';
import { Button, Toggle, ToggleGroup } from '../components/graphical';
import { changed } from './Player';
import { lasted, lightOf, type Step } from './story';

/** What one change lit: the page dimmed with a window cut out at each place that really changed, and a soft
 *  rounded outline round each window. Drawn on the 1440 by 900 canvas, so it scales with the picture. A change with
 *  no spots from the daemon (an older one) lights its one box. */
export function Trace({ step, on, quick, id }: { step: Step; on: boolean; quick: boolean; id?: string }) {
  const mask = useId().replace(/[^a-zA-Z0-9]/g, ''), CANVAS = { w: 1440, h: 900 };
  const holes = lightOf(step);
  // When most of the page changed there is nothing left to dim: the outlines alone say where.
  const dimmed = holes.reduce((sum, h) => sum + h.w * h.h, 0) < CANVAS.w * CANVAS.h * 0.5;
  return (
    <svg className={on ? 'lights on' : 'lights'} id={id} data-quick={quick ? '' : undefined} viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`} preserveAspectRatio="none" aria-hidden="true">
      <mask id={mask}>
        <rect width={CANVAS.w} height={CANVAS.h} fill="white" />
        {holes.map((h, k) => <rect key={k} x={h.x} y={h.y} width={h.w} height={h.h} rx={10} fill="black" />)}
      </mask>
      {dimmed && <rect className="dim" width={CANVAS.w} height={CANVAS.h} mask={`url(#${mask})`} />}
      {holes.map((h, k) => <rect key={k} className="ring" x={h.x} y={h.y} width={h.w} height={h.h} rx={10} />)}
    </svg>
  );
}

export type Walking = {
  /** 0 is what you asked, 1 to the number of changes is each change, one more is the end. */
  at: number;
  /** The steps that changed the screen. */
  stops: number[];
  /** "REQ-8", when the request has a number. */
  name: string;
  /** The last move was made with the arrow keys: it lands at once, with nothing gliding or fading in. */
  quick?: boolean;
  onTo: (n: number) => void; onLeave: () => void;
  /** Set when you can try this request yourself: it leaves the walk-through and records what you do. */
  onTry?: () => void;
};
export type Side = 'before' | 'after';
type Box = { x: number; y: number; w: number; h: number };
// The card's buttons are the theme's, at the size the canvas bar uses.
const small = { height: 28, minHeight: 0, padding: '0 var(--space-s)' } as const;
const round = { width: 28, height: 28, minHeight: 0, padding: 0, borderRadius: 'var(--radius-full)' } as const;

/** The steps of a request that changed the screen: the stops of its walk-through. */
export const stopsOf = (steps: Step[]) => steps.flatMap((s, i) => (s.visible ? [i] : []));

/** What the agent said as it made a change, without its own bookkeeping ("Done: 2. Step 3:"). */
export const saidOf = (why?: string) => String(why || '').replace(/^(\s*done\s*:\s*(step\s*)?\d+[.,]?\s*)+/i, '').replace(/^\s*step\s+\d+\s*[:.\u2014-]\s*/i, '').trim().replace(/^[a-z]/, c => c.toUpperCase());

// Beside what changed when there is room (right, left, under, over), and inside the canvas at its foot when the
// change fills it or there is nothing to point at. Always wholly on the canvas. `from` is the corner of the card
// nearest what it is about: the card grows from there as it arrives.
function place(box: Box | null, room: { w: number; h: number }, card: { w: number; h: number }, gap: number, edge: number) {
  const x = (v: number) => Math.max(edge, Math.min(room.w - card.w - edge, v)), y = (v: number) => Math.max(edge, Math.min(room.h - card.h - edge, v));
  const foot = { left: x((room.w - card.w) / 2), top: y(room.h - card.h - gap * 3), from: 'center bottom', side: 'foot' };
  if (!box) return foot;
  if (box.x + box.w + gap + card.w + edge <= room.w) return { left: box.x + box.w + gap, top: y(box.y), from: 'left top', side: 'right' };
  if (box.x - gap - card.w - edge >= 0) return { left: box.x - gap - card.w, top: y(box.y), from: 'right top', side: 'left' };
  if (box.y + box.h + gap + card.h + edge <= room.h) return { left: x(box.x), top: box.y + box.h + gap, from: 'left top', side: 'under' };
  if (box.y - gap - card.h - edge >= 0) return { left: x(box.x), top: box.y - gap - card.h, from: 'left bottom', side: 'over' };
  return foot;
}
// Where the cursor's tip rests. On a small change it touches the edge and the rest of it hangs outside, on the side
// the card is not, so it never covers what changed; on a large one it sits just inside the top corner.
function tipOf(box: Box, reach: number, side: string) {
  if (box.w > reach * 4 && box.h > reach * 4) return { x: box.x + reach, y: box.y + reach };
  const inset = reach / 4;
  return side === 'under' ? { x: box.x + box.w - inset, y: box.y + Math.min(box.h / 2, reach) } : { x: box.x + Math.min(box.w / 2, reach), y: box.y + box.h - inset };
}

export function WalkCard({ walk, steps, box, scale, side, onSide, within }: {
  walk: Walking; steps: Step[];
  /** What this change changed, on the 1440 by 900 canvas, when Backstage could tell. */
  box: Box | null;
  /** How much smaller than 1440 wide the canvas is drawn. */
  scale: number;
  /** Which picture of this change is showing. Null when it has no picture from before. */
  side: Side | null; onSide: (side: Side) => void;
  /** The canvas the card must stay on. */
  within: RefObject<HTMLDivElement | null>;
}) {
  const card = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null);
  // Where the card sits, the corner it grows from, and where the cursor's tip is.
  const [spot, setSpot] = useState<{ left: number; top: number; from: string; tip: { x: number; y: number }; clear: boolean } | null>(null);
  const n = walk.stops.length, start = walk.at === 0, end = walk.at > n;
  const step = start || end ? null : steps[walk.stops[walk.at - 1]];
  const last = steps.at(-1), finished = last?.phase === 3;
  // The cursor shows only where there is something to point at, and never on top of the card.
  const pointing = !!step && !!box && !!spot?.clear;

  useLayoutEffect(() => {
    const el = card.current, room = within.current;
    if (!el || !room) return;
    // The card's own padding and gap are the theme's spacing, already worked out in pixels.
    const css = getComputedStyle(el), gap = parseFloat(css.paddingLeft) || 0, edge = parseFloat(css.rowGap) || 0;
    const on = box && { x: box.x * scale, y: box.y * scale, w: box.w * scale, h: box.h * scale };
    const at = place(on, { w: room.clientWidth, h: room.clientHeight }, { w: el.offsetWidth, h: el.offsetHeight }, gap, edge);
    // With nothing to point at, the cursor waits unseen on the button that carries on, so it sets off from your press.
    const go = next.current, rest = { x: at.left + (go ? go.offsetLeft + go.offsetWidth / 2 : 0), y: at.top + (go ? go.offsetTop + go.offsetHeight / 2 : 0) };
    const tip = on && step ? tipOf(on, gap * 2, at.side) : rest, size = gap * 2;
    // A change that fills the canvas has no one place to point at, and on a canvas too small for both the card
    // covers the change: either way the cursor gives way.
    const clear = at.side !== 'foot' && (tip.x + size < at.left || tip.x - edge > at.left + el.offsetWidth || tip.y + size < at.top || tip.y - edge > at.top + el.offsetHeight);
    setSpot({ left: at.left, top: at.top, from: at.from, tip, clear });
  }, [walk.at, n, scale, box?.x, box?.y, box?.w, box?.h, within]);
  // Enter and Space carry on from wherever the walk has got to, unless you are on one of the card's other buttons.
  // Only a move along the walk takes the cursor: a new change arriving must not pull it out of a note you are writing.
  useLayoutEffect(() => {
    if (!card.current?.contains(document.activeElement)) next.current?.focus({ preventScroll: true });
  }, [walk.at]);
  // The card arrives at each stop: it fades in, growing a little from the corner nearest what it is about. The
  // timing is the theme's (set on the card in screen.css). A move made with the arrow keys lands at once, and with
  // motion turned down the card only fades.
  useLayoutEffect(() => {
    const el = card.current;
    if (!el?.animate || walk.quick) return;
    const css = getComputedStyle(el), time = css.getPropertyValue('--walk-in').trim(), ms = parseFloat(time) * (/\ds$/.test(time) && !/ms$/.test(time) ? 1000 : 1);
    if (!(ms > 0)) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = still ? { opacity: 0 } : { opacity: 0, transform: `scale(${css.getPropertyValue('--walk-from').trim() || 1})` };
    const arriving = el.animate([from, still ? { opacity: 1 } : { opacity: 1, transform: 'none' }], { duration: ms, easing: css.getPropertyValue('--walk-ease').trim() || 'ease-out' });
    return () => arriving.cancel();
  }, [walk.at]);

  const said = step ? saidOf(step.why) : '';
  return (<>
    <span className={pointing ? 'walk-cursor on' : 'walk-cursor'} id="walkCursor" aria-hidden="true" data-quick={walk.quick ? '' : undefined} style={spot ? { transform: `translate(${spot.tip.x}px, ${spot.tip.y}px)` } : undefined}><MousePointer2 size={24} /></span>
    <div className="walk-card" id="walkCard" ref={card} role="group" aria-label="Walk-through" style={spot ? { left: spot.left, top: spot.top, transformOrigin: spot.from } : { visibility: 'hidden' }}>
      {/* At the end there is Done, so the cross is not offered a second time. */}
      {!end && <Button variant="ghost" id="walkLeave" className="walk-leave" style={round} aria-label="Skip the walk-through" title="Skip the walk-through (Esc)" onClick={walk.onLeave}><X size={14} aria-hidden="true" /></Button>}
      <div className="walk-says" aria-live="polite">
        {start && <>
          <span className="walk-n" id="walkN">{steps[0]?.mine ? 'You commented' : 'You asked'}</span>
          <p className="walk-what" id="walkWhat" title={steps[0]?.why}>{steps[0]?.why}</p>
        </>}
        {step && <>
          <span className="walk-n"><span id="walkWho">I did</span><span id="walkN">{walk.at} of {n}</span></span>
          <b id="walkTitle">{step.broke ? 'An error showed on the page here' : changed(step)}</b>
          {step.broke && step.error ? <p className="walk-what" id="walkWhat" title={step.error}>{step.error}</p> : said && <p className="walk-what" id="walkWhat" title={said}>{said}</p>}
        </>}
        {end && <>
          <b id="walkTitle">{finished ? `That’s everything${walk.name ? ` for ${walk.name}` : ''}` : 'That’s everything so far'}</b>
          <p className="walk-what" id="walkWhat">{finished ? `${n === 1 ? 'One change' : `${n} changes`}${last?.took ? ` in ${lasted(last.took)}` : ''}.` : 'The agent is still working.'}{walk.onTry ? ' Why don’t you try it?' : ''}</p>
        </>}
      </div>
      <div className="walk-foot">
        {/* One change at a time: its own before, in the same place, so the two can be flicked between. */}
        {step && side && (
          <ToggleGroup className="walk-sides" aria-label="Which picture of this change" value={[side]} onValueChange={(value: unknown[]) => { if (value.length) onSide(value[0] as Side); }}>
            <Toggle id="walkBefore" value="before">Before</Toggle>
            <Toggle id="walkAfter" value="after">After</Toggle>
          </ToggleGroup>
        )}
        <span className="walk-go">
          {/* Before it begins, the way past it is said in a word, beside the way in. */}
          {start && <Button variant="ghost" id="walkSkip" style={small} onClick={walk.onLeave}>Skip</Button>}
          {!start && <Button variant="ghost" id="walkBack" style={small} onClick={() => walk.onTo(walk.at - 1)}>Back</Button>}
          {end && walk.onTry && <Button variant="secondary" id="walkTry" style={small} onClick={walk.onTry}>Try it</Button>}
          <Button variant="primary" id="walkNext" ref={next} style={small} onClick={() => (end ? walk.onLeave() : walk.onTo(walk.at + 1))}>
            {start ? <>{n === 1 ? 'See the change' : `See the ${n} changes`}<ArrowRight size={14} aria-hidden="true" /></> : end ? 'Done' : 'Next'}
          </Button>
        </span>
      </div>
    </div>
  </>);
}
