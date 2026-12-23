// A newer Backstage has taken over since this page was opened: say so, and offer to load it.
// The page is stamped with the version that served it; Backstage is asked now and then which version is running.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { Button } from '../components/graphical';
import { track } from './useFeed';

const SKIPPED = 'backstage-update-skipped';
const EVERY = 30000;
const compact = { height: 28, minHeight: 0, padding: '0 var(--space-s)', flex: 'none' } as const;
const round = { width: 28, height: 28, minHeight: 0, padding: 0, borderRadius: 'var(--radius-full)', flex: 'none' } as const;

/** A short notice that puts itself away. A toast the user has to answer, like the update, is made above. */
export const say = (words: string) => toast.custom(id => (
  <div className="update" role="status">
    <p>{words}</p>
    <Button variant="ghost" style={round} aria-label="Close" title="Close" onClick={() => toast.dismiss(id)}><X size={14} aria-hidden="true" /></Button>
  </div>
), { duration: 6000 });

// The version this page was served by, and the one running now: the menu shows both, the notice acts on the difference.
let versions: { mine: string | null; running: string | null } = { mine: document.querySelector<HTMLMetaElement>('meta[name="backstage-version"]')?.content || null, running: null };
const listeners = new Set<() => void>();
const heard = (next: Partial<typeof versions>) => { versions = { ...versions, ...next }; listeners.forEach(l => l()); };
/** Which Backstage this page is, and which one is running now. They differ when an update has landed since the page opened. */
export const useVersions = () => {
  const v = useSyncExternalStore(on => { listeners.add(on); return () => { listeners.delete(on); }; }, () => versions);
  return { mine: v.mine, running: v.running, available: !!v.mine && !!v.running && v.running !== v.mine };
};

export function Update() {
  // Where the header's buttons end: the notice sits under them, lined up with their right edge.
  const [under, setUnder] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    let watched: Element | null = null;
    const watch = new ResizeObserver(() => measure());
    const measure = () => {
      const head = document.querySelector('header.top'), r = head?.querySelector('.right')?.getBoundingClientRect();
      if (!head || !r) return;
      // The header wraps when the window is narrow or its contents change: follow it.
      if (watched !== head) { watch.disconnect(); watch.observe(head); watched = head; }
      const now = { top: Math.max(0, Math.round(r.bottom)), right: Math.max(0, Math.round(document.documentElement.clientWidth - r.right)) };
      setUnder(was => (was && was.top === now.top && was.right === now.right ? was : now));
    };
    measure();
    addEventListener('resize', measure);
    addEventListener('scroll', measure, { passive: true, capture: true });
    let mine = document.querySelector<HTMLMetaElement>('meta[name="backstage-version"]')?.content || null;
    const look = async () => {
      let running: unknown;
      // While Backstage restarts it does not answer: ask again next time.
      try { running = (await (await fetch('/health', { cache: 'no-store' })).json()).version; } catch { return; }
      if (typeof running !== 'string' || !running) return;
      // A page served before pages were stamped takes the first answer as its own version.
      if (!mine) { mine = running; heard({ mine, running }); return; }
      heard({ running });
      if (running === mine || sessionStorage.getItem(SKIPPED) === running) return;
      const version = running;
      measure();
      // It stays until you answer it: a notice that left by itself would take its button with it.
      toast.custom(id => (
        <div className="update" id="update">
          <p>A new version of Backstage is ready</p>
          <Button id="updateNow" style={compact} onClick={() => { track('update'); location.reload(); }}>Update</Button>
          <Button id="updateLater" variant="ghost" style={round} aria-label="Not now" title="Not now"
            onClick={() => toast.dismiss(id)}><X size={14} aria-hidden="true" /></Button>
        </div>
        // Closed or swiped away, it is not offered again for this version in this tab.
      ), { id: 'update', duration: Infinity, onDismiss: () => sessionStorage.setItem(SKIPPED, version) });
    };
    look();
    const timer = setInterval(look, EVERY);
    const back = () => { if (document.visibilityState === 'visible') look(); };
    document.addEventListener('visibilitychange', back);
    addEventListener('focus', look);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back); removeEventListener('focus', look); removeEventListener('resize', measure); removeEventListener('scroll', measure, { capture: true }); watch.disconnect(); };
  }, []);
  const top = `calc(${under?.top ?? 0}px + var(--space-xs))`, right = `max(${under?.right ?? 0}px, var(--space-m))`;
  return <Toaster position="top-right" offset={{ top, right }} mobileOffset={{ top, right, left: right }} containerAriaLabel="Notices" />;
}
