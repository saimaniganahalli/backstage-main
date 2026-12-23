// Naming and finding the thing you point at in a picture. Pictures are 1440 by 900.
export type Layer = { x: number; y: number; w: number; h: number; tag: string; name?: string };
export type Pick = {
  sid?: string; file?: string; layer?: number | null; l?: Layer | null;
  live?: { el: Layer; path: string }; said?: Layer;
};

const KIND: Record<string, string> = { button: 'button', a: 'link', h1: 'heading', h2: 'heading', h3: 'heading', h4: 'heading', p: 'text', span: 'text', li: 'list item', ul: 'list', img: 'picture', svg: 'icon', input: 'field', section: 'section', article: 'card', header: 'header', footer: 'footer', main: 'page area' };

export const called = (target: Layer | null | undefined) => {
  if (!target) return 'the whole screen';
  const kind = KIND[target.tag] || 'block';
  const name = target.name && target.name.length > 26 ? target.name.slice(0, 25) + '…' : target.name;
  return name ? `the “${name}” ${kind}` : `a ${kind}`;
};

const cache = new Map<string, Promise<Layer[]>>();
export const layersOf = (sid: string, file: string) => {
  const key = sid + '/' + file;
  if (!cache.has(key)) cache.set(key, fetch(`/frames/${encodeURIComponent(sid)}/${file}.json`).then(r => r.json()).then(j => j.layers || [], () => []));
  return cache.get(key)!;
};

// The smallest thing under the pointer.
export const hit = (list: Layer[], picture: DOMRect, clientX: number, clientY: number) => {
  const x = (clientX - picture.left) / picture.width * 1440, y = (clientY - picture.top) / picture.height * 900;
  return list.reduce<number | null>((best, l, i) => x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h && (best === null || l.w * l.h <= list[best].w * list[best].h) ? i : best, null);
};

export const boxOf = (l: Layer) => ({ left: l.x / 14.4 + '%', top: l.y / 9 + '%', width: l.w / 14.4 + '%', height: l.h / 9 + '%' });
