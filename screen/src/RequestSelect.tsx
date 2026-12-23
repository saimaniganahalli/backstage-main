import { Select } from '../components/graphical';

// The themed select, used for "which request" and "which page".
export function Picker({ id, label, value, options, onChange }: {
  id: string; label: string; value: string; options: { value: string; label: string; /** A short tag that leads the row (REQ-6): it is set apart, and the rest of the row stays on one line. */ lead?: string }[]; onChange: (value: string) => void;
}) {
  return (
    <Select.Root items={options} value={value} onValueChange={next => next !== null && onChange(next as string)} modal={false}>
      <Select.Trigger id={id} aria-label={label}>
        <span className="picker-value"><Select.Value /></span>
        <Select.Icon />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup>
            {options.map(o => (
              <Select.Item key={o.value} value={o.value} title={o.lead ? o.label : undefined}>
                <Select.ItemText>{o.lead ? <span className="opt"><b className="opt-lead">{o.lead}</b><span className="sr"> · </span><span className="opt-text">{o.label.slice(o.lead.length).replace(/^ · /, '')}</span></span> : o.label}</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
