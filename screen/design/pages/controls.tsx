// The system's own controls, each in every variant and state it has.
import { useState } from 'react';
import { Check, ChevronDown, Copy, Trash2 } from 'lucide-react';
import { AlertDialog, Avatar, Button, Checkbox, Dialog, Input, Listbox, Menu, Meter, NumberField, PasswordField, Popover, Progress, Radio, RadioGroup, Select, SelectField, Slider, Switch, Tabs, Tooltip } from '../../components/graphical';
import { Playground } from '../Playground';
import { ForcedButton, ForcedInput, Matrix, VARIANTS } from '../forced';
import type { Page } from '../registry';

const row = (children: React.ReactNode) => <div className="d-row d-wide">{children}</div>;

function CheckStates() {
  return (
    <div className="d-wide d-col">
      <Checkbox.Row><Checkbox.Root aria-label="Unchecked"><Checkbox.Indicator /></Checkbox.Root><Checkbox.Label>Unchecked</Checkbox.Label></Checkbox.Row>
      <Checkbox.Row><Checkbox.Root defaultChecked aria-label="Checked"><Checkbox.Indicator /></Checkbox.Root><Checkbox.Label>Checked</Checkbox.Label></Checkbox.Row>
      <Checkbox.Row><Checkbox.Root indeterminate aria-label="Some"><Checkbox.Indicator /></Checkbox.Root><Checkbox.Label>Some of them</Checkbox.Label></Checkbox.Row>
      <Checkbox.Row><Checkbox.Root disabled aria-label="Disabled"><Checkbox.Indicator /></Checkbox.Root><Checkbox.Label>Disabled</Checkbox.Label></Checkbox.Row>
      <Checkbox.Row><Checkbox.Root disabled defaultChecked aria-label="Disabled, checked"><Checkbox.Indicator /></Checkbox.Root><Checkbox.Label>Disabled, checked</Checkbox.Label></Checkbox.Row>
    </div>
  );
}

function SwitchStates() {
  return (
    <div className="d-wide d-col">
      {[['Off', {}], ['On', { defaultChecked: true }], ['Disabled', { disabled: true }], ['Disabled, on', { disabled: true, defaultChecked: true }]].map(([label, props]) => (
        <Switch.Row key={label as string}><Switch.Root aria-label={label as string} {...(props as object)}><Switch.Thumb /></Switch.Root><Switch.Label>{label as string}</Switch.Label></Switch.Row>
      ))}
    </div>
  );
}

function RadioStates() {
  return (
    <RadioGroup defaultValue="b" aria-label="Plan" className="d-col">
      {[['a', 'Seedling', false], ['b', 'Greenhouse (chosen)', false], ['c', 'Disabled', true]].map(([v, label, disabled]) => (
        <label key={v as string} className="d-choice"><Radio.Root value={v as string} disabled={disabled as boolean}><Radio.Indicator /></Radio.Root>{label as string}</label>
      ))}
    </RadioGroup>
  );
}

function TabsDemo() {
  return (
    <Tabs.Root defaultValue="one" className="d-wide">
      <Tabs.List aria-label="Example"><Tabs.Tab value="one">Overview</Tabs.Tab><Tabs.Tab value="two">Activity</Tabs.Tab><Tabs.Tab value="three" disabled>Disabled</Tabs.Tab></Tabs.List>
      <Tabs.Panel value="one">The first panel.</Tabs.Panel>
      <Tabs.Panel value="two">The second panel.</Tabs.Panel>
    </Tabs.Root>
  );
}

const PLANTS = [{ value: 'monstera', label: 'Monstera' }, { value: 'lily', label: 'Lily' }, { value: 'calathea', label: 'Calathea', disabled: true }];

function SliderDemo({ disabled }: { disabled?: boolean }) {
  return (
    <Slider.Root defaultValue={40} disabled={disabled} aria-label={disabled ? 'Disabled' : 'Amount'} className="d-slider">
      <Slider.Control><Slider.Track><Slider.Indicator /><Slider.Thumb aria-label={disabled ? 'Disabled' : 'Amount'} /></Slider.Track></Slider.Control>
    </Slider.Root>
  );
}

function NumberDemo({ disabled }: { disabled?: boolean }) {
  return (
    <NumberField.Root defaultValue={3} min={0} disabled={disabled}>
      <NumberField.Group><NumberField.Decrement aria-label="Fewer">−</NumberField.Decrement><NumberField.Input aria-label="Count" /><NumberField.Increment aria-label="More">+</NumberField.Increment></NumberField.Group>
    </NumberField.Root>
  );
}

function Popups() {
  const [open, setOpen] = useState(false);
  return (
    <div className="d-row d-wide">
      <Tooltip.Root>
        <Tooltip.Trigger render={<Button variant="secondary" />}>Hover or focus me</Tooltip.Trigger>
        <Tooltip.Portal><Tooltip.Positioner side="top" sideOffset={8}><Tooltip.Popup>Waters on Tuesday</Tooltip.Popup></Tooltip.Positioner></Tooltip.Portal>
      </Tooltip.Root>
      <Popover.Root>
        <Popover.Trigger render={<Button variant="secondary" />}>Popover</Popover.Trigger>
        <Popover.Portal><Popover.Positioner sideOffset={8}><Popover.Popup><Popover.Title>Water schedule</Popover.Title><Popover.Description>Every 7 days.</Popover.Description></Popover.Popup></Popover.Positioner></Popover.Portal>
      </Popover.Root>
      <Menu.Root>
        <Menu.Trigger>Menu <ChevronDown size={14} aria-hidden="true" /></Menu.Trigger>
        <Menu.Portal><Menu.Positioner sideOffset={8}><Menu.Popup>
          <Menu.Item><Copy size={14} aria-hidden="true" />Copy link</Menu.Item>
          <Menu.Item><Check size={14} aria-hidden="true" />Mark as watered</Menu.Item>
          <Menu.Separator />
          <Menu.Item disabled>Archive</Menu.Item>
          <Menu.Item><Trash2 size={14} aria-hidden="true" />Delete</Menu.Item>
        </Menu.Popup></Menu.Positioner></Menu.Portal>
      </Menu.Root>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger render={<Button variant="secondary" />}>Dialog</Dialog.Trigger>
        <Dialog.Portal><Dialog.Backdrop /><Dialog.Popup><Dialog.Title>Add a plant</Dialog.Title><Dialog.Description>Give it a name and how often it needs water.</Dialog.Description><Dialog.Close render={<Button />}>Done</Dialog.Close></Dialog.Popup></Dialog.Portal>
      </Dialog.Root>
      <AlertDialog.Root>
        <AlertDialog.Trigger render={<Button variant="danger" />}>Alert dialog</AlertDialog.Trigger>
        <AlertDialog.Portal><AlertDialog.Backdrop /><AlertDialog.Popup><AlertDialog.Title>Delete Monstera?</AlertDialog.Title><AlertDialog.Description>Its watering history goes too.</AlertDialog.Description><AlertDialog.Close render={<Button variant="secondary" />}>Cancel</AlertDialog.Close></AlertDialog.Popup></AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}

function ListboxDemo({ multiple = false }: { multiple?: boolean }) {
  return (
    <Listbox.Root defaultValue={multiple ? ['monstera', 'lily'] : 'lily'} multiple={multiple}>
      <Listbox.Label>Plants</Listbox.Label>
      <Listbox.List style={{ width: 240 }}>
        {PLANTS.map(p => <Listbox.Item key={p.value} value={p.value} disabled={p.disabled}><span>{p.label}</span><Listbox.ItemIndicator /></Listbox.Item>)}
      </Listbox.List>
    </Listbox.Root>
  );
}

function FilterSelectDemo() {
  return (
    <Select.FilterProvider>
      <Select.Root items={PLANTS} defaultValue="lily">
        <Select.Trigger aria-label="Plant" style={{ width: 240 }}><span><Select.Value /></span><Select.Icon /></Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Input aria-label="Filter plants" placeholder="Filter" />
              <Select.Empty>No plant matches.</Select.Empty>
              <Select.List>
                {PLANTS.map(p => <Select.Item key={p.value} value={p.value} disabled={p.disabled}><Select.ItemText>{p.label}</Select.ItemText><Select.ItemIndicator /></Select.Item>)}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </Select.FilterProvider>
  );
}

function PasswordDemo({ disabled = false }: { disabled?: boolean }) {
  return (
    <PasswordField.Root disabled={disabled}>
      <PasswordField.Group style={{ width: 280 }}>
        <PasswordField.Input aria-label="Password" placeholder="Password" defaultValue={disabled ? '' : 'seedling'} />
        <PasswordField.Toggle />
      </PasswordField.Group>
    </PasswordField.Root>
  );
}

export const controls: Page[] = [
  {
    id: 'button', title: 'Button', description: 'Every action, in five variants.',
    lead: (
      <Playground pick={{ name: 'Variant', options: VARIANTS.map(v => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })) }} label="Save"
        render={v => <Button variant={v.variant as typeof VARIANTS[number]} disabled={v.disabled}>{v.label}</Button>}
        code={v => `<Button${v.variant === 'primary' ? '' : ` variant="${v.variant}"`}${v.disabled ? ' disabled' : ''}>${v.label}</Button>`} />
    ),
    sections: [
      { title: 'States', note: 'Hover and focus are forced here, so every state shows at once.', code: '<Button variant="primary">Save</Button>\n<Button variant="danger" disabled>Delete</Button>', demo: <Matrix rows={VARIANTS} render={(v, s) => <ForcedButton variant={v as typeof VARIANTS[number]} state={s}>{v}</ForcedButton>} /> },
      { title: 'With an icon', code: '<Button variant="secondary"><Copy size={14} aria-hidden="true" />Copy</Button>', demo: row(<><Button><Check size={14} aria-hidden="true" />Save</Button><Button variant="secondary"><Copy size={14} aria-hidden="true" />Copy</Button><Button variant="ghost" aria-label="Delete"><Trash2 size={14} aria-hidden="true" /></Button></>) },
    ],
  },
  {
    id: 'input', title: 'Input', description: 'A single line of text. Hover and focus are forced; the last one is live.',
    sections: [
      { title: 'States', code: '<Input aria-label="Name" placeholder="Name" />', demo: <Matrix rows={['input']} render={(_, s) => <ForcedInput state={s} aria-label={`Name, ${s}`} placeholder="Name" defaultValue={s === 'rest' ? '' : 'Monstera'} />} /> },
      { title: 'Live', code: '<Input aria-label="Name" placeholder="Try me" />', demo: row(<Input aria-label="Name" placeholder="Try me" />) },
    ],
  },
  {
    id: 'choices', title: 'Checkbox, radio and switch', description: 'Choice controls. Hover and focus come from the system; point at one or tab to it.',
    sections: [
      { title: 'Checkbox', code: '<Checkbox.Row>\n  <Checkbox.Root><Checkbox.Indicator /></Checkbox.Root>\n  <Checkbox.Label>Remind me</Checkbox.Label>\n</Checkbox.Row>', demo: <CheckStates /> },
      { title: 'Radio group', code: '<RadioGroup defaultValue="b" aria-label="Plan">\n  <label><Radio.Root value="b"><Radio.Indicator /></Radio.Root>Greenhouse</label>\n</RadioGroup>', demo: <RadioStates /> },
      { title: 'Switch', code: '<Switch.Row>\n  <Switch.Root><Switch.Thumb /></Switch.Root>\n  <Switch.Label>Autofix</Switch.Label>\n</Switch.Row>', demo: <SwitchStates /> },
    ],
  },
  { id: 'tabs', title: 'Tabs', description: 'Places on one page. For one setting with a few values, use Segmented.', sections: [{ title: 'Tabs', code: '<Tabs.Root defaultValue="one">\n  <Tabs.List aria-label="Example">\n    <Tabs.Tab value="one">Overview</Tabs.Tab>\n  </Tabs.List>\n  <Tabs.Panel value="one">…</Tabs.Panel>\n</Tabs.Root>', demo: <TabsDemo /> }] },
  {
    id: 'select', title: 'Select', description: 'One choice from a list that opens.',
    sections: [
      { title: 'Select', code: '<SelectField label="Plant" options={options} defaultValue="lily" />', demo: row(<><SelectField label="Plant" options={PLANTS} defaultValue="lily" /><SelectField label="Plant, disabled" options={PLANTS} defaultValue="lily" disabled /></>) },
    ],
  },
  {
    id: 'listbox', title: 'Listbox', description: 'An always-visible list of options, one or several. A preview component in Base UI 1.10; it wears the Select look.',
    sections: [
      { title: 'One choice', code: '<Listbox.Root defaultValue="lily">\n  <Listbox.Label>Plants</Listbox.Label>\n  <Listbox.List>…</Listbox.List>\n</Listbox.Root>', demo: row(<ListboxDemo />) },
      { title: 'Several', code: '<Listbox.Root multiple defaultValue={[\'monstera\', \'lily\']}>…</Listbox.Root>', demo: row(<ListboxDemo multiple />) },
    ],
  },
  {
    id: 'select-filter', title: 'Select with a filter', description: 'A select whose list can be narrowed by typing. A preview feature in Base UI 1.10.',
    sections: [
      { title: 'Filter', code: '<Select.FilterProvider>\n  <Select.Root items={items}>…\n    <Select.Input /> <Select.Empty /> <Select.List>…</Select.List>', demo: row(<FilterSelectDemo />) },
    ],
  },
  {
    id: 'password', title: 'Password field', description: 'A password with a button to show it. A preview component in Base UI 1.10; it wears the Input look.',
    sections: [
      { title: 'States', code: '<PasswordField.Root>\n  <PasswordField.Group>\n    <PasswordField.Input /> <PasswordField.Toggle />', demo: row(<><PasswordDemo /><PasswordDemo disabled /></>) },
    ],
  },
  {
    id: 'slider', title: 'Slider and number', description: 'A value in a range, and a value you step.',
    sections: [
      { title: 'Slider', code: '<Slider.Root defaultValue={40}>…</Slider.Root>', demo: <div className="d-wide d-col"><SliderDemo /><SliderDemo disabled /></div> },
      { title: 'Number field', code: '<NumberField.Root defaultValue={3} min={0}>…</NumberField.Root>', demo: row(<><NumberDemo /><NumberDemo disabled /></>) },
    ],
  },
  { id: 'popups', title: 'Popups', description: 'Things that open over the page: tooltip, popover, menu, dialog, alert dialog. Open each one to check it.', sections: [{ title: 'Popups', code: '<Dialog.Root>\n  <Dialog.Trigger>Dialog</Dialog.Trigger>\n  <Dialog.Portal>…</Dialog.Portal>\n</Dialog.Root>', demo: <Popups /> }] },
  {
    id: 'progress', title: 'Progress, meter and avatar', description: 'A task under way, a measure, and a person.',
    sections: [
      { title: 'Progress', code: '<Progress.Root value={64}>…</Progress.Root>', demo: <div className="d-wide d-col"><Progress.Root value={0} aria-label="Not started"><Progress.Track><Progress.Indicator /></Progress.Track></Progress.Root><Progress.Root value={64} aria-label="Under way"><Progress.Track><Progress.Indicator /></Progress.Track></Progress.Root><Progress.Root value={100} aria-label="Done"><Progress.Track><Progress.Indicator /></Progress.Track></Progress.Root></div> },
      { title: 'Meter', code: '<Meter.Root value={72}>…</Meter.Root>', demo: <div className="d-wide d-col"><Meter.Root value={20} aria-label="Low"><Meter.Track><Meter.Indicator /></Meter.Track></Meter.Root><Meter.Root value={72} aria-label="High"><Meter.Track><Meter.Indicator /></Meter.Track></Meter.Root></div> },
      { title: 'Avatar', code: '<Avatar.Root><Avatar.Fallback>SM</Avatar.Fallback></Avatar.Root>', demo: row(<><Avatar.Root><Avatar.Fallback>SM</Avatar.Fallback></Avatar.Root><Avatar.Root><Avatar.Fallback>AB</Avatar.Fallback></Avatar.Root></>) },
    ],
  },
];
