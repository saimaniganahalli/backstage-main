// The top of every dialog: its title with the cross on the same line, and one quiet line under the title if there is
// something to say about where it came from.
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button, Dialog } from '../components/graphical';

export function DialogHead({ title, about }: { title: ReactNode; about?: ReactNode }) {
  return (
    <header className="doc-head">
      <div className="doc-head-words">
        <Dialog.Title>{title}</Dialog.Title>
        {about && <Dialog.Description>{about}</Dialog.Description>}
      </div>
      <Dialog.Close render={<Button variant="ghost" className="doc-close" aria-label="Close" title="Close" />}><X size={16} aria-hidden="true" /></Dialog.Close>
    </header>
  );
}
