// What is used and what is not, from the counts Backstage keeps on this computer (plugin/lib/usage.mjs).
// Only the name of a feature and how many times it was used: nothing anyone wrote, no pages, no pictures.
import { useEffect, useState } from 'react';
import { Alert } from './Alert';

type Row = { id: string; group: string; label: string; total: number; last7: number; last30: number; share: number; daysUsed: number; lastUsed: string | null };
type Report = { since: string | null; counted: number; enough: boolean; features: Row[]; last30: number };

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
const list = (names: string[]) => (names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join(' and '));
/** Names when there are few; when there are many, how many, since the tables below grey each one out. */
const some = (names: string[], of: number) => (names.length <= 6 ? list(names) : `${names.length} of ${of} features, greyed in the tables below`);

export function Usage() {
  const [data, setData] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let over = false;
    const look = async () => {
      try { const j = await (await fetch('/api/usage')).json(); if (!over) { setData(j); setFailed(false); } } catch { if (!over) setFailed(true); }
    };
    look();
    const timer = setInterval(look, 30000);
    return () => { over = true; clearInterval(timer); };
  }, []);

  if (!data) return <main className="usage"><div className="usage-in"><h1>Usage</h1>{failed ? <Alert tone="error" live>Backstage is not answering. Type /backstage in a chat to start it.</Alert> : <p className="muted" role="status">Looking…</p>}</div></main>;

  const top = [...data.features].filter(f => f.last30 > 0).sort((a, b) => b.last30 - a.last30).slice(0, 3);
  const quiet = data.features.filter(f => f.last30 === 0);
  const never = quiet.filter(f => f.total === 0), lately = quiet.filter(f => f.total > 0);
  const most = Math.max(1, ...data.features.map(f => f.last30));
  const groups = [...new Set(data.features.map(f => f.group))];

  return (
    <main className="usage">
      <div className="usage-in">
      <h1>Usage</h1>
      <p className="muted" id="usageAbout">Counting since {data.since || 'today'} ({days(data.counted)}), on this computer only. Only the name of a feature and how many times it was used is kept.</p>
      {!data.enough && <Alert tone="info" id="usageFew">That is too few days to say what is not used. Give it two weeks.</Alert>}
      <section className="usage-sums" aria-label="What stands out">
        {top.length > 0
          ? <p id="usageTop">Most used in the last 30 days: {list(top.map(f => `${f.label} (${f.share}%)`))}.</p>
          : <p id="usageTop">Nothing has been used in the last 30 days.</p>}
        {lately.length > 0 && <p id="usageLately">Used before, but not in the last 30 days: {some(lately.map(f => f.label), data.features.length)}.</p>}
        {never.length > 0 && <p id="usageNever">Never used: {some(never.map(f => f.label), data.features.length)}.</p>}
      </section>
      {groups.map(group => (
        <section key={group} className="usage-group" aria-label={group}>
          <h2>{group}</h2>
          <table>
            <thead>
              <tr><th scope="col">Feature</th><th scope="col">Last 7 days</th><th scope="col">Last 30 days</th><th scope="col">Share</th><th scope="col">All time</th><th scope="col">Last used</th></tr>
            </thead>
            <tbody>
              {data.features.filter(f => f.group === group).map(f => (
                <tr key={f.id} data-feature={f.id} data-state={f.total === 0 ? 'never' : f.last30 === 0 ? 'quiet' : 'used'}>
                  <th scope="row">{f.label}</th>
                  <td>{f.last7}</td>
                  <td><span className="bar" aria-hidden="true"><i style={{ width: `${Math.round(f.last30 / most * 100)}%` }} /></span>{f.last30}</td>
                  <td>{f.last30 ? `${f.share}%` : '–'}</td>
                  <td>{f.total}</td>
                  <td>{f.lastUsed || 'not yet'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      </div>
    </main>
  );
}
