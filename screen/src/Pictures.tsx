import { createContext, useContext, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Dialog } from '../components/graphical';
import { DialogHead } from './DialogHead';

/** A picture sent in this chat, with the words it went with. */
export type Shown = { name: string; words: string };
/** Every picture sent in this chat, oldest first, so the large view can go from one to the next. */
export const ChatPictures = createContext<Shown[]>([]);

/** What you sent, as small pictures under your words: proof it arrived. Press one to see it large, here. */
export function Pictures({ sid, names, words }: { sid: string; names: string[]; words: string }) {
  const chat = useContext(ChatPictures);
  const [open, setOpen] = useState<string | null>(null);
  const own = names.map(name => ({ name, words }));
  // A picture not in the chat's list yet is shown with the others sent beside it.
  const all = open && chat.some(p => p.name === open) ? chat : own;
  const at = Math.max(0, all.findIndex(p => p.name === open));
  const src = (name: string) => `/shots/${encodeURIComponent(sid)}/${name}`;
  const go = (by: number) => setOpen(all[(at + by + all.length) % all.length].name);
  return (
    <div className="sent-pictures" onClick={e => e.stopPropagation()}>
      {names.map((name, i) => (
        <button type="button" key={name} title="Look at this picture" onClick={() => setOpen(name)}><img src={src(name)} alt={`Picture ${i + 1} you sent`} /></button>
      ))}
      <Dialog.Root open={open !== null} onOpenChange={(next: boolean) => { if (!next) setOpen(null); }}>
        <Dialog.Portal>
          <Dialog.Backdrop forceRender className="k-confirm-backdrop" />
          <Dialog.Popup className="doc-dialog lightbox" id="lightbox" onKeyDown={(e: React.KeyboardEvent) => { e.stopPropagation(); if (all.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) go(e.key === 'ArrowLeft' ? -1 : 1); }}>
            <DialogHead title="What you sent" about={all[at]?.words} />
            {open && <img className="large" src={src(all[at].name)} alt={`Picture ${at + 1} of ${all.length}`} />}
            {all.length > 1 && (
              <div className="steps-row">
                <Button variant="ghost" aria-label="Previous picture" onClick={() => go(-1)}><ChevronLeft size={16} aria-hidden="true" /></Button>
                <span aria-live="polite">{at + 1} of {all.length}</span>
                <Button variant="ghost" aria-label="Next picture" onClick={() => go(1)}><ChevronRight size={16} aria-hidden="true" /></Button>
              </div>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
