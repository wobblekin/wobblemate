import type { Kind } from './body.ts';
import { KINDS } from './kinds.ts';

/** Drawings that have a detailed body of their own. */
export const PETS = Object.keys(KINDS);
export type { Kind };
export const petOf = (id: string): Kind | undefined => KINDS[id];
