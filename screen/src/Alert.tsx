// A notice that stays on screen beside what it is about: an icon and a few words. The design system has no
// inline alert (its Alert dialog interrupts, its Toast goes away by itself), so this fills that gap from existing tokens.
import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

const ICON = { info: Info, warning: AlertTriangle, error: AlertCircle } as const;

/**
 * `info` explains, `warning` says take care, `error` says something failed.
 * Pass `live` when it appears after something you did, so a screen reader says it: an error interrupts, the others wait their turn.
 */
export function Alert({ tone = 'info', live, id, className, children }: { tone?: keyof typeof ICON; live?: boolean; id?: string; className?: string; children: ReactNode }) {
  const Icon = ICON[tone];
  return (
    <div className={className ? `alert ${className}` : 'alert'} data-tone={tone} id={id} role={live ? (tone === 'error' ? 'alert' : 'status') : undefined}>
      <Icon size={16} aria-hidden="true" />
      <div className="said">{children}</div>
    </div>
  );
}
