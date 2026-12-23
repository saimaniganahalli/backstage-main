// The kit's pieces (screen/src/kit), each in every tone and state it has.
import { useState } from 'react';
import { Copy, GitBranch, Lock, Minus, Plus } from 'lucide-react';
import { Button, Input } from '../../components/graphical';
import { Alert } from '../../src/Alert';
import { GroupAction, InputGroup, Segmented, Textarea } from '../../src/kit/forms';
import { BarChart, Breadcrumb, Card, CardList, Kbd, Table } from '../../src/kit/layout';
import { ChoiceCards, ConfirmDialog, RemovableChip, SaveBar, SettingGroup, SettingRow, ToggleChip } from '../../src/kit/settings';
import { Badge, EmptyState, Status, type Tone } from '../../src/kit/status';
import { Switch } from '../../components/graphical';
import type { Page } from '../registry';

const TONES: Tone[] = ['ok', 'warn', 'error', 'info', 'neutral'];
const WORDS: Record<Tone, string> = { ok: 'Active', warn: 'Needs a look', error: 'Past due', info: 'Pending', neutral: 'Paid' };
const OPTIONS = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }] as const;

function SegmentedDemo() {
  const [v, setV] = useState<string>('30');
  return <><Segmented label="Window" value={v} onValueChange={setV} options={OPTIONS} /><Segmented label="Window, disabled" value="30" onValueChange={() => {}} disabled options={OPTIONS} /></>;
}

function GroupDemo() {
  const [count, setCount] = useState(3);
  return (
    <div className="d-col d-wide">
      <div className="d-row">
        <InputGroup end={<GroupAction label="Copy the key"><Copy size={14} aria-hidden="true" /></GroupAction>}><Input aria-label="Key" defaultValue="hop_live_9f2a" /></InputGroup>
        <InputGroup end={<><GroupAction label="Fewer" onClick={() => setCount(c => c - 1)}><Minus size={14} aria-hidden="true" /></GroupAction><GroupAction label="More" onClick={() => setCount(c => c + 1)}><Plus size={14} aria-hidden="true" /></GroupAction></>}><Input aria-label="Count" value={count} readOnly /></InputGroup>
      </div>
      <Textarea aria-label="Notes" placeholder="Anything we should know?" />
      <Textarea aria-label="Notes, disabled" disabled defaultValue="Disabled" />
    </div>
  );
}

function RowsDemo() {
  const [autofix, setAutofix] = useState(true);
  const [archived, setArchived] = useState<string>('draft');
  return (
    <SettingGroup title="Pull requests" note="Defaults for new review loops. Projects can override them.">
      <SettingRow title="Autofix" note="Wait for checks and review comments, then start a fix pass."><Switch.Root checked={autofix} onCheckedChange={setAutofix} aria-label="Autofix"><Switch.Thumb /></Switch.Root></SettingRow>
      <SettingRow title="When a thread is archived" note="Archived work may resume, so drafting is recommended."><Segmented label="When a thread is archived" value={archived} onValueChange={setArchived} options={[{ value: 'open', label: 'Leave open' }, { value: 'draft', label: 'Draft' }, { value: 'close', label: 'Close' }]} /></SettingRow>
      <SettingRow title="Slug" note="Used in workspace URLs. Fixed at setup."><Lock size={14} aria-hidden="true" /><code>hoplite</code></SettingRow>
    </SettingGroup>
  );
}

function ChipsDemo() {
  const [running, setRunning] = useState(true);
  const [failed, setFailed] = useState(false);
  const [branches, setBranches] = useState(['main', 'release/2.4', 'fix/login']);
  return (
    <div className="d-col">
      <div className="d-row"><ToggleChip pressed={running} onPressedChange={setRunning} count={12}>Running</ToggleChip><ToggleChip pressed={failed} onPressedChange={setFailed} count={3}>Failed</ToggleChip></div>
      <div className="d-row">{branches.map(b => <RemovableChip key={b} icon={<GitBranch size={12} aria-hidden="true" />} removeLabel={`Remove ${b}`} onRemove={() => setBranches(l => l.filter(x => x !== b))}>{b}</RemovableChip>)}{!branches.length && <span className="d-muted">All removed. Reload to bring them back.</span>}</div>
    </div>
  );
}

function ChoicesDemo() {
  const [plan, setPlan] = useState<string>('greenhouse');
  return <ChoiceCards label="Plan" value={plan} onValueChange={setPlan} options={[{ value: 'seedling', title: 'Seedling', note: 'Up to 5 plants and daily reminders.' }, { value: 'greenhouse', title: 'Greenhouse', note: 'Unlimited plants, shared with your household.' }]} />;
}

function SaveDemo() {
  const [saving, setSaving] = useState(false);
  return (
    <div className="d-col">
      <SaveBar inline open message="Threads: Read → Write" onSave={() => { setSaving(true); setTimeout(() => setSaving(false), 1200); }} onDiscard={() => {}} saving={saving} />
      <SaveBar inline open saving message="Saving" onSave={() => {}} onDiscard={() => {}} />
    </div>
  );
}

function ConfirmDemo() {
  const [open, setOpen] = useState(false);
  return <><Button variant="secondary" onClick={() => setOpen(true)}>Delete the project</Button><ConfirmDialog open={open} onOpenChange={setOpen} title="Delete this project?" description="Its threads and settings are removed for everyone. This cannot be undone." confirm="Delete project" onConfirm={() => {}} /></>;
}

export const kit: Page[] = [
  { id: 'segmented', title: 'Segmented control', description: 'One choice out of a few, side by side. Use it for a setting; use Tabs for places.', sections: [{ title: 'Segmented', code: '<Segmented label="Window" value={v} onValueChange={setV} options={options} />', demo: <SegmentedDemo /> }] },
  { id: 'fields', title: 'Input group and textarea', description: 'An action inside an input, and a box for several lines.', sections: [{ title: 'Input group and textarea', code: '<InputGroup end={<GroupAction label="Copy the key">…</GroupAction>}>\n  <Input aria-label="Key" />\n</InputGroup>\n<Textarea aria-label="Notes" />', demo: <GroupDemo /> }] },
  { id: 'setting-rows', title: 'Setting rows', description: 'Rows with a control at the end, in one titled card.', sections: [{ title: 'Setting group', code: '<SettingGroup title="Pull requests">\n  <SettingRow title="Autofix" note="…">\n    <Switch.Root>…</Switch.Root>\n  </SettingRow>\n</SettingGroup>', demo: <div className="d-wide"><RowsDemo /></div> }] },
  { id: 'chips', title: 'Chips', description: 'A filter that switches, and a value that can be removed.', sections: [{ title: 'Toggle and removable', code: '<ToggleChip pressed={on} onPressedChange={setOn} count={12}>Running</ToggleChip>\n<RemovableChip removeLabel="Remove main" onRemove={remove}>main</RemovableChip>', demo: <ChipsDemo /> }] },
  { id: 'choice-cards', title: 'Choice cards', description: 'One choice with a title and a line of explanation.', sections: [{ title: 'Choice cards', code: '<ChoiceCards label="Plan" value={plan} onValueChange={setPlan} options={options} />', demo: <div className="d-wide"><ChoicesDemo /></div> }] },
  {
    id: 'save-bar', title: 'Save bar and confirm', description: 'Unsaved changes, and the question before something that cannot be undone.',
    sections: [
      { title: 'Save bar', note: 'Shown in the page here. Left out of `inline`, it floats at the bottom.', code: '<SaveBar open={dirty} message="Threads: Read → Write" onSave={save} onDiscard={reset} />', demo: <SaveDemo /> },
      { title: 'Confirm dialog', code: '<ConfirmDialog open={open} onOpenChange={setOpen} title="Delete this project?" description="…" confirm="Delete project" onConfirm={remove} />', demo: <ConfirmDemo /> },
    ],
  },
  {
    id: 'badge', title: 'Badge and status', description: 'A state in a word, and a state on a line of text. The words stay in the normal text colour.',
    sections: [
      { title: 'Badge', code: '<Badge tone="ok" dot>Active</Badge>', demo: <div className="d-row d-wide">{TONES.map(t => <Badge key={t} tone={t} dot>{WORDS[t]}</Badge>)}{TONES.map(t => <Badge key={`p${t}`} tone={t}>{WORDS[t]}</Badge>)}</div> },
      { title: 'Status', code: '<Status tone="warn">warn</Status>', demo: <div className="d-row d-wide">{TONES.map(t => <Status key={t} tone={t}>{t}</Status>)}</div> },
    ],
  },
  {
    id: 'alerts', title: 'Alert and empty state', description: 'A notice that stays, and what a list says when it has nothing.',
    sections: [
      { title: 'Alert', code: '<Alert tone="warning">Nothing changed, so there is nothing to publish.</Alert>', demo: <div className="d-col d-wide"><Alert tone="info">Pictures are kept on this computer.</Alert><Alert tone="warning">Nothing changed on the page, so there is nothing to publish.</Alert><Alert tone="error" live>Your app did not answer.</Alert></div> },
      { title: 'Empty state', code: '<EmptyState title="No plants yet" action={<Button>Add a plant</Button>}>Add the first one.</EmptyState>', demo: <div className="d-wide"><Card><EmptyState title="No plants yet" action={<Button variant="secondary">Add a plant</Button>}>Add the first one and Fern will tell you when it needs water.</EmptyState></Card></div> },
    ],
  },
  {
    id: 'surfaces', title: 'Card, list and table', description: 'A raised surface, rows in one card, and rows with columns.',
    sections: [
      { title: 'Card', code: '<Card title="Seedling">…</Card>', demo: <div className="d-wide"><Card title="Seedling"><span>Up to 5 plants and daily reminders.</span></Card></div> },
      { title: 'Card list', code: '<CardList label="Plants"><li>Monstera</li></CardList>', demo: <CardList label="Plants"><li>Monstera</li><li>Lily</li><li>Calathea</li></CardList> },
      { title: 'Table', code: '<Table label="Plans" columns={columns} rows={rows} />', demo: <Table label="Plans" columns={[{ key: 'name', title: 'Plan' }, { key: 'plants', title: 'Plants' }, { key: 'price', title: 'Price', align: 'end' }]} rows={[{ name: 'Seedling', plants: 'Up to 5', price: 'Free' }, { name: 'Greenhouse', plants: 'Unlimited', price: '$4' }]} /> },
    ],
  },
  {
    id: 'navigation', title: 'Breadcrumb and key', description: 'Where you are, and a shortcut.',
    sections: [
      { title: 'Breadcrumb', code: '<Breadcrumb items={[{ label: "Projects", href: "#" }, { label: "Pricing" }]} />', demo: <Breadcrumb items={[{ label: 'Projects', href: '#' }, { label: 'Fern', href: '#' }, { label: 'Pricing' }]} /> },
      { title: 'Key', code: '<Kbd>⌘</Kbd> <Kbd>K</Kbd>', demo: <p className="d-muted">Press <Kbd>⌘</Kbd> <Kbd>K</Kbd> to go to a page.</p> },
    ],
  },
  { id: 'charts', title: 'Charts', description: 'Bars for a few values. Its label carries the numbers for a screen reader.', sections: [{ title: 'Bar chart', code: '<BarChart label="Plants watered this week" data={data} />', demo: <div className="d-wide"><BarChart label="Plants watered this week" data={[{ name: 'Mon', value: 3 }, { name: 'Tue', value: 5 }, { name: 'Wed', value: 2 }, { name: 'Thu', value: 6 }, { name: 'Fri', value: 4 }]} /></div> }] },
];
