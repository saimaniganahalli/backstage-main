// Surfaces and data: a card, a list of cards, a table, a trail of places, a key, and a bar chart.
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

/** A raised surface. Give it a `title` when it needs naming; leave it out when the content speaks for itself. */
export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="k-card">
      {title && <h3>{title}</h3>}
      {children}
    </section>
  );
}

/** Rows in one card, divided by a line. Each child is one row. Use a `Table` when the rows share columns. */
export function CardList({ label, children }: { label: string; children: ReactNode }) {
  return <ul className="k-card-list" aria-label={label}>{children}</ul>;
}

/** A table with a quiet header. The last `align="end"` column holds numbers or actions. */
export function Table({ label, columns, rows }: {
  label: string; columns: readonly { key: string; title: string; align?: 'end' }[]; rows: readonly Record<string, ReactNode>[];
}) {
  return (
    <div className="k-table">
      <table aria-label={label}>
        <thead><tr>{columns.map(c => <th key={c.key} scope="col" data-align={c.align}>{c.title}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{columns.map(c => <td key={c.key} data-align={c.align}>{r[c.key]}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** Where you are. The last item is this page, so it is text, not a link. */
export function Breadcrumb({ items }: { items: readonly { label: string; href?: string }[] }) {
  return (
    <nav className="k-breadcrumb" aria-label="Breadcrumb">
      <ol>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={item.label}>
              {last || !item.href ? <span aria-current={last ? 'page' : undefined}>{item.label}</span> : <a href={item.href}>{item.label}</a>}
              {!last && <ChevronRight size={12} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A key or a shortcut. */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="k-kbd">{children}</kbd>;
}

/** Bars for a few values. Its label carries the numbers, so a screen reader hears them too. */
export function BarChart({ label, data }: { label: string; data: readonly { name: string; value: number }[] }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <figure className="k-chart">
      <div className="k-bars" role="img" aria-label={`${label}: ${data.map(d => `${d.name} ${d.value}`).join(', ')}`}>
        {data.map(d => (
          <div key={d.name} className="k-bar">
            <span className="k-bar-fill" style={{ height: `${(d.value / max) * 100}%` }} />
            <small>{d.name}</small>
          </div>
        ))}
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}
