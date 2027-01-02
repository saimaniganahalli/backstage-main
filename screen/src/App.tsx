import { Agents } from './Agents';
import { Cost } from './Cost';
import { Models } from './Models';
import { notesOf } from './activity';
import { More } from './More';
import { Privacy } from './Privacy';
import { Shield } from './Shield';
import { costOf, showed, today } from './spend';
import { changedBox, pairAt, standOf } from './story';
import { SpreadNote, spreadOf } from './Spread';
import { Proofs } from './Proof';
import { mentioned } from './pages';
import { GitBranch } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../components/graphical';
import { sentIn } from './activity';
import { ChatPictures } from './Pictures';
import { Bar, Ran } from './Bar';
import { tryPost } from './failure';
import { say } from './Update';
import { useGitHub } from './GitHub';
import { Canvas, type Viewing } from './Canvas';
import { Comment } from './Comment';
import { Connect } from './Connect';
import { Design } from './Design';
import { called, type Layer, type Pick } from './pick';
import { Player } from './Player';
import { Record } from './Record';
import { Queue, queueShows, tag, tags } from './Queue';
import { Ship } from './Ship';
import { usePaired } from './usePaired';
import { MOST, type Frame, type Shot } from './Snap';
import { Status } from './Status';
import { Picker } from './RequestSelect';
import { pairKey, post, track, useFeed } from './useFeed';
import { useLiveApp } from './useLiveApp';
import { viewNow } from './device';
import { Keys } from './Keys';
import { Splitter } from './Splitter';
import { stopsOf } from './Walk';
import { TryIt, type Acted, type Tried } from './TryIt';
import { COPY_PAGE_EVENT, SHORTCUTS, isCopyPage, shortcutFor, spoken, written } from './shortcuts';

/** The narrowest the activity panel can be dragged: below this the note box loses the words on its tools. */
const PANEL_MIN = 320;
/** How much shorter than its room the canvas card may be before the layout stops matching the two columns' heights. */

const SINGLE = '(max-width: 760px), (max-width: 1000px) and (max-height: 999px)';
function useMedia(query: string) {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query), say = () => setOn(m.matches);
    m.addEventListener('change', say);
    return () => m.removeEventListener('change', say);
  }, [query]);
  return on;
}

export function App() {
  const feed = useFeed();
  const { D, offline, missing, requests, steps, at } = feed;
  const step = steps[at];

  const [wantLive, setWantLive] = useState(true);
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [snapping, setSnapping] = useState(false);
  const [snapFailed, setSnapFailed] = useState(false);
  const [clip, setClip] = useState<Frame[]>([]);
  const [filming, setFilming] = useState(false);
  // Trying what a request did: which one, the recording once you have stopped, and whether you said no.
  const [trying, setTrying] = useState<{ id: number; req: string; frames?: Frame[]; no?: boolean; showing?: boolean; none?: boolean; acted?: Acted[]; skipped?: string[] } | null>(null);
  const [expanded, setExpanded] = useState(false);
  // The list of keys, opened with "?".
  const [help, setHelp] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  // Focus goes back to whichever of the name menu and the shield opened the Privacy box.
  const privacyBack = useRef<HTMLButtonElement | null>(null);
  const whenFull = useRef(() => {});
  // Words from a token (or all you tried) waiting to go into the comment box.
  const [draft, setDraft] = useState<string | null>(null);
  const [panel, setPanel] = useState<'comment' | 'history' | 'ship' | 'queue' | 'app' | 'design' | 'agents' | 'models' | 'privacy' | null>(null);
  // Opening one of the panels is counted (usage.mjs); closing it is not.
  useEffect(() => { const named = ({ history: 'history', ship: 'ship', queue: 'queue', app: 'connect', design: 'design', agents: 'agents', models: 'models' } as const)[panel as 'history']; if (named) track(named); }, [panel]);
  // Anything that sends you to the comment box brings the activity panel, where it lives, back into view.
  useEffect(() => { if (panel === 'comment') setExpanded(false); }, [panel]);

  const pairing = usePaired(D?.sid);
  // Your branch against GitHub, looked at in the background: it feeds the chip by the project name and Ship.
  const hub = useGitHub(pairing.paired ? D?.sid : undefined, D?.ws, panel === 'ship');

  const asking = useRef<Layer | null>(null);
  const app = useLiveApp(D?.sid, (el, path) => { setPick({ live: { el, path }, l: null, said: el }); setPanel('comment'); }, () => whenFull.current(), t => { setDraft(`About ${t.token} (${t.label.toLowerCase()}${t.value ? ' ' + t.value : ''}, on ${called(asking.current)}): `); setPanel('comment'); });
  asking.current = app.xrayed?.el ?? null;
  // Live is your running app at the newest step. Before the chat has done anything there are no steps, and a
  // connected app is still the thing to show: it is what is at the address.
  const untouched = steps.length === 0;
  // The walk-through of the request on screen: 0 is what you asked, then each change it made on screen, then the
  // end. Null when you are not walking through. It never moves unless you press.
  const stops = useMemo(() => stopsOf(steps), [steps]);
  const [walkAt, setWalkAt] = useState<number | null>(null);
  const walking = walkAt !== null && stops.length > 0;
  // Whether you were following the work when you started, so leaving puts you back where you were.
  const walkedFromNow = useRef(false);
  // Another request is another walk.
  useEffect(() => setWalkAt(null), [feed.chosen]);
  // Another page the request reached, when you asked to see its before and after on the canvas.
  const [elsewhere, setElsewhere] = useState<string | null>(null);
  useEffect(() => setElsewhere(null), [feed.chosen]);
  const live = !!app.url && wantLive && !viewing && !walking && (untouched || (!!step && at === steps.length - 1 && feed.latest));
  const nextRequest = requests[requests.findIndex(q => q.id === feed.chosen) + 1];
  // An edit the agent is holding for your OK. A comment waiting its turn in the queue is "held" too, in a
  // different sense, and is not one of these.
  const held = D?.rows?.find(r => r.state === 'held' && r.type !== 'note');
  const deciding = useRef(false);
  const working = feed.latest && !D?.idle && steps.length > 0 && steps.at(-1)!.phase !== 3;
  // One word for where the agent stands, for the canvas, the queue line and the note box alike.
  const lastAt = requests.at(-1)?.rows.at(-1)?.t ?? requests.at(-1)?.t;
  const stand = feed.latest ? standOf(D, lastAt) : 'finished';

  // Where your app runs, as you would type it in a browser.
  let address: string | null = null;
  try { address = D?.setup?.server ? new URL(D.setup.server.url).host : null; } catch { /* not an address */ }
  // Pages of your app the agent has named in this chat, offered under the address.
  const named = address ? mentioned((D?.rows || []).filter(r => r.type === 'said').map(r => r.text), [address]) : [];
  // The note box going away takes the cursor out of it, so the keys work again straight after.
  const closeComment = () => { setPanel(null); setPick(null); const on = document.activeElement as HTMLElement | null; if (on?.id === 'text') on.blur(); };
  // The box gets out of the way while you drag, and comes back with the picture.
  const startSnap = () => {
    setWalkAt(null);
    closeComment();
    app.startPicking(false);
    setSnapFailed(false);
    // Hold a past step still, so new work does not swap the picture mid-drag.
    if (!live) feed.goTo(at);
    setSnapping(true);
  };
  const endSnap = (taken?: Shot | null) => {
    setSnapping(false);
    // Each drag adds a picture, up to as many as one comment can carry.
    if (taken) setShots(list => [...list, taken].slice(0, MOST));
    setSnapFailed(taken === null);
    setPanel('comment');
  };
  // Recording: the box gets out of the way while you use your app, and comes back with the pictures.
  const startRecording = () => { setWalkAt(null); closeComment(); app.startPicking(false); setSnapFailed(false); setClip([]); app.startRecording(); };
  const endRecording = async () => {
    const moments = await app.stopRecording();
    // A try ends in a question under Done. Any other recording goes to the comment box.
    const forTry = !!trying && !trying.frames;
    const failed = () => { setTrying(null); setSnapFailed(true); setPanel('comment'); };
    if (!forTry) setPanel('comment');
    if (!moments.length || !D?.sid) return failed();
    setFilming(true);
    try {
      const j = await (await post('/record', { sid: D.sid, moments, size: viewNow() }, { 'x-backstage-key': pairKey() })).json();
      if (!j.frames) failed(); else if (forTry) setTrying(t => t && { ...t, frames: j.frames }); else setClip(j.frames);
    } catch { failed(); }
    setFilming(false);
  };
  whenFull.current = endRecording;
  // Yes is noted and reaches the agent with your next message. No opens the note box with the recording in it.
  const saidYes = async () => {
    const moments = (trying!.frames || []).map(({ kind, name, at }) => ({ kind, name, at }));
    await post('/tried', { sid: D!.sid, id: trying!.id, moments }, { 'x-backstage-key': pairKey() }).catch(() => {});
    setTrying(null); feed.refresh();
  };
  // Backstage tries the change itself, on its own copy of the page, while you watch the card.
  const startShow = async () => {
    const id = shown!.id as number, req = tags(shown!);
    setTrying({ id, req, showing: true });
    const route = [...steps].reverse().find(s => s.visible && s.shotAt)?.shotAt || '/';
    const r = await tryPost('/act', { sid: D!.sid, route, box: changedBox(steps) }, { 'x-backstage-key': pairKey() });
    if (!r.ok) { setTrying(null); say(r.say); return; }
    const { frames, skipped } = r.json as { frames: Acted[]; skipped: string[] };
    setTrying(t => (t?.id !== id ? t : frames.length ? { id, req, frames: frames as unknown as Frame[], acted: frames, skipped } : { id, req, none: true }));
  };
  const saidNo = () => { setClip(trying!.frames || []); setTrying({ ...trying!, no: true }); setPanel('comment'); };
  // Going anywhere else by hand (a line in the log, a dot, now) leaves the walk-through.
  const toStep = (i: number) => { setWalkAt(null); setViewing(null); feed.goTo(i); };
  const toNow = () => { setWalkAt(null); setViewing(null); feed.jumpToNow(); };
  // A move made with the arrow keys lands at once; a press on Next lets the cursor travel there.
  const [walkQuick, setWalkQuick] = useState(false);
  const walkTo = (n: number, byKey = false) => {
    const k = Math.max(0, Math.min(stops.length + 1, n));
    setWalkAt(k); setViewing(null); setWalkQuick(byKey);
    feed.goTo(k === 0 ? 0 : k > stops.length ? steps.length - 1 : stops[k - 1]);
  };
  // Skip, Done, the cross, Escape and Play all end it the same way. A finished request is left on its whole before
  // and after, which is what the walk-through was guiding you through; one still being worked on has no such pair
  // yet, so you are put back where you were.
  const [bothAsked, setBothAsked] = useState(0);
  const leaveWalk = () => {
    const whole = pairAt(requests.find(x => x.id === feed.chosen), D?.rows || [], steps, steps.length - 1)?.whole;
    if (!whole) return walkedFromNow.current ? toNow() : setWalkAt(null);
    setWalkAt(null); setWantLive(false); setBothAsked(n => n + 1);
    if (feed.latest && walkedFromNow.current) feed.jumpToNow(); else feed.goTo(steps.length - 1);
  };
  // Play: the walk starts from what you asked, with the tools that draw on your running app put away.
  // The walk-through can be opened at any of its steps, as often as you like: Play and "Before and after" open it at
  // what you asked, a piece of the strip opens it there.
  const startWalk = (k: number) => {
    if (!stops.length) return;
    if (!walking) {
      walkedFromNow.current = feed.follow;
      setPick(null); setPanel(null); app.startPicking(false);
      if (app.measuring) app.measure(false);
      if (app.xray) app.xrayMode(false);
    }
    walkTo(k);
  };
  const playWalk = () => (walking ? leaveWalk() : startWalk(0));
  // The strip shows a finished request as its steps. Every moment of the work, on a track, is one press away, and
  // the choice is kept.
  const [moments, setMoments] = useState(() => localStorage.getItem('backstage-moments') === '1');
  const flipMoments = () => setMoments(on => { localStorage.setItem('backstage-moments', on ? '0' : '1'); return !on; });
  const showMode = (toLive: boolean) => {
    setWantLive(toLive);
    setElsewhere(null);
    // Choosing another view by hand leaves the walk-through.
    if (toLive) toNow();
    else { setWalkAt(null); app.startPicking(false); }
  };
  const view = (v: Viewing | null) => {
    setWalkAt(null);
    setViewing(v);
    setPanel(null);
    if (v) feed.goTo(at); else feed.jumpToNow();
  };
  const decide = async (decision: 'approve' | 'reject') => {
    if (!held || deciding.current) return;
    deciding.current = true;
    const r = await tryPost('/hold/' + encodeURIComponent(held.toolUseId!), { decision }, { 'x-backstage-key': pairKey() });
    deciding.current = false;
    // Say what happened. The edit may already have been dealt with: nobody answered in time, or the agent stopped waiting.
    const got = r.ok ? r.json : null;
    if (!r.ok) say(r.say);
    else if (got.state === 'approved') say('Kept. The agent carries on.');
    else if (got.state === 'rejected') say(got.revert === 'restored' ? 'Undone. The file is back as it was.' : got.revert === 'deleted' ? 'Undone. The new file is gone.' : 'Backstage could not undo that cleanly. Check the file.');
    else if (got.state === 'conflict') say('Not undone. The file had changed since.');
    else if (got.state === 'timeout') say('Too late. Nobody answered in time, so Backstage had already undone it.');
    else say('The agent had already stopped waiting, so the edit stayed in the file.');
    feed.refresh();
  };

  // Keys work anywhere on the screen, except while you are typing or inside a control that uses them.
  const more = useRef<HTMLButtonElement>(null);
  // The canvas keeps the shape of a screen, so its card is often shorter than the room it has. The activity panel
  // takes the card's height, so the two columns start and end on the same lines.
  const stage = useRef<HTMLDivElement>(null);
  // Too narrow or too short for both: one at a time, the screen or what was done to it.
  const single = useMedia(SINGLE);
  const [onCanvas, setOnCanvas] = useState(true);
  // Anything that points at the screen brings the screen up.
  const see = () => setOnCanvas(true);
  // How wide you made the activity panel with the bar between the two columns. Null is the default width.
  const [panelW, setPanelW] = useState<number | null>(() => { try { const n = Number(localStorage.getItem('backstage.panel')); return n >= PANEL_MIN ? n : null; } catch { return null; } });
  // The panel's and the stage's widths as drawn, for the splitter.
  const [drawn, setDrawn] = useState({ record: 360, stage: 1200 });
  useEffect(() => {
    const around = stage.current, record = around?.querySelector('.record');
    if (!around || !record) return;
    const watch = new ResizeObserver(() => setDrawn({ record: Math.round(record.getBoundingClientRect().width) || 360, stage: around.clientWidth || 1200 }));
    watch.observe(around); watch.observe(record);
    return () => watch.disconnect();
  }, []);
  const widen = (n: number) => { setPanelW(n); try { localStorage.setItem('backstage.panel', String(n)); } catch { /* a private window keeps nothing */ } };
  const openModels = () => { setPick(null); setPanel('models'); };
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = e => {
    if (e.key === 'Escape') {
      if (snapping) return endSnap();
      if (app.recording !== null) return void endRecording();
      if (app.picking) return app.startPicking(false);
      if (panel === 'comment') return closeComment();
      if (walking && !panel) return leaveWalk();
      if (app.measuring && !panel) return app.measure(false);
      if (app.xray && !panel) return app.xrayMode(false);
      return setPanel(null);
    }
    const on = e.target as HTMLElement;
    // Cmd or Ctrl, Shift, C: a picture of the page onto the clipboard. The browser would open its inspector, so it is taken first.
    if (!e.defaultPrevented && !e.repeat && isCopyPage(e) && !on.closest('.doc-dialog, [role=alertdialog]')) { e.preventDefault(); dispatchEvent(new Event(COPY_PAGE_EVENT)); track('shortcut'); return; }
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || /^(TEXTAREA|SELECT|INPUT)$/.test(on.tagName) || on.closest('[role=listbox], [role=alertdialog], .doc-dialog')) return;
    if (held && !e.shiftKey && /^[ar]$/i.test(e.key)) { e.preventDefault(); decide(e.key.toLowerCase() === 'a' ? 'approve' : 'reject'); return; }
    // A guide line where the pointer is, when the keys are pressed outside your app.
    if (app.measuring && /^[hv]$/i.test(e.key)) { e.preventDefault(); return app.measureSay({ key: e.key.toLowerCase() as 'h' | 'v' }); }
    if (e.key === '?') { e.preventDefault(); setHelp(true); return; }
    // The table of keys (shortcuts.ts): the button with that id, pressed. A letter on its own waits while a panel
    // is open, since the tools are behind it; Shift and a letter opens or closes a panel from anywhere.
    const hit = e.repeat ? null : shortcutFor(e);
    if (hit && (hit.shift || !panel || panel === 'comment')) {
      // Models and Usage sit in the Backstage menu, closed most of the time, so their keys do the same as their rows.
      if (hit.id === 'expand') { e.preventDefault(); setExpanded(!expanded); track('shortcut'); return; }
      if (hit.id === 'modelsBtn') { e.preventDefault(); setPick(null); setPanel(panel === 'models' ? null : 'models'); track('shortcut'); return; }
      if (hit.id === 'usageBtn') { e.preventDefault(); window.open('/usage', '_blank', 'noopener'); track('usage'); track('shortcut'); return; }
      const press = () => {
        const button = document.getElementById(hit.id) as HTMLButtonElement | null;
        if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true' || !button.getClientRects().length) return false;
        button.click(); track('shortcut'); return true;
      };
      // Spotlight, Snap and Record sit in the note box: with it closed, the key opens it and then presses.
      const inNoteBox = hit.id === 'point' || hit.id === 'snap' || hit.id === 'recordBtn';
      if (inNoteBox && panel !== 'comment') {
        e.preventDefault(); setPanel('comment');
        // The box takes a moment to appear; the button is pressed as soon as it can be.
        let tries = 0;
        const again = () => { if (!press() && ++tries < 12) setTimeout(again, 80); };
        setTimeout(again, 80);
        return;
      }
      if (press()) { e.preventDefault(); return; }
    }
    // Walking through, the arrows go from one change to the next; otherwise from one step to the next. On the card's
    // Before and After they belong to that pair, as they do in any group of toggles.
    if (walking && on.closest('.walk-sides')) return;
    if (e.key === 'ArrowRight') { if (walking) walkTo(walkAt + 1, true); else toStep(at + 1); }
    if (e.key === 'ArrowLeft') { if (walking) walkTo(walkAt - 1, true); else toStep(at - 1); }
    if (e.key === ' ' && !/^(BUTTON|SUMMARY)$/.test(on.tagName)) { e.preventDefault(); track('timeline'); playWalk(); }
  };
  // Each button with a key says so: to a screen reader (aria-keyshortcuts) and in its hover text.
  // Hover text reads "Measure (M)", so the key is learned where the button is. Buttons change their own
  // hover text and appear later, so this watches the page; one that already ends with its key is left alone.
  useEffect(() => {
    const tag = () => {
      for (const s of SHORTCUTS) {
        const button = document.getElementById(s.id);
        if (!button || button.hasAttribute('data-hinted')) continue;
        button.setAttribute('aria-keyshortcuts', spoken(s));
        const end = ` (${written(s)})`, said = button.getAttribute('title') || '';
        if (!said.endsWith(end)) button.setAttribute('title', (said || s.name) + end);
      }
    };
    tag();
    const watch = new MutationObserver(tag);
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const heard = (e: KeyboardEvent) => keys.current(e);
    addEventListener('keydown', heard);
    return () => removeEventListener('keydown', heard);
  }, []);

  // The card's footer, which the box may add a short line to ("This waits its turn").
  const [hintSlot, setHintSlot] = useState<HTMLElement | null>(null);
  // What is waiting and where you say the next thing: together at the foot of the activity panel.
  const foot = (
    <>
      <Queue D={D} requests={requests} open={panel === 'queue'} paired={!!pairing.paired} onChanged={feed.refresh}
        onToggle={open => { setPick(null); setPanel(open ? 'queue' : null); }} onKeep={words => { setDraft(words); setPanel('comment'); }}
        hintRef={setHintSlot} onChoose={id => { setPick(null); setShots([]); setViewing(null); feed.choose(id); }}>
      <Comment D={D} hintSlot={hintSlot} said={queueShows(D, requests)} open={panel === 'comment'} paired={!!pairing.paired} onPair={pairing.pair} pick={pick} live={live} appPath={app.path}
        onPickChange={setPick}
        onPoint={() => { see(); track('spotlight'); setWalkAt(null); closeComment(); app.startPicking(true); }}
        shots={shots} onShots={next => { setSnapFailed(false); setShots(next.slice(0, MOST)); }} onSnap={(...a) => { see(); return startSnap(...a); }} snapFailed={snapFailed}
        clip={clip} onClip={setClip} onRecord={(...a) => { see(); return startRecording(...a); }} filming={filming}
        measured={app.measured} onUnmeasure={() => app.measureSay({ clear: true })}
        draft={draft} onDraftUsed={() => setDraft(null)}
        tried={trying?.no ? trying : null}
        onSent={() => { setViewing(null); setTrying(null); app.measure(false); feed.takeNext(); }} />
      </Queue>
    </>
  );
  const shown = requests.find(x => x.id === feed.chosen);
  const spread = spreadOf(D?.rows || [], feed.chosen);
  const other = spread?.changed?.find(c => c.route === elsewhere) || null;
  const openElsewhere = (route: string | null) => {
    setElsewhere(route);
    if (route) { track('spread'); setViewing(null); setWalkAt(null); setWantLive(false); setBothAsked(n => n + 1); }
  };
  // What the request on screen cost: the figure under the canvas, and "Track usage" under Done in the log.
  const cost = !offline && shown ? {
    cost: costOf(D?.spend || [], shown.t - 2000, nextRequest?.t ?? Infinity), priced: D?.priced,
    state: feed.latest && working ? 'working' as const : showed(shown) ? 'changed' as const : 'nothing' as const,
    tally: today(D?.spend || [], requests, !!working, D?.now || Date.now()),
  } : null;
  // Offered for the request just finished, when it changed a file and your app is there to try.
  const startTry = () => { setTrying({ id: shown!.id as number, req: tags(shown!) }); toNow(); setWantLive(true); startRecording(); };
  // An answer is about what was there then: change something after it, and you are asked again.
  const said = D?.rows?.find(r => r.id === shown?.id)?.tried;
  const answered = said && !shown!.rows.some(r => (r.type === 'edit' || r.type === 'change') && r.t > said.at) ? said : undefined;
  const canTry = !!shown && feed.latest && steps.at(-1)?.phase === 3 && !!app.url && !!pairing.paired && shown.rows.some(r => r.type === 'edit' || r.type === 'change');
  const triedNow: Tried = answered ? (answered.ok ? 'yes' : 'no') : trying?.id !== shown?.id ? 'ask' : trying?.showing ? 'showing' : trying?.none ? 'none' : trying?.frames ? 'answer' : app.recording !== null || filming ? 'recording' : 'ask';
  const tryCard = (answered || canTry) && <TryIt state={triedNow} acted={trying?.id === shown?.id ? trying?.acted : undefined} skipped={trying?.skipped} box={changedBox(steps)} onShow={startShow} onTry={startTry} onYes={saidYes} onNo={saidNo} />;
  // Under Done in the log: the changes one at a time, then what it cost.
  const doneNext = (stops.length > 0 || !!cost?.cost.replies) && (
    <div className="next-row">
      {stops.length > 0 && <Button variant="secondary" id="logWalk" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' }} onClick={() => { track('timeline'); if (!walking) playWalk(); }}>View a walk-through of the changes</Button>}
      {cost && <Cost {...cost} id="logCost" label="Track usage" />}
    </div>
  );
  // Which request you are looking at. It heads the activity panel, which is about that request; with the
  // panel hidden it goes back to the top bar, so it is never out of reach.
  const request = requests.length > 0 && feed.chosen !== null && (
    <div className="request">
      <Picker
        id="req"
        label="Which request"
        value={String(feed.chosen)}
        options={requests.slice().reverse().map(q => {
          const notes = notesOf(D?.rows, q);
          // A combined request says how many it holds, then starts with the first.
          // Several numbers in one row are the first and how many more, so every row's words start on the same line.
          const lead = q.ns && q.ns.length > 1 ? `${tag(q.ns[0])} +${q.ns.length - 1}` : q.n ? tags(q) : undefined;
          return { value: String(q.id), lead, label: (lead ? lead + ' · ' : '') + (notes.length > 1 && !(q.ns && q.ns.length > 1) ? `${notes.length} notes: ${notes[0].text}` : q.text) };
        })}
        onChange={value => { setPick(null); setShots([]); setViewing(null); feed.choose(Number(value)); }}
      />
    </div>
  );
  const sentPictures = (D?.rows || []).flatMap(sentIn).flatMap(n => n.pictures.map(name => ({ name, words: n.text })));
  return (
    <ChatPictures.Provider value={sentPictures}>
    <div className="screen">
      <header className="top">
        {/* The name is the menu for what is about Backstage itself; the right side is for the work. */}
        <More name={D?.preview ? 'Backstage rehearsal' : 'Backstage'} anchor={more} onModels={openModels} onUsage={() => track('usage')} onKeys={() => setHelp(true)} onPrivacy={() => { setPick(null); setPanel(null); privacyBack.current = more.current; setPrivacy(true); }} />
        {/* Where you are, read left to right as a path: Backstage / the project, then its branch. */}
        <span className="proj" id="proj">
          {D?.ws && <span className="sep" aria-hidden="true">/</span>}
          <span className="name">{(D?.ws || '').split('/').pop()}</span>
          {/* The workspace is this folder on this branch: say which, so two of them are never mistaken. */}
          {D?.branch && <span className="branch" id="branch" title={`Branch ${D.branch}. Each branch has its own history.`}><GitBranch size={14} aria-hidden="true" />{D.branch.split('/').pop()}</span>}
          {D?.sid && <Connect D={D} connected={!!app.url && app.up} address={address} open={panel === 'app'} paired={!!pairing.paired}
            onToggle={open => { setPick(null); setPanel(open ? 'app' : null); }} onChanged={() => { app.find(); feed.refresh(); }} />}
          {/* Where the project's design system is kept, for Claude to read before it changes the screen. */}
          {D?.sid && <Design D={D} open={panel === 'design'} paired={!!pairing.paired}
            onToggle={open => { setPick(null); setPanel(open ? 'design' : null); }} onChanged={() => feed.refresh()} found={app.designFound} all={app.designAll} />}
        </span>
        {expanded && !single && request}
        <Bar away={single && !onCanvas} D={D} held={!!held} until={held?.deadline} offline={offline} missing={missing} viewing={viewing} recording={app.recording} onStop={endRecording} unpaired={pairing.paired === false} asked={pairing.asked} onPair={pairing.pair} onDecide={decide} onBack={toNow} />
        <span className="right">
          {/* Opened by hovering too, so it leaves your pinned spot and your draft as they are. */}
          <Shield sid={D?.sid} open={panel === 'privacy'} onToggle={open => setPanel(now => open ? 'privacy' : now === 'privacy' ? null : now)}
            onMore={from => { setPanel(null); privacyBack.current = from; setPrivacy(true); }} />
          {/* Quietest to loudest: who is working, then Ship. */}
          <Models open={panel === 'models'} anchor={more} onToggle={open => { setPick(null); setPanel(open ? 'models' : null); }} />
          {/* What every agent is doing. The comment box has its own place, at the foot of the activity panel. */}
          <Agents ws={D?.ws} sid={D?.sid} busy={D?.idle === false} open={panel === 'agents'} onToggle={open => { setPick(null); setPanel(open ? 'agents' : null); }} />
          {/* Last and filled: the one thing to do with the work, where publishing usually sits. */}
          <Ship D={D} hub={hub} open={panel === 'ship'} quiet={panel !== null} onToggle={open => { setPick(null); setPanel(open ? 'ship' : null); }} />
        </span>
      </header>
      <div className={single ? `stage single ${onCanvas ? 'on-canvas' : 'on-log'}` : expanded ? 'stage expanded' : 'stage'} ref={stage} style={panelW ? { ['--record-w' as string]: panelW + 'px' } : undefined}>
        <Canvas app={app} steps={steps} at={at} sid={D?.sid} onConnect={() => { setPick(null); setPanel('app'); }} paired={!!pairing.paired} problem={D?.problem} until={nextRequest?.t} seen={D?.seen || []}
          live={live} canShowApp={feed.latest || untouched} viewing={viewing} pick={pick}
          address={address} named={named}
          older={shown && !feed.latest && !viewing ? { tag: tags(shown), onNow: () => { see(); toNow(); } } : undefined}
          onMode={showMode} onStep={toStep} onNewPicture={() => setPick(null)} snapping={snapping} onSnap={endSnap} shots={shots} onDraft={words => { setDraft(words); setPanel('comment'); }}
          compare={viewing ? null : other ? { before: other.before, after: other.after, box: other.box, whole: true } : pairAt(requests.find(x => x.id === feed.chosen), D?.rows || [], steps, at)}
          walk={walking ? { at: walkAt, stops, name: shown?.n ? tags(shown) : '', quick: walkQuick, onTo: n => walkTo(n), onLeave: leaveWalk, onTry: canTry && !answered ? startTry : undefined } : null}
          onGuide={() => { if (!walking) playWalk(); }} both={bothAsked}
          guide={stops.length > 0 && steps.at(-1)?.phase === 3 && (!moments || at === steps.length - 1)}
          onAsk={taken => { if (taken) setShots(list => [...list, taken].slice(0, MOST)); setPanel('comment'); }}
          onPick={next => { feed.goTo(at); setPick(next); setPanel('comment'); }}>
          <Status step={step} offline={offline} working={working && at === steps.length - 1} stand={stand} quietFor={D && lastAt ? D.now - lastAt : 0} />
          {!(single && !onCanvas) && <Ran D={D} />}
          {cost && <Cost {...cost} />}
        </Canvas>
        <Splitter width={panelW ?? drawn.record} min={PANEL_MIN} max={Math.max(PANEL_MIN, Math.min(720, Math.round(drawn.stage * 0.6)))}
          hidden={expanded && !single} measure={() => Math.round(document.querySelector('.record')?.getBoundingClientRect().width || 360)} onWidth={widen} onToggle={() => setExpanded(!expanded)} />
        <Record screen={single ? { on: onCanvas, set: setOnCanvas } : undefined} head={(single || !expanded) && request} note={spread && <SpreadNote spread={spread} open={elsewhere} onOpen={openElsewhere} />} foot={foot} next={walking ? undefined : <>{tryCard}{shown && D && <Proofs rows={D.rows || []} q={shown} sid={D.sid} />}{doneNext}</>} D={D} q={requests.find(x => x.id === feed.chosen)} steps={steps} at={at} follow={feed.follow} onStep={n => { see(); toStep(n); }}
          working={working}
          onBoth={() => { see(); setViewing(null); setWalkAt(null); setWantLive(false); setBothAsked(n => n + 1); feed.goTo(steps.length - 1); }} onPage={route => { see(); openElsewhere(route); }}
          onScreen={route => { see(); setViewing(null); setWantLive(true); feed.jumpToNow(); app.open(route); }} />
      </div>
      <Player steps={steps} at={at} walk={walking ? walkAt : null} follow={feed.follow} latest={feed.latest} idle={D?.idle}
        moments={moments} onMoments={() => { track('timeline'); flipMoments(); }}
        onPlay={() => { see(); track('timeline'); playWalk(); }} onStep={n => { see(); track('timeline'); toStep(n); }} onWalk={n => { see(); if (!walking) track('timeline'); startWalk(n); }} onNow={() => { see(); toNow(); }} />
      <Keys open={help} onOpenChange={setHelp} />
      <Privacy open={privacy} onOpenChange={setPrivacy} sid={D?.sid} paired={!!pairing.paired} onPair={pairing.pair} asked={pairing.asked} back={privacyBack}
        onErased={feed.forget} onUnpaired={pairing.check} />
    </div>
    </ChatPictures.Provider>
  );
}
