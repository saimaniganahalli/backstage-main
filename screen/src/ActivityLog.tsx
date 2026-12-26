// The activity log: what was done, by whom, touching what, with the line down the side branching for helpers.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AlertTriangle, BookOpen, Palette, ShieldCheck } from 'lucide-react';
import { Button, Collapsible, Popover } from '../components/graphical';
import { Blocks } from './Blocks';
import { activity, folded, type ChipKind, type Event, type Sent } from './activity';
import { ReadText } from './ReadText';
import { Pictures } from './Pictures';
import { errorLine, gist, HINT, VERB } from './copy';
import { spreadOf } from './Spread';
import { PHASES, type Feed, type Request, type Step } from './story';

// Threads sit LANE apart. Every helper's lines step in once, by INDENT: which helper it is, the thread and the
// name say. ROW is the height of a line's first row, and its dot sits in the middle of that.
const LANE = 14, LEFT = 10, INDENT = 16, ROW = 24, BEND = 28;
// A chip with more than this many letters is a sentence, not a name: it gets a row of its own.
const LONG = 24;
// An icon means one of two things: this is one of your rules, or this failed. Everything else is words.
const ICONS: Partial<Record<ChipKind, typeof Palette>> = { design: Palette, contracts: ShieldCheck, log: BookOpen, failed: AlertTriangle };
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const x = (lane: number) => LEFT + lane * LANE;

/** A combined request: its notes numbered as the agent got them, each with its own subject and pictures. */
function Notes({ sid, sent }: { sid: string; sent: Sent[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="note note-yours">
      <ol className="combined">
        {sent.map((n, i) => (
          <li key={i}>
            <p className={open ? undefined : 'clamp2'}>{n.text}</p>
            {n.where && <p className="sent-where">On {n.where}</p>}
            {!!n.pictures.length && <Pictures sid={sid} names={n.pictures} words={n.text} />}
          </li>
        ))}
      </ol>
      {sent.some(n => n.text.length > 110) && <button type="button" className="more" aria-expanded={open} onClick={e => { e.stopPropagation(); setOpen(!open); }}>{open ? 'Less' : 'More'}</button>}
    </div>
  );
}

function Note({ event }: { event: Event }) {
  const [open, setOpen] = useState(false);
  // Thinking aloud is set quietly in two lines. What you said gets a box, as your side of a conversation;
  // what was planned, decided or found is set beside a rule, so your words are the heaviest thing in the log.
  const aside = event.verb === VERB.thought || event.verb === VERB.said;
  const lines = aside ? 2 : 3;
  const text = event.note!, long = text.length > lines * 55 || text.split('\n').length > lines;
  return (
    <div className={'note' + (aside ? ' note-aside' : event.actor === 'You' ? ' note-yours' : '')}>
      <p className={open || !long ? undefined : 'clamp' + lines}>{text}</p>
      {long && <button type="button" className="more" aria-expanded={open} onClick={e => { e.stopPropagation(); setOpen(!open); }}>{open ? 'Less' : 'More'}</button>}
    </div>
  );
}

export function Activity({ D, q, steps, at, follow, working, onStep, onScreen, next }: {
  D: Feed; q: Request; steps: Step[]; at: number; follow: boolean; working: boolean; onStep: (i: number) => void; onScreen: (route: string) => void;
  /** What there is to do once the request is done: see its changes one by one, see what it cost. Sits under Done. */
  next?: ReactNode;
}) {
  // The clause numbers Claude wrote while doing this request.
  const named = new Set((D.rows || []).filter(r => r.t >= q.t && (r.type === 'said' || r.type === 'thought')).flatMap(r => String((r as { text?: string }).text || '').match(/§\d+\.\d+/g) || []));
  // Rewinding the timeline rewinds the log.
  const until = steps[at]?.phase === 3 || at >= steps.length - 1 ? Infinity : steps[at]?.t ?? Infinity;
  // A comment waiting its turn is named on the queue line under the log, so while the agent works the log leaves it out.
  const every = activity(D, q, until).filter(e => !(working && e.waiting));
  // The agent's reading and thinking is one line per stretch until you ask to see it.
  const [shown, setShown] = useState(() => localStorage.getItem('backstage-working') === 'shown');
  const showWorking = (on: boolean) => { setShown(on); localStorage.setItem('backstage-working', on ? 'shown' : 'folded'); };
  const closing = until === Infinity && steps.at(-1)?.phase === 3;
  const short = folded(every, closing), events = shown ? every : short;
  const stepOf = (t: number) => { let i = 0; for (let k = 0; k < steps.length; k++) if (steps[k].t <= t) i = k; return i; };

  // While the agent works, the log ends by saying so. Looking back in time, it does not.
  const busy = working && until === Infinity;
  const list = useRef<HTMLOListElement>(null), scroller = useRef<HTMLDivElement>(null);
  const [graph, setGraph] = useState<{ height: number; paths: { d: string; main?: boolean }[]; dots: { x: number; y: number; bad: boolean; busy: boolean }[] }>({ height: 0, paths: [], dots: [] });
  const key = events.map(e => e.lane + e.verb + e.chips.length + (e.note?.length || 0) + (e.forks || []).join('') + (e.joins || []).join('')).join('|');
  const widest = Math.max(0, ...events.map(e => e.lane));

  useLayoutEffect(() => {
    const draw = () => {
      const el = list.current;
      if (!el) return;
      const rows = [...el.querySelectorAll<HTMLElement>('[data-lane]')];
      const dots = rows.map(row => {
        const head = row.querySelector<HTMLElement>('.line')!;
        return { x: x(Number(row.dataset.lane)), y: head.getBoundingClientRect().top - el.getBoundingClientRect().top + ROW / 2, bad: row.classList.contains('bad'), busy: row.classList.contains('working') };
      });
      // The main line runs the whole way. Each helper's thread splits off where work was handed over and
      // runs beside it until the line where the results came back, or to the newest line if still working.
      // A thread leaves and comes back in the same even bend: straight out of the main line, straight into its own.
      const paths: { d: string; main?: boolean }[] = [];
      if (dots.length > 1) paths.push({ d: `M${x(0)} ${dots[0].y}V${dots.at(-1)!.y}`, main: true });
      events.forEach((e, i) => {
        for (const lane of e.forks || []) {
          const j = events.findIndex((other, k) => k > i && other.joins?.includes(lane));
          const top = dots[i].y, side = x(lane), bottom = j < 0 ? dots.at(-1)!.y : dots[j].y;
          if (bottom - top < BEND) continue;
          const half = BEND / 2;
          paths.push({ d: `M${x(0)} ${top}C${x(0)} ${top + half} ${side} ${top + half} ${side} ${top + BEND}`
            + (j < 0 ? `V${bottom}` : `V${Math.max(top + BEND, bottom - BEND)}C${side} ${bottom - half} ${x(0)} ${bottom - half} ${x(0)} ${bottom}`) });
        }
      });
      setGraph({ height: el.scrollHeight, paths, dots });
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(list.current!);
    return () => watch.disconnect();
  }, [key, busy]);

  // Stay with the newest line while following the work.
  useLayoutEffect(() => {
    if (follow && scroller.current) scroller.current.scrollTop = working ? scroller.current.scrollHeight : 0;
  }, [key, follow, working, q.id]);

  // The headings are the timeline's own stages, changing at the same steps, so the two always agree. The end
  // of a request shares its moment with the last thing done, which belongs to the stage it was done in; what
  // Claude said to finish is what goes under Done.
  const over = until === Infinity && steps.at(-1)?.phase === 3;
  const stageOf = (e: Event, i: number) => {
    let k = stepOf(e.t);
    while (k > 0 && steps[k - 1].t === steps[k].t) k--;
    return over && i === events.length - 1 && e.verb === VERB.said ? 3 : Math.min(steps[k]?.phase ?? 0, over ? 2 : 3);
  };
  const closed = over && events.length > 0 && stageOf(events.at(-1)!, events.length - 1) !== 3;
  let stage = -1;
  return (
    <div className="activity" id="activity" ref={scroller}>
      <div className="gist-row">
        <p className="gist" id="gist">{gist(every, (spreadOf(D.rows || [], q.id)?.changed || []).map(c => c.route))}</p>
        {short.some(e => e.fold) && (
          <button type="button" className="more working-switch" id="workingBtn" aria-pressed={shown} onClick={() => showWorking(!shown)}>{shown ? 'Hide the working' : 'Show the working'}</button>
        )}
      </div>
      <div className="trace">
        <svg width={x(widest) + 8} height={graph.height} aria-hidden="true">
          {graph.paths.map((p, i) => <path key={i} d={p.d} className={p.main ? 'main' : undefined} />)}
          {graph.dots.map((d, i) => !d.busy && <circle key={i} cx={d.x} cy={d.y} r={3.5} className={d.bad ? 'bad' : undefined} />)}
        </svg>
        {/* In place of a dot, the line being worked on gets nine blocks that shrink and grow in a sweep. */}
        {graph.dots.map((d, i) => d.busy && (
          <Blocks key={i} style={{ left: d.x - 7, top: d.y - 7 }} />
        ))}
        <ol ref={list} style={{ paddingLeft: x(widest) + 18 }}>
          {events.map((e, i) => {
            const step = stepOf(e.t), phase = stageOf(e, i);
            const heading = phase !== stage ? PHASES[stage = phase] : null;
            const first = steps.findIndex(s => s.phase === phase);
            return (
              <li key={i} data-lane={e.lane} style={{ '--indent': `${e.lane ? INDENT : 0}px` } as CSSProperties} className={(e.tone || '') + (step === at && at < steps.length - 1 ? ' here' : '')}>
                {heading && <h3><button type="button" className="stage" onClick={() => onStep(Math.max(0, first))} title={`Go to where ${heading.toLowerCase()} began`}>{heading}</button></h3>}
                <div className="line">
                  <span className="what">
                    {e.fold
                      ? <button type="button" className="jump fold" onClick={() => showWorking(true)} title="Show these steps"><b>{e.actor}</b> {e.verb}</button>
                      : <button type="button" className="jump" onClick={() => onStep(step)} title="Show this moment"><b>{e.actor}</b> {e.verb}</button>}
                    {/* A line's chips are a block of their own, so a second row of them starts under the first chip. */}
                    {((!!e.fold && e.fold > 1) || e.chips.length > 0 || !!e.more) && (
                      <span className={'chips' + (e.chips.some(c => c.label.length > LONG) ? ' under' : '')}>
                        {!!e.fold && e.fold > 1 && <span className="chip chip-tag">{e.fold} steps</span>}
                        {e.chips.slice(0, 5).map((c, k) => {
                          const Icon = ICONS[c.kind];
                          const body = <>{Icon && <Icon size={12} aria-hidden="true" />}{c.label}</>;
                          // A file Claude read: pressing it says what it was and where it is, so what was read is not a guess from a name.
                          if (c.path && !c.route) return (
                            <Popover.Root key={k}>
                              <Popover.Trigger render={<button type="button" className={'chip chip-' + c.kind} title={`What Claude read: ${c.path}`} />}>{body}</Popover.Trigger>
                              <Popover.Portal>
                                <Popover.Positioner side="bottom" align="start" sideOffset={8} collisionPadding={12}>
                                  <Popover.Popup className="panel read-card" aria-label={`${c.label}, read by Claude`}>
                                    <Popover.Title>{c.label}</Popover.Title>
                                    <code className="read-path">{c.path}</code>
                                    <p>{c.kind in HINT ? HINT[c.kind as keyof typeof HINT] : 'A file in your project that Claude opened.'}</p>
                                    {!!c.reads?.length && <ReadText parts={c.reads} kind={c.kind} named={named} />}
                                    <div className="read-foot"><time>Read at {clock(e.t)}</time><Button variant="secondary" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' }} onClick={() => onStep(step)}>Show this moment</Button></div>
                                  </Popover.Popup>
                                </Popover.Positioner>
                              </Popover.Portal>
                            </Popover.Root>
                          );
                          return c.route
                            ? <button key={k} type="button" className={'chip chip-' + c.kind} onClick={() => onScreen(c.route!)} title={`Show ${c.route} on the canvas`}>{body}</button>
                            : <span key={k} className={'chip chip-' + c.kind} title={HINT[c.kind as keyof typeof HINT]}>{body}</span>;
                        })}
                        {e.chips.length > 5 && <span className="chip chip-tag">{e.chips.length - 5} more</span>}
                        {!!e.more && <span className="also">Also used on {e.more} other {e.more === 1 ? 'screen' : 'screens'}</span>}
                      </span>
                    )}
                    {/* What went wrong, in one line that ends with "…" where the room does. Pressed, it opens in full, to read or copy. */}
                    {e.error && (
                      <Collapsible.Root className="went-wrong">
                        <Collapsible.Trigger className="fail-line" aria-label={`What went wrong: ${errorLine(e.error)}`}><AlertTriangle size={12} aria-hidden="true" /><span>{errorLine(e.error, Infinity)}</span></Collapsible.Trigger>
                        <Collapsible.Panel><pre>{e.error}</pre></Collapsible.Panel>
                      </Collapsible.Root>
                    )}
                  </span>
                  {/* The time is said when it changes, not on every line. */}
                  <time>{i && clock(events[i - 1].t) === clock(e.t) ? '' : clock(e.t)}</time>
                </div>
                {(e.sent?.length || 0) > 1 ? <Notes sid={D.sid} sent={e.sent!} /> : (
                  <>
                    {e.note && <Note event={e} />}
                    {/* "Fix this" says little on its own: what it was about goes under it, with the picture. */}
                    {e.sent?.[0]?.where && <p className="sent-where">On {e.sent[0].where}</p>}
                    {!!e.sent?.[0]?.pictures.length && <Pictures sid={D.sid} names={e.sent[0].pictures} words={e.sent[0].text} />}
                  </>
                )}
              </li>
            );
          })}
          {/* A request that ended without a last word still ends: the log says so, as the timeline does. */}
          {closed && (
            <li data-lane={0}>
              <h3><button type="button" className="stage" onClick={() => onStep(steps.length - 1)} title="Go to the end">{steps.at(-1)?.stopped ? 'Stopped' : PHASES[3]}</button></h3>
              <div className="line"><span className="what"><button type="button" className="jump" onClick={() => onStep(steps.length - 1)} title="Show this moment">{steps.at(-1)?.stopped ? <><b>You</b> stopped it</> : <><b>Claude</b> {VERB.finished}</>}</button></span><time /></div>
            </li>
          )}
          {busy && (
            <li data-lane={0} className="working" id="working" role="status">
              <div className="line"><span className="what"><span className="doing"><b>Backstage</b> {VERB.working}</span></span><time /></div>
            </li>
          )}
        </ol>
        {/* Done is where you go next from: the changes one at a time, then what it cost. They are not things that
            happened, so they sit under the list, not in it. */}
        {steps.at(-1)?.phase === 3 && next && <div className="done-next" id="doneNext" style={{ paddingLeft: x(widest) + 18 }}>{next}</div>}
      </div>
    </div>
  );
}
