// The frame: a sidebar of groups and pages, a "go to a page" finder on ⌘K, a light/dark/auto switch, and the page itself.
import { useEffect, useMemo, useState } from 'react';
import { Compass, PanelLeft } from 'lucide-react';
import { Button, Dialog, Input } from '../components/graphical';
import { Breadcrumb, Kbd } from '../src/kit/layout';
import { Segmented } from '../src/kit/forms';
import type { Group, Page } from './registry';
import { Stage, UsageSection } from './Stage';

export type Theme = 'light' | 'dark' | 'auto';
const THEMES = [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'auto', label: 'Auto' }] as const;

const idFromHash = () => location.hash.replace(/^#\/?/, '');
const useHashId = () => {
  const [id, setId] = useState(idFromHash);
  useEffect(() => { const on = () => setId(idFromHash()); addEventListener('hashchange', on); return () => removeEventListener('hashchange', on); }, []);
  return id;
};

function Finder({ open, onOpenChange, pages }: { open: boolean; onOpenChange: (open: boolean) => void; pages: { group: string; page: Page }[] }) {
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  const found = useMemo(() => pages.filter(p => (p.page.title + ' ' + p.group).toLowerCase().includes(text.trim().toLowerCase())), [pages, text]);
  useEffect(() => { setAt(0); }, [text]);
  useEffect(() => { if (!open) setText(''); }, [open]);
  const go = (p?: { page: Page }) => { if (!p) return; location.hash = `/${p.page.id}`; onOpenChange(false); };
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop />
        <Dialog.Popup className="d-finder" aria-label="Go to a page">
          <Input autoFocus aria-label="Page name" placeholder="Go to a page" value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setAt(i => Math.min(i + 1, found.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(i - 1, 0)); }
              else if (e.key === 'Enter') go(found[at]);
            }} />
          <ul role="listbox" aria-label="Pages">
            {found.map((p, i) => (
              <li key={p.page.id} role="option" aria-selected={i === at} data-at={i === at || undefined} onPointerEnter={() => setAt(i)} onClick={() => go(p)}>
                {p.page.title}<small>{p.group}</small>
              </li>
            ))}
            {!found.length && <li className="d-none">No page called that.</li>}
          </ul>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Shell({ groups, theme, onTheme }: { groups: Group[]; theme: Theme; onTheme: (theme: Theme) => void }) {
  const all = useMemo(() => groups.flatMap(g => g.pages.map(page => ({ group: g.title, page }))), [groups]);
  const id = useHashId();
  const current = all.find(p => p.page.id === id) ?? all[0];
  const [finder, setFinder] = useState(false);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFinder(o => !o); } };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);
  useEffect(() => { document.title = `${current.page.title} · Design system`; scrollTo(0, 0); }, [current.page.id]);
  return (
    <div className="d-shell" data-narrow={narrow || undefined}>
      <aside className="d-side">
        <div className="d-brand">
          <strong>Design system</strong>
          <Button variant="ghost" aria-label="Hide the sidebar" onClick={() => setNarrow(true)}><PanelLeft size={14} aria-hidden="true" /></Button>
        </div>
        <nav aria-label="Pages">
          {groups.map(g => (
            <div key={g.title} className="d-group">
              <h2><g.icon size={14} aria-hidden="true" />{g.title}</h2>
              {g.pages.map(p => <a key={p.id} href={`#/${p.id}`} aria-current={p.id === current.page.id ? 'page' : undefined}>{p.title}</a>)}
            </div>
          ))}
        </nav>
        <div className="d-foot">
          <Button variant="secondary" className="d-go" style={{ justifyContent: 'flex-start' }} onClick={() => setFinder(true)}><Compass size={14} aria-hidden="true" />Go to a page<span><Kbd>⌘</Kbd><Kbd>K</Kbd></span></Button>
          <Segmented label="Colour mode" value={theme} onValueChange={onTheme} options={THEMES} />
        </div>
      </aside>
      <main className="d-main">
        {narrow && <Button variant="ghost" className="d-reopen" aria-label="Show the sidebar" onClick={() => setNarrow(false)}><PanelLeft size={14} aria-hidden="true" /></Button>}
        <Breadcrumb items={[{ label: current.group }]} />
        <h1>{current.page.title}</h1>
        <p className="d-lede">{current.page.description}</p>
        {current.page.lead}
        {current.page.sections.map(s => <Stage key={s.title} {...s} code={current.group === 'System' ? undefined : s.code} />)}
        {current.page.usage && <UsageSection usage={current.page.usage} />}
      </main>
      <Finder open={finder} onOpenChange={setFinder} pages={all} />
    </div>
  );
}
