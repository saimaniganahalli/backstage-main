// What the design-system page lists: groups in the sidebar, pages in each group, and on a page its sections.
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type Section = { title: string; note?: string; code?: string; demo: ReactNode };
/** What a page says about using the thing it shows: a rule in a sentence or two, then the code to start from. */
export type Usage = { rule: string; code: string };
export type Page = { id: string; title: string; description: string; sections: Section[]; /** Shown first, above the sections: a live playground. */ lead?: ReactNode; usage?: Usage };
export type Group = { title: string; icon: LucideIcon; pages: Page[] };
