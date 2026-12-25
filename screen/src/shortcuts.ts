// Keys for the screen's actions. A key presses the button with that id, as you would, so there is one way
// each thing happens and a button that is disabled stays disabled. A letter on its own is a tool; Shift and a
// letter opens a panel; 1 to 3 pick how the canvas looks back. Edits waiting for your OK keep A and R, and
// guides keep H and V while measuring: those are handled first, in App.tsx.
export type Shortcut = { key: string; shift?: boolean; id: string; name: string; group: 'Write' | 'Look closer' | 'Pictures' | 'Look back' | 'Open' };

export const SHORTCUTS: Shortcut[] = [
  { key: 'c', id: 'point', name: 'Spotlight: click something in your app', group: 'Write' },
  { key: 'p', id: 'snap', name: 'Snap a section', group: 'Write' },
  { key: 'r', id: 'recordBtn', name: 'Record', group: 'Write' },
  { key: 'm', id: 'measure', name: 'Measure', group: 'Look closer' },
  { key: 'x', id: 'xray', name: 'X-ray', group: 'Look closer' },
  { key: 't', id: 'tokens', name: 'Tokens', group: 'Look closer' },
  { key: 'i', id: 'page', name: 'Save a screenshot of the page', group: 'Pictures' },
  { key: '1', id: 'modeLive', name: 'Live', group: 'Look back' },
  { key: '2', id: 'modeBoth', name: 'Before and after', group: 'Look back' },
  { key: '3', id: 'modeShot', name: 'Where it changed, inside Before and after', group: 'Look back' },
  { key: 'e', id: 'expand', name: 'Hide or show the activity panel', group: 'Look back' },
  { key: 's', shift: true, id: 'shipBtn', name: 'Ship', group: 'Open' },
  { key: 'm', shift: true, id: 'modelsBtn', name: 'Models (in the Backstage menu)', group: 'Open' },
  { key: 'u', shift: true, id: 'usageBtn', name: 'Usage (in the Backstage menu)', group: 'Open' },
  { key: 'a', shift: true, id: 'agentsBtn', name: 'Agents', group: 'Open' },
  { key: 'q', shift: true, id: 'queueBtn', name: 'Waiting requests', group: 'Open' },
];

/** The one chord that is not a button: the page picture, copied to the clipboard to paste anywhere. */
export const isCopyPage = (e: { key: string; shiftKey: boolean; metaKey: boolean; ctrlKey: boolean; altKey: boolean }) =>
  e.key.toLowerCase() === 'c' && e.shiftKey && (e.metaKey || e.ctrlKey) && !e.altKey;
export const COPY_PAGE_EVENT = 'backstage:copy-page';

/** The key as it is written for a person: "M", "Shift M", "?". */
export const written = (s: Pick<Shortcut, 'key' | 'shift'>) => (s.shift ? 'Shift ' : '') + s.key.toUpperCase();
/** The key as a screen reader is told it (aria-keyshortcuts). */
export const spoken = (s: Pick<Shortcut, 'key' | 'shift'>) => (s.shift ? 'Shift+' : '') + s.key.toUpperCase();

/** Which shortcut a key press is, if any. Shift must match: Shift M and M are not the same. */
export const shortcutFor = (e: { key: string; shiftKey: boolean }) => SHORTCUTS.find(s => s.key === e.key.toLowerCase() && !!s.shift === e.shiftKey) || null;
