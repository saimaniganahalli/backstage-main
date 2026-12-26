// Whether Backstage is connected to your running app, and the way to connect it: say where the app runs.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Input, Popover } from '../components/graphical';
import { dismissing } from './panel';
import type { Feed } from './story';
import { pairKey, post } from './useFeed';
import { Alert } from './Alert';
import { DOWN } from './failure';

const link = { height: 'auto', minHeight: 0, padding: 0, background: 'transparent', textDecoration: 'underline', fontSize: 'var(--size-s)', alignSelf: 'flex-start' } as const;

export function Connect({ D, connected, address, open, paired, onToggle, onChanged }: {
  D: Feed | null; connected: boolean; address: string | null; open: boolean; paired: boolean;
  onToggle: (open: boolean) => void; onChanged: () => void;
}) {
  const chip = useRef<HTMLButtonElement>(null), field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok: boolean; text: string } | null>(null);
  const given = D?.setup?.server?.how === 'config.url';
  const [starting, setStarting] = useState(false);
  // Offered only while nothing answers, and only when Backstage can tell how this project starts its app.
  const how = !connected && paired ? D?.setup?.start || null : null;

  useEffect(() => { if (open) { setText(D?.setup?.server?.url || ''); setSaid(null); } }, [open]);

  const connect = async (url: string) => {
    if (!D?.sid) return;
    setBusy(true);
    try {
      const r = await post('/app', { sid: D.sid, url }, { 'x-backstage-key': pairKey() }), j = await r.json();
      setSaid(!r.ok ? { ok: false, text: j.error }
        : j.up ? { ok: true, text: `Connected to ${j.host}.` }
        : j.set ? { ok: false, text: `Saved, but nothing answers at ${j.host} yet. It connects once your app runs there.` }
        : { ok: false, text: 'Your app is not connected: nothing is running from this project. Start it, or say where it runs.' });
      if (r.ok && !url) setText(j.app || '');
    } catch { setSaid({ ok: false, text: DOWN }); }
    setBusy(false);
    onChanged();
  };

  // The app is not running: start it with the project's own command. Backstage works out what that is.
  const start = async () => {
    if (!D?.sid) return;
    setBusy(true); setStarting(true); setSaid(null);
    try {
      const r = await post('/app/start', { sid: D.sid }, { 'x-backstage-key': pairKey() }), j = await r.json();
      setSaid(!r.ok ? { ok: false, text: j.error }
        : j.up ? { ok: true, text: j.already ? `Your app was already running. Connected to ${j.host}.` : `Started. Connected to ${j.host}.` }
        : j.at ? { ok: false, text: `Your app started at ${j.at}, not ${j.want}. Press Connect to use it.` }
        : { ok: false, text: 'Started, but nothing answers yet. It connects once your app is up.' });
      if (r.ok && j.at) setText(`http://${j.at}`);
    } catch { setSaid({ ok: false, text: DOWN }); }
    setBusy(false); setStarting(false);
    onChanged();
  };

  return (
    <>
      {/* Healthy, it is a dot: there is nothing to read. Not connected, it says so in words. */}
      <button type="button" ref={chip} className={connected ? 'chip quiet' : 'chip off'} id="syncChip" aria-expanded={open}
        title={connected ? `Backstage is connected to your app${address ? ` at ${address}` : ''}.` : 'Your app is not connected. Press to connect it.'}
        onClick={() => onToggle(!open)}>{connected ? <span className="sr">Connected</span> : 'Not connected'}</button>
      <Popover.Root open={open} onOpenChange={dismissing(onToggle, chip)}>
        <Popover.Portal>
          <Popover.Positioner anchor={chip} side="bottom" align="start" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel connect" id="connect" initialFocus={field} aria-label="Your app">
              <Popover.Title>Your app</Popover.Title>
              <p id="connectSays">
                {connected ? `Backstage is connected to your app${address ? ` at ${address}` : ''}, so the canvas shows the real thing.`
                  : 'Your app is not connected. Start it, or say where it runs.'}
              </p>
              {how && (
                <div className="start">
                  <Button id="appStart" disabled={busy} onClick={start}>{starting ? 'Starting your app…' : 'Start my app'}</Button>
                  <p className="muted" id="appStartHow">Runs {how} in this project.</p>
                </div>
              )}
              <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (text.trim()) connect(text.trim()); }}>
                <label htmlFor="appUrl">Where your app runs</label>
                <div className="go">
                  <Input id="appUrl" ref={field} placeholder="http://localhost:3000" value={text} onChange={e => setText(e.target.value)} disabled={!paired} />
                  {/* One main button a panel: while the app can be started, that is the main one. */}
                  <Button id="appConnect" type="submit" variant={how ? 'secondary' : undefined} disabled={!paired || busy || !text.trim()}>Connect</Button>
                </div>
              </form>
              {said && (said.ok ? <p className="muted" id="connectResult" role="status">{said.text}</p> : <Alert tone="warning" live id="connectResult">{said.text}</Alert>)}
              {given && paired && <Button variant="ghost" id="appAuto" style={link} disabled={busy} onClick={() => connect('')}>Find my app for me instead</Button>}
              {!paired && <p className="muted">Pair this screen to change this.</p>}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
