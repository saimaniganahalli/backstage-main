// Agents: every chat Backstage has seen lately in this project, and what each one is doing. The button
// shows the moving blocks whenever anything is running, so one look answers "is anything still going?".
import { useEffect, useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import { Button, Popover } from '../components/graphical';
import { dismissing } from './panel';
import { Blocks } from './Blocks';
import { tags } from './Queue';

type Agent = {
  sid: string; project: string; ws: string; branch: string | null; state: 'running' | 'queued' | 'paused' | 'completed';
  why: 'hold' | 'silent' | 'stopped' | null; background: boolean; twice: boolean; quiet: boolean;
  what: { n: number | null; ns?: number[]; text: string } | null; since: number; heard: number; waiting: number;
};
const GROUPS = [['running', 'Running'], ['queued', 'Queued'], ['paused', 'Paused'], ['completed', 'Completed']] as const;
const some = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** "just now", "12 min", "2 h 5 min" */
const lasted = (ms: number) => { const m = Math.round(ms / 60000); return m < 1 ? 'under a minute' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
const clock = (t: number, now: number) => {
  const d = new Date(t), time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return new Date(now).toDateString() === d.toDateString() ? time : `${d.toLocaleDateString([], { weekday: 'short' })} ${time}`;
};

// What an agent is doing, in a sentence.
function says(a: Agent, now: number) {
  const more = a.waiting && a.state !== 'queued' ? ` · ${some(a.waiting, 'note')} waiting` : '';
  if (a.state === 'running') {
    const silent = now - a.heard > 3 * 60000 ? `, quiet for ${lasted(now - a.heard)}` : '';
    return `${a.background ? 'Backstage is running it' : 'Working'} for ${lasted(now - a.since)}${silent}${more}`;
  }
  if (a.state === 'queued') return `${some(a.waiting, 'note')} waiting since ${clock(a.since, now)}${a.quiet ? ', and the chat has gone quiet' : ''}`;
  if (a.state === 'paused') return (a.why === 'hold' ? 'Waiting for your OK on a change' : a.why === 'silent' ? `Stopped without finishing, last heard ${clock(a.heard, now)}` : `You stopped it at ${clock(a.heard, now)}`) + more;
  return `Finished ${clock(a.heard, now)}`;
}

export function Agents({ ws, sid, busy, open, onToggle }: { /** The folder on screen: only its project's chats are listed. */ ws?: string; sid?: string; /** Whether the chat on screen is working: when that changes, look again at once. */ busy?: boolean; open: boolean; onToggle: (open: boolean) => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const [list, setList] = useState<Agent[] | null>(null);
  const [now, setNow] = useState(Date.now());
  // Asked every couple of seconds, and at once when the chat on screen starts or stops, so the button is never stale.
  useEffect(() => {
    let over = false;
    const look = async () => { if (!ws) return; try { const j = await (await fetch('/api/agents?ws=' + encodeURIComponent(ws))).json(); if (!over) { setList(j.agents || []); setNow(j.now || Date.now()); } } catch { /* the screen already says when Backstage is not running */ } };
    look();
    const timer = setInterval(look, 2000);
    return () => { over = true; clearInterval(timer); };
  }, [ws, open, busy]);

  const count = (state: Agent['state']) => (list || []).filter(a => a.state === state).length;
  const running = count('running'), queued = count('queued'), paused = count('paused');
  const brief = running ? `${running} running` : queued ? `${queued} queued` : paused ? `${paused} paused` : '';
  return (
    <>
      <Button id="agentsBtn" ref={button} variant="secondary" aria-label={brief ? `Agents, ${brief}` : 'Agents'} aria-expanded={open} title="Every agent in this project, and what it is doing" onClick={() => onToggle(!open)}>
        {running > 0 ? <Blocks inline /> : <Bot size={16} aria-hidden="true" />}
        <span className="word">Agents</span>{brief && <small id="agentsBrief">{brief}</small>}
      </Button>
      <Popover.Root open={open} onOpenChange={dismissing(onToggle, button)}>
        <Popover.Portal>
          <Popover.Positioner anchor={button} side="bottom" align="end" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel agents" id="agents" aria-label="Agents">
              <Popover.Title>Agents</Popover.Title>
              {!list && <p className="muted" id="agentsLooking" role="status">Looking for agents…</p>}
              {list && !list.length && <p className="muted" id="noAgents">Nothing in this project in the last day. Ask Claude for something and it shows up here.</p>}
              {GROUPS.map(([state, title]) => {
                const these = (list || []).filter(a => a.state === state), shown = state === 'completed' ? these.slice(0, 6) : these;
                if (!these.length) return null;
                return (
                  <section key={state} data-state={state}>
                    <h3>{title} <small>{these.length}</small></h3>
                    <ul>
                      {shown.map(a => (
                        <li key={a.sid}>
                          <a className="agent" href={`/s/${encodeURIComponent(a.sid)}`} aria-current={a.sid === sid ? 'true' : undefined}>
                            <span className="mark">{a.state === 'running' ? <Blocks inline /> : <span className={`pill-dot ${a.state === 'completed' ? 'done' : a.state === 'paused' ? 'bad' : ''}`} aria-hidden="true" />}</span>
                            <span className="who"><b>{a.project}</b>{a.branch && <span className="branch">{a.branch}</span>}{a.sid === sid && <span className="chip chip-tag">On stage</span>}</span>
                            <span className="what">{a.what ? <>{a.what.n ? `${tags(a.what)} · ` : ''}{a.what.text}</> : 'Your request'}</span>
                            <span className="says">{says(a, now)}{a.twice && ' · also open in Conductor'}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                    {these.length > shown.length && <p className="muted">and {these.length - shown.length} more from the last day</p>}
                  </section>
                );
              })}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
