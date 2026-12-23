// The bar between the canvas and the activity panel: drag it to give either side more room, or hide the panel.
// It follows the window-splitter pattern: a focusable separator with its value, the arrow keys, Home and End,
// and Enter (or a double press) to hide the panel and show it again. A drag settles on a few set widths when it
// comes close to one, so the in-between sizes that look unfinished are not where it comes to rest by accident.
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

const STEP = 16, BIG = 64;
/** The widths a drag settles on when it comes within SNAP of one: compact, usual, roomy, wide. */
const STOPS = [320, 380, 480, 640], SNAP = 14;

export function Splitter({ width, min, max, hidden, measure, onWidth, onToggle }: {
  /** How wide the panel is now, in pixels. */
  width: number; min: number; max: number;
  /** The panel is hidden: the bar stays so it can be brought back. */
  hidden: boolean;
  /** The panel's width as drawn, read when a drag starts. */
  measure: () => number;
  onWidth: (width: number) => void; onToggle: () => void;
}) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  const clamp = (n: number) => Math.round(Math.max(min, Math.min(max, n)));
  const move = (e: PointerEvent) => {
    if (!drag.current) return;
    // The panel is on the right, so moving the bar left makes it wider.
    const free = clamp(drag.current.width + drag.current.x - e.clientX);
    onWidth(clamp(STOPS.find(s => Math.abs(s - free) <= SNAP) ?? free));
  };
  const press = (e: KeyboardEvent) => {
    const by = e.shiftKey ? BIG : STEP, now = hidden ? min : width;
    const to = e.key === 'ArrowLeft' ? clamp(now + by) : e.key === 'ArrowRight' ? clamp(now - by) : e.key === 'Home' ? min : e.key === 'End' ? max : null;
    if (e.key === 'Enter') { e.preventDefault(); onToggle(); return; }
    if (to === null) return;
    e.preventDefault();
    if (hidden) onToggle();
    onWidth(to);
  };
  return (
    <div className={hidden ? 'splitter hidden' : 'splitter'} id="splitter" role="separator" aria-orientation="vertical" tabIndex={0}
      aria-label="Width of the activity panel" aria-valuemin={min} aria-valuemax={max} aria-valuenow={hidden ? 0 : width} aria-valuetext={hidden ? 'Hidden' : `${width} pixels wide`}
      title={hidden ? 'Drag or double-click to show the activity panel' : 'Drag to change the width. Double-click to hide the activity panel'}
      onPointerDown={e => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, width: hidden ? min : measure() }; if (hidden) { onToggle(); onWidth(min); } }}
      onPointerMove={move}
      onPointerUp={e => { drag.current = null; e.currentTarget.releasePointerCapture(e.pointerId); }}
      onPointerCancel={() => { drag.current = null; }}
      onDoubleClick={onToggle} onKeyDown={press}>
      <span aria-hidden="true" />
    </div>
  );
}
