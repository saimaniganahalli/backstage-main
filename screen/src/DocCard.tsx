// A document the agent wrote to: a card that shows what it is, and opens to what was written.
import { Fragment, useState } from 'react';
import { FileText } from 'lucide-react';
import { Button, Dialog } from '../components/graphical';
import { DialogHead } from './DialogHead';

export type Doc = { file: string; date: string | null; who: string | null; entries: string[]; body: string; step: number };

const nameOf = (file: string) => file.split('/').pop()!;
const clean = (line: string) => line.replace(/[*`_]{1,2}([^*`_]+)[*`_]{1,2}/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
const day = (date: string) => new Date(date + 'T00:00:00').toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
// What was written, minus headings that only repeat the title.
const written = (doc: Doc) => doc.body.split('\n').filter((l, i) => !(i === 0 && /^#{1,6}\s/.test(l) && l.includes(doc.entries[0])));
// The first words that say more than the title does: a paragraph, or failing that the first point.
const preview = (doc: Doc) => {
  const lines = written(doc).map(l => l.trim()).filter(l => l && !/^([#>|]|title:|date:|---)/i.test(l));
  const prose = lines.filter(l => !/^([-*]|\d+\.)\s/.test(l));
  const text = clean((prose.length ? prose.join(' ') : lines.join(' ')).replace(/^([-*]|\d+\.)\s+/, ''))
    .replace(/^(\d{4}-\d{2}-\d{2}|[A-Z][a-z]{2} \d{1,2},? \d{4})\s*[·:—-]*\s*/, '');
  return (text.startsWith(doc.entries[0]) ? text.slice(doc.entries[0].length).replace(/^[\s.:—-]+/, '') : text).slice(0, 220);
};

// Enough Markdown to read a decision: headings, lists and paragraphs.
export function Written({ body }: { body: string }) {
  return (
    <>
      {body.split('\n').map((line, i) => {
        const heading = line.match(/^#{1,6}\s+(.*)$/), item = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
        if (heading) return <h4 key={i}>{clean(heading[1])}</h4>;
        if (item) return <p key={i} className="item">{clean(item[1])}</p>;
        return line.trim() ? <p key={i}>{clean(line)}</p> : <Fragment key={i} />;
      })}
    </>
  );
}

export function DocCard({ doc, verb, onStep }: { doc: Doc; verb: string; onStep: (i: number) => void }) {
  const [open, setOpen] = useState(false);
  const meta = [doc.date && day(doc.date), doc.who].filter(Boolean).join(' · ');
  const about = doc.entries.length === 1 ? preview(doc) : '';
  const slug = String(doc.entries[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20);
  const repeats = slug.length > 8 && nameOf(doc.file).includes(slug);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger render={<Button variant="secondary" className="doc" aria-label={`Open ${nameOf(doc.file)}: ${doc.entries[0]}`} />}>
        <span className="doc-card">
          {!repeats && <span className="doc-file"><FileText size={14} aria-hidden="true" /><span>{nameOf(doc.file)}</span></span>}
          <span className="doc-title">{doc.entries[0]}</span>
          {about && about !== doc.entries[0] && <span className="doc-preview">{about}</span>}
          {doc.entries.slice(1, 3).map((e, i) => <span key={i} className="doc-more">{e}</span>)}
          {doc.entries.length > 3 && <span className="doc-meta">and {doc.entries.length - 3} more</span>}
          {meta && <span className="doc-meta">{meta}</span>}
        </span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Popup className="doc-dialog">
          <DialogHead title={doc.entries[0]} about={<>{verb} {doc.file}{meta ? ` · ${meta}` : ''}</>} />
          <div className="doc-body"><Written body={written(doc).join('\n')} /></div>
          <div className="doc-foot">
            <Button variant="secondary" onClick={() => { setOpen(false); onStep(doc.step); }}>Show when it was written</Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
