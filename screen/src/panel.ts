// How every panel under the header is dismissed, so they all behave the same (the ui-sdk popup rule):
// Escape closes it, a press anywhere outside closes it, and a press on the button that opened it is that
// button's own click, which toggles. Without that last part the press outside closes the panel and the click
// that follows opens it again.
import type { RefObject } from 'react';

export function dismissing(onToggle: (open: boolean) => void, button?: RefObject<Element | null>) {
  return (next: boolean, details: { reason: string; event: Event }) => {
    if (next) return;
    if (details.reason === 'escape-key') return onToggle(false);
    if (details.reason !== 'outside-press') return;
    const aimed = details.event?.target;
    if (button?.current && aimed instanceof Node && button.current.contains(aimed)) return;
    onToggle(false);
  };
}
