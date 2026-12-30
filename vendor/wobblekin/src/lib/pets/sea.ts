import type { Blob, Coat, Kind, Looks, Paint, Tint } from './body.ts';
import type { V3 } from './clay.ts';
import type { Critter, Limb } from './critter.ts';

// The sea creatures, as plain data. See body.ts and critter.ts for how to read it. Most are one round mass with a face:
// their head is their body, and all their limbs leave it.

const coat = (main: string, stripe: string, light: string, more: Partial<Coat> = {}): Coat => ({ coat: main, stripe, light, bare: '#ff9fa6', extra: '#bfe8ff', nose: '#2f3550', line: '#1f2338', iris: '#4a6fc4', ...more });
const looks = (more: Partial<Looks> = {}): Looks => ({ eye: [0.27, 0.02, 0.155, 0.18], mouth: [-0.17, 1.15, -1], brow: [0.27, 0.27, 0], blush: [0.45, -0.16, 0.8], grin: 0, ...more });
const [BACK, UP] = [-Math.PI / 2, Math.PI];
const HAND = { hand: 1 } as const;

/* ── Pieces that many have ── */

/** A flat fin that is also a hand. */
const flipper = (at: V3, tint: Tint = 0, long = 0.4, wide = 0.15, more: Partial<Limb> = {}): Limb => ({
  role: 'fin', up: 1, ...HAND, at, way: [1.0, 0.25, 0.35], joints: 2, long, step: 0.018, swing: 1,
  blobs: [['e', 0, -long * 0.56, 0, wide, long * 0.5, 0.055, 0.02, tint], ['e', 0, -long * 0.18, 0, wide * 0.72, long * 0.34, 0.075, 0.1, tint]], ...more,
});
/** A fin in the middle of the back. x of its blobs is to the front, and down is up. */
const ridge = (at: V3, back: number, blobs: Blob[], paint: Paint[] = [], swing = 0.35): Limb => ({ role: 'fin', up: 1, one: 1, at, way: [UP - back, BACK, 0], joints: 1, long: 0.4, step: 0.018, swing, blobs, paint });
/** The tail of whoever has flukes: it beats up and down. */
const flukes = (at: V3, thick: number, long: number, tint: Tint = 0, more: Partial<Limb> = {}): Limb => ({
  role: 'tail', up: 1, one: 1, at, way: [1.5, BACK, 0], curl: [0.42, 0], joints: 3, long, step: 0.021, sway: [1, 0],
  blobs: [['s', 0, long * 0.25, 0, 0, -long * 0.95, 0, thick, 0.07, 0.02], ['e', 0, -long - 0.07, -0.17, 0.05, 0.125, 0.2, 0.05, tint], ['e', 0, -long - 0.07, 0.17, 0.05, 0.125, 0.2, 0.05, tint], ['e', 0, -long + 0.02, 0, 0.055, 0.14, 0.12, 0.08, tint]], ...more,
});
/** The tail of a fish: it beats from side to side. */
const fishtail = (at: V3, thick: number, long: number, wide: number, tint: Tint = 0, more: Partial<Limb> = {}): Limb => ({
  role: 'tail', up: 1, one: 1, at, way: [1.55, BACK, 0], joints: 3, long, step: 0.02, sway: [0, 1],
  blobs: [['s', 0, long * 0.2, 0, 0, -long * 0.6, 0, thick, 0.075, 0.02], ...[0.1, 0.5, 0.95].flatMap((k): Blob[] => [[1, 1], [-1, 0.82]].map(([s, m]): Blob => ['e', s * wide * k * m, -long * (0.72 + 0.4 * k * m), 0, 0.13 + 0.02 * k, 0.15 - 0.02 * k, 0.045, 0.07, tint]))], ...more,
});
/** Four pairs of arms round its underside, the front ones to hold with. */
const eight = (r: number, y: number, one: (a: number, more: Partial<Limb>) => Partial<Limb>, base: Omit<Limb, 'at' | 'way'>): Limb[] =>
  [1.12, 0.4, -0.32, -1.08].map((a, i): Limb => ({ ...base, at: [r * Math.cos(a), y, r * Math.sin(a)], way: [0.9, a, 0], late: i, ...(i ? {} : HAND), ...one(a, {}) }));
/** Round spots on both sides, given on the front of an egg. */
const dots = (tint: Tint, list: readonly [number, number, number, number][]): Paint[] => list.map(([x, y, z, r]) => [tint, x ? 'B' : 'b', x, y, z, r, r, r, 0.1]);
const belly = (y: number, z: number, wide: number, high: number, deep: number, tint: Tint = 2): Paint => [tint, 'b', 0, y, z, wide, high, deep, 0.05];

const SEA = ['swim', 'bubbles', 'wink'] as const;
const creature = (own: Pick<Kind, 'coat' | 'skull'> & Partial<Omit<Kind, 'critter'>>, critter: Partial<Critter> & Pick<Critter, 'limbs'>): Kind => ({
  tall: 1.6, fur: [0, 0, 0], head: [], limbs: [0, 0], face: looks(), torso: [], ...own,
  critter: { gait: 'swim', high: 0.6, low: 0.56, lean: [0, 0.02, 0.08], ball: [0.6, 0.2], beat: 1.5, plays: SEA, ...critter },
});

/* ── Whales and their like ── */

const spout = (at: V3): Limb => ({
  role: 'spout', up: 1, one: 1, at, way: [UP, 0, 0], joints: 1, long: 0.45, step: 0.014,
  blobs: [
    ['s', 0, 0.06, 0, 0, -0.26, 0, 0.05, 0.042, 0.03, 4], ['s', 0, -0.24, 0, 0, -0.38, 0, 0.042, 0.03, 0.03, 4], ['e', 0, -0.43, 0, 0.055, 0.07, 0.055, 0.03, 4],
    ['S', 0, -0.24, 0, 0.11, -0.36, 0, 0.042, 0.038, 0.03, 4], ['S', 0.11, -0.36, 0, 0.21, -0.35, 0, 0.038, 0.034, 0.03, 4], ['S', 0.21, -0.35, 0, 0.25, -0.26, 0, 0.034, 0.04, 0.03, 4], ['E', 0.255, -0.23, 0, 0.052, 0.062, 0.05, 0.03, 4],
  ],
});
/** Folds under its chin. */
const folds = (y: number, tint: Tint, ...at: number[]): Paint[] => at.map((x) => [tint, x ? 'F' : 'f', x, y, x * 0.8, y - 0.2, 0.02, 0.012, 0.016]);
const whale = creature({
  coat: coat('#4b8df0', '#2f68c8', '#f1f7ff', { extra: '#9fe0ff', iris: '#3a63c8', line: '#16264f' }), tall: 1.72, wide: 1.85, turn: 0.42,
  skull: [['e', 0, 0.02, -0.06, 0.66, 0.57, 0.66], ['E', 0.2, -0.13, 0.08, 0.45, 0.4, 0.5, 0.2]],
  paint: { head: [belly(-0.5, 0.14, 0.62, 0.33, 0.68), ...folds(-0.33, 1, 0, 0.13, 0.26)] },
  face: looks({ eye: [0.32, 0, 0.145, 0.17], mouth: [-0.17, 1.7, -1], blush: [0.5, -0.17, 0.75] }),
}, {
  limbs: [flipper([0.56, -0.2, 0.12], 0, 0.42, 0.16), flukes([0, -0.02, -0.5], 0.33, 0.52), spout([0, 0.55, -0.06])],
  high: 0.58, low: 0.56, beat: 0.9, plays: ['swim', 'spout', 'bubbles', 'wink'],
});
/** A horn with a groove that winds round it. */
const horn: Blob[] = Array.from({ length: 9 }, (_, i): Blob => { const r = 0.092 * (1 - i / 9.6); return ['e', 0, 0.5 + i * 0.064, 0.3 + i * 0.024, r, 0.052, r, 0.012, 4]; });
const narwhal = creature({
  coat: coat('#3fbfae', '#2a9488', '#f3fffa', { extra: '#ffcf45', iris: '#1f8f86', line: '#123c3c' }), tall: 1.78, wide: 1.85, turn: 0.42,
  skull: [['e', 0, 0.02, -0.06, 0.64, 0.56, 0.65], ['E', 0.2, -0.13, 0.08, 0.44, 0.39, 0.49, 0.2]], head: horn,
  paint: { head: [belly(-0.5, 0.14, 0.6, 0.32, 0.66), ...dots(1, [[0.3, 0.42, -0.2, 0.08], [0.5, 0.26, -0.12, 0.06], [0.14, 0.5, -0.36, 0.07], [0.42, 0.28, -0.42, 0.08], [0.58, 0.06, -0.32, 0.055]])] },
  face: looks({ eye: [0.3, 0.02, 0.15, 0.175], blush: [0.48, -0.16, 0.85] }),
}, { limbs: [flipper([0.55, -0.2, 0.12], 0, 0.4, 0.15), flukes([0, -0.02, -0.5], 0.32, 0.5)], high: 0.58, low: 0.56, beat: 1 });
const dolphin = creature({
  coat: coat('#4a90ea', '#2e6cc4', '#eef6ff', { extra: '#9fdcff', iris: '#2f62c4', line: '#152a52' }), tall: 1.62, wide: 1.9, turn: 0.62,
  skull: [['e', 0, 0.04, -0.06, 0.52, 0.5, 0.6], ['E', 0.16, -0.1, 0.08, 0.35, 0.34, 0.44, 0.2], ['e', 0, -0.2, 0.52, 0.2, 0.115, 0.34, 0.12]],
  paint: { head: [belly(-0.46, 0.2, 0.44, 0.27, 0.9)] },
  face: looks({ eye: [0.27, 0.05, 0.13, 0.155], mouth: [-0.195, 1.1, -1], blush: [0.4, -0.1, 0.7] }),
}, {
  limbs: [
    flipper([0.42, -0.2, 0.1], 0, 0.42, 0.13), flukes([0, 0, -0.46], 0.31, 0.72, 0, { curl: [0.2, 0] }),
    ridge([0, 0.42, -0.14], 0.5, [['e', 0.04, -0.12, 0, 0.17, 0.17, 0.05, 0.02], ['e', -0.03, -0.27, 0, 0.09, 0.13, 0.036, 0.1]]),
  ],
  high: 0.55, low: 0.5, beat: 1.5, lean: [0, 0.04, 0.12],
});
const seal = creature({
  coat: coat('#c0c8dc', '#8590ae', '#ffffff', { bare: '#ffb3bd', extra: '#ffd9a0', nose: '#3a3f55', iris: '#4a4f74', line: '#2b2f45' }), tall: 1.66, wide: 1.75, turn: 0.4, fur: [0.014, 0.016, 0],
  skull: [['e', 0, 0, 0, 0.52, 0.48, 0.48], ['E', 0.18, -0.13, 0.05, 0.35, 0.31, 0.36, 0.2], ['E', 0.075, -0.13, 0.42, 0.105, 0.08, 0.09, 0.05, 2]],
  torso: [['e', 0, 0.02, 0, 0.4, 0.42, 0.39], ['e', 0, -0.14, -0.16, 0.42, 0.29, 0.46, 0.2]],
  paint: { head: [belly(-0.2, 0.46, 0.34, 0.2, 0.3), ...dots(1, [[0.2, 0.4, -0.16, 0.05], [0.33, 0.28, -0.26, 0.06], [0.1, 0.44, -0.3, 0.05]])], torso: [belly(0, 0.3, 0.29, 0.46, 0.3), ...dots(1, [[0.33, 0.1, -0.22, 0.06], [0.2, 0.2, -0.36, 0.05], [0.36, -0.1, -0.34, 0.07]])] },
  face: looks({ eye: [0.225, 0.04, 0.14, 0.165], nose: [-0.055, 1, 1], mouth: [-0.15, 0.9, 0.05], brow: [0.2, 0.27, 0.35], blush: [0.38, -0.12, 0.8], whiskers: 0.75 }),
}, {
  limbs: [
    flipper([0.33, 0.06, 0.12], 0, 0.4, 0.115, { up: undefined, way: [0.62, 0.35, 0.3], fur: 0.008 }),
    {
      role: 'tail', one: 1, at: [0, -0.18, -0.4], way: [1.52, BACK, 0], curl: [0.12, 0], joints: 3, long: 0.42, step: 0.02, sway: [1, 0.2], fur: 0.01,
      blobs: [['s', 0, 0.16, 0, 0, -0.34, 0, 0.27, 0.09, 0.02], ['e', 0, -0.48, -0.12, 0.045, 0.17, 0.095, 0.05], ['e', 0, -0.48, 0.12, 0.045, 0.17, 0.095, 0.05]],
    },
  ],
  high: 0.46, low: 0.42, head: [0, 0.66, 0.06], ball: [0.5, 0.4], lean: [0, 0.35, 0.8], beat: 1.4,
});

/* ── Fish ── */

/** A white band with a dark edge, from top to bottom. */
const band = (z: number, wide: number): Paint[] => [[1, 's', z, -0.8, z, 0.8, wide + 0.03, wide + 0.03, 0.012, -2], [2, 's', z, -0.8, z, 0.8, wide, wide, 0.012, -2]];
const fish = creature({
  coat: coat('#ff8b2b', '#3a2a33', '#fffaf2', { extra: '#ffc04a', iris: '#8a4a1e', line: '#3a1f16' }), tall: 1.5, wide: 1.6, turn: 0.55,
  skull: [['e', 0, 0, -0.04, 0.5, 0.52, 0.62], ['E', 0.17, -0.12, 0.1, 0.35, 0.36, 0.44, 0.2]],
  paint: { head: [...band(0.1, 0.07), ...band(-0.42, 0.055)] },
  face: looks({ eye: [0.265, 0.03, 0.15, 0.175], mouth: [-0.17, 1.15, -1], blush: [0.42, -0.15, 0.7] }),
}, {
  limbs: [
    flipper([0.45, -0.12, 0.02], 0, 0.36, 0.17, { paint: [[1, 'y', -0.5, -0.325, 0.012]] }),
    fishtail([0, 0, -0.56], 0.2, 0.46, 0.27, 0, { paint: [[1, 'y', -0.8, -0.5, 0.014]] }),
    ridge([0, 0.42, -0.06], 0.35, [['e', 0.02, -0.12, 0, 0.27, 0.15, 0.045, 0.02], ['e', -0.17, -0.15, 0, 0.15, 0.15, 0.042, 0.08]], [[1, 'y', -0.6, -0.235, 0.012]]),
    ridge([0, -0.4, -0.18], UP - 0.4, [['e', 0, -0.13, 0, 0.13, 0.14, 0.04, 0.02]], [[1, 'y', -0.6, -0.225, 0.012]]),
  ],
  high: 0.62, low: 0.52, beat: 2,
});
const shark = creature({
  coat: coat('#8b90b5', '#666b92', '#ffffff', { bare: '#ff9fb0', extra: '#ffd9a0', iris: '#565c96', line: '#23253f' }), tall: 1.62, wide: 1.8, turn: 0.5,
  skull: [['e', 0, 0.02, -0.08, 0.58, 0.54, 0.66], ['E', 0.18, -0.12, 0.08, 0.4, 0.38, 0.48, 0.2], ['e', 0, 0.02, 0.36, 0.34, 0.24, 0.32, 0.2]],
  paint: { head: [belly(-0.4, 0.26, 0.52, 0.33, 0.8), ...[0, 1, 2].map((i): Paint => [1, 's', -0.06 - i * 0.075, 0.1, -0.08 - i * 0.075, -0.1, 0.013, 0.01, 0.012, 0.3])] },
  face: looks({ eye: [0.32, 0.1, 0.125, 0.15], nostrils: [0.08, 0.03, 0.014, 0.01], mouth: [-0.17, 2.3, 0], fangs: 2, grin: 0.4, blush: [0.47, -0.08, 0.7], brow: [0.3, 0.31, 0] }),
}, {
  limbs: [
    flipper([0.48, -0.2, 0.06], 0, 0.44, 0.15), fishtail([0, 0.02, -0.58], 0.24, 0.56, 0.32),
    ridge([0, 0.45, -0.12], 0.42, [['e', 0.05, -0.12, 0, 0.21, 0.2, 0.055, 0.02], ['e', -0.02, -0.3, 0, 0.11, 0.17, 0.04, 0.12]], [], 0.2),
  ],
  high: 0.57, low: 0.54, beat: 1.4,
});
const pufferfish = creature({
  coat: coat('#ffc23a', '#ef9420', '#fffaf0', { extra: '#ffa726', nose: '#ef9420', iris: '#8a5a1e', line: '#3d2413' }), tall: 1.4, wide: 1.6, turn: 0.3,
  skull: [['e', 0, 0, 0, 0.58, 0.55, 0.57], ['E', 0.2, -0.1, 0.08, 0.38, 0.38, 0.43, 0.2]],
  head: [['q', 0, 0, 0, 0.55, 0.52, 0.54, 78, 0.13, 0.062, 0.05, 1, 0, 0.05, 0.42, -0.45]],
  paint: { head: [belly(-0.44, 0.16, 0.54, 0.34, 0.6), ...dots(1, [[0, 0.48, 0.16, 0.08], [0.24, 0.44, 0.12, 0.06]])] },
  face: looks({ eye: [0.28, 0.03, 0.165, 0.185], mouth: [-0.17, 1.0, -1], blush: [0.46, -0.14, 0.85] }),
}, {
  limbs: [
    flipper([0.52, -0.06, 0.06], 4, 0.3, 0.16, { way: [1.35, 0.1, 0.2] }), fishtail([0, 0, -0.52], 0.13, 0.36, 0.18, 4),
    ridge([0, 0.5, -0.16], 0.5, [['e', 0, -0.1, 0, 0.13, 0.13, 0.042, 0.02, 4]]), { ...flipper([0.17, -0.5, 0.05], 4, 0.16, 0.075, { way: [0.25, 0.4, 0] }), hand: undefined, joints: 1 },
  ],
  high: 0.62, low: 0.52, beat: 2.2, puff: 0.3, plays: ['swim', 'puff', 'bubbles', 'wink'],
});
const angler = creature({
  coat: coat('#343a72', '#23274f', '#565da0', { bare: '#8a5fd0', extra: '#ffe27a', iris: '#7a6ad8', line: '#12142c', nose: '#23274f' }), tall: 1.72, wide: 1.75, turn: 0.42,
  skull: [['e', 0, 0, -0.04, 0.6, 0.54, 0.6], ['E', 0.2, -0.14, 0.08, 0.42, 0.38, 0.46, 0.2], ['e', 0, -0.32, 0.26, 0.42, 0.2, 0.36, 0.12]],
  head: [['w', 0, 0, -0.04, 0.58, 0.52, 0.58, 40, 0.05, 0.05, 0, 0, 0.1, -0.1]],
  paint: { head: [belly(-0.5, 0.14, 0.5, 0.26, 0.55), ...dots(2, [[0.46, 0.24, -0.22, 0.05], [0.3, 0.42, -0.16, 0.04], [0.5, 0.06, -0.36, 0.055]])] },
  face: looks({ eye: [0.27, 0.09, 0.165, 0.185], ring: 1, mouth: [-0.2, 2.4, 0], fangs: 2, grin: 0.45, blush: [0.5, -0.1, 0.9] }),
}, {
  limbs: [
    {
      role: 'feeler', up: 1, one: 1, at: [0, 0.48, 0.14], way: [2.75, -BACK, 0], curl: [-0.52, 0], joints: 4, long: 0.62, step: 0.0165,
      blobs: [['s', 0, 0.06, 0, 0, -0.58, 0, 0.04, 0.026, 0.02], ['e', 0, -0.68, 0, 0.115, 0.12, 0.115, 0.02, 4]],
    },
    flipper([0.52, -0.12, 0.02], 3, 0.36, 0.16, { way: [1.2, 0.05, 0.3] }), fishtail([0, 0, -0.54], 0.2, 0.44, 0.25, 3),
    ridge([0, 0.44, -0.26], 0.55, [['e', 0, -0.12, 0, 0.17, 0.16, 0.045, 0.02, 3]]),
  ],
  high: 0.58, low: 0.55, beat: 1.3, glow: { limb: 0, at: [0, -0.21, 0], size: 0.52 },
});
const TAIL = 1.02;
const seahorse = creature({
  coat: coat('#ffc02e', '#ee9420', '#fff0b8', { bare: '#ff9d5c', extra: '#ff9a2e', nose: '#ee9420', iris: '#8a5a1e', line: '#40260f' }), tall: 2.12, wide: 1.7, turn: 0.5,
  skull: [['e', 0, 0, 0, 0.47, 0.44, 0.45], ['E', 0.15, -0.1, 0.05, 0.32, 0.29, 0.34, 0.2], ['s', 0, -0.13, 0.34, 0, -0.15, 0.6, 0.155, 0.13, 0.1]],
  head: [[0, 0.44, 0.13], [0, 0.46, -0.06], [0, 0.38, -0.24], [0, 0.24, -0.38]].map(([x, y, z], i): Blob => ['e', x, y, z, 0.075, 0.13 - i * 0.008, 0.095, 0.05, 1]),
  torso: [['e', 0, 0.02, 0, 0.29, 0.38, 0.29], ['e', 0, -0.06, 0.09, 0.26, 0.29, 0.25, 0.12]],
  paint: { torso: [belly(-0.02, 0.32, 0.2, 0.4, 0.26), ...[0.2, 0.09, -0.02, -0.13, -0.24].map((y): Paint => [1, 'f', -0.14, y, 0.14, y, 0.017, 0.017, 0.016])] },
  face: looks({ eye: [0.235, 0.05, 0.135, 0.16], mouth: [-0.155, 0.75, -1], nostrils: [0.05, -0.075, 0.013, 0.01], blush: [0.35, -0.1, 0.8] }),
}, {
  limbs: [
    flipper([0.24, 0.08, 0.1], 4, 0.28, 0.105, { up: undefined, way: [0.95, 0.35, 0.3] }),
    { ...flipper([0.4, 0.02, -0.1], 4, 0.24, 0.13, { way: [1.75, -0.5, 0.2] }), hand: undefined, joints: 1 },
    {
      role: 'tail', one: 1, at: [0, -0.24, 0], way: [0.12, -BACK, 0], curl: [0.62, 0], joints: 6, long: TAIL, step: 0.019, swing: 0.4, sway: [1, 0.15],
      blobs: [['s', 0, 0.12, 0, 0, -TAIL * 0.55, 0, 0.21, 0.125, 0.02], ['s', 0, -TAIL * 0.55, 0, 0, -TAIL, 0, 0.125, 0.06, 0.02]],
      paint: Array.from({ length: 8 }, (_, i): Paint => [1, 'y', -0.21 - i * 0.105, -0.185 - i * 0.105, 0.01]),
    },
    { ...ridge([0, 0.02, -0.24], 1.35, [['e', 0, -0.13, 0, 0.17, 0.13, 0.04, 0.02, 4]], [], 1.2), up: undefined },
  ],
  high: 0.86, low: 0.72, head: [0, 0.66, 0.06], ball: [0.45, 0.3], lean: [0, 0.15, 0.4], beat: 1.6,
});

/* ── Soft ones ── */

const octopus = creature({
  coat: coat('#f4607c', '#d63f63', '#ffc9d3', { bare: '#ffb0bf', extra: '#ff8fa6', nose: '#b22c50', iris: '#a03052', line: '#4a1428' }), tall: 1.72, wide: 2.1,
  skull: [['e', 0, 0.12, -0.02, 0.6, 0.58, 0.57], ['E', 0.18, -0.14, 0.05, 0.38, 0.33, 0.38, 0.22], ['e', 0, -0.32, 0, 0.42, 0.16, 0.4, 0.12]],
  paint: { head: dots(4, [[0.3, 0.52, 0.22, 0.08], [0.16, 0.62, 0.18, 0.05], [0.44, 0.42, 0.06, 0.05], [0.24, 0.52, -0.3, 0.09], [0.46, 0.26, -0.28, 0.06]]) },
  face: looks({ eye: [0.27, 0, 0.165, 0.19], mouth: [-0.19, 1.2, -1], blush: [0.46, -0.17, 0.9] }),
}, {
  limbs: eight(0.3, -0.31, (a) => ({ ...(a > 1 ? { way: [1.05, 0.86, 0], curl: [0.2, -0.12] } : { curl: [0.4, 0.06] }), air: [0.55, a * 0.4 - 0.75, 0] }), {
    role: 'tentacle', up: 1, joints: 5, long: 0.86, step: 0.019, swing: 0.22,
    // the underside is on the side of -x: that is where it holds on
    blobs: [['s', 0, 0.06, 0, 0, -0.4, 0, 0.165, 0.11, 0.02], ['s', 0, -0.4, 0, 0, -0.86, 0, 0.11, 0.052, 0.02], ...[0.26, 0.38, 0.5, 0.61, 0.71, 0.8].map((y, i): Blob => ['e', -0.112 + i * 0.012, -y, 0, 0.034, 0.042 - i * 0.003, 0.048 - i * 0.004, 0.012, 2])],
    paint: [[2, 'b', -0.16, -0.5, 0, 0.105, 0.55, 0.2, 0.12]],
  }),
  high: 0.72, low: 0.62, beat: 0.8, lean: [0, 0.04, 0.16], plays: ['swim', 'bubbles', 'flower', 'wink'],
});
const squid = creature({
  coat: coat('#ff9db5', '#f0708f', '#ffe3ea', { bare: '#ffc0cd', extra: '#ff86a5', nose: '#c94a6c', iris: '#a8456a', line: '#4f1d33' }), tall: 2.1, wide: 1.6,
  skull: [['e', 0, 0, 0, 0.47, 0.44, 0.45], ['E', 0.15, -0.12, 0.05, 0.31, 0.28, 0.33, 0.2], ['s', 0, 0.24, -0.02, 0, 0.72, -0.06, 0.43, 0.27, 0.12], ['s', 0, 0.72, -0.06, 0, 1.08, -0.09, 0.27, 0.075, 0.08]],
  paint: { head: dots(2, [[0.16, 0.74, 0.18, 0.055], [0.27, 0.54, 0.24, 0.045], [0.06, 0.92, 0.06, 0.035], [0.3, 0.6, -0.26, 0.06], [0.14, 0.84, -0.2, 0.05]]) },
  face: looks({ eye: [0.225, 0, 0.15, 0.175], mouth: [-0.18, 1.05, -1], blush: [0.38, -0.15, 0.9] }),
}, {
  limbs: [
    ...eight(0.22, -0.27, (a) => ({ curl: [0.2, 0.05], way: [0.5, a, 0], air: [0.25, a * 0.4 - 0.75, 0] }), {
      role: 'tentacle', up: 1, joints: 4, long: 0.56, step: 0.017, swing: 0.24,
      blobs: [['s', 0, 0.08, 0, 0, -0.52, 0, 0.115, 0.05, 0.02], ['e', 0, -0.54, 0, 0.062, 0.062, 0.062, 0.03]], paint: [[2, 'b', -0.12, -0.36, 0, 0.09, 0.34, 0.16, 0.12]],
    }),
    // the two long ones, with a club at the end
    { role: 'tentacle', up: 1, at: [0.34, -0.2, 0.06], way: [1.0, 0.1, 0], air: [0.5, -0.8, 0], curl: [0.22, 0.05], joints: 5, long: 0.8, step: 0.016, swing: 0.2, late: 2, blobs: [['s', 0, 0.06, 0, 0, -0.68, 0, 0.06, 0.036, 0.02], ['e', 0, -0.76, 0, 0.075, 0.13, 0.05, 0.04, 4]] },
    { role: 'fin', up: 1, at: [0.12, 0.86, -0.07], way: [1.75, -0.1, 0], joints: 1, long: 0.36, step: 0.018, swing: 1.3, blobs: [['e', -0.02, -0.17, 0, 0.21, 0.2, 0.045, 0.02], ['e', -0.1, -0.1, 0, 0.17, 0.2, 0.05, 0.1]] },
  ],
  high: 0.72, low: 0.68, beat: 1, lean: [0, 0.06, 0.24], ball: [0.48, 0.2],
});
const jellyfish = creature({
  coat: coat('#c9a6fa', '#a97de8', '#f3e9ff', { bare: '#ffb8dc', extra: '#e2c4ff', nose: '#8a5fd0', iris: '#7a4fc4', line: '#35205a' }), tall: 1.95, wide: 1.6,
  skull: [['e', 0, 0.1, 0, 0.62, 0.56, 0.6], ['e', 0, -0.16, 0, 0.62, 0.22, 0.6, 0.1], ...Array.from({ length: 12 }, (_, i): Blob => { const a = (i + 0.5) * (Math.PI / 6); return ['e', Math.cos(a) * 0.52, -0.3, Math.sin(a) * 0.5, 0.15, 0.11, 0.15, 0.05]; })],
  paint: { head: [[1, 'y', -0.6, -0.335, 0.03, 0.012], ...dots(2, [[0.24, 0.52, 0.22, 0.1], [0.42, 0.42, 0.08, 0.06], [0.06, 0.62, 0.06, 0.06], [0.3, 0.48, -0.24, 0.1], [0.5, 0.2, -0.26, 0.07], [0, 0.42, -0.42, 0.09]])] },
  face: looks({ eye: [0.255, 0, 0.145, 0.17], mouth: [-0.16, 1.1, -1], blush: [0.44, -0.13, 1] }),
}, {
  limbs: [
    ...eight(0.42, -0.26, (a) => ({ way: [0.16, a, 0], air: [0.3, a * 0.3 - 0.9, 0], curl: [-0.04, 0] }), {
      role: 'tentacle', up: 1, joints: 6, long: 0.86, step: 0.0165, swing: 0.16,
      blobs: Array.from({ length: 8 }, (_, i): Blob => ['e', 0, 0.02 - i * 0.118, 0, 0.068 - i * 0.004, 0.085, 0.062 - i * 0.004, 0.05]),
    }),
    // frills in the middle
    { role: 'tentacle', up: 1, at: [0.13, -0.24, 0.14], way: [0.1, 1.2, 0], air: [0.35, -1.0, 0], joints: 4, long: 0.6, step: 0.018, swing: 0.1, late: 1, blobs: Array.from({ length: 6 }, (_, i): Blob => ['e', (i % 2 ? 1 : -1) * 0.035, -i * 0.105, 0, 0.09 - i * 0.007, 0.075, 0.06, 0.04, 2]) },
    { role: 'tentacle', up: 1, at: [0.12, -0.24, -0.14], way: [0.1, -1.2, 0], air: [0.35, -1.2, 0], joints: 4, long: 0.6, step: 0.018, swing: 0.1, late: 3, blobs: Array.from({ length: 6 }, (_, i): Blob => ['e', (i % 2 ? -1 : 1) * 0.035, -i * 0.105, 0, 0.09 - i * 0.007, 0.075, 0.06, 0.04, 2]) },
  ],
  high: 1.1, low: 1.0, beat: 0.7, lean: [0, 0.05, 0.22], ball: [0.58, 0.2], glow: { at: [0, 0, 0], size: 1.05 },
});

/* ── Those that live on the ground ── */

const ARM = 0.52;
const crabLeg = (at: V3, foot: [number, number], long = 0.6): Limb => ({
  role: 'leg', at, foot, way: [1.1, Math.atan2(at[2], at[0]), 0], knee: [1, 1.8, 0], joints: 2, long, step: 0.017,
  blobs: [['s', 0, 0, 0, 0, -long / 2, 0, 0.082, 0.072, 0.02], ['s', 0, -long / 2, 0, 0, -long, 0, 0.072, 0.03, 0.02], ['e', 0, -long / 2, 0, 0.08, 0.08, 0.08, 0.03]], paint: [[1, 'y', -2, -long + 0.09, 0.03]],
});
const crab = creature({
  coat: coat('#f0463c', '#c92a2e', '#ffe0cf', { extra: '#ff7a5c', nose: '#c92a2e', iris: '#3a2a2a', line: '#4a1214' }), tall: 1.62, wide: 2.35,
  skull: [['e', 0, 0, 0, 0.64, 0.42, 0.48], ['E', 0.24, -0.06, 0.04, 0.42, 0.33, 0.42, 0.15]],
  head: [['S', 0.19, 0.3, 0.16, 0.21, 0.58, 0.2, 0.075, 0.066, 0.06], ['E', 0.21, 0.66, 0.2, 0.18, 0.18, 0.175, 0.03]],
  paint: { head: [belly(-0.34, 0.2, 0.46, 0.2, 0.5), ...dots(4, [[0.3, 0.3, 0.22, 0.06], [0.46, 0.2, 0.16, 0.05], [0.12, 0.38, -0.12, 0.07], [0.36, 0.28, -0.18, 0.08]])] },
  face: looks({ eye: [0.21, 0.665, 0.12, 0.135], ring: 1, mouth: [-0.04, 1.9, 0], brow: [0.21, 0.86, 0], blush: [0.42, 0, 1] }),
}, {
  limbs: [
    {
      role: 'arm', up: 1, ...HAND, at: [0.54, 0.04, 0.2], way: [1.75, 0.45, 0], curl: [0.75, 0.1], joints: 2, long: ARM, step: 0.019,
      blobs: [['s', 0, 0, 0, 0, -ARM / 2, 0, 0.085, 0.08, 0.02], ['s', 0, -ARM / 2, 0, 0, -ARM, 0, 0.08, 0.1, 0.02], ['e', 0.01, -ARM - 0.13, 0, 0.215, 0.2, 0.15, 0.06], ['s', -0.11, -ARM - 0.2, 0, -0.07, -ARM - 0.5, 0, 0.125, 0.04, 0.06]],
    },
    { role: 'claw', on: 0, at: [0.11, -ARM / 2 - 0.21, 0], way: [0.05, 0, 0], joints: 1, long: 0.24, step: 0.016, blobs: [['s', 0, 0.02, 0, 0.02, -0.14, 0, 0.1, 0.07, 0.02], ['s', 0.02, -0.14, 0, -0.04, -0.26, 0, 0.07, 0.034, 0.03]] },
    crabLeg([0.5, -0.16, 0.2], [0.78, 0.34]), crabLeg([0.54, -0.16, 0], [0.9, 0.02]), crabLeg([0.48, -0.16, -0.2], [0.78, -0.32]),
  ],
  gait: 'walk', high: 0.56, low: 0.44, lean: [0, 0, 0], ball: [0.5, 0.2], waddle: 0.09, plays: ['snap', 'bubbles', 'flower', 'wink'],
});
const POINT = 0.62;
const starfish = creature({
  coat: coat('#ff9130', '#ea6a1c', '#ffe08a', { extra: '#ffc04a', nose: '#ea6a1c', iris: '#8a4a1e', line: '#43200f' }), tall: 1.72, wide: 1.8,
  skull: [['e', 0, 0, 0.03, 0.46, 0.43, 0.34], ['s', 0, 0.16, 0, 0, 0.8, -0.01, 0.28, 0.115, 0.16], ['S', 0.12, 0.05, -0.01, 0.46, 0.13, -0.01, 0.28, 0.235, 0.1], ['S', 0.08, -0.12, -0.01, 0.26, -0.34, -0.01, 0.27, 0.23, 0.1]],
  head: [['e', 0, 0.76, 0.12, 0.034, 0.034, 0.02, 0.012, 2], ['e', 0, 0.62, 0.165, 0.042, 0.042, 0.022, 0.012, 2], ['E', 0.1, 0.48, 0.21, 0.036, 0.036, 0.024, 0.012, 2]],
  face: looks({ eye: [0.185, 0.07, 0.125, 0.15], mouth: [-0.1, 1.15, -1], blush: [0.33, -0.07, 0.9] }),
}, {
  limbs: [
    {
      role: 'arm', up: 1, ...HAND, at: [0.34, 0.1, -0.02], way: [1.78, 0, 0], curl: [0.06, 0.05], joints: 3, long: POINT, step: 0.022,
      blobs: [['s', 0, 0.02, 0, 0, -POINT + 0.1, 0, 0.245, 0.11, 0.02], ['e', 0, -0.5, 0.12, 0.034, 0.034, 0.02, 0.012, 2], ['e', 0.02, -0.36, 0.165, 0.042, 0.042, 0.022, 0.012, 2]],
    },
    {
      role: 'leg', at: [0.2, -0.24, -0.02], foot: [0.42, 0.02], way: [0.5, 0, 0], knee: [0.4, 0, 1], joints: 2, long: POINT - 0.1, step: 0.022,
      blobs: [['s', 0, 0.02, 0, 0, -POINT + 0.16, 0, 0.235, 0.12, 0.02], ['e', 0, -0.4, 0.125, 0.034, 0.034, 0.02, 0.012, 2], ['e', 0.03, -0.27, 0.165, 0.042, 0.042, 0.022, 0.012, 2]],
    },
  ],
  gait: 'walk', high: 0.74, low: 0.66, lean: [0, 0, 0], ball: [0.42, 0.2], waddle: 0.16, plays: ['flower', 'wink'],
});
const stub = (at: V3, tint: Tint, long: number): Limb => ({ role: 'arm', ...HAND, at, way: [0.75, 0.6, 0], curl: [0.12, 0.3], joints: 2, long, step: 0.018, blobs: [['s', 0, 0, 0, 0, -long, 0, 0.07, 0.066, 0.02, tint], ['e', 0, -long, 0, 0.078, 0.078, 0.078, 0.03, tint]] });
const foot = (at: V3, to: [number, number], tint: Tint, long = 0.24): Limb => ({ role: 'leg', at, foot: to, way: [0.35, 0.3, 0], joints: 2, long, step: 0.018, blobs: [['s', 0, 0.02, 0, 0, -long, 0, 0.076, 0.07, 0.02, tint], ['e', 0, -long + 0.012, 0.045, 0.095, 0.06, 0.12, 0.03, tint]] });
const RIBS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
const shell = creature({
  coat: coat('#ff9fb6', '#f0708f', '#ffe9ec', { bare: '#ffb3c4', extra: '#ffc6d2', nose: '#f0708f', iris: '#a8456a', line: '#4f1d33' }), tall: 1.66, wide: 1.7,
  skull: [
    ['e', 0, -0.06, 0.04, 0.46, 0.44, 0.27], ['E', 0.19, -0.5, 0, 0.17, 0.09, 0.1, 0.05],
    ...RIBS.map((i): Blob => { const [a, r] = [i * 0.262, 1.1 - 0.012 * i * i]; return ['s', Math.sin(a) * 0.1, -0.44, 0, Math.sin(a) * r * 0.78, -0.46 + Math.cos(a) * r, 0, 0.09, 0.15, 0.035]; }),
  ],
  paint: { head: [[2, 'b', 0, -0.52, 0, 0.5, 0.6, 0.9, 0.42], ...RIBS.slice(0, 8).map((i): Paint => { const a = (i + 0.5) * 0.262; return [1, 'f', Math.sin(a) * 0.52, -0.44 + Math.cos(a) * 0.72, Math.sin(a) * 0.88, -0.46 + Math.cos(a) * 1.18, 0.012, 0.03, 0.03]; })] },
  face: looks({ eye: [0.205, -0.04, 0.13, 0.155], mouth: [-0.2, 1.1, -1], blush: [0.35, -0.18, 1] }),
}, {
  limbs: [stub([0.42, -0.2, 0.12], 3, 0.24), foot([0.16, -0.48, 0.04], [0.18, 0.1], 3)],
  gait: 'walk', high: 0.72, low: 0.62, lean: [0, 0, 0], ball: [0.5, 0.2], waddle: 0.13, plays: ['flower', 'wink'],
});
const TWIG = 0.5;
/** A branch with two smaller ones, all with round pale tips. */
const coral = creature({
  coat: coat('#f4566e', '#d23a58', '#f6dca4', { bare: '#ffb4bd', extra: '#ff8d9c', nose: '#d23a58', iris: '#9a3048', line: '#4a1424' }), tall: 1.9, wide: 1.85,
  skull: [
    ['s', 0, -0.2, 0, 0, 0.3, 0, 0.35, 0.3, 0.1], ['e', 0, -0.04, 0.02, 0.41, 0.36, 0.35, 0.12], ['s', 0.02, 0.24, 0, 0.06, 0.78, 0, 0.19, 0.12, 0.14], ['s', -0.04, 0.34, 0, -0.26, 0.66, 0.02, 0.13, 0.1, 0.08], ['s', 0.05, 0.6, 0, 0.24, 0.82, 0.02, 0.105, 0.085, 0.06],
  ],
  paint: { head: [[3, 'b', 0.07, 0.94, 0, 0.17, 0.14, 0.2, 0.2], [3, 'b', -0.32, 0.76, 0.02, 0.13, 0.12, 0.2, 0.2], [3, 'b', 0.3, 0.9, 0.02, 0.11, 0.11, 0.2, 0.2], ...dots(4, [[0.24, 0.24, 0.2, 0.04], [0.28, -0.24, 0.22, 0.045]])] },
  torso: [['e', 0, -0.02, 0, 0.66, 0.14, 0.52, 0.1, 2], ['e', -0.3, 0.02, 0.2, 0.26, 0.11, 0.24, 0.1, 2], ['E', 0.4, 0.075, 0.3, 0.06, 0.04, 0.055, 0.015, 5], ['e', 0.1, 0.1, 0.43, 0.045, 0.035, 0.04, 0.015, 3]],
  face: looks({ eye: [0.185, 0.02, 0.125, 0.15], mouth: [-0.15, 1.1, -1], blush: [0.31, -0.12, 0.9] }),
}, {
  limbs: [{
    role: 'arm', up: 1, ...HAND, at: [0.24, 0.08, 0], way: [2.1, 0.1, 0], curl: [0.42, 0], joints: 2, long: TWIG, step: 0.02,
    blobs: [['s', 0, 0.02, 0, 0, -TWIG - 0.1, 0, 0.14, 0.095, 0.02], ['s', -0.02, -TWIG * 0.55, 0, -0.26, -TWIG * 0.9, 0, 0.095, 0.08, 0.06]],
    paint: [[3, 'b', 0, -TWIG - 0.17, 0, 0.15, 0.13, 0.2, 0.2], [3, 'b', -0.31, -TWIG * 0.97, 0, 0.11, 0.12, 0.2, 0.2]],
  }],
  gait: 'walk', high: 0.16, low: 0.16, head: [0, 0.52, 0], lean: [0, 0, 0], ball: [0.36, 0.5], waddle: 0.14, rooted: 1, plays: ['flower', 'wink'],
});

export const SEAS: Record<string, Kind> = { octopus, whale, fish, jellyfish, crab, narwhal, shark, seahorse, pufferfish, dolphin, squid, shell, seal, coral, angler, starfish };
