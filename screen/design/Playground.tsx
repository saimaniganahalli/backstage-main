// A control on a canvas with its properties beside it, over a labelled gallery of every combination.
// Choose a property, or press a combination in the gallery: the canvas and the code follow.
import { useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button, Input, SelectField, Switch } from '../components/graphical';
import { Code } from './Stage';

export type Choice = { value: string; label: string };
export type Values = { variant: string; disabled: boolean; label: string };

/** One property that picks among a few values, such as Variant. */
type Pick = { name: string; options: Choice[] };

export function Playground({ pick, label, render, code }: {
  pick: Pick;
  /** The words on the control at first. */
  label: string;
  /** The control, for the values chosen. */
  render: (v: Values) => ReactNode;
  /** The code that makes it. */
  code: (v: Values) => string;
}) {
  const [v, setV] = useState<Values>({ variant: pick.options[0].value, disabled: false, label });
  // Every combination of the pick and Disabled, in the order the gallery shows them.
  const all = useMemo(() => pick.options.flatMap(o => [false, true].map(disabled => ({ variant: o.value, disabled, name: o.label + (disabled ? ' · Disabled' : '') }))), [pick]);
  const at = Math.max(0, all.findIndex(c => c.variant === v.variant && c.disabled === v.disabled));
  const go = (i: number) => { const c = all[(i + all.length) % all.length]; setV(p => ({ ...p, variant: c.variant, disabled: c.disabled })); };
  return (
    <div className="d-play">
      <div className="d-play-stage">
        <div className="d-play-canvas"><div className="d-play-live">{render(v)}</div></div>
        <aside className="d-props" aria-label="Properties">
          <h2>Properties</h2>
          <div className="d-prop">
            <SelectField label={pick.name} options={pick.options} value={v.variant} onValueChange={(next: string | null) => next && setV(p => ({ ...p, variant: next }))} />
          </div>
          <div className="d-prop"><span id="d-prop-disabled">Disabled</span>
            <Switch.Root aria-labelledby="d-prop-disabled" checked={v.disabled} onCheckedChange={disabled => setV(p => ({ ...p, disabled }))}><Switch.Thumb /></Switch.Root>
          </div>
          <label className="d-prop"><span>Label</span>
            <Input aria-label="Label" value={v.label} onChange={e => setV(p => ({ ...p, label: e.target.value }))} />
          </label>
          <div className="d-prop"><span>Combination</span>
            <span className="d-step">
              <span aria-live="polite">{at + 1} of {all.length}</span>
              <Button variant="ghost" aria-label="Previous combination" onClick={() => go(at - 1)}><ArrowLeft size={14} aria-hidden="true" /></Button>
              <Button variant="ghost" aria-label="Next combination" onClick={() => go(at + 1)}><ArrowRight size={14} aria-hidden="true" /></Button>
            </span>
          </div>
          <Code text={code(v)} />
        </aside>
      </div>
      <ul className="d-gallery" aria-label="Every combination">
        {all.map((c, i) => (
          <li key={c.name} className="d-combo">
            <span className="d-combo-demo" inert aria-hidden="true">{render({ variant: c.variant, disabled: c.disabled, label: v.label })}</span>
            <button type="button" className="d-combo-name" aria-pressed={i === at} onClick={() => go(i)}>{c.name}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
