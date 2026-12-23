// One demo on a dotted canvas, with the code that makes it underneath and a Copy button.
import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '../components/graphical';
import type { Page, Section } from './registry';

export function Code({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }, () => {}); };
  return (
    <div className="d-code">
      <pre><code>{text}</code></pre>
      <Button variant="ghost" onClick={copy} aria-label={copied ? 'Copied' : 'Copy the code'}>{copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied ? 'Copied' : 'Copy'}</Button>
    </div>
  );
}

export function Stage({ title, note, code, demo }: Section) {
  return (
    <section className="d-section">
      <h2>{title}</h2>
      {note && <p className="d-note">{note}</p>}
      <div className="d-canvas"><div className="d-demo">{demo}</div></div>
      {code && <Code text={code} />}
    </section>
  );
}

/** The closing section of a page: when to use it, and the code to start from. */
export function UsageSection({ usage }: { usage: NonNullable<Page['usage']> }) {
  return (
    <section className="d-section" aria-labelledby="d-usage">
      <h2 id="d-usage">Usage</h2>
      <p className="d-note">{usage.rule}</p>
      <Code text={usage.code} />
    </section>
  );
}
