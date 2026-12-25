// Pieces for a settings page: rows with a control at the end, chips, choice cards, a save bar and a confirm dialog.
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { AlertDialog, Button, Radio, RadioGroup, Toggle } from '../../components/graphical';

/** A titled card of rows. `title` names the group; `note` says what it covers, in one line. */
export function SettingGroup({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="k-setting-group">
      <header><h3>{title}</h3>{note && <p>{note}</p>}</header>
      <div className="k-rows">{children}</div>
    </section>
  );
}

/** One setting: what it is and why, with its control at the end. */
export function SettingRow({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="k-row">
      <div className="k-row-text"><strong>{title}</strong>{note && <span>{note}</span>}</div>
      {children && <div className="k-row-control">{children}</div>}
    </div>
  );
}

/** A filter you switch on and off. `count` is how many it would show. */
export function ToggleChip({ pressed, onPressedChange, count, children }: { pressed: boolean; onPressedChange: (pressed: boolean) => void; count?: number; children: ReactNode }) {
  return <Toggle className="k-chip" pressed={pressed} onPressedChange={onPressedChange}>{children}{count !== undefined && <small>{count}</small>}</Toggle>;
}

/** A value you can take away. `removeLabel` names the button for people who cannot see the cross. */
export function RemovableChip({ icon, onRemove, removeLabel, children }: { icon?: ReactNode; onRemove: () => void; removeLabel: string; children: ReactNode }) {
  return (
    <span className="k-chip k-chip-value">
      {icon}{children}
      <button type="button" aria-label={removeLabel} onClick={onRemove}><X size={12} aria-hidden="true" /></button>
    </span>
  );
}

/** One choice out of a few, each with a title and a line of explanation. */
export function ChoiceCards<V extends string>({ value, onValueChange, label, options }: {
  value: V; onValueChange: (value: V) => void; label: string; options: readonly { value: V; title: string; note: string }[];
}) {
  return (
    <RadioGroup className="k-choices" aria-label={label} value={value} onValueChange={(next: unknown) => onValueChange(next as V)}>
      {options.map(o => (
        <label key={o.value} className="k-choice">
          <Radio.Root value={o.value}><Radio.Indicator /></Radio.Root>
          <span className="k-row-text"><strong>{o.title}</strong><span>{o.note}</span></span>
        </label>
      ))}
    </RadioGroup>
  );
}

/** Appears while there is something unsaved. `inline` keeps it in the flow, as on the design page; otherwise it floats at the bottom. */
export function SaveBar({ open, message, onSave, onDiscard, saving, inline }: { open: boolean; message: ReactNode; onSave: () => void; onDiscard: () => void; saving?: boolean; inline?: boolean }) {
  if (!open) return null;
  return (
    <div className={inline ? 'k-save k-save-inline' : 'k-save'} role="region" aria-label="Unsaved changes">
      <span>{message}</span>
      <Button variant="ghost" onClick={onDiscard} disabled={saving}>Discard</Button>
      <Button onClick={onSave} disabled={saving}>{saving ? 'Saving' : 'Save changes'}</Button>
    </div>
  );
}

/** Asks before something that cannot be undone. Say what will be lost in `description`, and name the action in `confirm`. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirm, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; confirm: string; onConfirm: () => void;
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        {/* Also over a box that opened it, which would otherwise not dim. */}
        <AlertDialog.Backdrop forceRender className="k-confirm-backdrop" />
        <AlertDialog.Popup className="k-confirm">
          <AlertDialog.Title>{title}</AlertDialog.Title>
          <AlertDialog.Description>{description}</AlertDialog.Description>
          <div className="k-confirm-actions">
            <AlertDialog.Close render={<Button variant="secondary" />}>Cancel</AlertDialog.Close>
            <AlertDialog.Close render={<Button onClick={onConfirm} />}>{confirm}</AlertDialog.Close>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
