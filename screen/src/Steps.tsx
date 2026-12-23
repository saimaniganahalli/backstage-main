// An ordered list where the sequence is the point: a numbered circle, a line down to the next, a bold title and a muted note.
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';

/** The list. Use `Step` for each item, in order. */
export function Steps({ id, children }: { id?: string; children: ReactNode }) {
  // list-style is none, which some browsers take to mean it is no longer a list.
  return <ol className="steps" id={id} role="list">{children}</ol>;
}

/** `n` is its place in the list. `state` marks progress; leave it out when the list is not a checklist. */
export function Step({ n, state, title, note, className, children, ...rest }: {
  n: number; state?: 'done' | 'current' | 'todo' | 'missed'; title: ReactNode; note?: ReactNode; className?: string; children?: ReactNode;
} & { [data: `data-${string}`]: string | number | undefined }) {
  return (
    <li className={className} data-state={state} {...rest}>
      <span className="num" aria-hidden="true">{state === 'done' ? <Check size={14} /> : n}</span>
      <div className="body">
        <span className="title">{state && <span className="sr">{{ done: 'Done: ', current: 'In progress: ', todo: 'To do: ', missed: 'Not seen done: ' }[state]}</span>}{title}</span>
        {note && <span className="note">{note}</span>}
        {children}
      </div>
    </li>
  );
}
