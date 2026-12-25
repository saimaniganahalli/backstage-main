import { useRef, useState } from 'react';
import { Select } from '../components/graphical';

/** A day can hold dozens of requests: the list shows this many at a time. */
const PAGE = 10;
const NEWER = 'newer', OLDER = 'older';

type Option = { value: string; label: string; /** A short tag that leads the row (REQ-6): it is set apart, and the rest of the row takes up to two lines. */ lead?: string };

// The themed select, used for "which request" and "which page".
export function Picker({ id, label, value, options, onChange }: {
  id: string; label: string; value: string; options: Option[]; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  // Turning the page is a press on a row, and the select closes on those: this keeps it open for that one.
  const turning = useRef(false);
  const last = Math.max(0, Math.ceil(options.length / PAGE) - 1), at = Math.min(page, last);
  const shown = options.slice(at * PAGE, (at + 1) * PAGE);
  const older = options.length - (at + 1) * PAGE;
  const show = (next: boolean) => {
    if (!next && turning.current) { turning.current = false; return; }
    // It opens on the page that has the one you are looking at.
    if (next) setPage(Math.max(0, Math.floor(options.findIndex(o => o.value === value) / PAGE)));
    setOpen(next);
  };
  const choose = (next: unknown) => {
    if (next === NEWER || next === OLDER) { turning.current = true; setPage(at + (next === OLDER ? 1 : -1)); return; }
    if (next !== null) onChange(next as string);
  };
  return (
    <Select.Root items={options} value={value} open={open} onOpenChange={show} onValueChange={choose} modal={false}>
      <Select.Trigger id={id} aria-label={label}>
        <span className="picker-value"><Select.Value /></span>
        <Select.Icon />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup className="picker-popup">
            {at > 0 && <Select.Item value={NEWER} className="picker-turn"><Select.ItemText>Newer</Select.ItemText></Select.Item>}
            {shown.map(o => (
              <Select.Item key={o.value} value={o.value} title={o.lead ? o.label : undefined}>
                <Select.ItemText>{o.lead ? <span className="opt"><b className="opt-lead">{o.lead}</b><span className="sr"> · </span><span className="opt-text">{o.label.slice(o.lead.length).replace(/^ · /, '')}</span></span> : o.label}</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            ))}
            {older > 0 && <Select.Item value={OLDER} className="picker-turn"><Select.ItemText>{older} older</Select.ItemText></Select.Item>}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
