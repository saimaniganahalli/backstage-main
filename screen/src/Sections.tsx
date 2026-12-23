// The pictures going with a comment, numbered the way the canvas numbers them, each with a note of its own.
// The note is optional: the main note still says what the whole thing is about.
import { X } from 'lucide-react';
import { Button, Input } from '../components/graphical';
import { NOTE_MAX, type Shot } from './Snap';

const round = { width: 24, height: 24, minHeight: 0, padding: 0, borderRadius: 'var(--radius-full)' } as const;
const field = { height: 28, minHeight: 0, padding: '0 var(--space-s)' } as const;

export function Sections({ shots, onChange }: { shots: Shot[]; onChange: (next: Shot[]) => void }) {
  const note = (i: number, value: string) => onChange(shots.map((s, j) => (j === i ? { ...s, note: value.slice(0, NOTE_MAX) } : s)));
  return (
    <ol className="attached sections" id="attached">
      {shots.map((shot, i) => (
        <li className="pic" key={i}>
          <b className="n">{i + 1}</b>
          <img src={shot.image} alt={`Picture ${i + 1} going with your note`} />
          <Input aria-label={`Note on picture ${i + 1}`} placeholder={shots.length > 1 ? `Note on ${i + 1}` : 'A note on this (optional)'} maxLength={NOTE_MAX} style={field} value={shot.note || ''}
            onChange={e => note(i, e.target.value)}
            // Enter is not "send": a note is one line, and Cmd+Enter sends, as in the main box.
            onKeyDown={e => { if (e.key !== 'Enter') return; e.preventDefault(); if (e.metaKey || e.ctrlKey) e.currentTarget.form?.requestSubmit(); }} />
          <Button variant="secondary" className="unsnap" style={round} aria-label={`Remove picture ${i + 1}`} onClick={() => onChange(shots.filter((_, j) => j !== i))}><X size={14} aria-hidden="true" /></Button>
        </li>
      ))}
    </ol>
  );
}
