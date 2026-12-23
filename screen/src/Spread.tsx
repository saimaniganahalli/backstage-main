// The other pages a request reached. Backstage pictured them before the first edit and again at the end, and this
// names the ones that look different, so a change you did not ask for is seen while it is still cheap to undo.
import { Button } from '../components/graphical';
import type { Frame, Row, Step } from './story';

export type Other = { route: string; before: Frame; after: Frame; box: Step['box'] };
export type Spread = { changed?: Other[]; same?: string[]; missed?: { route: string; why: string }[] };

/** What was looked at for the request that began with `id`, once it has been looked at. */
export function spreadOf(rows: Row[], id: number | null | undefined): Spread | null {
  const s = rows.find(r => r.id === id && (r.type === 'prompt' || r.type === 'note'))?.spread as (Spread & { before?: Record<string, Frame> }) | undefined;
  if (!s?.changed) return null;
  const missed = [...new Map((s.missed || []).map(m => [m.route, m])).values()].filter(m => !s.before?.[m.route]);
  return { changed: s.changed, same: s.same || [], missed };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const named = (routes: string[]) => routes.slice(0, 3).join(', ') + (routes.length > 3 ? ` and ${routes.length - 3} more` : '');

export function SpreadNote({ spread, open, onOpen }: { spread: Spread; open: string | null; onOpen: (route: string | null) => void }) {
  const changed = spread.changed || [], same = spread.same || [], missed = spread.missed || [];
  if (!changed.length && !same.length && !missed.length) return null;
  return (
    <section className="spread" id="spread" aria-label="Other pages this request reached">
      {changed.length > 0 ? (
        <>
          <p><b>{count(changed.length, 'other page changed', 'other pages changed')} too.</b> Check that is what you meant.</p>
          <div className="spread-pages">
            {changed.map(c => (
              <Button key={c.route} variant={open === c.route ? 'primary' : 'secondary'} className="spread-page" aria-pressed={open === c.route} title={`Before and after of ${c.route}`}
                onClick={() => onOpen(open === c.route ? null : c.route)}>{c.route}</Button>
            ))}
          </div>
        </>
      ) : same.length > 0 ? <p>{count(same.length, 'other page uses', 'other pages use')} what changed, and {same.length === 1 ? 'it looks' : 'they look'} the same.</p> : null}
      {changed.length > 0 && same.length > 0 && <p className="muted">{count(same.length, 'other page looks', 'other pages look')} the same.</p>}
      {missed.length > 0 && <p className="muted" title={missed.map(m => `${m.route}: ${m.why}`).join('\n')}>Not looked at: {named(missed.map(m => m.route))}.</p>}
    </section>
  );
}
