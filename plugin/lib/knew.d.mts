export type Area = 'design' | 'log' | 'contracts' | 'other';
export type Knew = Record<Area, { loaded: string[]; before: string[]; after: string[] }>;
export const AREAS: Area[];
export const AREA_NAMES: Record<Area, string>;
export function areaOf(target: string): Area | null;
export function knew(rows: { type: string; tool?: string; label?: string; detail?: string; failed?: boolean; files?: { rel: string }[] }[], loaded?: { t: number; file: string }[], until?: number): Knew;
