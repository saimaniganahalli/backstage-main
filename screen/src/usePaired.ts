// Whether this browser may comment, snap and ship, and a way to ask for that without leaving the screen.
import { useCallback, useEffect, useState } from 'react';
import { pairKey, post } from './useFeed';

export function usePaired(sid?: string) {
  const [paired, setPaired] = useState<boolean | null>(null);
  const [asked, setAsked] = useState(false);
  const check = useCallback(async () => {
    try {
      const j = await (await fetch('/api/paired', { headers: { 'x-backstage-key': pairKey() } })).json();
      // A preview lets anyone try everything, so it needs no key of its own: a stand-in keeps the rest working.
      if (j.preview && !pairKey()) localStorage.setItem('backstage-key', 'preview'.padEnd(32, '-'));
      setPaired(!!pairKey() && j.ok);
    }
    catch { setPaired(false); }
  }, []);

  useEffect(() => {
    check();
    // Pairing finishes in a tab Backstage opens itself. The key it leaves is shared with this one.
    const stored = (e: StorageEvent) => { if (e.key === 'backstage-key') check(); };
    addEventListener('storage', stored);
    // Paired five browsers since this one? Its key is gone, and it should offer to pair again.
    addEventListener('backstage-refused', check);
    // That tab asks whether the chat is already on screen, so it need not open a second copy.
    const channel = new BroadcastChannel('backstage');
    channel.onmessage = e => {
      if (!e.data || !('paired' in e.data)) return;
      check();
      if (!e.data.paired || e.data.paired === sid || location.pathname === `/s/${e.data.paired}`) channel.postMessage({ here: e.data.paired });
    };
    return () => { removeEventListener('storage', stored); removeEventListener('backstage-refused', check); channel.close(); };
  }, [check, sid]);

  const pair = useCallback(async () => {
    // Backstage's own window pairs itself. A link would open in another browser and pair that one.
    const own = (window as { backstageWindow?: { pair: () => Promise<string | null> } }).backstageWindow;
    if (own) {
      const key = await own.pair().catch(() => null);
      if (key) localStorage.setItem('backstage-key', key);
      return check();
    }
    setAsked(true);
    try { await post('/pair', { sid }); } catch { setAsked(false); }
  }, [sid, check]);
  return { paired, asked, pair, check };
}
