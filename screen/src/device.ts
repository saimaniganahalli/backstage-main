// Which size of screen the live canvas shows your app at: desktop, tablet or phone.
import { useSyncExternalStore } from 'react';

export type Device = 'desktop' | 'tablet' | 'phone';
export type View = { w: number; h: number };
/** How wide each one is, in CSS pixels. Desktop is the size every kept picture is taken at. */
export const WIDE: Record<Device, number> = { desktop: 1440, tablet: 820, phone: 390 };
export const DESKTOP: View = { w: 1440, h: 900 };

const KEY = 'backstage-device';
const kept = (): Device => { const v = localStorage.getItem(KEY); return v === 'tablet' || v === 'phone' ? v : 'desktop'; };
let device: Device = kept(), view: View = DESKTOP;
const heard = new Set<() => void>();

export const setDevice = (next: Device) => { device = next; localStorage.setItem(KEY, next); heard.forEach(tell => tell()); };
export const useDevice = () => useSyncExternalStore(tell => { heard.add(tell); return () => { heard.delete(tell); }; }, () => device);

/** The view your app is in right now, as the canvas last laid it out. */
export const viewNow = () => view;
export const setView = (next: View) => { view = next; };

/** How the canvas lays a device out. `scale` is how much smaller than 1440 by 900 the canvas is drawn.
 *  A smaller device is shown at its own width, never larger than life, and as tall as the canvas has room for. */
export function fitted(of: Device, scale: number) {
  if (of === 'desktop') return { ...DESKTOP, k: scale, left: 0 };
  const wide = 1440 * scale, tall = 900 * scale, w = WIDE[of], k = Math.min(1, wide / w);
  return { w, h: Math.round(tall / k), k, left: Math.round((wide - w * k) / 2) };
}
