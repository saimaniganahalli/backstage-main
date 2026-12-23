'use client';

// Hints: one tooltip for the whole page, so every control behaves the same.
//
// ui-sdk's rule: a tooltip names a control or adds a short hint when the pointer rests on it or keyboard focus
// reaches it; Escape closes it; it never takes focus and holds no links or buttons. This component keeps that
// rule in one place. Any element with a `title` (or `data-tip`) gets a themed tooltip, so a control never has the
// browser's own slow, unstyled one and a new control needs nothing more than its `title`.
//
// While a hint shows, the element's `title` is held back, so the browser does not show its own as well, and an
// icon-only control keeps its name for a screen reader. Both are put back when the hint goes away.
import { useEffect, useId, useRef, useState } from 'react';
import { themeContainer } from './component-theme';
import { ThemedTooltip } from './primitives';

const Positioner = themeContainer(ThemedTooltip.Positioner, 'ui-positioner');
/** How long the pointer rests before a hint shows. A second control reached straight after the first shows at once. */
const REST = 350;
const CHAINED = 500;

type On = { el: Element; text: string };

const hintOf = (el: Element) => (el.getAttribute('title') ?? el.getAttribute('data-tip') ?? '').trim();
// A frame's `title` is its name for a screen reader, not a hint: the page inside it is what you are pointing at.
const aimedAt = (node: EventTarget | null) => { const el = node instanceof Element ? node.closest('[title], [data-tip]') : null; return el && el.tagName !== 'IFRAME' ? el : null; };

export function Hints() {
  const id = useId();
  const [on, setOn] = useState<On | null>(null);
  const held = useRef<{ el: Element; title: string | null; label: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const shownAt = useRef(0);

  useEffect(() => {
    const put = () => {
      const h = held.current;
      held.current = null;
      if (!h) return;
      h.el.removeAttribute('aria-describedby');
      h.el.removeAttribute('data-hinted');
      if (h.label) h.el.removeAttribute('aria-label');
      if (h.title !== null && h.el.isConnected && !h.el.hasAttribute('title')) h.el.setAttribute('title', h.title);
    };
    const hide = () => {
      clearTimeout(timer.current);
      if (held.current) shownAt.current = Date.now();
      put();
      setOn(null);
    };
    const show = (el: Element) => {
      const text = hintOf(el);
      if (!text || el.closest('[data-no-hint]')) return;
      if (held.current?.el === el) return;
      put();
      const title = el.getAttribute('title');
      // Holding the title back must not leave a control with no name for a screen reader.
      const named = el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby') || !!el.textContent?.trim();
      if (!named) el.setAttribute('aria-label', text);
      if (title !== null) el.removeAttribute('title');
      el.setAttribute('aria-describedby', id);
      // Marks the control as held, so code that keeps its own `title` up to date leaves it alone meanwhile.
      el.setAttribute('data-hinted', '');
      held.current = { el, title, label: !named };
      setOn({ el, text });
    };
    const soon = (el: Element, now: boolean) => {
      clearTimeout(timer.current);
      if (now || Date.now() - shownAt.current < CHAINED) show(el);
      else timer.current = setTimeout(() => show(el), REST);
    };

    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = aimedAt(e.target);
      if (!el) return;
      if (held.current?.el === el) return;
      // Reaching the control from inside itself is not a new visit.
      if (e.relatedTarget instanceof Node && el.contains(e.relatedTarget)) return;
      soon(el, false);
    };
    const out = (e: PointerEvent) => {
      const el = aimedAt(e.target) ?? held.current?.el;
      if (!el) return;
      if (e.relatedTarget instanceof Node && el.contains(e.relatedTarget)) return;
      if (aimedAt(e.relatedTarget) === el) return;
      hide();
    };
    // Keyboard focus shows it at once; a click that happens to focus a control does not.
    const focus = (e: FocusEvent) => {
      const el = aimedAt(e.target);
      if (el && e.target instanceof Element && e.target.matches(':focus-visible')) soon(el, true);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && held.current) hide(); };

    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', hide);
    document.addEventListener('keydown', key);
    addEventListener('blur', hide);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('keydown', key);
      removeEventListener('blur', hide);
      clearTimeout(timer.current);
      put();
    };
  }, [id]);

  // A control that goes away while its hint shows takes the hint with it.
  useEffect(() => {
    if (!on) return;
    const check = setInterval(() => { if (!on.el.isConnected) setOn(null); }, 400);
    return () => clearInterval(check);
  }, [on]);

  return (
    <ThemedTooltip.Root open={!!on}>
      <ThemedTooltip.Portal>
        <Positioner anchor={on?.el ?? null} side="top" sideOffset={8} collisionPadding={8}>
          <ThemedTooltip.Popup id={id} className="moment-tip">{on?.text}</ThemedTooltip.Popup>
        </Positioner>
      </ThemedTooltip.Portal>
    </ThemedTooltip.Root>
  );
}
