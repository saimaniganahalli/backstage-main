// What the daemon knows, refreshed as it changes, and which request and step you are looking at.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { split, stepsOf, type Feed } from './story';

// The chat named in the address, when the link points at one.
let wanted = decodeURIComponent((location.pathname.match(/^\/[st]\/(.+)$/) || [])[1] || '');
// `ws-…` names a project rather than one chat, so the answer is whichever chat is newest there.
const onlyChat = wanted.startsWith('ws-') ? '' : wanted;

export const pairKey = () => localStorage.getItem('backstage-key') || '';
export const post = (path: string, body: object, headers: Record<string, string> = {}) =>
  fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-backstage': '1', ...headers }, body: JSON.stringify(body) }).then(notePaired);
/** A refusal can mean this browser's key was dropped since it was last checked. usePaired looks again. */
const notePaired = (r: Response) => { if (r.status === 403) dispatchEvent(new Event('backstage-refused')); return r; };

/**
 * Say that a feature was used, to count it (usage.mjs). Only its name goes; it is dropped if this screen is not
 * paired or Backstage does not answer, and it never gets in the way of what was pressed.
 */
export const track = (feature: string) => {
  if (!pairKey()) return;
  fetch('/usage', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json', 'x-backstage': '1', 'x-backstage-key': pairKey() }, body: JSON.stringify({ feature }) }).catch(() => {});
};

export function useFeed() {
  const [D, setD] = useState<Feed | null>(null);
  const [offline, setOffline] = useState(false);
  // The address names a chat Backstage has nothing for: erased, or older than it keeps.
  const [missing, setMissing] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const [follow, setFollow] = useState(true);
  const [position, setPosition] = useState(0);

  const requests = useMemo(() => split(D?.rows || []), [D]);
  const q = requests.find(x => x.id === chosen);
  const latest = !!q && requests.at(-1)?.id === chosen;
  const steps = useMemo(() => (D && q ? stepsOf(q, latest, D) : []), [D, q, latest]);
  const at = follow ? Math.max(0, steps.length - 1) : Math.max(0, Math.min(steps.length - 1, position));

  const rev = useRef<string | number>(-1), newest = useRef<number | undefined>(undefined), retake = useRef(false), now = useRef(chosen);
  now.current = chosen;
  // One poll at a time, and none for a tab you cannot see. `asked` counts refreshes, so an answer to an older question is dropped.
  const busy = useRef(false), asked = useRef(0);

  const tick = useCallback(async () => {
    if (document.hidden || busy.current) return;
    busy.current = true;
    const mine = asked.current;
    try {
      const j: Feed = await (await fetch(`/api/feed?s=${encodeURIComponent(wanted)}&pin=1&full=1&rev=${rev.current}`)).json();
      setOffline(false);
      if (mine !== asked.current) return;
      if (j.same) return;
      setMissing(!!onlyChat && j.sid !== onlyChat);
      if (!j.sid || (onlyChat && j.sid !== onlyChat)) return;
      // The bare address keeps to the project it first shows, so a note never follows another one's work.
      if (!wanted && location.pathname === '/' && j.project) { history.replaceState(history.state, '', `/s/${j.project}${location.search}`); wanted = j.project; }
      rev.current = j.rev;
      setD(j);
      const list = split(j.rows || []);
      if (!list.length) return;
      const last = list.at(-1)!.id, was = retake.current ? null : now.current;
      // A new request takes over the screen if you were watching the last one.
      if (was === null || !list.some(x => x.id === was) || (was === newest.current && last !== newest.current)) {
        setChosen(last);
        setFollow(true);
      }
      retake.current = false;
      newest.current = last;
    } catch { setOffline(true); }
    finally { busy.current = false; }
  }, []);

  useEffect(() => {
    tick();
    const timer = setInterval(tick, 800);
    // Back on the tab: ask at once, not at the next beat.
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [tick]);

  const refresh = useCallback(() => { rev.current = -1; asked.current++; tick(); }, [tick]);
  // What was on screen has been erased. The feed stays on this chat, so it is dropped here rather than waited for.
  const forget = useCallback(() => { setD(null); setChosen(null); setFollow(true); newest.current = undefined; refresh(); }, [refresh]);
  // Look at one step and stay there.
  const goTo = useCallback((i: number) => { setFollow(false); setPosition(i); }, []);
  const choose = (id: number) => {
    setChosen(id);
    setPosition(0);
    setFollow(requests.at(-1)?.id === id);
  };
  // "Now" is the newest request, wherever you were looking from, and then its latest step.
  const jumpToNow = () => {
    const last = requests.at(-1)?.id;
    if (last !== undefined && last !== chosen) choose(last);
    setFollow(true);
  };

  // After you send a comment, go to wherever the work happens next.
  const takeNext = () => { retake.current = true; setFollow(true); refresh(); };

  return { D, offline, missing, requests, chosen, choose, latest, steps, at, follow, goTo, jumpToNow, refresh, forget, takeNext };
}
