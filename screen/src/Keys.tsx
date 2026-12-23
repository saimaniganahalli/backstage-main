// The keys, listed. Opened with "?", closed with Escape. It is the only place the keys are written down on the screen.
import { Dialog } from '../components/graphical';
import { Keycaps } from './Keycaps';
import { SHORTCUTS, written } from './shortcuts';
import { DialogHead } from './DialogHead';

const GROUPS = ['Write', 'Look closer', 'Pictures', 'Look back', 'Open'] as const;
// The keys that were there before the table, and still work as they did.
const ALSO = [
  ['Cmd Shift C', 'Copy a picture of the page to paste anywhere (Ctrl on Windows)'],
  ['A, R', 'Keep or undo an edit that waits for your OK'],
  ['H, V', 'Add a guide line while measuring'],
  ['← →', 'Step through the timeline, or through the changes in a walk-through'],
  ['Space', 'Walk through what changed, or leave the walk-through'],
  ['Esc', 'Close what is open'],
  ['?', 'This list'],
];

export function Keys({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Popup className="doc-dialog" id="keys">
          <DialogHead title="Keyboard shortcuts" about="A letter is a tool. Shift and a letter opens a panel. They work when you are not typing." />
          <div className="doc-body">
            <div className="key-groups">
              {[...GROUPS.map(group => [group, SHORTCUTS.filter(s => s.group === group).map(s => [s.id, written(s), s.name])] as const), ['Also', ALSO.map(([key, name]) => [key, key, name])] as const].map(([group, keys]) => (
                <section key={group}>
                  <h4>{group}</h4>
                  <div className="rows">
                    {keys.map(([id, key, name]) => <p className="item key-row" key={id}><span>{name}</span><Keycaps keys={key} /></p>)}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
