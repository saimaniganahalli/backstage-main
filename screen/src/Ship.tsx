// Ship: one click to a pull request, and one confirm to merge it and release the version.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button, Checkbox, Collapsible, Input, Popover, Radio, RadioGroup } from '../components/graphical';
import { dismissing } from './panel';
import { Written } from './DocCard';
import { Notice, Recent, Runs, type Merge, type Run, type useGitHub } from './GitHub';
import { Picker } from './RequestSelect';
import type { Feed } from './story';
import { pairKey, post } from './useFeed';
import { Alert } from './Alert';
import { DOWN } from './failure';
import { ShipJourney } from './ShipJourney';
import { Segmented } from './kit/forms';
import './kit/kit.css';

type Level = 'patch' | 'minor' | 'major' | 'none';
type File = { file: string; status: string; why: string | null };
type Status = {
  branch: string; main: string; onMain: boolean; files: File[]; chosen: number; ahead: number; working: boolean;
  pr: null | { number: number; url: string; blocked: string | null; version: string | null; title: string; notes: string };
  merged: null | { number: number; url: string; runs: Run[] };
  behind: number; already: null | { all: boolean; count: number; of: number }; overlap: { number: number; title: string; url: string; files: number }[];
  recent: Merge[]; runs: Run[]; saved: boolean; stale: boolean; branches: string[];
  targets: { remote: string; repo: string | null; private: boolean | null; site: string | null }[];
  target: { remote: string; repo: string | null; branch: string; main: string; stop: 'pr' | 'branch'; own: boolean };
  version: { current: string; from: string; suggested: Level; reasons: string[]; next: Record<'patch' | 'minor' | 'major', string> };
  title: string; decided: string[]; asked: string[]; workflows: { name: string; publishes: boolean }[];
  /** Your release step, if you set one with `/backstage release`, and how its last run went. */
  step: string | null; stepRun: { state: 'running' | 'done' | 'failed'; t: number } | null;
};
type Done = { version: string | null; release: string | null; url: string; warning: string | null };
// Two ways to see Ship, remembered. Guided says what each step is and does, and is where everyone starts. Compact is the
// facts alone, and keeps the details open if you left them open.
type View = 'guided' | 'compact';
const VIEW = 'backstage-ship-view', OPEN = 'backstage-ship-details';
const keptView = (): View => (localStorage.getItem(VIEW) === 'compact' ? 'compact' : 'guided');
const keptDetails = () => keptView() === 'compact' && localStorage.getItem(OPEN) === '1';

// Each choice of version says what it is for, so nobody has to know how version numbers work.
const LEVELS: Record<Level, { name: string; means: string }> = {
  patch: { name: 'Small fix', means: 'Wording, colour, spacing or a fix. Nothing new.' },
  minor: { name: 'New feature', means: 'Something was added.' },
  major: { name: 'Big change', means: 'Something people already use was removed or moved.' },
  none: { name: 'No new version', means: 'Nothing people using it would notice.' },
};
// Before version 1, a big change raises the middle number too, and 1.0.0 is a statement that it is ready.
const EARLY: Partial<typeof LEVELS> = {
  minor: { name: 'New feature or big change', means: 'Something was added, removed or moved.' },
  major: { name: 'First full release', means: 'Ready to be called version 1.' },
};
// Where the number comes from decides what it may be called: a release only if one was made.
const standsAt = (S: Status) => (S.version.from === 'the last release tag' ? `The last release was ${S.version.current}.` : S.version.from === 'package.json' ? `The version on ${S.main} is ${S.version.current}.` : 'Nothing has been released yet.');
const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', marginLeft: 'var(--space-xs)', fontSize: 'var(--size-s)' } as const;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const and = (parts: (string | false)[]) => parts.filter(Boolean).join(' and ');
const section = (heading: string, items: string[]) => (items.length ? `## ${heading}\n\n${items.map(r => '- ' + r).join('\n')}` : '');
// The pull request's description: what changes, what was decided along the way, and what you asked for.
const describe = (changes: string[], decided: string[], asked: string[]) =>
  [section('What changes', changes), section('Decided', decided), section('Asked for', asked)].filter(Boolean).join('\n\n');

export function Ship({ D, hub, open, quiet, onToggle }: { D: Feed | null; hub: ReturnType<typeof useGitHub>; open: boolean; quiet: boolean; onToggle: (open: boolean) => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const [S, setS] = useState<Status | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // What git or gh said, shown only if asked for.
  const [detail, setDetail] = useState<string>();
  const fail = useCallback((say: string | null, more?: string) => { setProblem(say); setDetail(more); }, []);
  const [exclude, setExclude] = useState<string[]>([]);
  const [level, setLevel] = useState<Level | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [doing, setDoing] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [read, setRead] = useState<{ level: Level; title: string | null; why?: string | null; reasons: string[]; cost: number | null; cut?: boolean } | null>(null);
  const [editing, setEditing] = useState(false);
  // Which of the three sentences is open to be changed: one at a time.
  const [part, setPart] = useState<'version' | 'where' | 'files' | null>(null);
  // How much is on show: the whole summary, and the details of what will happen. Both start closed.
  const [more, setMore] = useState(false);
  const [details, setDetails] = useState(keptDetails);
  const [view, setView] = useState<View>(keptView);
  const guided = view === 'guided';
  const look = (next: View) => { localStorage.setItem(VIEW, next); setView(next); setDetails(keptDetails()); setPart(null); };
  const [reading, setReading] = useState(false);
  const readFor = useRef('');
  // Opened from the "Merged on GitHub" notice, so the merges are what you came for.
  const fromNews = useRef(false);
  const sid = D?.sid;

  const lookFailed = useRef(false);
  const load = useCallback(async (fetchRemote = false) => {
    if (!sid) return;
    try {
      const r = await fetch(`/api/ship?s=${encodeURIComponent(sid)}&exclude=${encodeURIComponent(JSON.stringify(exclude))}${fetchRemote ? '&fetch=1' : ''}`, { headers: { 'x-backstage-key': pairKey() } });
      const j = await r.json();
      if (!r.ok) { lookFailed.current = true; fail(j.error, j.detail); setS(null); return; }
      // A good look clears only what a look said. Why a press was refused stays until the next press.
      if (lookFailed.current) { lookFailed.current = false; fail(null); }
      setS(j);
    } catch { lookFailed.current = true; fail(DOWN); }
  }, [sid, exclude]);

  // "Released" is for the moment after merging. Closed, the button goes back to saying where things stand.
  useEffect(() => { if (!open) setDone(null); }, [open]);
  // Fresh when opened, then every few seconds while it is open: checks on GitHub finish on their own.
  useEffect(() => {
    // Closed, it forgets what it saw: reopened, it must not show an old answer while it looks again.
    if (!open) { fromNews.current = false; fail(null); setConfirming(false); setS(null); setPart(null); setMore(false); setDetails(keptDetails()); setEditing(false); return; }
    load(true);
    const timer = setInterval(() => load(), 6000);
    return () => clearInterval(timer);
  }, [open, load]);

  const act = async (what: string, path: string, payload: object) => {
    setDoing(what);
    fail(null);
    try {
      const r = await post(path, { sid, ...payload }, { 'x-backstage-key': pairKey() });
      const j = await r.json();
      if (!r.ok) fail(j.error, j.detail);
      else if (path === '/ship/merge') { setDone(j); setConfirming(false); }
      else { setTitle(null); setBody(null); setLevel(null); setRead(null); setEditing(false); readFor.current = ''; }
    } catch { fail(DOWN); }
    setDoing(null);
    await load(true);
    hub.look(true);
  };

  const suggested = read?.level ?? S?.version.suggested ?? 'patch';
  const reasons = read?.reasons ?? S?.version.reasons ?? [];
  const chosen = level ?? suggested;
  // The change that decides the suggestion, in place of the general meaning of that choice.
  const why = read ? read.why ?? read.reasons[0] : S?.version.reasons[0];
  const levels = S?.version.current.startsWith('0.') ? { ...LEVELS, ...EARLY } : LEVELS;
  const [unread, setUnread] = useState<string | null>(null);
  const askClaude = useCallback(async () => {
    setReading(true);
    setUnread(null);
    try {
      const r = await post('/ship/opinion', { sid, exclude }, { 'x-backstage-key': pairKey() });
      const j = await r.json();
      if (r.ok) setRead(j); else setUnread(j.error);
    } catch { setUnread(DOWN); }
    setReading(false);
  }, [sid, exclude]);

  // Claude reads the changes as soon as you open this, and again only if what is being shipped changes.
  const shipping = !!S && !S.working && (S.chosen > 0 || (S.ahead > 0 && !S.pr));
  const signature = S ? JSON.stringify([S.files.filter(f => !f.why && !exclude.includes(f.file)).map(f => f.file + f.status), S.ahead, S.version.current]) : '';
  useEffect(() => {
    if (!open) { readFor.current = ''; return; }
    if (!shipping || readFor.current === signature) return;
    readFor.current = signature;
    setRead(null);
    askClaude();
  }, [open, shipping, signature, askClaude]);
  // Until Claude has read the changes, or failed to, there is no summary worth showing.
  const awaiting = reading || (shipping && !read && !unread);
  // A wait with no end is worse than an error: after ten seconds it says so, and what to do.
  const waitingOn = (!S && !problem) || awaiting;
  const [slow, setSlow] = useState(false);
  useEffect(() => { if (!waitingOn) { setSlow(false); return; } const t = setTimeout(() => setSlow(true), 10000); return () => clearTimeout(t); }, [waitingOn]);
  const shownTitle = title ?? read?.title ?? S?.title ?? '';
  const notes = body ?? (S ? describe(reasons, S.decided, S.asked) : '');
  // Where it goes: which repository, which branch, and whether it stops at the branch.
  const to = S?.target, onlyBranch = to?.stop === 'branch';
  const fresh = !!S && !!to && to.own && S.onMain;
  const branchName = fresh ? 'a new branch' : to?.branch || '';
  const place = to ? `${fresh ? 'a new branch' : `the branch ${to.branch}`}${S!.targets.length > 1 ? ` of ${to.repo || to.remote}` : ''}` : '';
  const aim = async (next: { remote?: string; branch?: string; stop?: string }) => {
    if (!to) return;
    const remote = next.remote ?? to.remote, moved = remote !== to.remote;
    // A new repository has its own usual branch, so the old choice of branch does not follow you there.
    const branch = next.branch ?? (moved || fresh ? undefined : to.branch);
    fail(null);
    try {
      const r = await post('/ship/target', { sid, remote, branch, stop: next.stop ?? to.stop }, { 'x-backstage-key': pairKey() });
      if (!r.ok) { const j = await r.json(); fail(j.error, j.detail); }
    } catch { fail(DOWN); }
    await load(true);
  };
  const version = S && chosen !== 'none' && !onlyBranch ? S.version.next[chosen] : null;
  const toShip = !!S && (S.chosen > 0 || (S.ahead > 0 && !S.pr));
  const publishes = S?.workflows.filter(w => w.publishes) || [];
  // What the one press does beyond adding your work, for the button that does it.
  const verb = guided ? 'Add' : 'Merge';
  const adds = publishes.length && S?.step ? `${verb}, publish and release` : publishes.length ? `${verb} and publish` : S?.step ? `${verb} and release` : guided ? 'Add it' : 'Merge';
  const releasing = S?.stepRun?.state === 'running';
  // A finished run is news for an hour, so closing this does not lose it; a failure stays for a day.
  const stepSays = S?.stepRun && (releasing || Date.now() - S.stepRun.t < (S.stepRun.state === 'done' ? 3600000 : 86400000)) ? S.stepRun.state : null;
  const released = done?.release ? done.version : null;
  const label = done ? (released ? `Released v${released}` : 'Merged') : 'Ship';
  // Where things stand, on the button itself, so you need not open it to find out.
  const W = hub.W;
  const stands = done || !W ? null : W.stale ? `${W.main} has moved` : W.pr ? `#${W.pr.number} open` : W.files ? plural(W.files, 'file') : W.ahead ? 'not shipped yet' : null;
  // Filled when there is something to do with it, quiet when there is not.
  const ready = !done && !!W && !!(W.pr || W.files || W.ahead);
  // Main has moved on, or has taken this branch's work in as a commit of its own: one press picks it up.
  const behind = S && S.stale && (
    <div className="block" id="catchUp">
      <Alert tone="warning">{S.behind > 0 ? `${S.main} has ${plural(S.behind, 'newer change')} this branch lacks.` : `Your work is now in ${S.main}.`} Get the latest{toShip ? ' before shipping' : ''}.</Alert>
      <Button variant="secondary" id="refreshBtn" disabled={!!doing || S.working} onClick={() => act(`Getting the latest from ${S.main}…`, '/ship/refresh', {})}>Get the latest from {S.main}</Button>
    </div>
  );

  const create = () => act(S!.pr ? 'Adding to the pull request…' : onlyBranch ? 'Saving to GitHub…' : 'Saving to GitHub and opening the pull request…', '/ship/pr', { title: shownTitle, body: notes, version: S!.pr && level === null ? S!.pr.version : version, exclude });

  return (
    <>
      <span className="ship-wrap">
        <Button id="shipBtn" ref={button} variant={ready ? undefined : 'secondary'} data-ready={ready || undefined} aria-expanded={open} onClick={() => onToggle(!open)}>{label}{stands && <span className="ship-state" id="shipState">{stands}</span>}</Button>
        {hub.news && W && !quiet && <Notice news={hub.news} main={W.main} onSee={() => { fromNews.current = true; onToggle(true); }} onDismiss={hub.dismiss} />}
      </span>
      {/* Escape shuts the part you opened first, keeping what you typed in it, and only then the panel. */}
      <Popover.Root open={open} onOpenChange={(next, details) => {
        if (!next && details.reason === 'escape-key' && (editing || part)) { setEditing(false); setPart(null); return; }
        dismissing(onToggle, button)(next, details);
      }}>
        <Popover.Portal>
          <Popover.Positioner anchor={button} side="bottom" align="end" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel ship" id="ship" aria-label="Ship">
              <div className="ship-head">
                <Popover.Title>{done ? 'Shipped' : 'Ship'}</Popover.Title>
                <Segmented<View> label="How much Ship explains" value={view} onValueChange={look} options={[{ value: 'guided', label: 'Guided' }, { value: 'compact', label: 'Compact' }]} />
              </div>
              {problem && <Alert tone="error" live>{problem}</Alert>}
              {problem && detail && (
                <Collapsible.Root>
                  <Collapsible.Trigger id="problemMore">Details</Collapsible.Trigger>
                  <Collapsible.Panel><p className="muted" id="problemDetail">{detail}</p></Collapsible.Panel>
                </Collapsible.Root>
              )}
              {done && (
                <div className="block" id="shipDone">
                  <b>Your work is {S ? `on ${S.main}` : 'merged'}{released ? `, released as v${released}` : ''}.</b>
                  {done.warning && <Alert tone="warning">{done.warning}</Alert>}
                  <a href={done.release || done.url} target="_blank" rel="noopener">{released ? `View release v${released}` : 'View the pull request'} <ExternalLink size={13} aria-hidden="true" /></a>
                </div>
              )}
              {stepSays === 'running' && <p className="muted" id="stepRun" role="status">Release step running. It can take a while, and you can close this.</p>}
              {stepSays === 'done' && <p id="stepRun" role="status">Release step finished.</p>}
              {stepSays === 'failed' && <Alert tone="warning" id="stepRun">Your release step failed. Ask the agent in the chat to run <code>backstage release</code> and read its log.</Alert>}
              {!S && !problem && (
                <div className="loading" id="shipLoading" role="status">
                  <p>Looking at your changes…</p>
                  <span className="bone tall" aria-hidden="true" /><span className="bone" aria-hidden="true" /><span className="bone short" aria-hidden="true" />
                  {slow && <p className="muted" id="shipSlow">This is taking longer than it should. Close this and press Ship again. If it keeps happening, check Backstage is running.</p>}
                </div>
              )}
              {S && !confirming && (
                <>
                  {guided && S.pr && !toShip && <ShipJourney pr={S.pr} main={S.main} files={0} saved={S.saved} onlyBranch={false} version={S.pr.version} publishes={publishes.length > 0} />}
                  {S.pr && (
                    <div className="block" id="shipPr">
                      <b>Pull request #{S.pr.number} is open{S.targets.length > 1 && S.target.repo ? ` on ${S.target.repo}` : ''}{S.pr.version ? `, releasing v${S.pr.version}` : ''}.</b>
                      <a href={S.pr.url} target="_blank" rel="noopener">View it on GitHub <ExternalLink size={13} aria-hidden="true" /></a>
                      <Button id="mergeBtn" disabled={!!S.pr.blocked || !!doing || S.working} onClick={() => setConfirming(true)}>{guided ? 'Add to the project' : <>Merge to {S.main}</>}</Button>
                      {S.pr.blocked && <p className="muted">{S.pr.blocked}</p>}
                    </div>
                  )}
                  {!toShip && !S.pr && S.merged && (
                    <div className="block" id="shipMerged">
                      {!done && <b>Pull request #{S.merged.number} is merged into {S.main}{S.targets.length > 1 && S.target.repo ? ` of ${S.target.repo}` : ''}.</b>}
                      <Runs runs={S.merged.runs} />
                      {!done && <p className="muted">Nothing new to ship. {standsAt(S)}</p>}
                      {behind}
                    </div>
                  )}
                  {!toShip && !S.pr && !S.merged && !done && (
                    <div className="block" id="shipClean">
                      <p className="muted">Nothing to ship. {S.already?.all ? `Everything saved on this branch is already in ${S.main}. ` : ''}{standsAt(S)}</p>
                      {behind}
                    </div>
                  )}
                  {toShip && (
                    <>
                      {(S.overlap.length > 0 || (S.already && !S.already.all) || S.stale) && (
                        <div className="block" id="shipHeads">
                          {S.already && !S.already.all && <Alert tone="warning" id="already">{S.already.count} of {plural(S.already.of, 'saved change')} {S.already.count === 1 ? 'is' : 'are'} already in {S.main}. Ask the agent to bring the branch up to date.</Alert>}
                          {S.overlap.map(o => (
                            <Alert tone="warning" className="overlap" key={o.number}>
                              #{o.number}, “{o.title}”, is open and changes {o.files === 1 ? 'a file' : `${o.files} files`} you are changing too. <a href={o.url} target="_blank" rel="noopener">View it <ExternalLink size={13} aria-hidden="true" /></a>
                            </Alert>
                          ))}
                          {behind}
                        </div>
                      )}
                      <section className="block" id="shipSummary">
                        {S.pr && <b>New since the pull request</b>}
                        {awaiting ? (
                          <div className="loading" id="readState" role="status">
                            <p>Reading your changes…</p>
                            <span className="bone tall" aria-hidden="true" /><span className="bone" aria-hidden="true" /><span className="bone short" aria-hidden="true" />
                            {slow && <p className="muted" id="readSlow">This is taking longer than it should. Close this and try again.</p>}
                          </div>
                        ) : (
                          <>
                            {/* First the one thing this is, and one line about it. The rest is a press away. */}
                            {editing
                              ? <Input id="shipTitle" render={<textarea rows={1} />} aria-label="Title" value={shownTitle} onChange={e => setTitle(e.target.value.replace(/\n/g, ' '))} />
                              : <h3 className="headline" id="shipTitleText">{shownTitle}</h3>}
                            {editing ? <Input id="shipBody" render={<textarea />} aria-label="Description" value={notes} onChange={e => setBody(e.target.value)} />
                              : !more ? (body === null && reasons[0] && <p className="lead" id="lead">{reasons[0]}</p>)
                              : body !== null ? <div className="doc-body notes" id="shipNotes"><Written body={body} /></div>
                              : (
                                <div className="notes" id="shipNotes">
                                  <ul className="reasons" id="reasons">{reasons.map(r => <li key={r}>{r}</li>)}</ul>
                                  {S.decided.length + S.asked.length > 0 && (
                                    <Collapsible.Root className="also">
                                      <Collapsible.Trigger id="alsoBtn">Also listed: {and([S.decided.length > 0 && plural(S.decided.length, 'decision'), S.asked.length > 0 && plural(S.asked.length, 'request')])}</Collapsible.Trigger>
                                      <Collapsible.Panel><div className="doc-body"><Written body={describe([], S.decided, S.asked)} /></div></Collapsible.Panel>
                                    </Collapsible.Root>
                                  )}
                                </div>
                              )}
                            {(more || !read) && (
                              <p className="muted" id="readNote">
                                {read ? `Claude wrote this from ${read.cut ? 'the first part of your changes' : 'your changes'}${read.cost ? ` ($${read.cost.toFixed(2)})` : ''}.` : `Claude could not read your changes, so this is a rough count. ${unread || ''}`}
                                {!read && <Button variant="ghost" style={link} onClick={askClaude}>Try again</Button>}
                                {more && <Button variant="ghost" id="editNotes" style={link} onClick={() => setEditing(!editing)}>{editing ? 'Close' : 'Edit'}</Button>}
                              </p>
                            )}
                            {!editing && (
                              <Button variant="ghost" id="shipMoreBtn" style={{ ...link, marginLeft: 0, alignSelf: 'flex-start' }} aria-expanded={more} onClick={() => setMore(!more)}>
                                {more ? 'Show less' : reasons.length > 1 ? `Show all ${reasons.length} changes` : 'Show the full summary'}
                              </Button>
                            )}
                          </>
                        )}
                      </section>
                      {/* Guided: where the work is and what the button does. The settings are one press away. */}
                      {!awaiting && guided && (
                        <>
                          <ShipJourney pr={S.pr} main={S.main} files={S.chosen} saved={S.saved} onlyBranch={onlyBranch && !S.pr} version={S.pr ? S.pr.version : version} publishes={publishes.length > 0} />
                          <Button variant="ghost" id="detailsBtn" style={{ ...link, marginLeft: 0, alignSelf: 'flex-start' }} aria-expanded={details} onClick={() => { setDetails(!details); setPart(null); }}>{details ? 'Hide settings' : 'Change version, branch or files'}</Button>
                        </>
                      )}
                      {/* Compact: what will happen, in one line. Details opens it into three sentences, each of which can be changed. */}
                      {!awaiting && !guided && (
                        <p className="facts" id="facts">
                          <span>
                            {[!(onlyBranch && !S.pr) && (chosen === 'none' ? 'No new version' : `Version ${S.version.next[chosen]}`),
                              S.pr ? `added to pull request #${S.pr.number}` : onlyBranch ? `saved on ${branchName}` : `a pull request into ${S.main}`,
                              plural(S.chosen, 'file')].filter(Boolean).join(' · ')}
                          </span>
                          <Button variant="ghost" id="detailsBtn" style={link} aria-expanded={details} onClick={() => { localStorage.setItem(OPEN, details ? '0' : '1'); setDetails(!details); setPart(null); }}>{details ? 'Hide details' : 'Details'}</Button>
                        </p>
                      )}
                      {!awaiting && details && (
                        <ul className="lines" id="shipLines">
                          {!(onlyBranch && !S.pr) && (
                            <li>
                              <div className="line" id="versionLine">
                                <span>
                                  {chosen === 'none' ? <b>No new version</b> : <><b>Version {S.version.next[chosen]}</b> · {levels[chosen].name.toLowerCase()}</>}
                                  <small>{(chosen === suggested && why) || levels[chosen].means}</small>
                                </span>
                                <Button variant="ghost" id="versionBtn" style={link} aria-expanded={part === 'version'} onClick={() => setPart(part === 'version' ? null : 'version')}>{part === 'version' ? 'Close' : 'Change'}</Button>
                              </div>
                              {part === 'version' && (
                                <div className="more">
                                  <RadioGroup id="shipVersion" aria-label="Version" value={chosen} onValueChange={(v: unknown) => setLevel(v as Level)}>
                                    {(['patch', 'minor', 'major', 'none'] as const).map(l => (
                                      <RadioGroup.Row key={l} data-level={l}>
                                        <Radio.Root value={l}><Radio.Indicator /></Radio.Root>
                                        <RadioGroup.Label>
                                          <span className="level">
                                            <b>{levels[l].name}</b>
                                            {l !== 'none' && <span className="number">{S.version.next[l]}</span>}
                                            {l === suggested && <span className="suggested">Suggested</span>}
                                          </span>
                                          <small>{(l === suggested && why) || levels[l].means}</small>
                                        </RadioGroup.Label>
                                      </RadioGroup.Row>
                                    ))}
                                  </RadioGroup>
                                  <p className="muted" id="versionWhy">{standsAt(S)}{version ? ` The new number is written into package.json and the changelog.` : ''}</p>
                                </div>
                              )}
                            </li>
                          )}
                          {!S.pr && to && (
                            <li>
                              <div className="line" id="whereLine">
                                <span>
                                  {onlyBranch ? <><b>Saved on a branch</b> · no pull request</> : <><b>A pull request into {S.main}</b>{S.targets.length > 1 && to.repo ? ` on ${to.repo}` : ''}</>}
                                  <small>{onlyBranch ? `It goes to ${place}. Nothing is published.` : `From ${fresh ? 'a new branch' : `the branch ${to.branch}`}. You merge it when you are ready.`}</small>
                                </span>
                                <Button variant="ghost" id="whereBtn" style={link} aria-expanded={part === 'where'} onClick={() => setPart(part === 'where' ? null : 'where')}>{part === 'where' ? 'Close' : 'Change'}</Button>
                              </div>
                              {part === 'where' && (
                                <div className="more" id="shipWhere">
                                  {S.targets.length > 1 && (
                                    <Picker id="shipRepo" label="Repository" value={to.remote} onChange={remote => aim({ remote })}
                                      options={S.targets.map(t => ({ value: t.remote, label: `${t.repo || t.remote}${t.site ? ' · publishes the site' : t.private ? ' · private, publishes nothing' : ''}` }))} />
                                  )}
                                  <Picker id="shipBranch" label="Branch" value={to.branch} onChange={branch => aim({ branch })}
                                    options={[...new Set([to.branch, ...S.branches, ...(S.onMain ? [] : [S.branch])])].map(b => ({ value: b, label: b === S.main ? 'A new branch, named after the title' : S.branches.includes(b) ? `Branch ${b}` : `Branch ${b} · new` }))} />
                                  <RadioGroup id="shipStop" aria-label="How far it goes" value={to.stop} onValueChange={(v: unknown) => aim({ stop: v as string })}>
                                    <RadioGroup.Row data-stop="pr">
                                      <Radio.Root value="pr"><Radio.Indicator /></Radio.Root>
                                      <RadioGroup.Label><span className="level"><b>Open a pull request into {S.main}</b></span><small>You merge it when you are ready. Nothing reaches {S.main} before that.</small></RadioGroup.Label>
                                    </RadioGroup.Row>
                                    <RadioGroup.Row data-stop="branch">
                                      <Radio.Root value="branch"><Radio.Indicator /></Radio.Root>
                                      <RadioGroup.Label><span className="level"><b>Only save it on the branch</b></span><small>No pull request, no new version, nothing published.</small></RadioGroup.Label>
                                    </RadioGroup.Row>
                                  </RadioGroup>
                                </div>
                              )}
                            </li>
                          )}
                          <li>
                            <div className="line" id="filesLine">
                              <span><b>{plural(S.chosen, 'file')}</b>{S.files.length > S.chosen ? ` · ${S.files.length - S.chosen} left out` : ''}</span>
                              <Button variant="ghost" id="filesBtn" style={link} aria-expanded={part === 'files'} onClick={() => setPart(part === 'files' ? null : 'files')}>{part === 'files' ? 'Close' : 'Show'}</Button>
                            </div>
                            {part === 'files' && (
                              <div className="more files">
                                <ul id="shipFiles">
                                  {S.files.map(f => (
                                    <li key={f.file}>
                                      <label>
                                        <Checkbox.Root aria-label={f.file} disabled={!!f.why} checked={!f.why && !exclude.includes(f.file)} onCheckedChange={(on: boolean) => { setExclude(list => on ? list.filter(x => x !== f.file) : [...list, f.file]); }} />
                                        <span title={f.file}>{f.file}{f.why && <small>left out: {f.why}</small>}</span>
                                      </label>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </li>
                        </ul>
                      )}
                      <div className="act">
                      <Button id="createBtn" disabled={!!doing || S.working || awaiting || (!S.chosen && !S.ahead) || (onlyBranch && !S.pr && S.saved)} onClick={create}>{guided ? (S.pr ? 'Send the new changes' : onlyBranch ? 'Save a copy to GitHub' : 'Send for review') : S.pr ? 'Add to the pull request' : onlyBranch ? `Save to ${branchName}` : 'Create pull request'}</Button>
                      <p className="muted" id="shipHow">
                        {S.pr ? 'Adds these changes to the open pull request.'
                          : onlyBranch ? (S.saved ? `All saved there. Change where it goes to get it into ${S.main}.` : 'Nothing is published.')
                          : guided ? 'Nothing joins the project until you say so.' : 'Nothing is merged until you say so.'}
                      </p>
                      </div>
                    </>
                  )}
                  {S.working && <p className="muted">The agent is working. Shipping waits.</p>}
                  {S.recent.length > 0 && (!toShip || fromNews.current) && (
                    <Collapsible.Root defaultOpen={fromNews.current || (!toShip && !S.pr)}>
                      <Collapsible.Trigger id="recentBtn">{S.recent.length === 1 ? 'The last merge' : `Last ${S.recent.length} merges`} into {S.main}</Collapsible.Trigger>
                      <Collapsible.Panel><Recent list={S.recent} runs={S.merged?.number === S.recent[0].number ? [] : S.runs} /></Collapsible.Panel>
                    </Collapsible.Root>
                  )}
                </>
              )}
              {S?.pr && confirming && (
                <div className="block" id="confirm">
                  <b>Merge #{S.pr.number} into {S.main}{S.targets.length > 1 && S.target.repo ? ` of ${S.target.repo}` : ''}?</b>
                  <p>{S.pr.title}</p>
                  {S.pr.version && <p>Releases <b>v{S.pr.version}</b> on GitHub with these notes.</p>}
                  <p className="merge-notes" id="mergeNotes" tabIndex={0}>{S.pr.notes || 'No release notes'}</p>
                  {guided && <p id="mergeMeans">Your changes join “{S.main}”, the version everyone works from. Taking them out again means making another change.</p>}
                  {publishes.length > 0 && <Alert tone="warning" id="publishes">Publishes on merge: {publishes.map(w => w.name).join(', ')}.</Alert>}
                  {S.step && <p id="releaseStep">Then runs your release step: <code>{S.step}</code></p>}
                  <div className="go">
                    <Button variant="secondary" disabled={!!doing} onClick={() => setConfirming(false)}>Cancel</Button>
                    <Button id="confirmMerge" disabled={!!doing || releasing} title={releasing ? 'The last release step is still running' : undefined} onClick={() => act('Merging…', '/ship/merge', { number: S.pr!.number })}>{adds}</Button>
                  </div>
                </div>
              )}
              {doing && <p className="muted" role="status">{doing}</p>}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
