import { unpack } from './pack.ts';
import type { Packed } from './pack.ts';
import { chase as run } from './chase.ts';
import type { ChaseOptions } from './chase.ts';
import { mount } from './stage.ts';
import type { SolidOptions } from './stage.ts';

/** The engine as it is copied into other websites, without the library of drawings. */
export const show = (canvas: HTMLCanvasElement, { art, ...options }: Omit<SolidOptions, 'art'> & { art: Packed }) => mount(canvas, { ...options, art: unpack(art) });
/** The same drawing, running after the pointer over the whole page. */
export const chase = ({ art, ...options }: Omit<ChaseOptions, 'art'> & { art: Packed }) => run({ ...options, art: unpack(art) });
