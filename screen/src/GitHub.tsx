// Keeping an eye on GitHub: what main took in, how its deploy went, and saying so without being asked.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Button } from '../components/graphical';
import { pairKey } from './useFeed';
import { Alert } from './Alert';

// What GitHub did with one of the project's own jobs. The job's name is GitHub's, so it is quoted, and each
// link says where it goes.
export const RAN = {
  running: { says: (job: string) => `GitHub is running “${job}”…`, link: 'Watch it run' },
  worked: { says: (job: string) => `“${job}” finished.`, link: 'View the run' },
  failed: { says: (job: string) => `“${job}” failed.`, link: 'See why' },
  cancelled: { says: (job: string) => `“${job}” was cancelled.`, link: 'View the run' },
};
export type Run = { name: string; url: string; state: keyof typeof RAN };
export type Merge = { number: number; title: string; url: string; at: number; by: string | null; files: number; changes: string[]; here: boolean; mine: boolean };
export type Watch = { main: string; files: number; ahead: number; behind: number; stale?: boolean; pr: null | { number: number; blocked: string | null }; recent: Merge[]; runs: Run[] };
export type News = { merges: Merge[]; runs: Run[]; after?: Merge };

const DAY = 86400000;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export function ago(at: number, now = Date.now()) {
  const minutes = Math.round((now - at) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${plural(minutes, 'minute')} ago`;
  if (minutes < 1440) return `${plural(Math.round(minutes / 60), 'hour')} ago`;
  if (minutes < 2880) return 'yesterday';
  if (minutes < 20160) return `${Math.round(minutes / 1440)} days ago`;
  return 'on ' + new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

// What you have already been told about, kept per project so a reload does not tell you again.
type Seen = { at: number; runs: string[]; first?: boolean };
const slot = (ws: string) => `backstage-github:${ws}`;
function recall(ws: string): Seen {
  try { const s = JSON.parse(localStorage.getItem(slot(ws)) || ''); if (typeof s.at === 'number') return { at: s.at, runs: s.runs || [] }; } catch { /* nothing kept yet */ }
  // The first time, the last day is news; anything older is history.
  return { at: Date.now() - DAY, runs: [], first: true };
}
const finished = (runs: Run[]) => runs.filter(r => r.state !== 'running').map(r => r.url + r.state);

// Looks once a minute while this screen is the one you are looking at. `looking` is Ship being open:
// whatever arrives then has been seen.
export function useGitHub(sid: string | undefined, ws: string | undefined, looking: boolean) {
  const [W, setW] = useState<Watch | null>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  const last = useRef(0), open = useRef(looking);
  open.current = looking;
  useEffect(() => { setW(null); setSeen(ws ? recall(ws) : null); }, [ws]);

  const note = useCallback((w: Watch) => {
    if (!ws) return;
    setSeen(was => {
      const next = { at: Math.max(was?.at ?? 0, ...w.recent.map(m => m.at)), runs: finished(w.runs) };
      localStorage.setItem(slot(ws), JSON.stringify(next));
      return next;
    });
  }, [ws]);

  const look = useCallback(async (seeing = false) => {
    if (!sid || !pairKey() || document.visibilityState !== 'visible') return;
    if (!seeing && Date.now() - last.current < 5000) return;
    last.current = Date.now();
    try {
      const r = await fetch(`/api/ship/watch?s=${encodeURIComponent(sid)}`, { headers: { 'x-backstage-key': pairKey() } });
      if (!r.ok) return;
      const w: Watch & { none?: string } = await r.json();
      if (w.none) return setW(null);
      setW(w);
      if (seeing || open.current) note(w);
    } catch { /* Backstage is not reachable: the feed already says so */ }
  }, [sid, note]);

  useEffect(() => {
    const again = () => { look(); };
    again();
    const timer = setInterval(again, 60000);
    document.addEventListener('visibilitychange', again);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', again); };
  }, [look]);
  // Opening Ship, and closing it, are both moments when what GitHub has is on screen.
  const opened = useRef(looking);
  useEffect(() => { if (opened.current !== looking) { opened.current = looking; look(true); } }, [looking, look]);

  let news: News | null = null;
  if (W && seen && !looking) {
    const merges = W.recent.filter(m => m.at > seen.at);
    const recent = !seen.first || (W.recent[0]?.at ?? 0) > seen.at;
    const runs = recent ? W.runs.filter(r => r.state !== 'running' && !seen.runs.includes(r.url + r.state)) : [];
    if (merges.length) news = { merges, runs: W.runs };
    else if (runs.length) news = { merges, runs, after: W.recent[0] };
  }
  return { W, news, look, dismiss: () => { if (W) note(W); } };
}

export function Runs({ runs }: { runs: Run[] }) {
  return (
    <>
      {runs.map(r => {
        const link = <a href={r.url} target="_blank" rel="noopener" aria-label={`${RAN[r.state].link}: ${r.name}`}>{RAN[r.state].link} <ExternalLink size={13} aria-hidden="true" /></a>;
        return r.state === 'failed' ? <Alert key={r.url} tone="error">{RAN[r.state].says(r.name)} {link}</Alert> : <p key={r.url}>{RAN[r.state].says(r.name)} {link}</p>;
      })}
    </>
  );
}

// Said once, under the Ship button, when something lands on GitHub that you have not been shown.
export function Notice({ news, main, onSee, onDismiss }: { news: News; main: string; onSee: () => void; onDismiss: () => void }) {
  const missing = news.merges.filter(m => !m.here).map(m => '#' + m.number);
  return (
    <div className="news" id="shipNews" role="status">
      {news.merges.length > 0 ? (
        <>
          <b>Merged into {main} on GitHub</b>
          <ul>{news.merges.slice(0, 3).map(m => <li key={m.number}>#{m.number} {m.title}</li>)}</ul>
          {news.merges.length > 3 && <p className="muted">and {news.merges.length - 3} more</p>}
        </>
      ) : news.after && <b>After #{news.after.number} was merged</b>}
      <Runs runs={news.runs} />
      {missing.length > 0 && <p className="muted">Your branch does not have {missing.join(', ')} yet.</p>}
      <div className="go">
        <Button variant="ghost" id="dismissNews" onClick={onDismiss}>Dismiss</Button>
        <Button variant="secondary" id="seeNews" onClick={onSee}>See what changed</Button>
      </div>
    </div>
  );
}

// What main took in lately: who, when, how much, and in plain words what, when the pull request says.
export function Recent({ list, runs }: { list: Merge[]; runs: Run[] }) {
  return (
    <ul className="recent" id="recent">
      {list.map((m, i) => (
        <li key={m.number}>
          <a href={m.url} target="_blank" rel="noopener">#{m.number} {m.title} <ExternalLink size={13} aria-hidden="true" /></a>
          <small>Merged {ago(m.at)}{m.by ? ` by ${m.by}` : ''} · {plural(m.files, 'file')}{m.here ? '' : ' · not in your branch yet'}</small>
          {m.changes.length > 0 && <ul className="reasons">{m.changes.map(c => <li key={c}>{c}</li>)}</ul>}
          {i === 0 && <Runs runs={runs} />}
        </li>
      ))}
    </ul>
  );
}
