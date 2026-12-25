// An Undo that was not applied, because the file had changed since. "Show the file" says which, and what Claude
// had changed in it. Nothing here writes to it.
import { useState } from 'react';
import { Button, Dialog } from '../components/graphical';
import { small } from './Bar';
import { DialogHead } from './DialogHead';
import type { Row } from './story';

export function Clash({ row }: { row: Row }) {
  const [open, setOpen] = useState(false);
  const file = row.files?.[0];
  return (
    <>
      <span id="conflict">{row.note}</span>
      <Button style={small} id="showFile" onClick={() => setOpen(true)}>Show the file</Button>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop />
          <Dialog.Popup className="doc-dialog" id="clash">
            <DialogHead title={file?.rel || 'The file'} about="What Claude changed. Your own edits are still in the file." />
            <div className="doc-body"><pre>{String(file?.diff || '').split('\n').filter(l => !/^(---|\+\+\+|@@)/.test(l)).join('\n')}</pre></div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

/** The held edit that was not undone, until you ask for something else or Claude edits again. */
export function clashIn(rows: Row[] | undefined) {
  const last = rows?.filter(r => r.type === 'prompt' || r.type === 'edit').at(-1);
  return last?.state === 'conflict' ? last : null;
}
