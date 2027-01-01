// Comment: click the thing, say what should change. The box sits at the foot of the activity panel, where a
// conversation keeps its reply box, so it is always there and never covers the work.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Command, CornerDownLeft, Crop, MousePointerClick, Plus, Video, CircleAlert } from 'lucide-react';
import { Autocomplete, Button, Input } from '../components/graphical';
import { viewNow } from './device';
import { called, type Pick } from './pick';
import { Clip } from './Clip';
import { Delete } from './Delete';
import { any, guideWords, inWords } from './measure';
import { tryPost } from './failure';
import { fromFile, MOST, type Frame, type Shot } from './Snap';
import { Sections } from './Sections';
import type { Feed } from './story';
import { pairKey, post } from './useFeed';
import type { Measured } from './useLiveApp';

const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', marginLeft: 'auto', whiteSpace: 'nowrap', fontSize: 'var(--size-s)' } as const;

/** The longest note, in characters: room for a whole brief, not a line. The server keeps the same number. */
const NOTE_CHARS = 5000;

// Inside the box the corners follow it: its radius less its padding.
const inner = 'calc(var(--radius-m) - var(--space-xs))';
const tool = { height: 28, minHeight: 0, padding: '0 var(--space-xs)', fontSize: 'var(--size-s)', borderRadius: inner, gap: 'var(--space-xxs)' } as const;

/** Said when Send is pressed with nothing typed. */
const EMPTY = 'Say what to change, then send.';

export function Comment({ D, open, paired, onPair, pick, live, appPath, onPickChange, onPoint, onSent, shots, onShots, onSnap, snapFailed, clip, onClip, onRecord, filming, measured, onUnmeasure, draft, onDraftUsed, said, hintSlot, tried }: {
  D: Feed | null; open: boolean; paired: boolean; onPair: () => void; pick: Pick | null; live: boolean; appPath: string | null;
  /** The line above the box already says where your requests and comments stand, so the box does not repeat it. */
  said: boolean;
  onPickChange: (pick: Pick | null) => void; onPoint: () => void; onSent: () => void;
  shots: Shot[]; onShots: (shots: Shot[]) => void; onSnap: () => void; snapFailed: boolean;
  clip: Frame[]; onClip: (clip: Frame[]) => void; onRecord: () => void; filming: boolean;
  /** You tried a request and said no: what you send goes back as that answer, with the recording. */
  tried?: { id: number; req: string } | null;
  /** What you measured in your app, which goes with the comment. */
  measured: Measured | null; onUnmeasure: () => void;
  /** Words that were handed over (a token to ask about): they go in the box, ready to finish. */
  draft: string | null; onDraftUsed: () => void;
  /** The card's footer, where "this waits its turn" sits beside "Agent busy" instead of under the tools saying it twice. */
  hintSlot?: HTMLElement | null;
}) {
  const field = useRef<HTMLInputElement>(null), file = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  // Why the last send did not go, in words. The note stays in the box. While one is on its way, a second press is ignored.
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const going = useRef(false);
  // The skills installed on this computer, asked for the first time you type "/". Picked ones ride with the note.
  const [installed, setInstalled] = useState<{ name: string; about: string; where: string }[] | null>(null);
  // Notes you saved to use again. They are offered by "/" with the skills, above them.
  const [notes, setNotes] = useState<{ id: string; text: string }[]>([]);
  const [noted, setNoted] = useState('');
  useEffect(() => { if (D?.sid) fetch('/api/saved').then(r => r.json()).then(j => setNotes(j.notes || []), () => {}); }, [D?.sid, open]);
  const mirror = useRef<HTMLDivElement>(null);
  const [caret, setCaret] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  // The word being typed when it starts with "/": the text after the slash narrows the list.
  const slash = useMemo(() => { const m = /(^|\s)\/([\w.:-]*)$/.exec(text.slice(0, caret)); return m ? { at: caret - m[2].length - 1, q: m[2].toLowerCase() } : null; }, [text, caret]);
  useEffect(() => { setDismissed(false); }, [slash?.q, slash === null]);
  useEffect(() => {
    if (!slash || installed || !D?.sid) return;
    fetch(`/api/skills?s=${encodeURIComponent(D.sid)}`).then(r => r.json()).then(j => setInstalled(j.skills || []), () => setInstalled([]));
  }, [!!slash, D?.sid]);
  const offered = useMemo(() => {
    if (!slash || !installed) return [];
    const q = slash.q;
    return installed.filter(k => (k.name.toLowerCase().includes(q) || k.about.toLowerCase().includes(q)))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q))).slice(0, 40);
  }, [slash, installed]);
  const about = useMemo(() => new Map((installed || []).map(k => [k.name, k])), [installed]);
  // A saved note is listed by its id behind a newline, which no skill's name can start with.
  const mine = useMemo(() => (slash ? notes.filter(n => n.text.toLowerCase().includes(slash.q)).map(n => '\n' + n.id) : []), [slash, notes]);
  const noteOf = (value: string) => notes.find(n => '\n' + n.id === value);
  const listed = [...mine, ...offered.map(k => k.name)];
  // What is in the box, when it is a note you have saved.
  const same = notes.find(n => n.text === text.trim());
  const keepNote = async () => {
    const r = await tryPost(same ? '/saved/forget' : '/saved', same ? { id: same.id } : { text }, { 'x-backstage-key': pairKey() });
    if (!r.ok) return setFailure(r.say);
    setNotes((r.json as { notes: { id: string; text: string }[] }).notes);
    setNoted(same ? 'Forgotten.' : 'Saved. Type / to use it again.');
    field.current?.focus();
  };
  useEffect(() => setNoted(''), [text]);
  // A skill is part of the sentence: "make it calmer with /emil-design-foundations". Any "/word" that is an
  // installed skill is one, and goes along with the note by name. It is shown inline, marked, as you type.
  const pieces = useMemo(() => text.split(/((?:^|(?<=\s))\/[\w.:-]+)/), [text]);
  const inline = useMemo(() => [...new Set(pieces.filter(w => w.startsWith('/') && about.has(w.slice(1))).map(w => w.slice(1)))].slice(0, 5), [pieces, about]);
  // Choosing a skill completes the "/word" in place, with a space after it, and carries on typing from there.
  const choose = (name: string) => {
    if (!slash) return;
    const put = noteOf(name)?.text ?? `/${name} `, end = slash.at + put.length;
    setText(t => t.slice(0, slash.at) + put + t.slice(caret).replace(/^ /, ''));
    setTimeout(() => { const f = field.current; if (f) { f.focus(); f.setSelectionRange(end, end); setCaret(end); } }, 0);
  };
  // The list shows six skills and scrolls for the rest, so it never covers the screen. Six rows are measured, not assumed.
  const fit = (el: HTMLDivElement | null) => {
    const row = el?.querySelector<HTMLElement>('[role="option"]');
    if (!el || !row) return;
    const c = getComputedStyle(el);
    el.style.maxHeight = `min(var(--available-height), ${6 * row.offsetHeight + parseFloat(c.paddingTop) + parseFloat(c.paddingBottom)}px)`;
  };
  // The marked words sit behind the box and must wrap exactly as its text does.
  useLayoutEffect(() => {
    const f = field.current, m = mirror.current;
    if (!f || !m) return;
    const copy = () => { const c = getComputedStyle(f); for (const k of ['font', 'letterSpacing', 'wordSpacing', 'lineHeight', 'padding', 'textIndent', 'tabSize', 'textTransform', 'overflowWrap'] as const) m.style[k] = c[k]; m.scrollTop = f.scrollTop; };
    copy();
    const watch = new ResizeObserver(copy); watch.observe(f);
    return () => watch.disconnect();
  }, [text]);

  // The tools keep their words only while all of them fit beside the send button, whose own words change ("Send",
  // "Add to queue"). A tool is never covered or cut: when they would be, every one of them is its icon.
  const tools = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = tools.current, aim = row?.querySelector<HTMLElement>('.aim');
    if (!row || !aim) return;
    const fit = () => { row.removeAttribute('data-tight'); if (aim.scrollWidth > aim.clientWidth) row.setAttribute('data-tight', ''); };
    fit();
    const watch = new ResizeObserver(fit); watch.observe(row);
    void document.fonts.ready.then(fit);
    return () => watch.disconnect();
  });

  // What you have typed lasts through a reload, such as pressing Update. Kept by this tab only, and gone with it.
  const keptAs = D?.sid ? `backstage-draft:${D.sid}` : '';
  useEffect(() => { const was = keptAs && sessionStorage.getItem(keptAs); if (was) setText(t => t || was); }, [keptAs]);
  useEffect(() => { if (!keptAs) return; if (text) sessionStorage.setItem(keptAs, text); else sessionStorage.removeItem(keptAs); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  // Words handed over from elsewhere join what is typed, and you are left at the end of them.
  useEffect(() => {
    if (draft === null) return;
    setText(t => (t.trim() ? t.replace(/\s+$/, '') + '\n' : '') + draft);
    onDraftUsed();
    setTimeout(() => { const f = field.current; if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }, 0);
  }, [draft, onDraftUsed]);

  // Pressing Comment, pointing at something or coming back from a snap puts you in the box, ready to type.
  useEffect(() => { if (open) { setFailure(null); field.current?.focus(); } }, [open]);
  // Typing after a failed send is trying again: the reason has done its job.
  useEffect(() => setFailure(null), [text]);

  const deaf = D?.canReceive === false;
  // A busy agent finishes what it is on first, so by default a comment joins the queue.
  const busy = D?.idle === false && !deaf;
  // An idle chat is woken by a comment only while its Claude Code process is running and listening for one.
  // Conductor ends that process when a chat has been quiet for a while (waking has worked after half an hour
  // and not after an hour and a half), and nothing can wake a process that is not there. When it is not (it was restarted,
  // or has sat idle for a long time), the comment is kept and handed over with whatever you next send it.
  const asleep = !!D?.idle && D.listening === false && !deaf;
  const blocked = deaf || !paired || !D?.sid;
  // The strip above the box already counts a note nobody has heard, so it is not said again down here.
  const unheard = (D?.notes || []).filter(n => n.state === 'queued').length, parked = asleep && unheard > 0;
  // What sending will do is worth saying once there is something to send. Anything that stops you sending, or
  // means the chat cannot be reached at all, is said straight away.
  // Something to send: the main note, or a note on one of the pictures.
  const typed = !!text.trim() || shots.some(s => s.note?.trim());
  const hint = failure ? failure : deaf ? 'This chat is too old to get notes. Start a new one.' : !paired ? <>To give a note, <Button variant="ghost" id="pairHere" style={{ ...link, marginLeft: 0 }} onClick={onPair}>pair this screen</Button> first.</> : snapFailed ? 'Could not capture that. Paste a screenshot instead.' : shots.length >= MOST ? `${MOST} pictures is the most one note can carry.` : busy ? typed && <>This waits its turn. <Button variant="ghost" id="sendNow" style={{ ...link, marginLeft: 0 }} disabled={blocked} onClick={e => send(e, true)}>Run now</Button></> : asleep ? (typed || (!D?.wake?.can && (!parked || !!D?.wake?.why)) || !!D?.wake?.failed || (!!D?.wake?.running && !parked)) && (
    <span id="asleep">
      {D?.wake?.running ? 'Backstage is starting this chat…'
        : D?.wake?.can ? <>{D.wake.failed && <>Backstage could not run this chat: {D.wake.failed} </>}This chat had gone quiet, so Backstage runs it itself when you send. The work shows here{D.chat ? ', and may not appear in Conductor’s chat' : ''}.</>
        : D?.preview ? <>This is a rehearsal, with no real chat behind it, so nothing here picks your note up. Write notes for your chat in your own Backstage.</>
        : <>This chat has gone quiet{D?.chat ? ' in Conductor' : ''}, so nothing can reach it until you message it there. {D?.wake?.why ? D.wake.why + ' ' : ''}Your note is kept and goes with that message. {D?.chat && <a className="link" id="wakeLink" href={D.chat}>Open the chat</a>}</>}
    </span>
  ) : '';
  // The one hint that says what the footer is about to say again: the agent is busy and this will wait.
  const waits = !failure && !deaf && paired && !snapFailed && shots.length < MOST && busy && typed;
  const target = pick?.said || pick?.l;
  // The line about what is being talked about is only for what the pictures and the box do not already show.
  const aboutSomething = !!pick || !live || clip.length > 0 || any(measured) || shots.some(s => s.region);

  const send = async (e: FormEvent, now = false) => {
    e.preventDefault();
    // With no main note, the notes on the pictures say it, in the order they are numbered.
    const words = text.trim() || shots.map((s, i) => (s.note?.trim() ? `${i + 1}. ${s.note.trim()}` : '')).filter(Boolean).join(' ');
    if (blocked || going.current) return;
    if (!words) { setFailure(EMPTY); field.current?.focus(); return; }
    going.current = true; setSending(true);
    const sent = text;
    const sized = any(measured) ? { measure: { path: measured.path, view: measured.view, items: measured.items, guides: measured.guides } } : {};
    const spot = pick?.live ? { live: pick.live } : any(measured) ? { live: { path: measured.path } } : pick ? { pick: { sid: pick.sid, file: pick.file, layer: pick.layer } } : shots[0]?.path ? { live: { path: shots[0].path } } : live ? { live: { path: appPath || '/' } } : {};
    const picture = shots.length ? { images: shots.map(s => ({ image: s.image, region: s.region, view: s.view, scroll: s.scroll, ...(s.note?.trim() ? { note: s.note.trim() } : {}) })) } : {};
    // Shown at a desktop's, a tablet's or a phone's width: the agent is told, so it fixes the layout you were looking at.
    const seen = live ? { size: viewNow() } : {};
    try {
      const r = await tryPost('/note', { sid: D!.sid, text: words, now, ...(inline.length ? { skills: inline } : {}), ...spot, ...picture, ...sized, ...seen, ...(clip.length ? { clip, ...(tried ? { tried: tried.id } : {}) } : {}) }, { 'x-backstage-key': pairKey() });
      if (!r.ok) { setFailure(r.say); return; }
      // What you typed while it was going is not part of what went, so it stays.
      setFailure(null); setText(now => now === sent ? '' : now); onPickChange(null); onShots([]); onClip([]); onSent();
    } finally { going.current = false; setSending(false); }
  };

  // A screenshot you pasted or dropped goes along the same way as one you snapped.
  const attach = (files?: FileList) => {
    const file = [...(files || [])].find(f => f.type.startsWith('image/'));
    // Any other file is still taken, so that dropping one does not leave this screen to open it.
    if (!file) { if (files?.length) setFailure('Only pictures can go with a note.'); return !!files?.length; }
    fromFile(file).then(image => onShots([...shots, { image }]), () => setFailure('That picture could not be read. Try a PNG or JPEG.'));
    return true;
  };

  return (
    <div className="composer" id="composer">
              <form id="box" aria-label="A note on the screen" onSubmit={send}
                onPaste={e => { if (attach(e.clipboardData.files)) e.preventDefault(); }}
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); attach(e.dataTransfer.files); }}>
                {aboutSomething && (
                <div className="about" id="about">
                    <span>About</span>
                    <b>{pick ? called(target) : any(measured) ? 'what you measured' : clip.length ? 'what you recorded' : shots.filter(s => s.region).length > 1 ? `the ${shots.filter(s => s.region).length} parts you snapped` : shots.some(s => s.region) ? 'the part you snapped' : 'the screen'}</b>
                    {pick ? (
                      <Button variant="ghost" id="all" style={link} onClick={() => onPickChange(target && !pick.live ? { ...pick, layer: null, l: null } : null)}>{target ? 'Whole screen instead' : 'Clear'}</Button>
                    ) : any(measured) ? (
                      <Button variant="ghost" id="unmeasure" style={link} onClick={onUnmeasure}>Clear</Button>
                    ) : !live && !shots.length && !clip.length && (
                      <span className="or">or click something on it</span>
                    )}
                  </div>
                )}
                {/* What you last sent, and where it has got to, above the box: it is part of the conversation so far.
                    One line of it is enough, so it stays out while the queue line is there saying the same, and once the request is
                    finished (answered, stopped or changed the screen) it goes: the log and the timeline already say how it ended. */}
                <ul id="sent">
                  {(said ? [] : D?.notes || []).slice(-1).filter(n => n.state === 'held' || n.state === 'queued' || n.state === 'delivered').map((n, i) => (
                    <li key={i}><span className="said">{n.req ? <b>REQ-{n.req} </b> : null}{n.text}</span><small>{[n.measured?.length && 'With what you measured', n.clip?.length && 'With a recording', n.images && n.images.length > 1 ? `With ${n.images.length} pictures` : n.image && 'With a picture', n.state === 'held' ? 'Waiting in the wings' : n.state === 'queued' ? !parked && 'Sending' : n.state === 'delivered' ? i === 0 && 'The agent has it' : n.state === 'answered' ? 'The agent finished. Nothing on the screen changed' : n.state === 'stopped' ? 'Stopped before it finished' : 'The screen changed. Have a look'].filter(Boolean).join(' · ')}</small>{(n.state === 'held' || (n.state === 'queued' && !(parked && unheard === 1))) && <Delete what="this note" disabled={!paired} onDelete={async () => { const r = await tryPost('/note/delete', { sid: D!.sid, id: n.id }, { 'x-backstage-key': pairKey() }); if (!r.ok) setFailure(r.say); }} />}</li>
                  ))}
                </ul>
                <div className="field">
<Autocomplete.Root items={[...notes.map(n => '\n' + n.id), ...(installed || []).map(k => k.name)]} filteredItems={listed} value={text} autoHighlight
                  open={!!slash && !dismissed && listed.length > 0} onOpenChange={(next: boolean) => { if (!next) setDismissed(true); }}
                  onValueChange={(next: string, details: { reason: string }) => { if (details.reason === 'item-press') choose(next); else { setText(next); setCaret(field.current?.selectionStart ?? next.length); } }}>
                <div className="note-box">
                <div className="note-mirror" ref={mirror} aria-hidden="true">{pieces.map((w, i) => (w.startsWith('/') && about.has(w.slice(1)) ? <mark key={i}>{w}</mark> : w))}{'\u200b'}</div>
                <Autocomplete.Input id="text" aria-invalid={failure === EMPTY || undefined} aria-describedby={failure === EMPTY ? 'empty' : 'hint'} ref={field as never} render={<textarea />} style={{ background: 'transparent', boxShadow: 'none', outline: 'none', resize: 'none', padding: 'var(--space-xxs) var(--space-xs)', minHeight: 0 }} maxLength={NOTE_CHARS} aria-label="Your note" placeholder={shots.length ? `What should change in ${shots.length > 1 ? 'these pictures' : 'this picture'}?` : tried && clip.length ? 'What would you fix?' : notes.length ? 'What needs fixing? Type / for saved notes and skills.' : 'What needs fixing? Type / to pick a skill.'}
                  onScroll={e => { if (mirror.current) mirror.current.scrollTop = e.currentTarget.scrollTop; }}
                  onSelect={e => setCaret((e.currentTarget as unknown as HTMLTextAreaElement).selectionStart ?? 0)}
                  onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); (e.currentTarget as HTMLElement & { form?: HTMLFormElement }).form?.requestSubmit(); } }} />
                </div>
                {failure === EMPTY && <p id="empty" role="alert"><CircleAlert size={14} aria-hidden="true" />{EMPTY}</p>}
                <Autocomplete.Portal>
                  <Autocomplete.Positioner anchor={field} side="top" align="start" sideOffset={8} collisionPadding={12}>
                    <Autocomplete.Popup className="skill-pages" aria-label={notes.length ? 'Your saved notes, and skills on this computer' : 'Skills on this computer'} ref={fit}>
                      <Autocomplete.List>
                        {(name: string) => (
                          <Autocomplete.Item key={name} value={name}>
                            <span className="skill-name">{noteOf(name)?.text ?? name}</span>
                            <span className="skill-about">{noteOf(name) ? 'Your saved note' : about.get(name)?.about}</span>
                          </Autocomplete.Item>
                        )}
                      </Autocomplete.List>
                    </Autocomplete.Popup>
                  </Autocomplete.Positioner>
                </Autocomplete.Portal>
                </Autocomplete.Root>
                {any(measured) && (
                  <ol className="sizes" id="sizes" aria-label="What the agent will be told you measured">
                    {measured.items.map((item, i) => <li key={i}><b>{i + 1}</b> {inWords(item)}</li>)}
                    {measured.guides.map((g, i) => <li key={'g' + i}>{guideWords(g)}</li>)}
                  </ol>
                )}
                {shots.length > 0 && <Sections shots={shots} onChange={onShots} />}
                {filming && <p className="filming" id="filming" role="status">Making the pictures…</p>}
                {clip.length > 0 && <Clip frames={clip} onRemove={() => onClip([])} />}
                <div className="tools" ref={tools}>
                <div className="aim">
                  <input ref={file} type="file" accept="image/*" hidden onChange={e => { attach(e.target.files || undefined); e.target.value = ''; }} />
                  {/* Every way to aim a note is one press: a picture, Spotlight, a snapped section, a recording. */}
                  <Button variant="ghost" id="attach" style={{ ...tool, width: 28, padding: 0 }} className="plus" aria-label="Attach a picture" title="Attach a picture from your computer" disabled={blocked || shots.length >= MOST} onClick={() => file.current?.click()}><Plus size={14} aria-hidden="true" /></Button>
                  {live && <Button variant="ghost" id="point" style={tool} title="Click something in your app to say what you mean" onClick={onPoint}><MousePointerClick size={14} aria-hidden="true" /><span className="label">Spotlight</span></Button>}
                  <Button variant="ghost" id="snap" style={tool} title="Drag a box to send a picture of one section" disabled={blocked || shots.length >= MOST} onClick={onSnap}><Crop size={14} aria-hidden="true" /><span className="label">{shots.length ? 'Snap another' : 'Snap'}</span></Button>
                  {live && <Button variant="ghost" id="recordBtn" style={tool} title={clip.length ? 'Record again, in place of this recording' : 'Use your app. Backstage keeps a picture of each step'} disabled={blocked || filming} onClick={onRecord}><Video size={14} aria-hidden="true" /><span className="label">Record</span></Button>}
                </div>
                  <span className="sends">
                    {!!text.trim() && !slash && <Button variant="ghost" id="saveNote" type="button" style={tool} disabled={blocked} title={same ? 'Remove this from your saved notes' : 'Keep this note, to use again with /'} onClick={keepNote}>{same ? 'Forget note' : 'Save to reuse'}</Button>}
                    <Button id="send" type="submit" disabled={blocked || sending} title="Cmd+Enter" style={{ height: 32, minHeight: 0, padding: '0 var(--space-m)', borderRadius: inner }}>{sending ? 'Sending…' : busy ? 'Add to queue' : asleep && !D?.wake?.can ? 'Save for the chat' : 'Send comment'}<span className="keys" aria-hidden="true"><i><Command size={12} /></i><i><CornerDownLeft size={12} /></i></span></Button>
                  </span>
                </div>
                </div>
                {/* While the agent is busy the footer already says so, so the hint joins it there. */}
                <span id="hint" role={noted ? 'status' : undefined}>{noted || (!(waits && hintSlot) && failure !== EMPTY && hint)}</span>
                {waits && hintSlot && createPortal(hint, hintSlot)}
              </form>
    </div>
  );
}
