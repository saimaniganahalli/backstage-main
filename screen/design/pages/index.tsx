import { Boxes, Palette, SlidersHorizontal } from 'lucide-react';
import type { Group, Page } from '../registry';
import { controls } from './controls';
import { kit } from './kit';
import { system } from './system';
import { USAGE } from './usage';

const documented = (pages: Page[]): Page[] => pages.map(p => ({ ...p, usage: USAGE[p.id] ?? p.usage }));

export const GROUPS: Group[] = [
  { title: 'System', icon: Palette, pages: documented(system) },
  { title: 'Controls', icon: SlidersHorizontal, pages: documented(controls) },
  { title: 'Kit', icon: Boxes, pages: documented(kit) },
];
