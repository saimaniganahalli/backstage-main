import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { GraphicalProvider, theme } from '../components/graphical';
import '../components/graphical/styles.css';
import './screen.css';
import { App } from './App';
import { Update } from './Update';
import { Usage } from './Usage';

const dark = matchMedia('(prefers-color-scheme: dark)');
const watch = (changed: () => void) => {
  dark.addEventListener('change', changed);
  return () => dark.removeEventListener('change', changed);
};

function Root() {
  const isDark = useSyncExternalStore(watch, () => dark.matches);
  return (
    <GraphicalProvider document={theme} colorMode={isDark ? 'dark' : 'light'}>
      {location.pathname === '/usage' ? <Usage /> : <><App /><Update /></>}
    </GraphicalProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
