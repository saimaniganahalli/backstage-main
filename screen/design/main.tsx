// The design-system page. It is for auditing the system and the kit, it is never shipped: build.mjs does not reach it.
// Run `npm run design` in screen/.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { GraphicalProvider, theme } from '../components/graphical';
import '../components/graphical/styles.css';
import '../src/screen.css';
import '../src/kit/kit.css';
import './design.css';
import { Shell, type Theme } from './Shell';
import { GROUPS } from './pages';

const dark = matchMedia('(prefers-color-scheme: dark)');
const watch = (changed: () => void) => { dark.addEventListener('change', changed); return () => dark.removeEventListener('change', changed); };
const KEY = 'design.theme';
// A link can set the mode, as in `?theme=dark`; otherwise the last choice is kept.
const saved = (): Theme => {
  const asked = new URLSearchParams(location.search).get('theme');
  if (asked === 'light' || asked === 'dark' || asked === 'auto') return asked;
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'auto'; } catch { return 'auto'; }
};

function Root() {
  const system = useSyncExternalStore(watch, () => dark.matches);
  const [choice, setChoice] = useState<Theme>(saved);
  const mode = choice === 'auto' ? (system ? 'dark' : 'light') : choice;
  useEffect(() => { try { localStorage.setItem(KEY, choice); } catch { /* a private window keeps nothing */ } }, [choice]);
  return (
    <GraphicalProvider document={theme} colorMode={mode}>
      <Shell groups={GROUPS} theme={choice} onTheme={setChoice} />
    </GraphicalProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
