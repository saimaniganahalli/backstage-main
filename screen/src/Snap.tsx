// Snap a section: drag a box on the canvas. Boxes are measured on the 1440 by 900 canvas.
import { useState, type PointerEvent } from 'react';
import { boxOf } from './pick';
import { Help } from './Help';

export type Box = { x: number; y: number; w: number; h: number };
/** A picture going with a comment. */
export type Shot = { image: string; region?: Box; path?: string; /** The size of view it was cut from, when that was not the desktop one. */ view?: { w: number; h: number }; /** How far the running app was scrolled when it was cut. */ scroll?: { sx: number; sy: number } | null; /** What you said about this one picture. */ note?: string };
/** How long a note on one picture can be. */
export const NOTE_MAX = 1000;
/** A moment of a recording, as a picture, with what you did just before it. */
export type Frame = { image: string; kind: string; name: string; at: number };
const DID: Record<string, string> = { start: 'At the start', click: 'You clicked', type: 'You typed in', change: 'You changed', key: 'You pressed', scroll: 'You scrolled', page: 'The page changed by itself' };
export const said = (f: Frame) => (DID[f.kind] || DID.page) + (f.name ? (f.kind === 'key' ? ` ${f.name}` : ` “${f.name}”`) : '');
/** How many pictures one comment can carry. */
export const MOST = 4;

/**
 * The numbers on the canvas: where each snapped section was, numbered the way the comment box numbers them. Only for
 * the page you snapped on, and only at the width you snapped it: a region is measured in your app, at the width the
 * canvas showed it, so at another width it is not where it was. `fit` is how the canvas shows your app now (its width,
 * its scale and where it starts) and `scale` how many screen pixels one canvas pixel is.
 */
export function SnapMarks({ shots, path, fit, scale }: { shots: Shot[]; path: string | null; fit: { w: number; k: number; left: number }; scale: number }) {
  const here = (path || '').split('#')[0];
  return <>{shots.map((s, i) => {
    if (!s.region || (s.path && path && s.path.split('#')[0] !== here) || (s.view?.w ?? 1440) !== fit.w) return null;
    // From your app's pixels to the canvas's, the way the box was first taken from the canvas.
    const r = s.region, on = { x: (r.x * fit.k + fit.left) / scale, y: r.y * fit.k / scale, w: r.w * fit.k / scale, h: r.h * fit.k / scale };
    return <div className="snap-mark" key={i} style={boxOf({ ...on, tag: '' })} aria-hidden="true"><b>{i + 1}</b></div>;
  })}</>;
}

export function SnapLayer({ onBox, n = 1 }: { onBox: (box: Box) => void; n?: number }) {
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [taking, setTaking] = useState(false);

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const within = (v: number, max: number) => Math.max(0, Math.min(max, v));
    return { x: within((e.clientX - r.left) / r.width * 1440, 1440), y: within((e.clientY - r.top) / r.height * 900, 900) };
  };

  return (
    <div className="snap-layer" id="snapLayer"
      onPointerDown={e => { if (taking || e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); setFrom(point(e)); setBox(null); }}
      onPointerMove={e => {
        if (!from || taking) return;
        const to = point(e);
        setBox({ x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), w: Math.abs(to.x - from.x), h: Math.abs(to.y - from.y) });
      }}
      onPointerUp={() => {
        setFrom(null);
        // A click without a drag is not a box.
        if (!box || box.w < 16 || box.h < 16) return setBox(null);
        setTaking(true);
        onBox(box);
      }}>
      <p className="mode-hint" role="status">{taking ? 'Taking the picture…' : <Help keys="Esc" does="cancels">Drag a box around what needs fixing.</Help>}</p>
      {box && <div className="snap-box" style={boxOf({ ...box, tag: '' })}><b>{n}</b></div>}
    </div>
  );
}

const draw = (source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, width: number, height: number) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) });
  canvas.getContext('2d')!.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
};

// Cut the box out of a picture already on the canvas.
export function cropPicture(img: HTMLImageElement, box: Box) {
  const kx = img.naturalWidth / 1440, ky = img.naturalHeight / 900;
  return draw(img, box.x * kx, box.y * ky, box.w * kx, box.h * ky, box.w, box.h);
}

// A pasted or dropped screenshot, shrunk if it is very large.
export async function fromFile(file: Blob) {
  const picture = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(picture.width, picture.height));
  return draw(picture, 0, 0, picture.width, picture.height, picture.width * k, picture.height * k);
}
