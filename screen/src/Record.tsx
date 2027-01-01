// Plan, decisions, contracts: everything up to the step you are looking at.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Check, Diamond, Info } from 'lucide-react';
import { Button, Progress, ScrollArea, Tabs } from '../components/graphical';
import { Activity } from './ActivityLog';
import { DocCard, type Doc } from './DocCard';
import { Step as PlanStep, Steps } from './Steps';
import { Knew, Screens, Trail } from './Insight';
import { planProgress, type Entry, type Feed, type PlanItem, type Request, type Step } from './story';

// A list row is the theme's ghost button, laid out as a line of text rather than a pill.
export const rowStyle: CSSProperties = {
  width: '100%', height: 'auto', minHeight: 0, justifyContent: 'flex-start', textAlign: 'left', whiteSpace: 'normal',
  padding: 'var(--space-xs)', borderRadius: 'var(--radius-s)',
};

// A step's title is the theme's ghost button laid out as plain text: pressing it goes to where the plan was written.
const stepTitle: CSSProperties = { height: 'auto', minHeight: 0, padding: 0, justifyContent: 'flex-start', textAlign: 'left', whiteSpace: 'normal', font: 'inherit', color: 'inherit', background: 'transparent' };

import { Brief } from './Brief';

type Item = { i: number; mark: ReactNode; text: string; state?: string; file?: string };

function List({ items, onStep }: { items: Item[]; onStep: (i: number) => void }) {
  return (
    <ul>
      {items.map((item, k) => (
        <li key={k} className={item.state || undefined}>
          <Button variant="ghost" style={rowStyle} onClick={() => onStep(item.i)}>
            <span className="entry">
              <span className="mark" aria-hidden="true">{item.mark}</span>
              <span className="words" title={item.text}>
                <span className="clamp">{item.text}</span>
                {item.file && <span className="file">{item.file}</span>}
              </span>
            </span>
          </Button>
        </li>
      ))}
    </ul>
  );
}

const icon = { size: 14, 'aria-hidden': true } as const;

export function Record({ onBoth, onPage, screen, head, note, foot, next, D, q, steps, at, follow, working, onStep, onScreen }: { /** The whole before and after, on the canvas. */ onBoth: () => void; /** Another page the change reached, on the canvas. */ onPage: (route: string) => void; /** A window too small for both: the canvas is one more tab, and this says whether it is the one showing. */ screen?: { on: boolean; set: (on: boolean) => void }; head?: ReactNode; /** A line under the header that stays in view. */ note?: ReactNode; foot?: ReactNode; /** Under Done in the log: what there is to do next. */ next?: ReactNode; D: Feed | null; q?: Request; steps: Step[]; at: number; follow: boolean; working: boolean; onStep: (i: number) => void; onScreen: (route: string) => void }) {
  const [tab, setTab] = useState(() => localStorage.getItem('backstage-tab') || 'activity');
  const choose = (value: string) => {
    screen?.set(value === 'screen');
    if (value !== 'screen') { setTab(value); localStorage.setItem('backstage-tab', value); }
  };
  const shown = screen?.on ? 'screen' : tab;
  const seen = steps.slice(0, at + 1);

  const pi = seen.map(s => !!s.plan).lastIndexOf(true), progress = planProgress(steps, at);
  const finished = progress.filter(p => p.state === 'done').length;

  const decided: Item[] = [], said = new Set<string>();
  const once = (k: string) => !said.has(k) && !!said.add(k);
  // Everything written to one file, up to this step, is one document.
  const logs = new Map<string, Doc>(), rules = new Map<string, Doc>();
  const add = (docs: Map<string, Doc>, r: Entry, step: number) => {
    const doc = docs.get(r.file) || { file: r.file, date: r.date, who: r.who, entries: [], body: '', step };
    if (!doc.entries.includes(r.text)) doc.entries.push(r.text);
    if (r.body && !doc.body.includes(r.body)) doc.body += (doc.body ? '\n\n' : '') + r.body;
    doc.step = step;
    docs.set(r.file, doc);
  };
  seen.forEach((s, i) => {
    if (s.decision && once(s.decision)) decided.push({ i, mark: <Diamond {...icon} />, text: s.decision });
    for (const r of s.records || []) add(r.kind === 'log' ? logs : rules, r, i);
  });
  const count = decided.length + [...logs.values()].reduce((n, d) => n + d.entries.length, 0);
  const over = steps[at]?.phase === 3;

  return (
    <aside className="record" id="record" aria-label="Activity and summary">
      <Tabs.Root value={shown} onValueChange={(value: unknown) => choose(String(value))} className="record-tabs">
        <div className="record-head">
          {head}
          <Tabs.List aria-label="What to show">
            {screen && <Tabs.Tab value="screen" id="tabScreen">Screen</Tabs.Tab>}
            <Tabs.Tab value="activity" id="tabActivity">Activity</Tabs.Tab>
            <Tabs.Tab value="summary" id="tabSummary">Summary</Tabs.Tab>
          </Tabs.List>
        </div>
        {note}
      {shown === 'screen' ? null : shown === 'activity' ? (
        D && q ? <Activity D={D} q={q} steps={steps} at={at} follow={follow} working={working} onStep={onStep} onScreen={onScreen} next={next} /> : <div className="none" id="none"><Info size={18} aria-hidden="true" /><span>Nothing has been asked in this chat yet. Ask Claude for a change and it shows here as it happens.</span></div>
      ) : (
      <ScrollArea.Root className="record-scroll">
        <ScrollArea.Viewport>
          <ScrollArea.Content>
            {D && q && <Brief D={D} q={q} steps={steps} onBoth={onBoth} onStep={onStep} onPage={onPage}>
            <section>
              <h2>Plan {progress.length > 0 && <small id="planN">{finished} of {progress.length} done</small>}</h2>
              {progress.length > 0 && (
                <Progress.Root className="plan-bar" value={finished} max={progress.length} aria-label="Plan progress">
                  <Progress.Track><Progress.Indicator /></Progress.Track>
                </Progress.Root>
              )}
              <div id="plan">
                {progress.length ? (
                  <Steps>
                    {progress.map((p, k) => (
                      <PlanStep key={k} n={k + 1} state={p.state} className={`plan-${p.state}`} note={p.state === 'missed' ? 'Nothing shows this was done' : undefined}
                        title={<Button variant="ghost" style={stepTitle} onClick={() => onStep(pi)}>{p.text}</Button>} />
                    ))}
                  </Steps>
                ) : <p>No plan written yet.</p>}
              </div>
            </section>
            {D && q && <section><h2>What it knew</h2><Knew D={D} q={q} until={steps[at]?.t ?? Infinity} /></section>}
            {D && q && <section><h2>How it decided</h2><Trail D={D} q={q} finished={over} /></section>}
            <section><h2>Screens changed</h2><Screens steps={steps} at={at} onOpen={onScreen} /></section>
            <section>
              <h2>Decisions <small id="decN">{count + [...rules.values()].length || ''}</small></h2>
              <div id="decisions">
                {[...logs.values()].map(d => <DocCard key={d.file} doc={d} verb="Written to" onStep={onStep} />)}
                {decided.length > 0 && <List items={decided} onStep={onStep} />}
                <div id="contracts">{[...rules.values()].map(d => <DocCard key={d.file} doc={d} verb="Changed in" onStep={onStep} />)}</div>
                {!count && !rules.size && <p>None yet.</p>}
              </div>
            </section>
            </Brief>}
          </ScrollArea.Content>
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar><ScrollArea.Thumb /></ScrollArea.Scrollbar>
      </ScrollArea.Root>
      )}
      </Tabs.Root>
      {foot}
    </aside>
  );
}
