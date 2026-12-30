import type { Play } from '../solid/acts.ts';
import type { Kind } from './body.ts';

/** What an animal, a bird or a small creature can do besides what everyone can. */
export function playsOf(kind?: Kind): readonly Play[] {
  if (!kind) return [];
  if (kind.critter) return kind.critter.plays ?? ['wink'];
  if (kind.bird) return ['flap', 'perch', 'star', 'wink', ...(kind.bird.gait === 'walk' ? [] : (['fly', 'hover', 'glide'] as const))];
  return ['wink'];
}
/** How it gets about, if not like an animal with four legs. */
export const gaitOf = (kind?: Kind) => kind?.critter?.gait ?? kind?.bird?.gait;
