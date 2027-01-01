// What the Summary tab leads with: what changed, then what is worth your eye. How it got there is folded under.
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Collapsible } from '../components/graphical';
import { pageName } from '../../plugin/lib/page.mjs';
import { Crop, proved, Proofs } from './Proof';
import { spreadOf } from './Spread';
import { changedBox, pairAt, type Feed, type Request, type Step } from './story';

type Item = { text: string; why: string; show?: () => void };
type Go = { onStep: (i: number) => void; onPage: (route: string) => void };

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/\.$/, '');

/** Only what Backstage saw or Claude said. Nothing here is a guess about whether the work is right. */
function toCheck(D: Feed, q: Request, steps: Step[], { onStep, onPage }: Go): Item[] {
  const done = steps.at(-1)?.phase === 3;
  const out: Item[] = [];
  // An error still showing on the newest picture. One that was fixed along the way is not yours to check.
  const shot = steps.map(s => !!s.frame).lastIndexOf(true);
  if (shot >= 0 && steps[shot].broke) out.push({ text: 'An error shows on the page', why: steps[shot].error || 'On the latest picture', show: () => onStep(shot) });
  // The gate let an edit through unread. Rules it did read, or was sent to read, are not listed.
  const unread = new Set(q.rows.flatMap(r => (r.type === 'gate' && r.through ? (r.docs || []).map(d => d.name.split('/').pop()!) : [])));
  if (unread.size) out.push({ text: `Changed without reading ${[...unread].join(' and ')}`, why: 'Your rules' });
  for (const c of spreadOf(D.rows || [], q.id)?.changed || []) out.push({ text: `${pageName(c.route)} changed too`, why: 'The change reached it', show: () => onPage(c.route) });
  const skipped = done ? D.trails?.byRequest[q.id]?.not_checked : '';
  if (skipped) out.push({ text: sentence(skipped), why: 'Claude did not check this' });
  const chosen = new Set<string>();
  steps.forEach((s, i) => {
    if (!s.decision || chosen.has(s.decision)) return;
    chosen.add(s.decision);
    out.push({ text: sentence(s.decision), why: 'Claude chose this', show: () => onStep(i) });
  });
  return out;
}

/** About the whole request, wherever the timeline is. What is folded under it rewinds with the timeline. */
export function Brief({ D, q, steps, onBoth, onStep, onPage, children }: { D: Feed; q: Request; steps: Step[]; /** The whole before and after, on the canvas. */ onBoth: () => void; children: ReactNode } & Go) {
  const done = steps.at(-1)?.phase === 3;
  const pair = pairAt(q, D.rows || [], steps, steps.length - 1);
  const box = changedBox(steps);
  const changes = steps.filter(s => s.visible).length;
  const items = toCheck(D, q, steps, { onStep, onPage });
  return (
    <div className="brief">
      <section id="changed">
        <h2>What changed {changes > 0 && <small>{changes === 1 ? '1 change on screen' : `${changes} changes on screen`}</small>}</h2>
        {pair ? (
          <Button variant="ghost" className="brief-pair" style={{ display: 'block', width: '100%', height: 'auto', padding: '0 var(--space-xs)' }} title="Show before and after on the screen" onClick={onBoth}>
            <span className="proof-pair">
              <Crop frame={pair.before} box={box} label="Before" alt="The page before" />
              <Crop frame={pair.after} box={box} label="After" alt="The page after" />
            </span>
          </Button>
        ) : <p>{done ? 'Nothing on screen changed.' : 'Still working. A picture appears with the first change you can see.'}</p>}
      </section>
      <section id="check">
        <h2>What to check {items.length > 0 && <small>{items.length}</small>}</h2>
        {items.length > 0 && (
          <ul className="rows">
            {items.map(item => (
              <li key={item.why + item.text}>
                <span className="brief-item"><b title={item.text}>{item.text}</b><small>{item.why}</small></span>
                {item.show && <Button variant="secondary" style={{ height: 28, minHeight: 0, padding: '0 var(--space-s)', fontSize: 'var(--size-s)' }} aria-label={`Show: ${item.text}`} onClick={item.show}>Show</Button>}
              </li>
            ))}
          </ul>
        )}
        <Proofs rows={D.rows || []} q={q} sid={D.sid} />
        {!items.length && !proved(D.rows || [], q).length && <p>{done ? 'Nothing stands out.' : 'Nothing yet.'}</p>}
      </section>
      {/* Open while the work is going on, when the plan is what you are watching; folded once it is done. */}
      <Collapsible.Root key={`${q.id}-${done}`} defaultOpen={!done}>
        <Collapsible.Trigger id="howBtn">How it got there <ChevronDown size={14} aria-hidden="true" /></Collapsible.Trigger>
        <Collapsible.Panel keepMounted>{children}</Collapsible.Panel>
      </Collapsible.Root>
    </div>
  );
}
