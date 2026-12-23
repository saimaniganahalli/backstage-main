// Form controls the design system has no piece for. Each one is the system's own control, composed.
import type { ComponentProps, ReactNode } from 'react';
import { Button, Input, Toggle, ToggleGroup } from '../../components/graphical';

/** A box for several lines. It is `Input` drawn as a textarea, so edge, focus and disabled look the same. */
export function Textarea({ rows = 3, style, ...props }: Omit<ComponentProps<typeof Input>, 'render'> & { rows?: number }) {
  return <Input {...props} render={<textarea rows={rows} />} style={{ height: 'auto', minHeight: 0, resize: 'vertical', paddingBlock: 'var(--space-xs)', ...(typeof style === 'object' ? style : null) }} />;
}

const action = { width: 'var(--space-xl)', height: 'var(--space-xl)', minHeight: 0, padding: 0 } as const;

/** A small icon button for `InputGroup`'s end. `label` names it for people who cannot see the icon. */
export function GroupAction({ label, onClick, children }: { label: string; onClick?: () => void; children: ReactNode }) {
  return <Button variant="ghost" aria-label={label} onClick={onClick} style={action}>{children}</Button>;
}

/** An input with something inside its end: a copy button, a stepper, a unit. Pass `GroupAction`s as `end`. */
export function InputGroup({ end, children }: { end: ReactNode; children: ReactNode }) {
  return (
    <div className="k-group">
      {children}
      <div className="k-group-end">{end}</div>
    </div>
  );
}

/** One choice out of a few, shown side by side. Use it for a setting; use Tabs for places. */
export function Segmented<V extends string>({ value, onValueChange, options, label, disabled }: {
  value: V; onValueChange: (value: V) => void; options: readonly { value: V; label: ReactNode }[]; label: string; disabled?: boolean;
}) {
  return (
    <ToggleGroup className="k-segmented" aria-label={label} disabled={disabled} value={[value]} onValueChange={(next: unknown[]) => next.length && onValueChange(next[0] as V)}>
      {options.map(o => <Toggle key={o.value} value={o.value}>{o.label}</Toggle>)}
    </ToggleGroup>
  );
}
