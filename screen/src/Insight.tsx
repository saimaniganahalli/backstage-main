// What the agent knew, how it reached its decisions, and which screens it changed.
import { useState } from 'react';
import { Check, CircleDashed, Download, ExternalLink, X } from 'lucide-react';
import { Button, Dialog } from '../components/graphical';
import { AREA_NAMES, AREAS, knew, type Area } from '../../plugin/lib/knew.mjs';
import { pageName } from '../../plugin/lib/page.mjs';
import { frameUrl } from './Canvas';
import type { Feed, Request, Step } from './story';
import { pairKey, post } from './useFeed';
import { Alert } from './Alert';
import { DOWN } from './failure';
import { DialogHead } from './DialogHead';

const icon = { size: 14, 'aria-hidden': true } as const;

export function Knew({ D, q, until }: { D: Feed; q: Request; until: number }) {
  const k = knew(q.rows.filter(r => r.t <= until), D.loaded || [], until);
  const line = (area: Area) => {
    const a = k[area];
    if (a.before.length) return { state: 'looked', how: 'Looked up before changing', what: a.before };
    if (a.after.length) return { state: 'late', how: 'Looked up only after changing', what: a.after };
    if (a.loaded.length) return { state: 'loaded', how: 'Loaded automatically', what: a.loaded };
    return { state: 'never', how: 'Not looked at', what: [] as string[] };
  };
  const areas: Area[] = [...AREAS, ...(k.other.loaded.length || k.other.before.length || k.other.after.length ? ['other' as const] : [])];
  return (
    <ul className="knew" id="knew">
      {areas.map(area => {
        const x = line(area), files = x.what.filter(f => !/[*?[\]]/.test(f));
        const also = x.state !== 'loaded' && k[area].loaded.length > 0;
        return (
          <li key={area} className={'knew-' + x.state} data-area={area}>
            <span className="mark" aria-hidden="true">{x.state === 'looked' ? <Check {...icon} /> : x.state === 'loaded' ? <Download {...icon} /> : x.state === 'late' ? <CircleDashed {...icon} /> : <X {...icon} />}</span>
            <span className="words">
              <b>{AREA_NAMES[area]}</b>
              <span className="how">{x.how}{also ? ', and loaded automatically' : ''}</span>
              {files.length > 0 && <span className="what" title={files.join('\n')}>{files.join(', ')}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const TRAIL = [['looked_for', 'Looked for'], ['found', 'Found'], ['chose', 'Chose'], ['why', 'Because'], ['not_checked', 'Did not check'], ['corrected', 'You corrected']] as const;

export function Trail({ D, q, finished }: { D: Feed; q: Request; finished: boolean }) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const entry = D.trails?.byRequest[q.id], patterns = D.trails?.patterns || [];
  const write = async () => {
    setAsking(true);
    setProblem(null);
    try {
      const r = await post('/trail', { sid: D.sid, id: q.id }, { 'x-backstage-key': pairKey() });
      if (!r.ok) setProblem((await r.json()).error);
    } catch { setProblem(DOWN); }
    setAsking(false);
  };
  return (
    <div id="trail">
      {entry ? (
        <dl className="trail">
          {TRAIL.filter(([k]) => entry[k]).map(([k, label]) => <div key={k} className={'t-' + k}><dt>{label}</dt><dd>{entry[k]}</dd></div>)}
        </dl>
      ) : !finished ? <p>Written when this request finishes.</p> : (
        <>
          <p>{D.trailsOn === false ? 'Trails are off. Type /backstage trails on.' : 'Not summarised yet.'}</p>
          {D.trailsOn !== false && <Button variant="secondary" id="writeTrail" disabled={asking} onClick={write}>{asking ? 'Claude is reading…' : 'Summarise it'}</Button>}
        </>
      )}
      {problem && <Alert tone="error" live>{problem}</Alert>}
      {entry && <p className="aside">The agent’s own account, summarised by Claude.</p>}
      {patterns.length > 0 && (
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger render={<Button variant="secondary" id="patternsBtn" />}>How Claude usually works ({patterns.length})</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop />
            <Dialog.Popup className="doc-dialog">
              <DialogHead title="How the agent approaches design here" about="Kept in Backstage's private folder" />
              <ul className="rows doc-body" id="patterns">
                {patterns.map(p => <li key={p.pattern}><span>{p.pattern}</span><small>{p.seen === 1 ? 'Seen once' : `Seen ${p.seen} times`}</small></li>)}
              </ul>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  );
}

const nameOf = pageName;

export function Screens({ steps, at, onOpen }: { steps: Step[]; at: number; onOpen: (route: string) => void }) {
  const found = new Map<string, { frame: { sid: string; file: string } | null; also: number }>();
  // Only a site without routes (nothing maps to a page) is judged by which page visibly changed.
  const mapped = steps.some(s => s.screens?.length);
  for (const s of steps.slice(0, at + 1)) {
    const routes = mapped ? s.screens || [] : s.edit && s.visible && s.shotAt ? [s.shotAt] : [];
    for (const route of routes) {
      const had = found.get(route), right = s.frame && s.shotAt === route ? s.frame : null;
      found.set(route, { frame: right || had?.frame || null, also: Math.max(had?.also || 0, s.also || 0) });
    }
  }
  if (!found.size) return <div id="screens"><p>No screen changed yet.</p></div>;
  return (
    <ul className="screens" id="screens">
      {[...found].map(([route, x]) => (
        <li key={route}>
          <Button variant="ghost" className="shot" onClick={() => onOpen(route)} title={`Show ${route} on the canvas`}>
            <span className="shot-card">
              {x.frame && <img src={frameUrl(x.frame)} alt="" />}
              <span className="shot-name">{nameOf(route)} <ExternalLink size={12} aria-hidden="true" /></span>
              {x.also > 0 && <span className="aside">Also used on {x.also} other {x.also === 1 ? 'screen' : 'screens'}</span>}
            </span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
