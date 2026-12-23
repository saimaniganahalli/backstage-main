// Small words for state, and the page for when there is nothing yet. A notice that stays is `Alert`; a loading shape is `.bone`.
import type { ReactNode } from 'react';

export type Tone = 'ok' | 'warn' | 'error' | 'neutral' | 'info';

/** A short label for a state: Active, Paid, Past due. The tone is read from its words too, never from colour alone. */
export function Badge({ tone = 'neutral', dot, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return <span className="k-badge" data-tone={tone}>{dot && <i aria-hidden="true" />}{children}</span>;
}

/** A dot and a word, for a line of text that has a state: ok, warn, error. */
export function Status({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className="k-status" data-tone={tone}><i aria-hidden="true" />{children}</span>;
}

/** What a list or page says when it has nothing to show: what is missing, and the one thing to do about it. */
export function EmptyState({ title, action, children }: { title: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="k-empty">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
