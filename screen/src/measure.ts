// What you measured in your app, said in words: on the canvas, in the comment box, and to size its picture.
import { called } from './pick';
import type { Box } from './Snap';
import type { End, Measured } from './useLiveApp';

const some = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** "2 measurements and 1 guide line" */
export const counted = (m: Measured) => [m.items.length && some(m.items.length, 'measurement'), m.guides.length && some(m.guides.length, 'guide line')].filter(Boolean).join(' and ');
export const any = (m: Measured | null): m is Measured => !!m && m.items.length + m.guides.length > 0;

const fix = (v: number) => Math.round(v * 10) / 10;
const end = (e: End) => (!e ? 'the edge' : 'guide' in e ? 'a guide line' : 'area' in e ? 'an area you marked' : called(e));
/** One measurement as a line: "Space 20 × 151, between the “Windowsill” card and the “Greenhouse” card". */
export function inWords(item: Measured['items'][number]) {
  if (item.kind === 'box') return `Area ${item.w} × ${item.h}` + (item.holds[0] ? `, round ${called(item.holds[0])}${item.holds.length > 1 ? ` and ${item.holds.length - 1} more` : ''}` : '');
  return `Space ${fix(item.r - item.l)} × ${fix(item.b - item.t)}, across from ${end(item.left)} to ${end(item.right)}`;
}
export const guideWords = (g: Measured['guides'][number]) => `Guide line ${g.at} ${g.axis === 'y' ? 'down' : 'across'}`;

/** The part of the view to picture: round everything measured, with room to see what is beside it. */
export function around(m: Measured, wide = 1440, tall = 900): Box {
  const boxes = m.items.map(i => (i.kind === 'box' ? { x: i.x, y: i.y, w: i.w, h: i.h } : { x: i.l, y: i.t, w: i.r - i.l, h: i.b - i.t }));
  if (!boxes.length || m.guides.length) return { x: 0, y: 0, w: wide, h: tall };
  const room = 48, within = (v: number, max: number) => Math.max(0, Math.min(max, v));
  const x = within(Math.min(...boxes.map(b => b.x)) - room, wide), y = within(Math.min(...boxes.map(b => b.y)) - room, tall);
  const right = within(Math.max(...boxes.map(b => b.x + b.w)) + room, wide), bottom = within(Math.max(...boxes.map(b => b.y + b.h)) + room, tall);
  return right - x < 8 || bottom - y < 8 ? { x: 0, y: 0, w: wide, h: tall } : { x, y, w: right - x, h: bottom - y };
}
