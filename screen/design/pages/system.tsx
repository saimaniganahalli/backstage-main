// The theme's values, read from the page as it runs, so what is shown is what the screen would get.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Camera, Check, ChevronDown, Copy, ExternalLink, GitBranch, Lock, Palette, Play, Ruler, ScanSearch, Trash2 } from 'lucide-react';
import { Button } from '../../components/graphical';
import { useGraphicalTheme } from '../../components/graphical';
import type { Page } from '../registry';

let pad: CanvasRenderingContext2D | null | undefined;
const hex = (css: string) => {
  try {
    if (pad === undefined) pad = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    if (!pad) return css;
    pad.clearRect(0, 0, 1, 1); pad.fillStyle = '#000'; pad.fillStyle = css; pad.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pad.getImageData(0, 0, 1, 1).data;
    return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('') + (a < 255 ? ` ${Math.round((a / 255) * 100)}%` : '');
  } catch { return css; }
};

/** A value of one token as the page computes it now. It re-reads when the colour mode changes. */
function useComputed(property: string, token: string) {
  const { colorMode } = useGraphicalTheme();
  const ref = useRef<HTMLElement>(null);
  const [value, setValue] = useState('');
  useLayoutEffect(() => { if (ref.current) setValue(getComputedStyle(ref.current)[property as 'color'] || getComputedStyle(ref.current).getPropertyValue(token)); }, [colorMode, property, token]);
  return { ref, value };
}

function Swatch({ token }: { token: string }) {
  const { ref, value } = useComputed('backgroundColor', token);
  return (
    <div className="d-swatch">
      <i ref={ref} style={{ background: `var(--${token})` }} />
      <code className="d-swatch-name">{token}</code>
      <code>{value ? hex(value) : ''}</code>
    </div>
  );
}

const grid = (tokens: string[]) => <div className="d-swatches d-wide">{tokens.map(t => <Swatch key={t} token={t} />)}</div>;
const neutrals = Array.from({ length: 10 }, (_, i) => `neutral-${i + 1}`);
const accents = ['color-1', 'color-2', 'color-3', 'color-4'];
const meanings = ['success', 'warning', 'error'];
const tones = (base: string[]) => base.flatMap(t => [t, `${t}-translucent`, `${t}-transparent`]);


/** What the page computes for a property of one element, read again when the colour mode changes. */
function useStyle(read: (css: CSSStyleDeclaration) => string) {
  const { colorMode } = useGraphicalTheme();
  const ref = useRef<HTMLElement>(null);
  const [value, setValue] = useState('');
  useLayoutEffect(() => { if (ref.current) setValue(read(getComputedStyle(ref.current))); }, [colorMode]);
  return { ref, value };
}
const px = (n: string) => `${Math.round(parseFloat(n) * 10) / 10}px`;

// What each size is used for on the screen: counted in screen/src/screen.css, so a size nothing uses says so.
const JOBS: Record<string, string> = {
  xxs: 'Not used on the screen yet',
  xs: 'Key caps, chips and the smallest labels',
  s: 'Notes, hints, secondary lines and most of the log',
  m: 'Body text, buttons and inputs',
  l: 'Page headings',
  xl: 'Not used on the screen yet',
  xxl: 'Not used on the screen yet',
};

function SizeRow({ k, family = 'body' }: { k: string; family?: 'body' | 'display' }) {
  const display = family === 'display';
  const { ref, value } = useStyle(c => `${px(c.fontSize)} / ${px(c.lineHeight)}`);
  const size = display ? `var(--display-size-${k})` : `var(--size-${k})`, line = display ? `var(--display-line-${k})` : `var(--line-${k})`;
  return (
    <div className="d-role">
      <code>{display ? 'display' : 'size'}-{k}<small>{value}</small></code>
      <p ref={ref as React.RefObject<HTMLParagraphElement>} style={{ fontSize: size, lineHeight: line, fontFamily: display ? 'var(--font-display)' : undefined, fontWeight: display ? 'var(--weight-display-heavy)' : undefined }}>{display ? 'Your plants, watered on time' : 'The quick brown fox jumps over the lazy dog'}</p>
      {!display && <span className="d-job">{JOBS[k]}</span>}
    </div>
  );
}

function SpaceRow({ k }: { k: string }) {
  const { ref, value } = useStyle(c => px(c.width));
  return <div className="d-step-row"><code>space-{k}<small>{value}</small></code><i ref={ref as React.RefObject<HTMLElement>} style={{ width: `var(--space-${k})` }} /></div>;
}

function RadiusTile({ k }: { k: string }) {
  const { ref, value } = useStyle(c => (parseFloat(c.borderTopLeftRadius) >= 9999 ? 'full' : px(c.borderTopLeftRadius)));
  return <div><i ref={ref as React.RefObject<HTMLElement>} style={{ borderRadius: `var(--radius-${k})` }} /><code>radius-{k}<small>{value}</small></code></div>;
}

/** Press Play and a square travels the width of its track with the token's duration and easing. */
function Travel({ token, label }: { token: 'motion' | 'motion-large'; label: string }) {
  const [on, setOn] = useState(false);
  const { ref, value } = useStyle(c => `${c.getPropertyValue(`--${token}-duration`).trim()} · ${c.getPropertyValue(`--${token}-easing`).trim()}`);
  return (
    <div className="d-travel" ref={ref as React.RefObject<HTMLDivElement>}>
      <code>{label}<small>{value}</small></code>
      <div className="d-track"><i data-on={on || undefined} style={{ transitionDuration: `var(--${token}-duration)`, transitionTimingFunction: `var(--${token}-easing)` } as CSSProperties} /></div>
      <Button variant="secondary" aria-label={`Play ${label}`} onClick={() => setOn(o => !o)}><Play size={14} aria-hidden="true" />Play</Button>
    </div>
  );
}

const ICONS: [string, ReactNode][] = [
  ['Check', <Check key="a" size={14} aria-hidden="true" />], ['Copy', <Copy key="b" size={14} aria-hidden="true" />], ['Trash2', <Trash2 key="c" size={14} aria-hidden="true" />],
  ['ChevronDown', <ChevronDown key="d" size={14} aria-hidden="true" />], ['ArrowRight', <ArrowRight key="e" size={14} aria-hidden="true" />], ['ExternalLink', <ExternalLink key="f" size={14} aria-hidden="true" />],
  ['Camera', <Camera key="g" size={14} aria-hidden="true" />], ['Ruler', <Ruler key="h" size={14} aria-hidden="true" />], ['ScanSearch', <ScanSearch key="i" size={14} aria-hidden="true" />],
  ['Palette', <Palette key="j" size={14} aria-hidden="true" />], ['GitBranch', <GitBranch key="k" size={14} aria-hidden="true" />], ['Lock', <Lock key="l" size={14} aria-hidden="true" />],
];
function IconStroke() {
  const { ref, value } = useStyle(c => c.getPropertyValue('--icon-stroke-width').trim() || '—');
  return <p className="d-note" ref={ref as React.RefObject<HTMLParagraphElement>}>Lucide, outlined. Stroke width <code>{value}</code>, set by the theme. Sizes in use: 14 beside text, 16 in a larger control.</p>;
}

const SIZES = ['xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl'];
const SPACES = ['xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl'];
const RADII = ['xs', 's', 'm', 'l', 'xl', 'full'];

export const system: Page[] = [
  {
    id: 'colors', title: 'Colours', description: 'The palette, in the colour mode you have chosen. Switch Light and Dark in the sidebar to compare.',
    sections: [
      { title: 'Surfaces', note: 'The page and the layers raised above it, one fill step each.', demo: grid(neutrals.slice(0, 3)) },
      { title: 'Edges', note: 'Hairlines and the strokes of controls, from quiet to firm.', demo: grid(neutrals.slice(3, 6)) },
      { title: 'Ink', note: 'Text and icon colours, from quiet meta up to primary reading ink.', demo: grid(neutrals.slice(6)) },
      { title: 'Accents', note: 'The theme’s own colours. color-1 is the accent.', demo: grid(accents) },
      { title: 'Meaning', note: 'Success, warning and error. The yellow of warning is not readable as text on white, so use it as a tint or a dot.', demo: grid(meanings) },
      { title: 'Tints', note: 'Every colour has a stronger -translucent and a lighter -transparent level.', demo: grid(tones([...accents, ...meanings])) },
    ],
  },
  {
    id: 'typography', title: 'Typography', description: 'Three families and a size scale. Sizes come with their own line height.',
    sections: [
      { title: 'Body sizes', note: 'Every piece of text uses one size from the scale, with the line height that comes with it. The pixel pair is what the page computes now.', code: 'font-size: var(--size-m);\nline-height: var(--line-m);', demo: <div className="d-wide d-roles">{SIZES.map(k => <SizeRow key={k} k={k} />)}</div> },
      { title: 'Display sizes', note: 'Headings, in the display family at its heavy weight.', code: 'font-family: var(--font-display);\nfont-size: var(--display-size-l);\nline-height: var(--display-line-l);', demo: <div className="d-wide d-roles">{SIZES.map(k => <SizeRow key={k} k={k} family="display" />)}</div> },
      { title: 'Families and weights', code: 'font-family: var(--font-body);\nfont-weight: var(--weight-body-heavy);', demo: <div className="d-wide d-type">{(['body', 'display', 'data'] as const).map(f => <p key={f} style={{ fontFamily: `var(--font-${f})` }}><code>font-{f}</code><span style={{ fontWeight: `var(--weight-${f}-regular)` }}>Regular </span><span style={{ fontWeight: `var(--weight-${f}-medium)` }}>Medium </span><span style={{ fontWeight: `var(--weight-${f}-heavy)` }}>Heavy</span></p>)}</div> },
    ],
  },
  {
    id: 'spacing', title: 'Spacing', description: 'One scale for padding, margin and gap. A pixel value that has a token here should use the token.',
    sections: [
      { title: 'Scale', note: 'Each step is drawn at its own width, with the pixels the page computes for it.', demo: <div className="d-wide d-scale">{SPACES.map(k => <SpaceRow key={k} k={k} />)}</div> },
    ],
  },
  {
    id: 'radii', title: 'Radii and depth', description: 'Corner radii and the shadows that lift a surface.',
    sections: [
      { title: 'Radius', code: 'border-radius: var(--radius-m);', demo: <div className="d-wide d-tiles">{RADII.map(k => <RadiusTile key={k} k={k} />)}</div> },
      { title: 'Shadow', note: 'Shadows read best in Light. In Dark they are faint, so check a raised surface in both.',code: 'box-shadow: var(--shadow-m);', demo: <div className="d-wide d-tiles">{['s', 'm', 'l'].map(k => <div key={k}><i style={{ boxShadow: `var(--shadow-${k})`, borderRadius: 'var(--radius-m)' }} /><code>shadow-{k}</code></div>)}</div> },
    ],
  },
  {
    id: 'motion', title: 'Motion', description: 'Duration and easing, in two sizes.',
    sections: [
      { title: 'Durations', note: 'The small pair is for a state changing under the pointer. The large pair is for something sizeable moving. Press Play to see each.', code: 'transition: transform var(--motion-duration) var(--motion-easing);\ntransition: transform var(--motion-large-duration) var(--motion-large-easing);', demo: <div className="d-wide d-col"><Travel token="motion" label="motion" /><Travel token="motion-large" label="motion-large" /></div> },
    ],
  },
  {
    id: 'icons', title: 'Icons', description: 'One family, one weight.',
    sections: [
      { title: 'Library', code: "import { Copy } from 'lucide-react';\n\n<Copy size={14} aria-hidden=\"true\" />", demo: <div className="d-wide d-col"><IconStroke /><div className="d-icons">{ICONS.map(([name, icon]) => <div key={name}>{icon}<code>{name}</code></div>)}</div></div> },
    ],
  },
];
