// The shield in the top bar: where your work goes, at a glance. It reads flags and a number of days only.
import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button, Popover } from '../components/graphical';
import { small } from './Bar';

/** Set on the button itself: the theme writes its padding there, and a stylesheet cannot take it back. */
const square = { padding: 'var(--space-m)', minWidth: 0, minHeight: 0 };

type Posture = { days: number; jev: boolean; trails: boolean };

export function Shield({ sid, open, onToggle, onMore }: {
  sid?: string; open: boolean; onToggle: (open: boolean) => void; /** Open the Privacy box, and give focus back here after it. */ onMore: (from: HTMLButtonElement | null) => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [seen, setSeen] = useState<{ sid?: string; posture: Posture | null } | null>(null);
  // Looked again when the chat changes, when the card opens, and now and then, since the terminal can switch things on.
  useEffect(() => {
    let over = false;
    const look = async () => {
      let posture: Posture | null = null;
      try {
        const r = await fetch('/api/privacy?posture=1&s=' + encodeURIComponent(sid || ''));
        const j = r.ok ? await r.json() : null;
        if (typeof j?.jev === 'boolean') posture = j;
      } catch { /* shown as unreachable: nothing is claimed about an answer that never came */ }
      if (!over) setSeen({ sid, posture });
    };
    look();
    const timer = setInterval(look, 10000);
    return () => { over = true; clearInterval(timer); };
  }, [sid, open]);

  const known = seen && seen.sid === sid ? seen : null, p = known?.posture;
  const name = !known ? 'Privacy: checking' : !p ? 'Privacy: cannot reach Backstage' : p.jev ? 'Privacy: Jev is on' : p.trails ? 'Privacy: local, trails on' : 'Privacy: local only';
  return (
    <Popover.Root open={open} onOpenChange={onToggle}>
      <Popover.Trigger openOnHover delay={150} closeDelay={150}
        render={<Button ref={button} id="privacyBadge" variant="ghost" style={square} className={p?.jev ? 'shield amber' : 'shield'} aria-label={name} title={open ? undefined : name}><ShieldCheck size={16} aria-hidden="true" /></Button>} />
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={8} collisionPadding={12}>
          <Popover.Popup className="panel shield-card" id="privacyCard" aria-label="Privacy">
            {!known && <p className="muted" role="status">Checking privacy status…</p>}
            {known && !p && <p role="status">Cannot reach Backstage daemon.</p>}
            {p && (
              <>
                <Popover.Title>{p.jev ? 'Jev is on.' : p.trails ? 'Local, trails on.' : 'Local only.'}</Popover.Title>
                <p>Backstage listens on 127.0.0.1 only and deletes kept data after {p.days} days.</p>
                <dl>
                  <div><dt>Outbound</dt><dd>{p.jev ? 'Jev, to TypeSafe' : 'none'}</dd></div>
                  <div><dt>Decision trails</dt><dd>{p.trails ? 'on. Summaries go to Claude.' : 'off'}</dd></div>
                </dl>
              </>
            )}
            <Button variant="secondary" id="privacyMore" style={small} onClick={() => onMore(button.current)}>Privacy and erase</Button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
