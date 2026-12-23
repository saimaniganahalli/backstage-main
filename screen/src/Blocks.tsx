// Nine blocks shrinking and growing in a sweep: the one sign, everywhere, that an agent is at work.
import type { CSSProperties } from 'react';

export function Blocks({ inline, style }: { inline?: boolean; style?: CSSProperties }) {
  return (
    <span className={inline ? 'blocks inline' : 'blocks'} style={style} aria-hidden="true">
      {Array.from({ length: 9 }, (_, k) => <i key={k} style={{ animationDelay: `${((k % 3) + Math.floor(k / 3)) * 120}ms` }} />)}
    </span>
  );
}
