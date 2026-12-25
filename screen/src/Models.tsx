// Models: which one does the work best. One small card for each model, the busiest first, and one sentence on
// what the two busiest can honestly be said to show. It reads what Backstage already keeps, so nothing is new to record.
import { useEffect, useState, type RefObject } from 'react';
import { Popover } from '../components/graphical';
import { dismissing } from './panel';
import { Alert } from './Alert';
import { modelName } from './spend';
import { card, verdict, type Models as Data } from './compare';

const MOST = 4;

// It opens from the Backstage menu in the header, so it is placed under that button.
export function Models({ open, onToggle, anchor }: { open: boolean; onToggle: (open: boolean) => void; anchor: RefObject<HTMLButtonElement | null> }) {
  const [data, setData] = useState<Data | null>(null);
  // Looked at when it opens, and again every half minute while it stays open.
  useEffect(() => {
    if (!open) return;
    let over = false;
    const look = async () => { try { const j = await (await fetch('/api/models')).json(); if (!over) setData(j); } catch { /* the screen already says when Backstage is not running */ } };
    look();
    const timer = setInterval(look, 30000);
    return () => { over = true; clearInterval(timer); };
  }, [open]);

  const shown = data?.models.slice(0, MOST) || [];
  return (
    <>
      <Popover.Root open={open} onOpenChange={dismissing(onToggle)}>
        <Popover.Portal>
          <Popover.Positioner anchor={anchor} side="bottom" align="start" sideOffset={8} collisionPadding={12}>
            <Popover.Popup className="panel models" id="models" aria-label="Models">
              <Popover.Title>Models</Popover.Title>
              {!data && <p className="muted" id="modelsLooking" role="status">Looking…</p>}
              {data && !data.models.length && <p className="muted" id="noModels">No finished request yet. Each model shows up here once one is done.</p>}
              {data && data.models.length > 0 && (
                <>
                  <p className="muted" id="modelsAbout">{data.requests} {data.requests === 1 ? 'request' : 'requests'} across {data.chats} {data.chats === 1 ? 'chat' : 'chats'}, in the last {data.days} days.</p>
                  <ul>
                    {shown.map(m => {
                      const c = card(m, data.enough);
                      return (
                        <li key={m.model} data-model={m.model}>
                          <header>
                            <h3>{modelName(m.model)} <small>Report card · {m.requests} {m.requests === 1 ? 'request' : 'requests'}</small></h3>
                            <b className="grade big" data-grade={c.overall ?? 'none'} role="img" aria-label={c.overall ? `Overall grade ${c.overall}` : 'Incomplete'} title={c.overall ? undefined : 'Incomplete'}>{c.overall ?? '?'}</b>
                          </header>
                          <dl>
                            {c.subjects.map(x => (
                              <div key={x.key} data-subject={x.key}>
                                <dt>{x.label}</dt>
                                <dd>{x.value}</dd>
                                <b className="grade" data-grade={x.grade ?? 'none'} role="img" aria-label={x.grade ? `Grade ${x.grade}` : 'Not graded yet'}>{x.grade ?? '–'}</b>
                              </div>
                            ))}
                          </dl>
                          <p className="remark"><span>Teacher’s comment</span> {c.remark}</p>
                        </li>
                      );
                    })}
                  </ul>
                  {data.models.length > shown.length && <p className="muted">and {data.models.length - shown.length} more</p>}
                  <Alert id="modelsVerdict">{verdict(data)}</Alert>
                  <p className="muted small">Right the first time: no comment from you within 30 min. Counts double. An A is 90%, 10¢, 2 min.</p>
                </>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}
