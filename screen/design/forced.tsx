// Show a state that needs a mouse or a keyboard (hover, focus) without one: the control is handed its own themed style for that state.
import type { ComponentProps, ReactNode } from 'react';
import { useGraphicalTheme } from '../components/graphical';
import { ThemedButton } from '../components/graphical/components/library/button';
import { ThemedInput } from '../components/graphical/components/library/input';
import { controlAppearances } from '../components/graphical/lib/component-appearances';
import { resolveButtonPartStyle } from '../components/graphical/lib/component-parts';
import type { ButtonVariant } from '../components/graphical/lib/theme-model';

export type State = 'rest' | 'hover' | 'focus' | 'disabled';
export const STATES: State[] = ['rest', 'hover', 'focus', 'disabled'];
export const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'outline', 'ghost', 'danger'];

export function ForcedButton({ variant, state, children }: { variant: ButtonVariant; state: State; children: ReactNode }) {
  const { document, colorMode } = useGraphicalTheme();
  const style = resolveButtonPartStyle(document, colorMode, state, variant);
  return <ThemedButton appearances={{ rest: style, hover: style, focus: style, disabled: style }} disabled={state === 'disabled'}>{children}</ThemedButton>;
}

export function ForcedInput({ state, ...props }: { state: State } & Omit<ComponentProps<typeof ThemedInput>, 'appearances'>) {
  const { document, colorMode } = useGraphicalTheme();
  const style = controlAppearances(document, colorMode, 'input')[state];
  return <ThemedInput {...props} appearances={{ rest: style, hover: style, focus: style, disabled: style }} disabled={state === 'disabled'} />;
}

/** One column per state, each with its name above it. */
export function Matrix({ rows, render }: { rows: readonly string[]; render: (row: string, state: State) => ReactNode }) {
  return (
    <div className="d-matrix d-wide" style={{ gridTemplateColumns: `auto repeat(${STATES.length}, minmax(0, 1fr))` }}>
      <span />
      {STATES.map(s => <code key={s}>{s}</code>)}
      {rows.map(r => (
        <div key={r} className="d-matrix-row">
          <code>{r}</code>
          {STATES.map(s => <div key={s}>{render(r, s)}</div>)}
        </div>
      ))}
    </div>
  );
}
