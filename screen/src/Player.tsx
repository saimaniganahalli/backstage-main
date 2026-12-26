// The strip under the canvas. A finished request is its steps (what you asked, each change, the before and after),
// each one a way into the walk-through. Work still going on, or the "Full timeline", is a track to drag along.
import { ChevronLeft, ChevronRight, Play, SkipForward, X } from 'lucide-react';
import { Button, Slider, Toggle, Tooltip } from '../components/graphical';
import { pageName } from '../../plugin/lib/page.mjs';
import { lasted, type Step } from './story';

// What the agent is doing right now, by stage. The third covers building: editing, and checking what it edited.
const NOW = ['Reading now', 'Planning now', 'Editing now'];

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const screenName = pageName;
const listed = (words: string[]) => (words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words.at(-1) : words[0] || '');
// What a change was, in the words used for it everywhere else: 'TYPOGRAPHY' and 'VISIT FIGURE COMPONENT' read
// as 'Typography and visit figure'.
export function changed(step: Step) {
  const kinds = (step.tags || []).filter(t => t !== 'DESIGN SYSTEM').map(t => t.replace(/ COMPONENT$/, '').toLowerCase());
  const what = listed(kinds).replace(/^\w/, c => c.toUpperCase()) || 'A change';
  const where = step.shotAt || step.screens?.[0] || step.routes?.[0];
  // Named by the words on what was changed, so two changes to the same screen can be told apart.
  return (where ? `${what} on ${screenName(where)}` : what) + (step.touched ? `: “${step.touched}”` : '');
}
const round = { width: 28, height: 28, minHeight: 0, padding: 0, borderRadius: 'var(--radius-full)', flex: 'none' } as const;

// The most marks for work that did not change the screen. More than this say nothing a few do not.
const MOST_MARKS = 120;
// The most changes that each get their number under their piece of the strip. Past this the numbers would crowd.
const MOST_NAMED = 12;

export function Player({ steps, at, walk, follow, latest, idle, moments, onMoments, onPlay, onStep, onWalk, onNow }: {
  steps: Step[]; at: number; follow: boolean; latest: boolean; idle?: boolean;
  /** Where the walk-through is, when one is going: 0 is what you asked, then each change, then the end. */
  walk: number | null;
  /** Every moment of the work, on a track to drag along, was asked for in place of the request's steps. */
  moments: boolean; onMoments: () => void;
  /** Start the walk-through, or leave it. onWalk opens it at one of its steps, whether or not it is going. */
  onPlay: () => void; onStep: (i: number) => void; onWalk: (n: number) => void; onNow: () => void;
}) {
  const last = Math.max(1, steps.length - 1);
  const over = idle || steps.at(-1)?.phase === 3;
  const here = steps[at];
  // The strip is about one thing: what changed on screen, and when. Every visible change is a stop on the
  // track, nothing else is, and the line under it says which one you are on.
  const stops = steps.flatMap((s, i) => (s.visible ? [i] : []));
  const done = stops.filter(i => i <= at).length, onStop = !!here?.visible;
  const before = stops.filter(i => i < at).at(-1), after = stops.find(i => i > at);
  // You are watching the newest moment of work that is still going on: the strip says so, and its end pulses.
  const working = latest && follow && !over && !!here;

  // What the agent did that did not show on the screen (reading, planning, editing a file), as faint marks, so the
  // strip is never an empty bar. The ones that edited a file stand a little taller.
  const quiet = steps.flatMap((s, i) => (s.visible ? [] : [i]));
  const every = Math.max(1, Math.ceil(quiet.length / MOST_MARKS));

  const walking = walk !== null && stops.length > 0;
  // A finished request is shown as its steps: what you asked, each change, then the before and after. Press one and
  // the walk-through opens there, as often as you like. The track of every moment is for work still going on, for a
  // request that changed nothing on screen, and for when you ask for it.
  const n = stops.length;
  const stepped = walking || (over && n > 0 && !moments);
  const stations = [
    { name: steps[0]?.mine ? 'You commented' : 'You asked', label: 'What you asked' },
    ...stops.map((i, k) => ({ name: String(k + 1), label: `Change ${k + 1} of ${n}: ${changed(steps[i])}` })),
    { name: 'Before and after', label: 'The whole request, before and after' },
  ];
  return (
    <footer className={working ? 'player working' : 'player'}>
      {/* One piece for each step. Walking through, the ones you have seen are filled and the one you are on is lit. */}
      {stepped && (
        <div className={n > MOST_NAMED ? 'walk-bar many' : 'walk-bar'} id="walkBar" role="group" aria-label={`This request in steps: what you asked, ${n === 1 ? 'the change' : `the ${n} changes`}, then before and after`}>
          {stations.map((s, k) => (
            <button key={k} type="button" className={'seg' + (k === 0 || k > n ? ' end' : '') + (walking && k < walk ? ' seen' : walking && k === walk ? ' here' : '')}
              aria-current={walking && k === walk ? 'step' : undefined} aria-label={s.label} title={s.label} onClick={() => onWalk(k)}>
              <span className="name" aria-hidden="true">{s.name}</span><span className="rail" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      {!stepped && <Slider.Root id="track" min={0} max={last} step={1} value={at} disabled={!here} onValueChange={value => onStep(value as number)} onPointerDown={() => onStep(at)}>
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator style={{ background: 'var(--neutral-4)' }} />
            {quiet.filter((_, k) => k % every === 0).map(i => <span key={'m' + i} className={steps[i].edit ? 'track-mark edit' : 'track-mark'} style={{ ['--at' as string]: i / last }} aria-hidden="true" />)}
            {/* Each change to the screen is a button on the track: press it to go there, hover to see what it was. */}
            {steps.map((s, i) => {
              if (!s.visible) return null;
              const what = s.broke ? `An error showed on the page here · ${clock(s.t)}` : `Change ${stops.indexOf(i) + 1} of ${stops.length}: ${changed(s)} · ${clock(s.t)}`;
              return (
                <Tooltip.Root key={i}>
                  <Tooltip.Trigger delay={150} render={<button type="button" />} className={'dot' + (s.broke ? ' broke' : '') + (i === at ? ' here' : '')} style={{ ['--at' as string]: i / last }}
                    aria-label={`Go to moment: ${what}`} onPointerDown={e => e.stopPropagation()} onClick={() => onStep(i)} />
                  <Tooltip.Portal>
                    <Tooltip.Positioner side="top" sideOffset={10}>
                      <Tooltip.Popup className="moment-tip"><b>Go to moment</b><span>{what}</span></Tooltip.Popup>
                    </Tooltip.Positioner>
                  </Tooltip.Portal>
                </Tooltip.Root>
              );
            })}
            <Slider.Thumb style={{ background: 'var(--neutral-10)' }} aria-label="Step through the build" getAriaValueText={() => here?.doing || ''} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>}
      {/* One row of controls under the track, the way a video player has it: the buttons that move you
          together on the left, where you are beside them, and the way back to now at the end the track ends. */}
      <div className="controls" id="moment">
        <span className="transport">
          {/* Walking through, the arrows move along the walk: back as far as what you asked, on as far as the end. */}
          <Button variant="ghost" id="prevChange" style={round} aria-label={walking ? 'Back' : 'Previous change'} title={walking ? 'Back' : 'Previous change'} disabled={walking ? walk === 0 : before === undefined} onClick={() => (walking ? onWalk(walk - 1) : stepped ? onWalk(stops.indexOf(before!) + 1) : onStep(before!))}><ChevronLeft size={16} aria-hidden="true" /></Button>
          <Button id="play" variant="secondary" aria-label={walking ? 'Skip the walk-through' : 'Walk through the changes'} title={walking ? 'Skip the walk-through' : stops.length ? 'Walk through the changes, one at a time' : 'Nothing on screen has changed, so there is nothing to walk through'} aria-pressed={walking} onClick={onPlay} disabled={!stops.length} style={{ ...round, width: 36, height: 36 }}>
            {walking ? <X size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </Button>
          <Button variant="ghost" id="nextChange" style={round} aria-label={walking ? 'Next' : 'Next change'} title={walking ? 'Next' : 'Next change'} disabled={walking ? walk > stops.length : after === undefined} onClick={() => (walking ? onWalk(walk + 1) : stepped ? onWalk(stops.indexOf(after!) + 1) : onStep(after!))}><ChevronRight size={16} aria-hidden="true" /></Button>
        </span>
        <p id="says" role="status">
          {/* While the work is going on, the line leads with what the agent is doing right now. */}
          {working && <><span className="pulse on" aria-hidden="true" /><b id="nowDoing">{here.mine ? 'Reading your note now' : NOW[here.phase] || NOW[2]}</b></>}
          {!here && <span className="so-far">Nothing to look back on yet. It fills in as the agent works.</span>}
          {here && (onStop
            ? working ? <> · Change {done} · {changed(here)}</> : <><b>Change {done} of {stops.length}</b> · <time>{clock(here.t)}</time> · {changed(here)}</>
            // The foot under the canvas already says how a finished step went, so the line does not say it again.
            : <>{!working && <><time>{clock(here.t)}</time> · </>}{working && ' · '}{!(working && here.mine) && here.phase !== 3 && <>{here.doing}{here.took ? ` in ${lasted(here.took)}` : ''} · </>}<span className="so-far">{!stops.length ? 'nothing on screen has changed yet' : working ? `${stops.length} change${stops.length === 1 ? '' : 's'} so far` : !done ? 'before the first change' : done === stops.length ? `after ${stops.length === 1 ? 'the change' : `all ${stops.length} changes`}` : `after change ${done} of ${stops.length}`}</span></>)}
        </p>
        {/* Looking back, this is the way to where the work is now. Up to date, there is nothing to press; walking
            through, the way out is Play, which puts you back where you started. */}
        {/* The steps are the default; the track of every moment is one press away, and stays until pressed again. */}
        {over && n > 0 && !walking && (
          <Toggle id="everyMoment" pressed={moments} onPressedChange={onMoments} title={moments ? 'Show this request as its steps' : 'Show the whole timeline of the work, one tick for everything the agent did, to drag along'}>Full timeline</Toggle>
        )}
        {/* Up to date, it says so and there is nothing to press. On an older request the ribbon above the canvas has the button. */}
        {latest && follow && steps.length > 0 && !walking && <span className="following" id="following"><span className="pill-dot done" aria-hidden="true" />Latest</span>}
        {latest && !follow && !walking && (
          <Button id="live" variant="ghost" onClick={onNow} style={{ height: 28, minHeight: 0, padding: '0 var(--space-xs)', flex: 'none' }}>
            Jump to now<SkipForward size={14} aria-hidden="true" />
          </Button>
        )}
      </div>
    </footer>
  );
}
