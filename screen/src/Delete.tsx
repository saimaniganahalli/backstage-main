// Throw away a comment the agent has not heard yet. Its words cannot be got back, so the first press asks.
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '../components/graphical';

export function Delete({ what, verb = 'Delete', disabled, onDelete }: { what: string; /** Given another word than Delete, the button says it in place of the bin. */ verb?: string; disabled?: boolean; onDelete: () => void }) {
  const worded = verb !== 'Delete';
  const [sure, setSure] = useState(false);
  const size = { height: 28, minHeight: 0, padding: sure || worded ? '0 var(--space-s)' : 0, width: sure || worded ? 'auto' : 28, fontSize: 'var(--size-s)' };
  return (
    <Button type="button" variant={sure ? 'danger' : 'ghost'} className="delete" style={size} disabled={disabled} title={sure ? undefined : verb}
      aria-label={sure ? `Press again to ${verb.toLowerCase()} ${what}` : `${verb} ${what}`} onBlur={() => setSure(false)} onClick={() => (sure ? onDelete() : setSure(true))}>
      {sure ? `${verb}?` : worded ? verb : <Trash2 size={14} aria-hidden="true" />}
    </Button>
  );
}
