// Proof for a note that pointed at a spot: that spot as it was when the note was sent and as it is when the
// request is done. Only the spot is compared, so a change elsewhere on the page never passes for this one.
// "Changed" is all that is claimed. Whether it is fixed is for the person to say.

// Pictures are taken 1440 by 900. A note given at another width was about another layout, which they cannot show.
const WIDE = [1400, 1480];
const NEAR = 8;
// Pixel for pixel: red, green and blue together differ by more than TINY, in at least LEAST pixels.
export const TINY = 3, LEAST = 8;

// The box you pointed at, in pixels of the view, with how far the page was scrolled. Null when it cannot be
// compared: nothing pointed at, another width, or no word on the scroll (a picture there could be of elsewhere).
export function boxFrom(at) {
  const n = k => (Number.isFinite(at?.[k]) ? Math.round(at[k]) : null);
  const [x, y, w, h, vw, sx, sy] = ['x', 'y', 'w', 'h', 'vw', 'sx', 'sy'].map(n);
  if ([x, y, w, h, vw, sx, sy].includes(null) || vw < WIDE[0] || vw > WIDE[1] || w < 4 || h < 4) return null;
  const left = Math.max(0, x), top = Math.max(0, y), right = Math.min(1440, x + w), bottom = Math.min(900, y + h);
  if (right - left < 4 || bottom - top < 4) return null;
  return { x: left, y: top, w: right - left, h: bottom - top, sx: Math.max(0, sx), sy: Math.max(0, sy) };
}

// The box with what is just round it, where a shadow or a ring belongs to it, kept inside the picture.
export function around(box) {
  const x = Math.max(0, box.x - NEAR), y = Math.max(0, box.y - NEAR);
  return { x, y, w: Math.min(1440, box.x + box.w + NEAR) - x, h: Math.min(900, box.y + box.h + NEAR) - y };
}

// Did anything inside the box change? `diff` is the whole page's, as regionDiff gives it.
export function spotChanged(diff, box) {
  if (!diff?.changed) return false;
  const parts = diff.spots?.length ? diff.spots : [diff];
  return parts.some(s => s.x < box.x + box.w + NEAR && s.x + s.w > box.x - NEAR && s.y < box.y + box.h + NEAR && s.y + s.h > box.y - NEAR);
}
