import { bounds } from '../geometry.ts';
import type { Mark } from '../types.ts';

// A drawing is flat, so what it does not say has to be read from it: which marks are its legs and its
// muzzle, and where the legs begin. That is enough to give each of them its own depth.

/** Which side of the body a leg is on: near you, far from you, or one on each side. */
export type Lane = 'near' | 'far' | 'both';
/** 0 faces you, -1 is drawn from the side looking left, 1 looking right. */
export type Side = -1 | 0 | 1;
export interface Stance {
  /** Legs of a figure drawn from the side, by mark number. */
  legs: Map<number, Lane>;
  /** The patch that the nose sits on. */
  snout: number;
  /** Where the legs begin, counted down the page, and the middle of the feet. */
  hip: number;
  middle: number;
  /** The middle between the eyes, or the one eye that shows. */
  eye: { x: number; y: number } | null;
  /** Marks at the very bottom: feet, whichever way it faces. */
  feet: number[];
  /** Walks on four legs. */
  four: boolean;
}

interface Spot { i: number; x: number; y: number; r: number }
export function stanceOf(marks: readonly Mark[], side: Side): Stance {
  const boxes = marks.map((k) => bounds(k.pts));
  const all = bounds(marks.flatMap((k) => k.pts));
  const [W, H] = [all.x1 - all.x0 || 1, all.y1 - all.y0 || 1];
  const spots = (want: (k: Mark, i: number) => boolean) => marks.flatMap((k, i): Spot[] => {
    const b = boxes[i];
    return want(k, i) ? [{ i, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, r: (b.x1 - b.x0) / 2 }] : [];
  });
  // two eyes side by side
  const pairOf = (list: Spot[], apart = 2.1) => {
    for (const a of list) for (const b of list) {
      if (b.x - a.x > (a.r + b.r) * apart && Math.abs(a.y - b.y) < H * 0.03 && Math.min(a.r, b.r) > Math.max(a.r, b.r) * 0.75) return [a, b];
    }
    return null;
  };
  const dots = spots((k) => k.kind === 'dot');
  const pair = side ? null : pairOf(dots.filter((d) => marks[d.i].parts.some((p) => p.motion === 'blink')), 1.25) ?? pairOf(dots);

  const winks = dots.filter((d) => marks[d.i].parts.some((p) => p.motion === 'blink'));
  const one = side ? winks[0] ?? dots.sort((a, b) => a.y - b.y)[0] : null;
  const eye = pair ? { x: (pair[0].x + pair[1].x) / 2, y: (pair[0].y + pair[1].y) / 2 } : one ? { x: one.x, y: one.y } : null;

  const area = (i: number) => (boxes[i].x1 - boxes[i].x0) * (boxes[i].y1 - boxes[i].y0);
  const shapes = marks.map((_, i) => i).filter((i) => marks[i].kind === 'shape');
  const trunk = shapes.reduce((best, i) => (best < 0 || area(i) > area(best) ? i : best), -1);
  const feet = marks.map((_, i) => i).filter((i) => {
    const [k, b] = [marks[i], boxes[i]];
    if (i === trunk || trunk < 0 || (k.kind !== 'shape' && k.kind !== 'line') || k.parts.some((p) => p.motion === 'wag' || p.motion === 'roll')) return false; // nor tails, nor wheels
    return b.y1 > all.y1 - H * 0.09 && b.y1 > boxes[trunk].y1 && b.y1 - b.y0 < H * 0.5 && b.x1 - b.x0 < W * 0.34 && area(i) < area(trunk) * 0.5;
  }).sort((a, b) => boxes[a].x0 + boxes[a].x1 - boxes[b].x0 - boxes[b].x1);
  const legs = new Map<number, Lane>();
  let pairs = 0;
  for (let n = 0; n < feet.length; n++) {
    const mid = (i: number) => (boxes[i].x0 + boxes[i].x1) / 2;
    pairs++;
    // two legs close together are the near one and the far one; one alone stands for both
    if (n + 1 < feet.length && mid(feet[n + 1]) - mid(feet[n]) < W * 0.24) {
      legs.set(feet[n], 'near').set(feet[++n], 'far');
    } else legs.set(feet[n], 'both');
  }

  let snout = -1;
  if (!side && pair) {
    const [x, y, gap] = [(pair[0].x + pair[1].x) / 2, (pair[0].y + pair[1].y) / 2, pair[1].x - pair[0].x];
    const nose = spots((k, i) => (k.kind === 'dot' || k.kind === 'line') && boxes[i].x1 - boxes[i].x0 < gap).find((d) => Math.abs(d.x - x) < gap * 0.16 && d.y > y && d.y < y + gap * 1.2);
    if (nose) snout = marks.findIndex((k, i) => k.kind === 'patch' && i < nose.i && area(i) < W * H * 0.3 && boxes[i].x0 < nose.x && boxes[i].x1 > nose.x && boxes[i].y0 < nose.y && boxes[i].y1 > nose.y && Math.abs(boxes[i].x0 + boxes[i].x1 - 2 * x) < gap * 0.3 && boxes[i].y0 > y - gap);
  }
  const hip = feet.length ? Math.min(boxes[trunk].y1, all.y1 - H * 0.08) : all.y1 - H * 0.2;
  return { legs: side ? legs : new Map(), snout, eye, feet, hip, middle: trunk < 0 ? (all.x0 + all.x1) / 2 : (boxes[trunk].x0 + boxes[trunk].x1) / 2, four: !!side && pairs > 1 };
}
