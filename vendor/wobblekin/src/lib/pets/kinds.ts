import { SEAS } from './sea.ts';
import { BIRDS } from './birds.ts';
import { BUGS } from './bugs.ts';
import type { Blob, Coat, Ear, Kind, Looks, Paint, Piece, Tint } from './body.ts';
import type { V3 } from './clay.ts';

// The animals, as plain data: what makes each one different from the others. See body.ts for how to read it.

const coat = (main: string, stripe: string, light: string, more: Partial<Coat> = {}): Coat => ({ coat: main, stripe, light, bare: '#ff9c98', extra: '#f0b64c', nose: '#e0525f', line: '#2a1512', iris: '#b35c26', ...more });
const looks = (more: Partial<Looks> = {}): Looks => ({ eye: [0.32, -0.085, 0.162, 0.182], mouth: [-0.302, 1, 0.062], nose: [-0.222, 1, 0], brow: [0.295, 0.185, 0.9], blush: [0.49, -0.3, 0.5], ...more });

/* ── Shapes that many have ── */

const LIPS: Blob[] = [['E', 0.075, -0.3, 0.505, 0.135, 0.1, 0.115, 0.16], ['e', 0, -0.385, 0.45, 0.13, 0.09, 0.12, 0.12]];
const CHEEKS: Blob[] = [['S', 0.58, -0.12, 0.1, 0.77, -0.165, 0.05, 0.13, 0.012, 0.09], ['S', 0.52, -0.26, 0.1, 0.69, -0.335, 0.05, 0.12, 0.012, 0.08]];
const CROWN: Blob = ['s', 0, 0.5, 0.04, 0.02, 0.62, 0.1, 0.07, 0.012, 0.12];
/** A short round muzzle in front of the face. */
const muzzle = (w: number, h: number, deep: number, y = -0.29, tint: Tint = 0, k = 0.07): Blob => ['e', 0, y, 0.44, w, h, deep, k, tint];
/** A smaller, longer head, for whoever has a neck. */
const SLIM: Blob[] = [['e', 0, 0.05, -0.02, 0.55, 0.5, 0.5], ['E', 0.17, -0.17, 0.07, 0.37, 0.29, 0.38, 0.2]];
const BELLY: Paint = [2, 'b', 0, 0.06, 0.32, 0.25, 0.31, 0.26, 0.08];
/** The whole front of the body, as cats have it. */
const BIB: Paint = [2, 'R', 3.2, -1, 3.2, 1, 0.79, 0.79, 0.11];
const SOCKS: Paint = [2, 'y', -2, -0.4, 0.018];
const FEET: Paint = [2, 'y', -2, -0.342, 0.018];
const FACE: Paint = [2, 'm', 0.46, -0.43, 0.215, 0.115, 0.24];

const point = (w: number, h: number, more: Partial<Ear> = {}): Ear => ({ form: 0, at: [0.465, 0.32, 0], size: [w, h, 0.15], roll: 0, yaw: 0.42, nod: 0, fluff: 1, ...more });
const round = (w: number, h: number, x: number, y: number, roll: number, more: Partial<Ear> = {}): Ear => ({ form: 1, at: [x, y, 0], size: [w, h, 0.13], roll, yaw: 0.3, nod: 0, ...more });
const leaf = (w: number, h: number, x: number, y: number, roll: number, more: Partial<Ear> = {}): Ear => ({ form: 2, at: [x, y, 0], size: [w, h, 0.13], roll, yaw: 0.25, nod: 0, ...more });
const puff = (size: number, tint: Tint = 0) => ({ long: 0.034, thick: [size * 0.8, size, size * 0.9] as V3, tint, pose: [0, 0.2, 0, 0.3] as const });

/** Spots spread over an egg, a little uneven, as nature has them. */
function spots(tint: Tint, n: number, [x, y, z]: V3, [rx, ry, rz]: V3, size: number, where: (p: V3) => boolean): Paint[] {
  const out: Paint[] = [];
  for (let i = 0; i < n; i++) {
    const h = 1 - ((i + 0.5) * 2) / n;
    const r = Math.sqrt(1 - h * h);
    const p: V3 = [Math.cos(i * 2.39996 + 0.4) * r, h, Math.sin(i * 2.39996 + 0.4) * r];
    if (!where(p)) continue;
    const s = size * (0.75 + 0.5 * (((i * 7) % 5) / 4));
    out.push([tint, 'b', ...[x + p[0] * rx, y + p[1] * ry, z + p[2] * rz, s, s * (0.85 + ((i * 3) % 4) * 0.12), s].map((v) => Math.round(v * 1000) / 1000), 0.14]);
  }
  return out;
}
/** A row of soft spikes over the crown and down the nape. */
const crest = (n: number, from: number, to: number, long: number, wide: number, tint: Tint = 4): Blob[] => Array.from({ length: n }, (_, i) => {
  const a = from + ((to - from) * i) / (n - 1);
  const s = 0.75 + 0.25 * Math.sin((i / (n - 1)) * Math.PI);
  const [c, d] = [Math.cos(a), Math.sin(a)];
  return ['s', ...[0, 0.03 + 0.54 * d, -0.02 + 0.58 * c, 0, 0.03 + (0.56 + long * s) * d, -0.02 + (0.6 + long * s) * c, wide * s, wide * 0.25].map((v) => Math.round(v * 1000) / 1000), 0.012, tint, 0];
});
const spine = (n: number, long: number, wide: number, z: number, tint: Tint = 4): Blob[] => Array.from({ length: n }, (_, i) => {
  const y = Math.round((0.36 - (0.5 * i) / (n - 1)) * 1000) / 1000;
  return ['s', 0, y, z + 0.06 - 0.05 * i, 0, y + 0.02, z - long - 0.03 * i, wide, wide * 0.25, 0.012, tint, 0];
});
const scarf = (y: number, wide: number, more: Blob[] = []): Piece => ({ bone: 'chest', step: 0.02, blobs: [['o', 0, y, 0.01, wide, 0.062, 0.085, 0.03, 4, 0], ...more] });
const HOOVES = { feet: 'hoof' as const };

/* ── Cats ── */

const cat: Kind = {
  coat: coat('#fb992f', '#c55a17', '#fff0d8'), tall: 2, fur: [0.026, 0.03, 0.042],
  head: [...LIPS, ...CHEEKS, CROWN], ears: point(1, 1),
  tail: { long: 0.165, thick: [0.092, 0.11, 0.122], paint: [...[0.13, 0.33, 0.53, 0.72].map((t): Paint => [1, 'y', t - 0.045, t + 0.045, 0.012, 0.006]), [2, 'y', 0.818, 9, 0.018, 0.009]] },
  paint: {
    head: [
      [1, 'c', 0, 0.72, 0, 1.32, 0.012, 0.062], [1, 'C', 0.17, 0.88, 0.24, 1.35, 0.01, 0.05], [1, 'c', 0, 1.3, 0, 4.4, 0.05, 0.036],
      ...[[2.05, 0.4], [2.62, 0.5], [3.2, 0.5], [3.72, 0.4]].map(([t, w]): Paint => [1, 'C', 0.16, t, 0.16 + w, t + 0.02, 0.085, 0.02, 0.05]),
      ...[[-0.01, 0.42], [-0.18, 0.46], [-0.36, 0.34]].map(([t, w]): Paint => [1, 'S', -0.26, t + 0.02, w - 0.26, t, 0.045, 0.006, 0.025, 0.42]),
      FACE,
    ],
    torso: [[1, 'R', 0, -1, 0, 1, 0.1, 0.1, 0.05], ...[[0.47, 1.5], [0.27, 1.75], [0.07, 1.8], [-0.13, 1.5]].map(([t, w]): Paint => [1, 'R', 0.34, t, w, t - 0.07, 0.034, 0.008]), BIB],
    arm: [[1, 'y', -0.078, -0.022, 0.014], [1, 'y', -0.204, -0.156, 0.013], [1, 'y', -0.32, -0.28, 0.012], SOCKS],
    leg: [...[0.12, -0.02, -0.16].map((t): Paint => [1, 's', -0.26, t - 0.03, 0.12, t + 0.03, 0.034, 0.006]), FEET],
  },
  face: looks({ blush: [0.47, -0.3, 0.3], whiskers: 1 }),
};
const sleepyCat: Kind = {
  ...cat, coat: coat('#a5a3b3', '#4a4857', '#fbf8f6', { bare: '#ffa3b1', iris: '#6f8fb8' }), rest: 'LOAF', turn: 0.4, tall: 1.5,
  face: looks({ mouth: [-0.302, 1, 0.062], blush: [0.5, -0.27, 0.6], whiskers: 1, sleepy: 1 }),
  paint: { ...cat.paint, head: [...cat.paint!.head!.slice(0, -1), [2, 'm', 0.52, -0.4, 0.27, 0.13, 0.2]] },
};
const tiger: Kind = {
  ...cat, coat: coat('#fb8a22', '#33201d', '#fff4e4', { bare: '#ff9c98', nose: '#8a3b3a' }), tall: 1.94,
  head: [...LIPS, ...CHEEKS], ears: round(0.2, 0.36, 0.46, 0.36, 0.62),
  tail: { long: 0.165, thick: [0.085, 0.09, 0.095], paint: [...[0.18, 0.4, 0.62].map((t): Paint => [1, 'y', t - 0.045, t + 0.045, 0.012, 0.006]), [1, 'y', 0.82, 9, 0.018, 0.009]] },
  paint: {
    ...cat.paint,
    head: [
      [1, 'c', 0, 0.66, 0, 1.5, 0.016, 0.05], ...[[0.78, 0.13], [1.0, 0.2], [1.24, 0.24]].map(([t, w]): Paint => [1, 'C', 0.02, t - 0.02, w, t + 0.07, 0.04, 0.012]),
      [1, 'c', 0, 1.5, 0, 4.2, 0.045, 0.036], ...[[2.1, 0.42], [2.6, 0.5], [3.1, 0.5], [3.6, 0.4]].map(([t, w]): Paint => [1, 'C', 0.1, t, 0.12 + w, t + 0.04, 0.08, 0.012, 0.05]),
      ...[[0.06, 0.4], [-0.13, 0.46], [-0.32, 0.36]].map(([t, w]): Paint => [1, 'S', -0.26, t + 0.03, w - 0.26, t - 0.02, 0.052, 0.006, 0.025, 0.42]),
      [2, 'm', 0.44, -0.43, 0.2, 0, 0], [2, 'B', 0.3, 0.17, 0.5, 0.12, 0.05, 0.3, 0.3],
    ],
  },
  face: looks({ nose: [-0.222, 1.15, 0], blush: [0.5, -0.3, 0.45], whiskers: 0.8 }),
};
const lion: Kind = {
  coat: coat('#ffc23f', '#b9601c', '#fff2d2', { nose: '#5b2f26' }), tall: 2, fur: [0.02, 0.026, 0.03],
  head: [...LIPS, ['q', 0, -0.03, -0.09, 0.7, 0.6, 0.5, 120, 0.25, 0.125, 0.05, 1, 0.045, 0.22, 0.36]],
  ears: round(0.18, 0.4, 0.42, 0.42, 0.5, { at: [0.42, 0.42, 0.16] }),
  tail: { long: 0.165, thick: [0.055, 0.055, 0.13], paint: [[1, 'y', 0.72, 9, 0.02, 0.012]] },
  paint: { head: [[2, 'm', 0.3, -0.36, 0.13, 0, 0]], torso: [BIB], arm: [SOCKS], leg: [FEET] },
  face: looks({ nose: [-0.222, 1.2, 1], blush: [0.45, -0.28, 0.5], whiskers: 0.7 }),
};

/* ── Dogs and their cousins ── */

const dog: Kind = {
  coat: coat('#e59a4b', '#a85a22', '#fff3df', { nose: '#33211f', bare: '#ffb09e' }), tall: 1.86, fur: [0.02, 0.026, 0.03],
  head: [muzzle(0.23, 0.17, 0.2), ['e', 0, -0.4, 0.42, 0.13, 0.08, 0.14, 0.08]],
  ears: { form: 2, at: [0.62, 0.36, -0.02], size: [0.27, 0.86, 0.13], roll: 2.86, yaw: -0.85, nod: 0, full: 1, back: 1, inner: 1 },
  tail: { long: 0.09, thick: [0.09, 0.09, 0.07], pose: [0.9, 0.5, 0.2, 0.9], paint: [[2, 'y', 0.36, 9, 0.02, 0.01]] },
  paint: {
    head: [[2, 'm', 0.42, -0.43, 0.24, 0.13, 1.4], [2, 'c', 0, 0.5, 0, 2.3, 0.13, 0.1, 0.04]],
    torso: [[1, 'b', 0.3, 0.02, -0.18, 0.2, 0.22, 0.2, 0.1], BIB], arm: [[2, 'y', -2, -0.33, 0.018]], leg: [[1, 'b', 0.14, 0.02, -0.1, 0.16, 0.15, 0.17, 0.1], FEET],
  },
  face: looks({ nose: [-0.205, 1.35, 1], mouth: [-0.305, 1, 0.062], grin: 0.5, blush: [0.5, -0.3, 0.5] }),
};
const husky: Kind = {
  ...cat, coat: coat('#7f8296', '#4c4f61', '#fdfbfa', { nose: '#2b2430', extra: '#2f86dd', iris: '#5f9fe0', bare: '#ffa6ac' }), tall: 2.02,
  head: [muzzle(0.2, 0.15, 0.19), ...CHEEKS], ears: point(0.92, 1.06, { roll: -0.08 }),
  tail: { long: 0.15, thick: [0.1, 0.17, 0.09], paint: [[2, 'y', 0.66, 9, 0.02, 0.012]] },
  more: [scarf(0.42, 0.27, [['s', 0, 0.4, 0.26, 0, 0.2, 0.37, 0.1, 0.02, 0.05, 4, 0], ['S', 0.06, 0.38, 0.27, 0.11, 0.31, 0.33, 0.07, 0.03, 0.04, 4, 0]])],
  paint: { head: [[1, 'c', 0, 0.6, 0, 3, 0.1, 0.2, 0.1], [2, 'm', 0.5, -0.4, 0.27, 0.07, 0.36], [2, 'B', 0.29, 0.16, 0.5, 0.17, 0.075, 0.3, 0.3]], torso: [BIB], arm: [[2, 'y', -2, -0.3, 0.02]], leg: [[2, 'y', -2, -0.25, 0.02]] },
  face: looks({ nose: [-0.21, 1.25, 1], grin: 0.25, whiskers: 0 }),
};
const fox: Kind = {
  ...cat, coat: coat('#fb7f26', '#4a241d', '#fffaf2', { nose: '#33201f' }), tall: 2.06,
  head: [muzzle(0.15, 0.12, 0.22), ['S', 0.56, -0.14, 0.12, 0.84, -0.2, 0.06, 0.16, 0.012, 0.1], ['S', 0.5, -0.28, 0.12, 0.7, -0.38, 0.06, 0.12, 0.012, 0.08]],
  ears: point(1.02, 1.2, { tip: 1 }),
  tail: { long: 0.165, thick: [0.08, 0.2, 0.075], paint: [[2, 'y', 0.66, 9, 0.02, 0.014]] },
  paint: { head: [[2, 'm', 0.66, -0.42, 0.21, 0, 0]], torso: [BIB], arm: [[1, 'y', -2, -0.3, 0.018]], leg: [[1, 'y', -2, -0.3, 0.018]] },
  face: looks({ nose: [-0.235, 1.15, 1], mouth: [-0.325, 0.9, 0.05] }),
};
const runner: Kind = {
  ...dog, coat: coat('#f0a75c', '#c06f2c', '#fff5e6', { nose: '#33211f', extra: '#ef4f5f' }), tall: 1.95, rest: 'STAND', turn: 0.6,
  head: [muzzle(0.19, 0.14, 0.22), ...CHEEKS], ears: point(0.86, 0.92, { fluff: undefined }),
  tail: { long: 0.1, thick: [0.09, 0.13, 0.08], pose: [0.2, 0.9, 0.4, 2.6], paint: [[2, 'y', 0.4, 9, 0.02, 0.01]] },
  more: [scarf(0.4, 0.27)],
  paint: { head: [[2, 'm', 0.56, -0.41, 0.24, 0, 0], [2, 'B', 0.27, 0.17, 0.5, 0.09, 0.05, 0.3, 0.3]], torso: [BIB], arm: [SOCKS], leg: [FEET] },
  face: looks({ nose: [-0.21, 1.25, 1], grin: 0.55 }),
};
const raccoon: Kind = {
  ...cat, rest: 'PLOP', coat: coat('#8c8a9c', '#363242', '#fbf7f5', { nose: '#241f2b', bare: '#d98a98', iris: '#c0733a' }), tall: 1.92,
  head: [muzzle(0.18, 0.13, 0.2), ...CHEEKS], ears: round(0.17, 0.36, 0.45, 0.36, 0.5),
  tail: { long: 0.16, thick: [0.1, 0.15, 0.11], paint: [...[0.16, 0.38, 0.6].map((t): Paint => [1, 'y', t - 0.052, t + 0.052, 0.012, 0.008]), [1, 'y', 0.8, 9, 0.018, 0.01]] },
  paint: {
    head: [[2, 'm', 0.62, -0.36, 0.2, 0.07, 0.4], [2, 'B', 0.34, 0.12, 0.45, 0.31, 0.11, 0.5, 0.12], [1, 'B', 0.36, -0.1, 0.45, 0.29, 0.185, 0.6, 0.1], [1, 'S', 0.3, -0.16, -0.05, -0.24, 0.12, 0.05, 0.03, 0.42]],
    torso: [BELLY], arm: [[1, 'y', -2, -0.36, 0.018]], leg: [[1, 'y', -2, -0.31, 0.018]],
  },
  face: looks({ nose: [-0.215, 1.25, 1], blush: [0.47, -0.34, 0.3], brow: [0.29, 0.2, 0] }),
};
const redPanda: Kind = {
  ...raccoon, rest: 'PLOP', coat: coat('#d9622b', '#4b231d', '#fff6ea', { nose: '#2b1a1c', bare: '#ffe0cf' }), tall: 1.98, fat: 1.1,
  ears: point(0.95, 0.95, { fluff: 1 }),
  tail: { long: 0.17, thick: [0.12, 0.17, 0.12], paint: [...[0.14, 0.34, 0.54, 0.74].map((t): Paint => [2, 'y', t - 0.04, t + 0.04, 0.012, 0.008]), [1, 'y', 0.9, 9, 0.018, 0.01]] },
  paint: {
    head: [[2, 'm', 0.3, -0.38, 0.15, 0, 0], [2, 'B', 0.29, 0.14, 0.5, 0.1, 0.06, 0.3, 0.2], [2, 'B', 0.62, -0.2, 0.25, 0.17, 0.16, 0.3, 0.14], [1, 'F', 0.33, -0.27, 0.4, -0.5, 0.045, 0.07, 0.03]],
    torso: [[1, 'R', 3.2, -1, 3.2, 1, 0.9, 0.9, 0.11]], arm: [[1, 'y', -2, 0.02, 0.03]], leg: [[1, 'y', -2, -0.12, 0.03]],
  },
};

/* ── Bears, and whoever is round ── */

const bear: Kind = {
  rest: 'PLOP',
  coat: coat('#a9602c', '#6f3a1a', '#f6d3a3', { nose: '#33201d' }), tall: 1.92, fur: [0.024, 0.03, 0.03], fat: 1.2, limbs: [1.1, 1.05],
  head: [muzzle(0.24, 0.17, 0.2, -0.3, 2)], ears: round(0.2, 0.36, 0.47, 0.36, 0.66),
  tail: puff(0.1), paint: { torso: [BELLY], arm: [], leg: [] },
  face: looks({ nose: [-0.215, 1.35, 1], mouth: [-0.312, 0.95, 0.062], grin: 0.5, blush: [0.5, -0.28, 0.6] }),
};
const panda: Kind = {
  ...bear, coat: coat('#fbf7f4', '#33303a', '#fffdf9', { nose: '#2a262e', iris: '#a05a30', bare: '#e58c9a' }),
  head: [muzzle(0.19, 0.13, 0.17)], ears: round(0.2, 0.36, 0.47, 0.36, 0.66, { back: 1, inner: 1, full: 1 }), tail: puff(0.1, 1),
  paint: { head: [[1, 'B', 0.335, -0.105, 0.5, 0.235, 0.25, 0.5, 0.07]], torso: [[1, 'y', 0.3, 2, 0.03]], arm: [[1, 'y', -2, 2, 0.02]], leg: [[1, 'y', -2, 2, 0.02]] },
  face: looks({ nose: [-0.215, 1.15, 1], blush: [0.52, -0.33, 0.6], brow: [0.29, 0.22, 0] }),
};
const koala: Kind = {
  ...bear, coat: coat('#9d9bb0', '#6d6a80', '#fbf5f2', { nose: '#2f2b38', bare: '#ff9aa8' }), tall: 1.84, fat: 1.16,
  head: [], ears: round(0.29, 0.5, 0.5, 0.2, 0.92, { fur: 0.06 }), tail: undefined,
  face: looks({ nose: [-0.17, 1.12, 2], mouth: [-0.345, 0.85, 0], blush: [0.5, -0.28, 0.5], eye: [0.335, -0.085, 0.145, 0.165] }),
};
const mouse: Kind = {
  ...bear, coat: coat('#a09db1', '#75728a', '#fdf6f2', { nose: '#4a3a44', bare: '#ff9aa6' }), tall: 1.98, fat: 1.1, limbs: [0.92, 0.95],
  head: [muzzle(0.13, 0.1, 0.18, -0.29)], ears: round(0.33, 0.6, 0.43, 0.3, 0.82),
  tail: { long: 0.17, thick: [0.045, 0.038, 0.024], tint: 3, pose: [1.2, -0.12, 0.8, 1.9] },
  face: looks({ nose: [-0.235, 1, 1], mouth: [-0.31, 0.85, 0.05], blush: [0.49, -0.3, 0.6], whiskers: 0.7 }),
};
const hamster: Kind = {
  ...bear, coat: coat('#fba13c', '#d9772a', '#fff6e8', { nose: '#6b3a34' }), tall: 1.84, fat: 1.42, limbs: [0.85, 0.85],
  head: [...LIPS, ['E', 0.44, -0.28, 0.12, 0.33, 0.27, 0.36, 0.14]], ears: round(0.18, 0.32, 0.46, 0.38, 0.6), tail: puff(0.06, 2),
  paint: { head: [[2, 'm', 0.6, -0.42, 0.25, 0.11, 0.36]], torso: [[2, 'R', 3.2, -1, 3.2, 1, 1.5, 1.5, 0.12]], arm: [[2, 'y', -2, -0.2, 0.03]], leg: [[2, 'y', -2, -0.24, 0.03]] },
  face: looks({ nose: [-0.23, 1, 1], blush: [0.52, -0.3, 0.6], whiskers: 0.6 }),
};
const otter: Kind = {
  ...bear, coat: coat('#94552f', '#5f3420', '#f5d9b4', { nose: '#2e1d1c' }), tall: 1.84, fat: 1.22,
  head: [['E', 0.1, -0.3, 0.46, 0.17, 0.12, 0.15, 0.1]], ears: round(0.1, 0.2, 0.6, 0.18, 0.95, { full: 1, inner: 1 }),
  tail: { long: 0.15, thick: [0.13, 0.11, 0.05], pose: [1.0, -0.06, 0.7, 0.05] },
  paint: { head: [[2, 'm', 0.56, -0.38, 0.27, 0, 0]], torso: [BIB], arm: [], leg: [] },
  face: looks({ nose: [-0.205, 1.45, 1], mouth: [-0.312, 1, 0.062], blush: [0.5, -0.29, 0.5], whiskers: 0.8 }),
};
const capybara: Kind = {
  ...bear, coat: coat('#b97743', '#7d4a2a', '#d9a06c', { nose: '#4a2c20' }), tall: 1.78, fat: 1.36,
  head: [['e', 0, -0.2, 0.36, 0.37, 0.3, 0.38, 0.14]], ears: round(0.11, 0.2, 0.46, 0.44, 0.35, { inner: 1 }), tail: puff(0.06),
  paint: { head: [[1, 'b', 0, -0.13, 0.76, 0.24, 0.16, 0.16, 0.3]], torso: [], arm: [[1, 'y', -2, -0.42, 0.02]], leg: [[1, 'y', -2, -0.36, 0.02]] },
  face: looks({ nose: undefined, nostrils: [0.085, -0.1, 0.028, 0.02], mouth: [-0.29, 1.05, 0.08], eye: [0.42, 0.06, 0.1, 0.115], brow: [0.41, 0.24, 0.6], blush: [0.54, -0.18, 0.4] }),
};
const sloth: Kind = {
  ...bear, coat: coat('#b08a66', '#5d4230', '#f8e3c6', { nose: '#33221e' }), tall: 1.84, fat: 1.24, fur: [0.034, 0.045, 0.04],
  head: [muzzle(0.17, 0.12, 0.16)], ears: round(0.1, 0.2, 0.6, 0.2, 0.9, { full: 1, inner: 0 }), tail: puff(0.08),
  paint: { head: [[2, 'b', 0, -0.13, 0.5, 0.56, 0.4, 0.5, 0.07], [1, 'B', 0.36, -0.12, 0.45, 0.24, 0.2, 0.5, 0.09]], torso: [BELLY], arm: [], leg: [] },
  face: looks({ nose: [-0.215, 1.3, 1], mouth: [-0.31, 1.35, 0.05], blush: [0.46, -0.34, 0.5], brow: [0.29, 0.17, 0] }),
};
const monkey: Kind = {
  ...bear, coat: coat('#a5602f', '#6f3b1c', '#fcd2a4', { nose: '#7a4628', bare: '#f9b98e' }), tall: 1.92, fat: 1.12,
  head: [muzzle(0.27, 0.16, 0.13, -0.3), ['s', 0, 0.5, 0.06, 0.05, 0.68, 0.14, 0.09, 0.03, 0.08]], ears: round(0.2, 0.36, 0.58, -0.04, 1.5),
  tail: { long: 0.18, thick: [0.055, 0.052, 0.05], pose: [1.25, -0.1, 0.25, 4.6] },
  paint: { head: [[2, 'b', 0, -0.25, 0.5, 0.52, 0.27, 0.5, 0.06], [2, 'B', 0.24, 0.02, 0.5, 0.26, 0.27, 0.5, 0.06]], torso: [BELLY], arm: [[2, 'y', -2, -0.4, 0.02]], leg: [[2, 'y', -2, -0.345, 0.02]] },
  face: looks({ nose: undefined, nostrils: [0.028, -0.215, 0.013, 0.01], mouth: [-0.31, 1.35, 0], blush: [0.47, -0.27, 0.6] }),
};
const squirrel: Kind = {
  ...cat, rest: 'PLOP', coat: coat('#b5672f', '#7c4119', '#fde0b8', { nose: '#4a2a22' }), tall: 1.98,
  head: [...LIPS, ['E', 0.4, -0.26, 0.14, 0.3, 0.24, 0.34, 0.12]], ears: leaf(0.17, 0.4, 0.42, 0.36, 0.32, { fur: 0.045 }),
  tail: { long: 0.23, thick: [0.12, 0.24, 0.23], pose: [1.3, 0.2, -0.15, 1.75], paint: [[1, 'S', 0, 0, 0, 2, 0.04, 0.05, 0.05]] },
  paint: { head: [[2, 'm', 0.42, -0.43, 0.2, 0, 0], [1, 'c', 0, 0.9, 0, 3.4, 0.06, 0.05, 0.04]], torso: [BIB], arm: [], leg: [] },
  face: looks({ nose: [-0.225, 1, 1], whiskers: 0.6 }),
};
const hedgehog: Kind = {
  rest: 'PLOP',
  coat: coat('#f3cda4', '#6f4128', '#fde8cd', { nose: '#33211f' }), tall: 1.95, fur: [0.012, 0.014, 0.01], fat: 1.25, limbs: [0.85, 0.85],
  head: [muzzle(0.13, 0.11, 0.2, -0.28), ['q', 0, 0.04, -0.1, 0.68, 0.55, 0.54, 150, 0.27, 0.112, 0.012, 1, 0, 0.3, 0.44, -0.72]],
  ears: round(0.14, 0.26, 0.47, 0.22, 0.75, { at: [0.47, 0.22, 0.34] }),
  torso: [['s', 0, 0, 0, 0, 0.4, 0.01, 0.42, 0.3], ['e', 0, -0.02, 0.02, 0.45, 0.335, 0.43, 0.1], ['q', 0, 0.06, -0.06, 0.42, 0.44, 0.4, 70, 0.24, 0.11, 0.012, 1, 0, 0.55, 0.1, -0.8]],
  paint: { torso: [[2, 'b', 0, 0.06, 0.36, 0.27, 0.31, 0.28, 0.1]] },
  face: looks({ nose: [-0.225, 1.2, 1], mouth: [-0.31, 0.9, 0.055], blush: [0.48, -0.29, 0.6], brow: [0.29, 0.16, 0.8] }),
};

/* ── Long ears ── */

const bunny: Kind = {
  coat: coat('#fdf6f4', '#cdb9c0', '#ffffff', { nose: '#f0788c', bare: '#ff9fb4', iris: '#4a7fb5' }), tall: 2.5, fur: [0.024, 0.03, 0.045], fat: 0.98,
  head: LIPS, ears: round(0.17, 0.9, 0.25, 0.42, 0.24), tail: puff(0.14, 2),
  paint: {}, face: looks({ nose: [-0.225, 0.95, 0], blush: [0.49, -0.29, 0.6], brow: [0.29, 0.18, 0.5], whiskers: 0.7 }),
};
const kangaroo: Kind = {
  ...cat, rest: 'PLOP', coat: coat('#f0a55c', '#b96c2e', '#ffe9cb', { nose: '#3a241f' }), tall: 2.32,
  head: [muzzle(0.18, 0.14, 0.23)], ears: leaf(0.17, 0.66, 0.34, 0.4, 0.4), limbs: [0.88, 1.15],
  tail: { long: 0.19, thick: [0.13, 0.1, 0.05], pose: [1.0, -0.06, 0.4, 0.3] },
  paint: { head: [[2, 'm', 0.34, -0.42, 0.17, 0, 0]], torso: [[2, 'b', 0, 0.03, 0.32, 0.26, 0.28, 0.27, 0.08], [1, 'f', -0.17, 0.12, 0, 0.075, 0.012, 0.014, 0.014], [1, 'f', 0.17, 0.12, 0, 0.075, 0.012, 0.014, 0.014]], arm: [], leg: [] },
  face: looks({ nose: [-0.22, 1.2, 1] }),
};
const bat: Kind = {
  ...cat, rest: 'PLOP', coat: coat('#8457d6', '#4f2f9c', '#cdb4ff', { nose: '#3a2068', bare: '#ff8fc0', iris: '#b46ad8', line: '#25124a' }), tall: 2.22, fur: [0.022, 0.028, 0.03],
  head: [muzzle(0.12, 0.09, 0.14)], ears: leaf(0.27, 0.76, 0.42, 0.26, 0.5), limbs: [0.75, 0.8], fat: 0.9, tail: undefined,
  more: [{ bone: 'wing', step: 0.018, blobs: [
    ['s', 0, 0, 0, 0.5, 0.2, 0, 0.05, 0.036, 0.02, 0, 0], ['s', 0.5, 0.2, 0, 1.08, 0.06, 0, 0.036, 0.014, 0.02, 0, 0], ['s', 0.5, 0.2, 0, 0.86, -0.3, 0, 0.03, 0.012, 0.02, 0, 0], ['s', 0.5, 0.2, 0, 0.46, -0.42, 0, 0.03, 0.012, 0.02, 0, 0],
    ['e', 0.26, -0.03, 0, 0.27, 0.24, 0.022, 0.03, 1, 0], ['e', 0.58, -0.08, 0, 0.2, 0.27, 0.022, 0.03, 0, 0], ['e', 0.79, 0.0, 0, 0.21, 0.2, 0.022, 0.03, 1, 0],
  ] }],
  paint: { head: [], torso: [BELLY], arm: [], leg: [] },
  face: looks({ nose: [-0.225, 0.95, 1], mouth: [-0.31, 1, 0.05], fangs: 1, blush: [0.49, -0.29, 0.5] }),
};

/* ── Hooves ── */

const pig: Kind = {
  rest: 'PLOP',
  coat: coat('#ff9fb1', '#e06f88', '#ffc5cf', { nose: '#ff7f99', bare: '#ff8199', extra: '#a34e5e', line: '#5a1e2e' }), tall: 1.86, fur: [0.008, 0.01, 0], fat: 1.26, ...HOOVES,
  head: [['e', 0, -0.23, 0.52, 0.21, 0.155, 0.15, 0.035, 3]],
  ears: leaf(0.2, 0.4, 0.42, 0.36, 0.72, { nod: 0.75, size: [0.2, 0.4, 0.1] }),
  tail: { long: 0.075, thick: [0.04, 0.036, 0.028], pose: [0.2, 0.9, 7.5, -0.6] }, paint: { torso: [[2, 'b', 0, 0.02, 0.36, 0.25, 0.27, 0.26, 0.2]] },
  face: looks({ nose: undefined, nostrils: [0.07, -0.225, 0.034, 0.046], mouth: [-0.415, 0.8, 0], blush: [0.5, -0.28, 0.6], eye: [0.335, -0.05, 0.145, 0.165] }),
};
const cow: Kind = {
  rest: 'PLOP',
  coat: coat('#fdf8f3', '#352c33', '#fffdf8', { extra: '#f0b553', bare: '#ff9fae', nose: '#e0708a' }), tall: 2.02, fur: [0.016, 0.02, 0.02], fat: 1.2, ...HOOVES,
  head: [['e', 0, -0.33, 0.4, 0.34, 0.2, 0.26, 0.05, 3], ['S', 0.25, 0.46, 0.06, 0.37, 0.7, 0.1, 0.085, 0.028, 0.02, 4, 0]],
  ears: leaf(0.15, 0.44, 0.56, 0.2, 1.72, { back: 1 }),
  tail: { long: 0.13, thick: [0.045, 0.042, 0.09], pose: [1.1, 0, 0.3, 1.8], paint: [[1, 'y', 0.56, 9, 0.02, 0.012]] },
  paint: { head: [[1, 'b', 0.42, 0.02, 0.3, 0.3, 0.36, 0.5, 0.06], [1, 'b', -0.5, 0.2, -0.35, 0.3, 0.27, 0.35, 0.07]], torso: [[1, 'b', -0.25, 0.1, -0.2, 0.2, 0.2, 0.22, 0.08], [1, 'b', 0.32, -0.06, 0.02, 0.15, 0.17, 0.2, 0.08]], arm: [[1, 'b', 0.05, -0.1, 0, 0.12, 0.09, 0.14, 0.1]], leg: [[1, 'b', 0.12, 0, 0.08, 0.14, 0.13, 0.14, 0.1]] },
  face: looks({ nose: undefined, nostrils: [0.12, -0.26, 0.038, 0.03], mouth: [-0.385, 1.2, 0], eye: [0.31, -0.02, 0.145, 0.165], brow: [0.29, 0.22, 0.6], blush: [0.52, -0.24, 0.5] }),
};
cow.coat.line = '#2a1a1e';
const goat: Kind = {
  ...cow, coat: coat('#f8efe4', '#b98a63', '#fffdf8', { extra: '#8d6f5b', bare: '#ffb0a8', nose: '#c9706e' }), tall: 2.06, fur: [0.026, 0.034, 0.03], fat: 1,
  head: [muzzle(0.21, 0.16, 0.22), ['S', 0.2, 0.46, 0.02, 0.27, 0.72, -0.12, 0.085, 0.05, 0.02, 4, 0], ['S', 0.27, 0.72, -0.12, 0.32, 0.78, -0.3, 0.05, 0.02, 0.02, 4, 0], ['s', 0, -0.46, 0.42, 0, -0.7, 0.44, 0.08, 0.015, 0.05, 2, 0.05]],
  ears: leaf(0.13, 0.44, 0.56, 0.2, 1.95), tail: puff(0.08),
  paint: { head: [[1, 'b', 0, 0.42, 0.2, 0.2, 0.2, 0.3, 0.2]], torso: [], arm: [], leg: [] },
  face: looks({ nose: [-0.21, 1.15, 0], mouth: [-0.3, 1, 0.06], brow: [0.29, 0.19, 0.6] }),
};
const giraffe: Kind = {
  coat: coat('#ffc23e', '#b9692a', '#fff0cc', { extra: '#7d4526', nose: '#5b3320' }), tall: 2.62, fur: [0.012, 0.014, 0.02], fat: 0.95, neck: 0.42, rest: 'STAND', turn: 0.6, ...HOOVES,
  skull: SLIM, head: [['e', 0, -0.2, 0.36, 0.25, 0.19, 0.27, 0.08, 1], ['S', 0.15, 0.48, 0, 0.18, 0.76, 0, 0.045, 0.045, 0.02, 1, 0], ['E', 0.18, 0.78, 0, 0.075, 0.075, 0.075, 0.03, 4, 0]],
  ears: leaf(0.14, 0.4, 0.45, 0.28, 1.2),
  tail: { long: 0.1, thick: [0.045, 0.04, 0.075], pose: [0.3, -0.3, 0.2, -0.7], paint: [[4, 'y', 0.42, 9, 0.02, 0.01]] },
  more: [{ bone: 'neck', step: 0.022, fur: 0.012, blobs: [['s', 0, 0.06, 0, 0, -0.52, 0, 0.17, 0.215]], paint: spots(1, 22, [0, -0.24, 0], [0.19, 0.36, 0.19], 0.062, () => true) }],
  paint: { head: spots(1, 34, [0, 0.05, -0.02], [0.55, 0.5, 0.5], 0.085, (p) => p[2] < 0.35 && p[1] > -0.5), torso: spots(1, 30, [0, 0.1, 0], [0.33, 0.45, 0.33], 0.085, (p) => p[2] < 0.55), arm: spots(1, 10, [0, -0.13, 0], [0.13, 0.24, 0.13], 0.052, () => true), leg: spots(1, 10, [0, -0.08, 0], [0.18, 0.24, 0.25], 0.07, () => true) },
  face: looks({ nose: undefined, nostrils: [0.075, -0.13, 0.024, 0.018], mouth: [-0.25, 0.95, 0], eye: [0.27, 0.06, 0.13, 0.152], brow: [0.26, 0.28, 0.7], blush: [0.4, -0.13, 0.45] }),
};
const deer: Kind = {
  coat: coat('#cf8142', '#7a4526', '#ffeed3', { extra: '#6b3f28', nose: '#3a221c' }), tall: 2.4, fur: [0.018, 0.022, 0.03], fat: 0.95, neck: 0.2, rest: 'STAND', turn: 0.6, ...HOOVES,
  skull: SLIM, head: [muzzle(0.18, 0.14, 0.2, -0.2)], ears: leaf(0.17, 0.5, 0.44, 0.26, 1.08), tail: { ...puff(0.09, 2), pose: [0, 0.9, 0, 0.3] },
  more: [
    { bone: 'neck', step: 0.024, fur: 0.02, blobs: [['s', 0, 0.06, 0, 0, -0.5, 0, 0.18, 0.23]], paint: [[2, 'b', 0, -0.25, 0.22, 0.12, 0.5, 0.12, 0.2]] },
    { bone: 'head', step: 0.016, blobs: [['S', 0.17, 0.46, 0, 0.27, 0.76, -0.02, 0.042, 0.032, 0.02, 4], ['S', 0.27, 0.76, -0.02, 0.2, 1.0, 0, 0.032, 0.02, 0.02, 4], ['S', 0.235, 0.65, -0.01, 0.4, 0.8, 0.04, 0.028, 0.018, 0.02, 4], ['S', 0.255, 0.82, -0.02, 0.38, 0.97, 0, 0.026, 0.017, 0.02, 4]] },
  ],
  paint: { head: [[2, 'm', 0.28, -0.32, 0.15, 0, 0], [2, 'B', 0.25, 0.24, 0.4, 0.09, 0.04, 0.3, 0.3]], torso: [[2, 'b', 0, 0.2, 0.3, 0.2, 0.5, 0.2, 0.1], ...spots(2, 40, [0, 0.12, 0], [0.33, 0.42, 0.33], 0.036, (p) => p[2] < -0.2)], arm: [], leg: [[2, 'b', 0.17, 0.05, -0.05, 0.05, 0.035, 0.035, 0.2], [2, 'b', 0.15, 0.1, 0.08, 0.05, 0.035, 0.035, 0.2]] },
  face: looks({ nose: [-0.135, 1.35, 1], mouth: [-0.235, 0.85, 0.06], eye: [0.27, 0.03, 0.135, 0.157], brow: [0.25, 0.25, 0.5], blush: [0.39, -0.14, 0.5] }),
};
const horse: Kind = {
  ...deer, coat: coat('#b06a39', '#5c3120', '#fff0da', { extra: '#4a2a1e', nose: '#4a2a22' }), tall: 2.18, neck: 0.24,
  head: [['e', 0, -0.17, 0.36, 0.22, 0.2, 0.26, 0.1], ['s', 0, 0.5, 0.18, 0.12, 0.24, 0.46, 0.13, 0.03, 0.05, 1, 0.05], ['s', 0, 0.52, 0.1, -0.1, 0.34, 0.42, 0.12, 0.03, 0.05, 1, 0.05], ...crest(5, 1.45, 2.9, 0.04, 0.13, 1).map((b): Blob => [...b.slice(0, 9), 0.05, 1, 0.06] as unknown as Blob)],
  ears: leaf(0.13, 0.38, 0.27, 0.42, 0.2),
  tail: { long: 0.15, thick: [0.07, 0.13, 0.06], tint: 1, pose: [0.35, 0.5, 0.2, -1.6] },
  more: [{ bone: 'neck', step: 0.024, fur: 0.02, blobs: [['s', 0, 0.06, 0, 0, -0.52, 0, 0.19, 0.24], ['s', 0, 0.08, -0.16, 0, -0.5, -0.2, 0.09, 0.07, 0.04, 1, 0.05]] }],
  paint: { head: [[2, 'f', 0, 0.2, 0, -0.1, 0.05, 0.1, 0.03]], torso: [[1, 'R', 0, 0.1, 0, 1, 0.12, 0.2, 0.05]], arm: [[2, 'y', -0.42, -0.36, 0.015]], leg: [[2, 'y', -0.37, -0.31, 0.015]] },
  face: looks({ nose: undefined, nostrils: [0.075, -0.13, 0.024, 0.02], mouth: [-0.245, 0.9, 0], eye: [0.28, 0.05, 0.13, 0.152], brow: [0.26, 0.27, 0.5], blush: [0.4, -0.12, 0.5] }),
};
const llama: Kind = {
  ...deer, coat: coat('#fdeed8', '#e2c59f', '#fffaf0', { extra: '#ea3f7c', nose: '#4a2f2a' }), tall: 2.26, neck: 0.26, fur: [0.026, 0.03, 0.03],
  head: [muzzle(0.18, 0.14, 0.2, -0.2), ['w', 0, 0.36, 0.12, 0.3, 0.2, 0.3, 26, 0.13, 0.05, 0, 0.03, 2, -0.4]], ears: leaf(0.13, 0.46, 0.28, 0.42, 0.24),
  tail: puff(0.13), feet: 'hoof', hoof: 1,
  torso: [['s', 0, 0, 0, 0, 0.4, 0.01, 0.34, 0.25], ['e', 0, -0.02, 0.02, 0.36, 0.33, 0.35, 0.1], ['w', 0, 0.02, -0.04, 0.29, 0.34, 0.28, 44, 0.15, 0.05, 0, 0.03, 0.8]],
  more: [
    { bone: 'neck', step: 0.024, fur: 0.03, blobs: [['s', 0, 0.06, 0, 0, -0.5, 0, 0.21, 0.24]] },
    { bone: 'neck', step: 0.018, blobs: [['o', 0, -0.2, 0, 0.215, 0.05, 0.085, 0.03, 4, 0], ['S', 0.03, -0.22, 0.25, 0.1, -0.42, 0.31, 0.055, 0.045, 0.03, 4, 0], ['e', 0, -0.2, 0.27, 0.06, 0.055, 0.05, 0.03, 5, 0]] },
  ],
  paint: { head: [], torso: [], arm: [], leg: [] },
  face: looks({ nose: [-0.135, 1.3, 1], mouth: [-0.235, 0.85, 0.06], eye: [0.27, 0.0, 0.13, 0.15], brow: [0.26, 0.2, 0.4], blush: [0.39, -0.15, 0.5] }),
};
const sheep: Kind = {
  coat: coat('#fdf3e3', '#4d4550', '#fffaf0', { extra: '#2f2932', nose: '#2b242d', bare: '#e8859a', iris: '#c98a5a' }), tall: 1.96, fur: [0.012, 0.016, 0.02], ...HOOVES,
  head: [muzzle(0.18, 0.13, 0.14), ['w', 0, 0.1, -0.1, 0.64, 0.52, 0.52, 74, 0.2, 0.022, 0, 0.02, 0.3, -0.75], ['w', 0, 0.42, 0.22, 0.36, 0.13, 0.26, 20, 0.16, 0.022, 0, 0.022, 2, -0.3]],
  ears: leaf(0.13, 0.36, 0.66, 0.02, 1.95, { back: 1 }), tail: puff(0.13),
  torso: [['s', 0, 0, 0, 0, 0.4, 0.01, 0.34, 0.25], ['e', 0, -0.02, 0.02, 0.36, 0.33, 0.35, 0.1], ['w', 0, 0.04, 0, 0.33, 0.36, 0.33, 60, 0.175, 0.022, 0, 0.022, 2, -0.5]],
  limbs: [0.85, 0.85], paint: { head: [[1, 'b', 0, -0.13, 0.55, 0.53, 0.45, 0.5, 0.05]], arm: [[1, 'y', -2, 2, 0.02]], leg: [[1, 'y', -2, 2, 0.02]] },
  face: looks({ nose: [-0.22, 1.1, 1], blush: [0.42, -0.29, 0.6], brow: [0.29, 0.15, 0], eye: [0.27, -0.085, 0.14, 0.158] }),
};

/* ── Smooth skin ── */

const SMOOTH: V3 = [0, 0, 0];
const elephant: Kind = {
  rest: 'PLOP',
  coat: coat('#7fb6ee', '#4f86c4', '#e4f2ff', { bare: '#ff9ec0', extra: '#eaf4ff', line: '#1c2f4d', iris: '#5b86b8' }), tall: 1.86, wide: 2.12, fur: SMOOTH, fat: 1.25, limbs: [1.12, 1.1], feet: 'foot',
  head: [], ears: round(0.4, 0.74, 0.52, 0.2, 1.78, { size: [0.4, 0.72, 0.1], yaw: 0.2 }), tail: { long: 0.07, thick: [0.045, 0.035, 0.045], pose: [1.2, 0.2, 0.2, 0.9] },
  more: [{ bone: 'trunk', step: 0.018, blobs: [['s', 0, 0.06, 0, 0, -0.17, 0, 0.145, 0.115], ['s', 0, -0.17, 0, 0, -0.34, 0, 0.115, 0.095, 0.02], ['s', 0, -0.34, 0, 0, -0.5, 0, 0.095, 0.085, 0.02], ...[-0.1, -0.18, -0.26, -0.34, -0.42].map((y, i): Blob => ['o', 0, y, 0, 0.115 - i * 0.008, 0.014, 0.014, 0.02])], paint: [[1, 'b', 0, -0.6, 0.03, 0.05, 0.04, 0.05, 0.2]] }],
  paint: { torso: [BELLY], arm: [[4, 'B', 0.083, -0.462, 0.15, 0.024, 0.024, 0.022, 0.2], [4, 'b', 0, -0.462, 0.182, 0.026, 0.026, 0.022, 0.2]], leg: [[4, 'B', 0.078, -0.402, 0.21, 0.024, 0.024, 0.022, 0.2], [4, 'b', 0, -0.402, 0.246, 0.026, 0.026, 0.022, 0.2]] },
  face: looks({ nose: undefined, mouth: [-0.42, 1.25, 0], eye: [0.36, -0.05, 0.145, 0.165], brow: [0.33, 0.2, 0.7], blush: [0.5, -0.28, 0.6] }),
};
const hippo: Kind = {
  ...elephant, coat: coat('#a583dd', '#7c5ab8', '#e4c4f2', { bare: '#ee9fdc', extra: '#f3e6ff', line: '#38205c', iris: '#8a5fb0' }), tall: 1.84, wide: undefined, fat: 1.36, more: undefined,
  head: [['e', 0, -0.25, 0.27, 0.62, 0.33, 0.45, 0.06, 3]], ears: round(0.11, 0.24, 0.4, 0.44, 0.35),
  tail: puff(0.06), face: looks({ nose: undefined, nostrils: [0.2, -0.1, 0.05, 0.034], mouth: [-0.32, 2, 0], eye: [0.3, 0.2, 0.115, 0.132], brow: [0.3, 0.38, 0.6], blush: [0.5, 0.02, 0] }),
};
const frog: Kind = {
  rest: 'PLOP',
  coat: coat('#6cc63c', '#3f8f22', '#f0ea86', { line: '#1f3d14', iris: '#7a8f2a', bare: '#ff9f8a' }), tall: 1.95, fur: SMOOTH, fat: 1.3, feet: 'foot',
  head: [['E', 0.34, 0.4, 0.2, 0.235, 0.235, 0.22, 0.09], ['e', 0, -0.22, 0.12, 0.74, 0.32, 0.52, 0.12]],
  paint: { head: [[2, 'b', 0, -0.5, 0.35, 0.72, 0.24, 0.6, 0.06], [0, 'B', 0.34, 0.45, 0.2, 0.3, 0.3, 0.3, 0.05]], torso: [[2, 'b', 0, 0.04, 0.36, 0.3, 0.36, 0.3, 0.06]] },
  face: looks({ nose: undefined, nostrils: [0.05, -0.07, 0.013, 0.01], mouth: [-0.245, 2.4, 0], eye: [0.34, 0.4, 0.165, 0.175], brow: [0.33, 0.66, 0], blush: [0.55, -0.12, 0.45], ring: 1 }),
};
const SNOUT: Blob[] = [['e', 0, -0.2, 0.52, 0.37, 0.19, 0.56, 0.14], ['E', 0.13, -0.06, 0.95, 0.075, 0.06, 0.075, 0.05], ['e', 0, -0.33, 0.46, 0.35, 0.12, 0.5, 0.06, 2]];
const TEETH: Blob[] = [['S', 0.12, -0.24, 0.99, 0.12, -0.325, 1.015, 0.026, 0.008, 0.005, 4, 0], ['S', 0.26, -0.24, 0.83, 0.265, -0.32, 0.85, 0.026, 0.008, 0.005, 4, 0]];
const crocodile: Kind = {
  rest: 'PLOP', turn: 0.4,
  coat: coat('#5fb93a', '#357f22', '#f0e58c', { extra: '#fff6d8', line: '#1d3a14', iris: '#a88a2a', nose: '#e9c23c' }), tall: 1.92, fur: SMOOTH, fat: 1.1, feet: 'foot',
  head: [...SNOUT, ...TEETH, ['E', 0.29, 0.3, 0.26, 0.19, 0.19, 0.18, 0.08], ...crest(5, 1.6, 3.2, 0.06, 0.07, 5)],
  torso: [['s', 0, 0, 0, 0, 0.4, 0.01, 0.38, 0.28], ['e', 0, -0.02, 0.02, 0.4, 0.335, 0.39, 0.1], ...spine(4, 0.08, 0.06, -0.33, 5)],
  tail: { long: 0.19, thick: [0.18, 0.13, 0.03], pose: [0.85, -0.08, 0.7, 0.12], paint: [[1, 'y', 0.2, 0.26, 0.012], [1, 'y', 0.42, 0.48, 0.012], [1, 'y', 0.64, 0.7, 0.012]] },
  paint: { torso: [[2, 'b', 0, 0.04, 0.36, 0.27, 0.36, 0.3, 0.06]] },
  face: looks({ nose: undefined, nostrils: [0.13, -0.04, 0.022, 0.018], mouth: [-0.235, 2, 0], eye: [0.29, 0.29, 0.135, 0.15], brow: [0.29, 0.5, 0], blush: [0.52, -0.1, 0.4], ring: 1 }),
};
const dinosaur: Kind = {
  ...crocodile, coat: coat('#66c13e', '#3c8d28', '#f3ea8c', { extra: '#fffdf2', line: '#1d3a14', iris: '#8a6a2a', nose: '#ff9130' }), tall: 2.1,
  head: [['e', 0, -0.2, 0.36, 0.4, 0.26, 0.38, 0.14], ...[[0.11, 0.72], [0.24, 0.62]].map(([x, z]): Blob => ['S', x, -0.27, z - 0.015, x, -0.35, z, 0.026, 0.008, 0.005, 4, 0]), ...crest(6, 1.35, 3.3, 0.15, 0.13, 5)],
  torso: [['s', 0, 0, 0, 0, 0.4, 0.01, 0.37, 0.27], ['e', 0, -0.02, 0.02, 0.39, 0.335, 0.38, 0.1], ...spine(3, 0.13, 0.1, -0.32, 5)],
  tail: { long: 0.18, thick: [0.19, 0.13, 0.035], pose: [0.85, -0.06, 0.6, 0.3] },
  face: looks({ nose: undefined, nostrils: [0.1, -0.08, 0.022, 0.018], mouth: [-0.27, 1.9, 0], eye: [0.34, 0.1, 0.14, 0.16], brow: [0.32, 0.33, 0.6], blush: [0.52, -0.14, 0.6] }),
};
const turtle: Kind = {
  coat: coat('#77c844', '#2f7d43', '#f3e78f', { extra: '#d9c25a', line: '#1f3d14', iris: '#6f8a2a' }), tall: 1.72, fur: SMOOTH, feet: 'foot', rest: 'STAND', turn: 0.8, limbs: [1.05, 1.05],
  skull: [['e', 0, 0.05, -0.02, 0.54, 0.5, 0.52]], head: [['e', 0, -0.17, 0.28, 0.42, 0.25, 0.36, 0.14]],
  torso: [['s', 0, 0, 0, 0, 0.4, 0.01, 0.34, 0.26], ['e', 0, -0.02, 0.02, 0.36, 0.335, 0.34, 0.1], ['e', 0, 0.06, -0.12, 0.5, 0.54, 0.115, 0.02, 4], ['e', 0, 0.06, -0.17, 0.44, 0.48, 0.4, 0.015, 1]],
  tail: { long: 0.05, thick: [0.08, 0.06, 0.03], pose: [0, -0.2, 0, 0] },
  paint: {
    head: [[2, 'b', 0, -0.5, 0.35, 0.5, 0.2, 0.5, 0.08]],
    torso: [[2, 'b', 0, 0.1, 0.36, 0.26, 0.42, 0.3, 0.06], [0, 'b', 0, 0.08, -0.6, 0.15, 0.16, 0.3, 0.02], [0, 'B', 0.27, 0.27, -0.45, 0.1, 0.12, 0.3, 0.02], [0, 'B', 0.27, -0.1, -0.45, 0.1, 0.12, 0.3, 0.02], [0, 'b', 0, 0.4, -0.45, 0.11, 0.09, 0.3, 0.02], [0, 'b', 0, -0.24, -0.45, 0.11, 0.09, 0.3, 0.02]],
  },
  face: looks({ nose: undefined, nostrils: [0.045, -0.16, 0.013, 0.01], mouth: [-0.27, 1.6, 0], eye: [0.3, 0.05, 0.13, 0.155], brow: [0.28, 0.28, 0.5], blush: [0.42, -0.14, 0.5] }),
};
const snail: Kind = {
  coat: coat('#b58ae8', '#a81f45', '#d9bcff', { extra: '#f2476a', line: '#2f1c4d', iris: '#7a5ab0', nose: '#3a2a50' }), tall: 1.75, fur: SMOOTH, rest: 'SLUG', turn: 0.85, limbs: [0, 0],
  skull: [['e', 0, 0, 0, 0.44, 0.42, 0.42], ['e', 0, -0.13, 0.05, 0.4, 0.3, 0.38, 0.15]],
  head: [], ears: undefined,
  torso: [['s', 0, -0.06, 0.42, 0, -0.13, -0.95, 0.17, 0.035], ['e', 0, -0.12, 0, 0.27, 0.09, 0.62, 0.12], ['s', 0, 0, 0.36, 0, 0.62, 0.42, 0.22, 0.27, 0.12]],
  more: [{ bone: 'chest', step: 0.018, blobs: [['e', 0, 0.42, -0.3, 0.27, 0.54, 0.54, 0.02, 4], ['E', 0.13, 0.42, -0.3, 0.2, 0.42, 0.42, 0.06, 4]], paint: [[1, 't', -0.3, 0.42, 0.21, 0.02, 0.5]] }, { bone: 'head', step: 0.016, blobs: [['S', 0.15, 0.34, 0.06, 0.2, 0.68, 0.08, 0.03, 0.024, 0.02, 5], ['E', 0.2, 0.71, 0.08, 0.06, 0.06, 0.06, 0.02, 5]] }],
  paint: { torso: [[2, 'y', -2, -0.13, 0.02]] },
  face: looks({ nose: undefined, mouth: [-0.17, 0.85, 0], eye: [0.19, 0.02, 0.1, 0.12], brow: [0.18, 0.2, 0.5], blush: [0.3, -0.11, 0.6] }),
};

export const KINDS: Record<string, Kind> = {
  cat, 'sleepy-cat': sleepyCat, dog, bunny, bear, panda, fox, frog, pig, elephant, mouse, lion, hedgehog, sloth, turtle, snail, koala, cow, monkey, giraffe, tiger, hippo,
  crocodile, raccoon, deer, squirrel, hamster, sheep, llama, otter, capybara, dinosaur, horse, husky, kangaroo, bat, 'red-panda': redPanda, goat, 'runner-dog': runner,
  ...BIRDS, ...BUGS, ...SEAS,
};
