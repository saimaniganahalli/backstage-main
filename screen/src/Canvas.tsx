import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Camera, ExternalLink, Eye, EyeOff, Monitor, Palette, Ruler, ScanSearch, SquareDashed, Smartphone, Tablet } from 'lucide-react';
import { Button, Toggle, ToggleGroup } from '../components/graphical';
import { fitted, setDevice, setView as setAppView, useDevice, type Device } from './device';
import { Address } from './Address';
import { Help } from './Help';
import { any, around, counted } from './measure';
import { boxOf, called, hit, layersOf, type Layer, type Pick } from './pick';
import { cropPicture, SnapLayer, SnapMarks, type Box, type Shot } from './Snap';
import { pairKey, post, track } from './useFeed';
import { lightOf, pathOf, type Frame, type Step } from './story';
import type { useLiveApp } from './useLiveApp';
import { Tokens } from './Tokens';
import { Trace, WalkCard, type Side, type Walking } from './Walk';
import { say } from './Update';
import { COPY_PAGE_EVENT } from './shortcuts';
import { pageName } from '../../plugin/lib/page.mjs';

export type Viewing = { n: number; savedAt: number; frame?: { sid: string; file: string } | null; seen?: { sid: string; id: string } | null };

export const frameUrl = (f: { sid: string; file: string }) => `/frames/${encodeURIComponent(f.sid)}/${f.file}`;
export const seenUrl = (sid: string, id: string) => `/seen/${encodeURIComponent(sid)}/${id}`;
// The pages the latest change is on. A shared part is on many, so the one Backstage saw change comes first.
export const pagesOf = (steps: Step[]) => {
  const last = [...steps].reverse().find(s => s.routes);
  const pages = last?.routes || [], saw = last?.shotAt;
  return saw && pages.includes(saw) ? [saw, ...pages.filter(p => p !== saw)] : pages;
};

// The picture at a step: the last one you could see change, else the screen as it was before.
function frameAt(steps: Step[], i: number) {
  // A picture of some other page is worse than none, so only pages the change belongs to count.
  // Which pages those are comes from the files changed, including for records made before Backstage mapped them.
  // A step with no page of its own (a note, a log entry) is held to the pages the whole request is about.
  const own = (s: Step) => [...(s.screens || []), ...(s.routes || [])], all = steps.flatMap(own);
  const right = (s: Step, f: { url: string }) => { const pages = own(s).length ? own(s) : all; return !pages.length || pages.includes(pathOf(f.url)); };
  for (let k = i; k >= 0; k--) { const s = steps[k]; if (s.visible && right(s, s.frame!)) return s.frame!; }
  const first = steps.find(s => s.before && right(s, s.before));
  return first ? first.before! : null;
}

const hostOf = (url: string) => { try { return new URL(url).host; } catch { return ''; } };
const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', whiteSpace: 'nowrap', fontSize: 'inherit' } as const;

export function Canvas({ app, steps, at, sid, paired, problem, until, seen, live, canShowApp, viewing, pick, onMode, onStep, onPick, onNewPicture, snapping, onSnap, shots, onAsk, onDraft, compare, walk, onGuide, guide, onConnect, both = 0, address, named, older, children }: {
  /** Set while you are looking at a request that is not the newest: which one, and the way back. */
  older?: { tag: string; onNow: () => void };
  app: ReturnType<typeof useLiveApp>; steps: Step[]; at: number; sid?: string; problem?: string;
  /** Opens the panel that connects your app: where it is started, or told where it runs. */
  onConnect?: () => void;
  /** Only a paired screen can have Backstage draw a picture. */
  paired: boolean;
  /** When the next request began, if there was one. */
  until?: number; seen: { t: number; id: string; path?: string; y?: number }[];
  live: boolean; canShowApp: boolean; viewing: Viewing | null; pick: Pick | null;
  onMode: (live: boolean) => void;
  /** Go to a step of this request: how the screens that changed are reached one by one. */
  onStep: (i: number) => void; onPick: (pick: Pick) => void; onNewPicture: () => void;
  /** While true, dragging on the canvas takes a picture. Null means it could not be taken. */
  snapping: boolean; onSnap: (shot: Shot | null) => void; shots: Shot[];
  /** Comment on what was measured, with a picture of it when one could be taken. */
  onAsk: (shot: Shot | null) => void;
  /** Words for the comment box, from a token you want to ask about. */
  onDraft: (draft: string) => void;
  /** The page before and after this request, once it is finished and something changed. */
  compare: { before: Frame; after: Frame; box?: Step['box']; whole: boolean } | null;
  /** The walk-through of this request, while one is going: the canvas shows its pictures and its card. */
  walk?: Walking | null;
  /** Start the walk-through: how a finished request's before and after opens. */
  onGuide?: () => void;
  /** This request can be walked through from here: it is finished, it changed the screen, and you are not dragging along its moments. */
  guide?: boolean;
  /** Goes up each time the walk-through ends on a finished request: the canvas is left on its whole before and after. */
  both?: number;
  /** Where your app runs, as you would type it. */
  address?: string | null;
  /** Pages of your app the agent named in what it said. */
  named: string[];
  /** Where the work has got to: sits in the bar under the canvas. */
  children?: ReactNode;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  // Desktop, tablet or phone: the running app is laid out at that width. Pictures are always the desktop one.
  const device = useDevice(), fit = fitted(device, scale);
  useEffect(() => { setAppView(live ? { w: fit.w, h: fit.h } : { w: 1440, h: 900 }); }, [live, fit.w, fit.h]);
  const [tokensOpen, setTokensOpen] = useState(false);
  useEffect(() => { if (!live) setTokensOpen(false); }, [live]);
  const [hover, setHover] = useState<Layer | null>(null);
  // Before and after: whether it is showing, and how far across the line between the two pictures is.
  // Looking back along the timeline shows a moment's before and after unless you chose the plain picture.
  const [view, setView] = useState<'both' | 'shot'>(() => (localStorage.getItem('backstage-view') === 'shot' ? 'shot' : 'both'));
  const [cut, setCut] = useState(33);
  // Walking through: one change at a time, each with its own before and after in the same place, and at the end
  // the whole request's two pictures with the line to drag.
  const stop = walk && walk.at >= 1 && walk.at <= walk.stops.length ? steps[walk.stops[walk.at - 1]] : null;
  const [side, setSide] = useState<Side>('after');
  useEffect(() => setSide('after'), [walk?.at]);
  const walkShot = !walk ? null
    : walk.at === 0 ? steps.find(s => s.visible && s.before)?.before ?? null
      : stop ? (side === 'before' && stop.before) || stop.frame || null
        : [...steps].reverse().find(s => s.visible && s.frame)?.frame ?? null;
  const comparing = !!compare && (walk ? walk.at > walk.stops.length && compare.whole : view === 'both' && !live);
  // Each moment opens on its After: the line starts just left of what changed, so the change is in full view
  // and the Before is one drag away.
  const pair = compare ? compare.after.file : '';
  useEffect(() => { if (compare) setCut(compare.box ? Math.round(Math.max(4, Math.min(60, compare.box.x / 14.4 - 2))) : 33); }, [pair]);
  const show = (what: unknown) => { if (what === 'both' || what === 'shot') { setView(what); localStorage.setItem('backstage-view', what); } onMode(what === 'live'); };
  // The before and after of a whole request opens as its walk-through: what you asked, each change in turn, then
  // the two pictures with the line to drag. One moment looked back at keeps its plain before and after.
  const guided = !!onGuide && !!guide;
  const choose = (what: unknown) => {
    if (what === 'live') return show(what);
    track('before_after');
    if (guided && !walk) { setView('both'); localStorage.setItem('backstage-view', 'both'); return onGuide(); }
    // Before and after keeps the way you last looked at it. With only one picture to show, it is the one with the boxes.
    onMode(false);
  };
  // Before and after pressed while it is already on: the walk-through where there is one, else back to the two pictures.
  const again = () => {
    if (walk || live) return;
    if (onGuide && steps.some(s => s.visible)) { setView('both'); localStorage.setItem('backstage-view', 'both'); onGuide(); } else if (compare) show('both');
  };
  // "Where it changed" lives inside Before and after: the same moment, as one picture with a box round each change.
  const outline = (on: boolean) => { if (on) track('changed_regions'); show(on ? 'shot' : 'both'); };
  // Skipped or finished, the walk-through leaves the whole before and after showing.
  useEffect(() => { if (both) setView('both'); }, [both]);

  useEffect(() => {
    const watch = new ResizeObserver(() => { setScale((canvas.current?.clientWidth || 1440) / 1440); setTall(canvas.current?.clientHeight || 0); });
    watch.observe(canvas.current!);
    return () => watch.disconnect();
  }, []);

  const step = steps[at];
  // What you had on the canvas by the end of this step.
  const end = at >= steps.length - 1 ? until ?? Infinity : steps[at + 1].t;
  const mine = step && !live && !viewing ? [...seen].reverse().find(x => x.t < end && x.t >= steps[0].t) : undefined;
  const copy = !step || live ? null : viewing ? viewing.seen ?? null : mine && sid ? { sid, id: mine.id } : null;
  const frame = !step || live || copy ? null : viewing ? viewing.frame ?? null : frameAt(steps, at);
  const shot = frame ? frameUrl(frame) : null;
  // In a narrow window the card spans it. Your running app can take any shape, so it fills the card; a picture,
  // or anything measured on one, keeps the shape it was taken in.
  const fill = live && device === 'desktop' && !snapping && !app.measured && !comparing && !walk && !copy && !shot;
  const [tall, setTall] = useState(0);

  // What you pointed at belongs to one picture.
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (!shot || shot === shown.current) return;
    shown.current = shot;
    onNewPicture();
  }, [shot]);

  const pages = pagesOf(steps);
  const { followPages, frame: appFrame, url: appUrl } = app;
  const pagesKey = pages.join(' ');
  // With no steps yet there is no page being changed to follow, so the app opens where it starts.
  useEffect(() => {
    if (appUrl && (step || live) && (live || !appFrame.current?.getAttribute('src'))) followPages(pages);
  }, [appUrl, live, pagesKey, !!step, followPages]);

  // Changed regions: a box round what each edit changed, for every edit in this request up to the step you
  // are on, on the page being shown. An edit's region is measured from the top of the page, so on your own
  // view of it the boxes move up by however far you had scrolled.
  const page = viewing || live || !step ? null : copy ? pathOf(mine?.path || '/') : frame && 'url' in frame ? pathOf(String(frame.url)) : null;
  const scrolled = copy ? mine?.y || 0 : 0;
  const boxes = page === null ? [] : steps.slice(0, at + 1).flatMap((s, i) => (s.box && s.frame && pathOf(String(s.frame.url)) === page ? lightOf(s).map(b => ({ ...b, y: b.y - scrolled, i })) : []));
  // Which screens this request changed, each with the last edit that changed it: choosing one lands on that edit,
  // where every region changed on that screen is boxed. Regions are only offered when there are some.
  const changedAt = new Map<string, number>();
  steps.forEach((s, i) => { if (s.box && s.frame) changedAt.set(pathOf(String(s.frame.url)), i); });
  const hasRegions = changedAt.size > 0 || steps.some(s => s.visible);

  const picture = useRef<HTMLImageElement>(null);
  const within = (b: Box): Box => {
    const left = Math.max(0, (b.x * scale - fit.left) / fit.k), top = Math.max(0, b.y * scale / fit.k);
    const right = Math.min(fit.w, ((b.x + b.w) * scale - fit.left) / fit.k), bottom = Math.min(fit.h, (b.y + b.h) * scale / fit.k);
    return { x: left, y: top, w: right - left, h: bottom - top };
  };
  /** `inApp` says the box is already measured in your app, not on the canvas. */
  const take = async (region: Box, inApp = false): Promise<Shot> => {
    if (shot) return { image: cropPicture(picture.current!, region), region, path: frame && 'url' in frame ? pathOf(String(frame.url)) : undefined };
    // The running app cannot be read from here, so Backstage cuts the picture from a copy of it.
    const now = live ? await app.copy() : null;
    const from = now ? { live: now } : copy ? { seen: copy } : null;
    if (!from) throw new Error('nothing to capture');
    // A box dragged on the canvas is measured on the canvas; the picture is cut from your app at the size it is shown.
    const small = !!now && device !== 'desktop';
    const rect = small && !inApp ? within(region) : region;
    const j = await (await post('/snap', { sid, rect, ...from, ...(small ? { size: { w: fit.w, h: fit.h } } : {}) }, { 'x-backstage-key': pairKey() })).json();
    if (!j.image) throw new Error(j.error);
    return { scroll: now && { sx: now.scroll[0], sy: now.scroll[1] }, image: j.image, region: rect, path: now?.path ?? (viewing ? undefined : mine?.path), ...(small ? { view: { w: fit.w, h: fit.h } } : {}) };
  };

  const under = async (e: MouseEvent<HTMLImageElement>) => {
    const picture = e.currentTarget.getBoundingClientRect(), x = e.clientX, y = e.clientY;
    const list = await layersOf(frame!.sid, frame!.file), i = hit(list, picture, x, y);
    return { layer: i, l: i === null ? null : list[i] };
  };

  // Measuring is drawn inside your app, which the canvas shows smaller than it is: say by how much, and in
  // which colour, so the lines read like the rest of Backstage.
  const { measuring, measure } = app;
  const drawn = () => ({ scale: fit.k, color: getComputedStyle(canvas.current!).getPropertyValue('--color-1').trim() });
  useEffect(() => { if (measuring) measure(true, drawn()); }, [fit.k]);
  const { xray, xrayMode, devHidden, hideDev } = app;
  useEffect(() => { if (xray) xrayMode(true, drawn()); }, [fit.k]);
  useEffect(() => { if (!live && xray) xrayMode(false); }, [live]);
  // It belongs to the running app: looking back at a picture ends it.
  useEffect(() => { if (!live && measuring) measure(false); }, [live]);
  const [asking, setAsking] = useState(false);
  const ask = async () => {
    setAsking(true);
    // The words go to the agent either way; the picture is so it can see what they refer to.
    const shot = await take(around(app.measured!, fit.w, fit.h), true).catch(() => null);
    setAsking(false);
    onAsk(shot);
  };

  // The whole page as it is now, hover and focus as you left them, saved as a picture to share.
  const [saving, setSaving] = useState(false);
  // The picture of the whole page, as a PNG, and the page it was of.
  const pageShot = async () => {
    const now = await app.copy(true);
    if (!now) throw new Error('Your app is not connected right now.');
    const j = await (await post('/snap', { sid, whole: true, live: now, ...(device !== 'desktop' ? { size: { w: fit.w, h: fit.h } } : {}) }, { 'x-backstage-key': pairKey() })).json();
    if (!j.image) throw new Error(j.error || 'Could not take the picture.');
    return { png: await (await fetch(j.image)).blob(), path: now.path };
  };
  const screenshot = async () => {
    setSaving(true);
    try {
      const { png, path } = await pageShot();
      const name = `${pageName(path).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page'}-${new Date().toLocaleDateString('sv')}.png`;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(png); link.download = name; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      say(`Saved ${name}`);
    } catch (e) { say(e instanceof Error ? e.message : 'Could not take the picture.'); }
    setSaving(false);
  };
  // The same picture, put on the clipboard to paste anywhere (Cmd or Ctrl, Shift, C). The write starts at once, with
  // the picture still on its way, because a browser only allows it straight after the key.
  const copyShot = () => {
    if (saving || !paired || !live) return;
    setSaving(true);
    const png = pageShot().then(x => x.png);
    (navigator.clipboard?.write
      ? navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(() => say('Copied a picture of the page'))
      : Promise.reject(new Error('This browser cannot copy a picture.')))
      .catch(e => say(e instanceof Error && e.message ? e.message : 'Could not copy the picture.'))
      .finally(() => setSaving(false));
  };
  const copyRef = useRef(copyShot); copyRef.current = copyShot;
  useEffect(() => {
    const go = () => copyRef.current();
    addEventListener(COPY_PAGE_EVENT, go);
    return () => removeEventListener(COPY_PAGE_EVENT, go);
  }, []);

  const seenBefore = steps.slice(0, at + 1).some(x => x.visible) || at === steps.length - 1;
  // One name for it everywhere (the chip, the bar, here): your app is not connected. Here there is a button.
  const notConnected = !appUrl;
  const empty = notConnected
    ? ['Your app is not connected', 'Nothing is running from this project that Backstage can see. Start it, or tell Backstage where it runs.']
    : problem
      ? ['Your app is not connected', problem]
      : steps.length && seenBefore
        ? ['No picture of this step', 'Your app was not open on the canvas at this step. Go back to Live app to see it as it is now.']
        : ['Nothing on screen yet', 'It appears here as soon as the agent puts something on the page.'];

  return (
    <div className="view">
      <main className="frame">
        {older && (
          <div className="frame-bar older" id="older" role="status">
            <span>Viewing older turn{older.tag && ` (${older.tag})`}</span>
            <Button id="olderNow" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' }} onClick={older.onNow}>Jump to now</Button>
          </div>
        )}
        {/* Your app's address on the left; on the right, whether what you see is the app as it is right now. */}
        <div className="frame-bar" id="where">
          <span className={appUrl ? 'pill-dot done' : 'pill-dot'} aria-hidden="true" />
          {/* Live, the address is a field: type a page of your app and go there. Looking at a picture, it only says where. */}
          {!appUrl ? <span className="addr">Not connected</span>
            : live && address ? <Address host={address} also={[hostOf(appUrl)]} path={app.path || '/'} changed={pages} named={named} onGo={app.go} />
              : <span className="addr">{address || 'Your app'}</span>}
          {/* The size of screen your running app is shown at. A picture is always the desktop one. */}
          {appUrl && live && (
            <ToggleGroup className="device" aria-label="The size of screen your app is shown at" value={[device]} onValueChange={(value: unknown[]) => { if (!value.length) return; if (value[0] !== 'desktop') track('device'); setDevice(value[0] as Device); }}>
              <Toggle id="deviceDesktop" value="desktop" aria-label="Desktop" title="Desktop, 1440 wide"><Monitor size={14} aria-hidden="true" /></Toggle>
              <Toggle id="deviceTablet" value="tablet" aria-label="Tablet" title="Tablet, 820 wide"><Tablet size={14} aria-hidden="true" /></Toggle>
              <Toggle id="devicePhone" value="phone" aria-label="Phone" title="Phone, 390 wide"><Smartphone size={14} aria-hidden="true" /></Toggle>
            </ToggleGroup>
          )}
          <span className="sync" id="sync">
            {!appUrl ? null
              : !live && <span id="syncNow" className="off">{viewing || (walk && !comparing) ? '' : comparing ? `Drag the line to compare ${compare.whole ? 'the whole request' : 'this change'}` : boxes.length ? `${boxes.length} changed ${boxes.length === 1 ? 'region' : 'regions'} on this page` : 'Nothing has changed on this page'}</span>}
            {/* The tools for looking closer, each one press away. A tool that is on stays pressed; press it again to turn it off. */}
            {appUrl && live && (
              <span className="tools" role="group" aria-label="Look closer at your app">
                <Toggle id="measure" pressed={measuring} onPressedChange={() => { if (!measuring) track('measure'); measure(!measuring, drawn()); }} aria-label="Measure" title={measuring ? 'Stop measuring' : 'Check sizes and spacing'}><Ruler size={14} aria-hidden="true" /><span className="label">Measure</span></Toggle>
                <Toggle id="xray" pressed={xray} onPressedChange={() => { if (!xray) track('xray'); xrayMode(!xray, drawn()); }} aria-label="X-ray" title={xray ? 'Turn X-ray off' : 'See the spacing and type of anything'}><ScanSearch size={14} aria-hidden="true" /><span className="label">X-ray</span></Toggle>
                <Toggle id="tokens" pressed={tokensOpen} onPressedChange={() => { if (!tokensOpen) track('tokens'); setTokensOpen(!tokensOpen); }} aria-label={app.tweaks.length ? `Tokens, ${app.tweaks.length} tried` : 'Tokens'} title={tokensOpen ? 'Close Tokens' : 'Try other values'}><Palette size={14} aria-hidden="true" /><span className="label">Tokens</span>{app.tweaks.length > 0 && <small id="triedN" title={`${app.tweaks.length} tried in Tokens`}>{app.tweaks.length}</small>}</Toggle>
                <Toggle id="devtools" pressed={devHidden} onPressedChange={() => hideDev(!devHidden)} aria-label="Hide dev tools" title={devHidden ? "Show your framework's dev tools again" : "Hide your framework's dev tools, like the Next.js badge"}>{devHidden ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}<span className="label">Dev tools</span></Toggle>
              </span>
            )}
            {appUrl && live && <Tokens app={app} onAsk={onDraft} open={tokensOpen} onOpenChange={setTokensOpen} beside={() => canvas.current?.closest('.frame') ?? canvas.current} />}
            {/* Several screens changed: one chip each, to see that screen's changes. */}
            {appUrl && !live && !walk && changedAt.size > 1 && (
              <ToggleGroup className="screens" id="changedScreens" aria-label="Screens that changed" value={[page ?? '']} onValueChange={(value: unknown[]) => { const i = changedAt.get(String(value[0])); if (i !== undefined) onStep(i); }}>
                {[...changedAt].map(([path]) => <Toggle key={path} value={path} title={`Changes on ${pageName(path)}`}>{pageName(path)}</Toggle>)}
              </ToggleGroup>
            )}
            {/* The walk-through is the before and after, so the switch stays in view while it goes: Live and Changed
                regions are two more ways out of it. Pressed again on the two pictures, it walks you through them. */}
            {appUrl && !live && !walk && compare && (
              <Toggle id="modeShot" className="outline" pressed={!comparing} onPressedChange={outline} aria-label="Where it changed" title={comparing ? 'Where it changed: a picture of this step, with a box round each change' : 'Back to the two pictures'}><SquareDashed size={14} aria-hidden="true" /><span className="words">Where it changed</span></Toggle>
            )}
            {appUrl && (!live || hasRegions || compare) && (
              <ToggleGroup className="views" aria-label="What the canvas shows" value={[live && !walk ? 'live' : 'both']} onValueChange={(value: unknown[]) => { if (value.length) choose(value[0]); else again(); }}>
                <Toggle id="modeLive" value="live" disabled={!!older} title={older ? 'Available on the current turn' : undefined}>Live app</Toggle>
                <Toggle id="modeBoth" value="both" disabled={!step} title={!step ? 'Nothing has been changed yet' : guided || walk ? 'What you asked, each change in turn, then the page before and after' : 'This change, before and after'}>Captured</Toggle>
              </ToggleGroup>
            )}
          </span>
        </div>
        <div className={fill ? 'canvas fill' : 'canvas'} id="canvas" ref={canvas}>
          {/* The running app stays loaded behind a picture, so what you see keeps being recorded. */}
          <iframe id="app" title="Your running app" ref={appFrame} hidden={!appUrl || (!live && !canShowApp)} data-device={device} style={{ width: fit.w, height: fill && tall ? Math.round(tall / scale) : fit.h, transform: `translateX(${fit.left}px) scale(${fit.k})`, visibility: live ? 'visible' : 'hidden' }} />
          {!comparing && !walk && copy && <iframe id="past" title="What you were looking at" sandbox="allow-scripts" src={seenUrl(copy.sid, copy.id)} style={{ transform: `scale(${scale})` }} />}
          {!comparing && !walk && shot && (
            <img id="shot" ref={picture} src={shot} alt="The screen at this step. Click something to give a note on it."
              onMouseMove={async e => setHover((await under(e)).l)}
              onMouseLeave={() => setHover(null)}
              onClick={async e => onPick({ sid: frame!.sid, file: frame!.file, ...(await under(e)) })} />
          )}
          {!comparing && !walk && !live && !copy && !shot && <div className="empty" id="empty"><b>{empty[0]}</b><span>{empty[1]}</span>{notConnected && onConnect && <Button id="emptyConnect" onClick={onConnect}>Connect your app</Button>}</div>}
          {!comparing && !walk && boxes.map((b, k) => <div key={`${b.i}-${k}`} className={b.i === boxes[boxes.length - 1].i ? 'changed now' : 'changed'} style={boxOf({ ...b, tag: '' } as Layer)} />)}
          {!comparing && !walk && shot && hover && <div className="hov" style={boxOf(hover)} />}
          {!comparing && !walk && shot && pick?.l && <div className="picked" style={boxOf(pick.l)} />}
          {comparing && (
            <div className="both" id="both" style={{ ['--cut' as string]: cut + '%' }}>
              <img className="after" id="bothAfter" src={frameUrl(compare.after)} alt="After: the page when the agent finished" />
              <img className="before" id="bothBefore" src={frameUrl(compare.before)} alt="Before: the page when you asked" />
              {/* What changed, boxed on the After side only. */}
              {compare.box && <div className="marks"><div className="changed now" style={boxOf({ ...compare.box, tag: '' } as Layer)} /></div>}
              <span className="side was">Before</span>
              <span className="side now">After</span>
              <input type="range" id="bothCut" min={0} max={100} value={cut} onChange={e => setCut(Number(e.target.value))} aria-label="How much of the before picture to show" />
              <span className="cut" aria-hidden="true" />
            </div>
          )}
          {walk && !comparing && (
            <div className="walk" id="walk">
              {walkShot && <img id="walkShot" src={frameUrl(walkShot)} alt={walk.at === 0 ? 'The page before the first change' : stop ? (side === 'before' ? 'Before this change' : 'After this change') : 'The page after the last change'} />}
              {/* What this change changed is lit, and the rest of the page is dimmed, so the eye goes there. Every
                  change has its light in place, and only the one you are on is up: moving on, one fades down as the
                  next comes up, so the page never flashes bright in between. */}
              {walk.stops.map((i, k) => steps[i]?.box && (
                <Trace key={i} step={steps[i]} on={k + 1 === walk.at} quick={!!walk.quick} id={k + 1 === walk.at ? 'walkLit' : undefined} />
              ))}
            </div>
          )}
          {walk && <WalkCard walk={walk} steps={steps} box={comparing || !stop ? null : lightOf(stop)[0] ?? null} scale={scale} side={stop?.before ? side : null} onSide={setSide} within={canvas} />}
          {!viewing && !walk && <SnapMarks shots={shots} path={live ? app.path : null} fit={fit} scale={scale} />}
          {app.picking && <p className="mode-hint" id="pickHint" role="status"><Help keys="Esc" does="cancels">Click what you mean in your app.</Help></p>}
          {snapping && <SnapLayer n={shots.length + 1} onBox={region => take(region).then(onSnap, () => onSnap(null))} />}
        </div>
        <div className="frame-bar" id="foot">
          {children}
          {xray && (
            <span className="measure" id="xrayBar" role="status">
              {app.xrayed ? (
                <>
                  <span id="xrayedN">Holding {called(app.xrayed.el)}</span>
                  <span id="xrayHint">Click a token to ask about it.</span>
                  <Button variant="secondary" id="xrayAsk" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)' }} onClick={() => onPick({ live: { el: app.xrayed!.el, path: app.xrayed!.path }, l: null, said: app.xrayed!.el })}>Give a note on this</Button>
                </>
              ) : <span>Hover to see spacing and type. Click to hold and see tokens.</span>}
            </span>
          )}
          {measuring && (
            <span className="measure" id="measureBar" role="status">
              {any(app.measured) ? (
                <>
                  <span id="measuredN">{counted(app.measured)}</span>
                  <Button variant="ghost" id="measureClear" style={link} onClick={() => app.measureSay({ clear: true })}>Clear</Button>
                  <Button variant="secondary" id="measureAsk" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)' }} disabled={asking} onClick={ask}>Give a note on {app.measured.items.length + app.measured.guides.length === 1 ? 'this' : 'these'}</Button>
                </>
              ) : <span className="help"><Help keys="H, V" does="adds a guide">Click to keep a measure. Drag for an area.</Help></span>}
            </span>
          )}
          {/* What you can do with the page itself, apart from looking closer at it: save a picture, open it in a tab. */}
          {appUrl && (
            <span className="page-tools" role="group" aria-label="This page">
              <Button id="full" variant="ghost" nativeButton={false} title="Open this page in a new tab" aria-label="Open this page in a new tab" render={<a target="_blank" rel="noopener" href={appUrl + (app.path || '/')} />}><ExternalLink size={14} aria-hidden="true" /></Button>
              {live && <Button id="page" variant="ghost" disabled={!paired || saving} onClick={screenshot} aria-label="Screenshot" title={paired ? 'Save a picture of the whole page, as it is now, to share' : 'Pair this screen to take a picture'}><Camera size={14} aria-hidden="true" /></Button>}
            </span>
          )}
        </div>
      </main>
    </div>
  );
}
