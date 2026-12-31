import type { SolidId } from 'wobblekin/solid';
import { CREATURES } from './creatures.ts';
import type { Meal } from './meals.ts';

/** Who is out, and how. Both windows read it, and it is kept for the next start. */
export interface Choice {
  key: string;
  /** Out on the desktop, or at home. */
  out: boolean;
  way: 'follows' | 'stays';
  look: SolidId;
  /** Height in CSS pixels. */
  size: number;
  /** How far from the pointer it stops, as a share of its size. */
  far: number;
  /** Fills that were changed, for each creature: { cat: { '#ff9a45': '#22aa66' } }. */
  colors: Record<string, Record<string, string>>;
  /** Which colouring of a large one. */
  coat: number;
  /** Where it stays, in units of the desktop. Left out, the lower right corner. */
  spot?: [x: number, y: number];
  /** Of its voice, 0 to 1. */
  loud: number;
  /** When each creature ate last, and how full it was then. */
  meals: Record<string, Meal>;
}
export const SIZES = [56, 200] as const;
export const FARS = [0.6, 4] as const;
export const FIRST: Choice = { key: 'cat', out: true, way: 'follows', look: 'fluffy', size: 128, far: 0.78, colors: {}, coat: 0, loud: 0.6, meals: {} };

/** What was kept, as far as it still makes sense. */
export function revive(text: string | null): Choice {
  let kept: Partial<Choice> = {};
  try {
    kept = JSON.parse(text ?? '{}') ?? {};
  } catch { /* nothing worth keeping */ }
  const all = { ...FIRST, ...kept };
  return {
    ...all,
    key: CREATURES.some((c) => c.key === all.key) ? all.key : FIRST.key,
    way: all.way === 'stays' ? 'stays' : 'follows',
    size: Math.min(SIZES[1], Math.max(SIZES[0], Number(all.size) || FIRST.size)),
    far: Math.min(FARS[1], Math.max(FARS[0], Number(all.far) || FIRST.far)),
    colors: all.colors && typeof all.colors === 'object' ? all.colors : {},
    loud: Number.isFinite(all.loud) ? Math.min(1, Math.max(0, all.loud)) : FIRST.loud,
    meals: Object.fromEntries(Object.entries(all.meals ?? {}).filter(([, m]) => Number.isFinite(m?.at) && Number.isFinite(m?.full))),
  };
}
