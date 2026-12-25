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
    // That tab asks whether the chat is already on screen, so it need not open a second copy.
    const channel = new BroadcastChannel('backstage');
    channel.onmessage = e => {
      if (!e.data || !('paired' in e.data)) return;
      check();
      if (!e.data.paired || e.data.paired === sid) channel.postMessage({ here: e.data.paired });
    };
    return () => { removeEventListener('storage', stored); channel.close(); };
  }, [check, sid]);

  const pair = useCallback(async () => {
    setAsked(true);
    try { await post('/pair', { sid }); } catch { setAsked(false); }
  }, [sid]);
  return { paired, asked, pair, check };
}
