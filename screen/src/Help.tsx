// A line of help while a tool is on: what to do, then the key and what it does. The two wrap between each other and
// never inside the key's part, so "Esc cancels" is never split.
import type { ReactNode } from 'react';
import { Keycaps } from './Keycaps';

export function Help({ children, keys, does }: { children: ReactNode; keys: string; does: string }) {
  return (
    <>
      <span className="help-say">{children}</span>
      <span className="help-key"><Keycaps keys={keys} /> {does}</span>
    </>
  );
}
