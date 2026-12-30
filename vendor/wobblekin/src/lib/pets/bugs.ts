import type { Blob, Coat, Kind, Looks, Paint, Tint } from './body.ts';
import type { V3 } from './clay.ts';
import type { Critter, Limb } from './critter.ts';

// The bugs, as plain data. See body.ts and critter.ts for how to read it.

const coat = (main: string, stripe: string, light: string, more: Partial<Coat> = {}): Coat => ({ coat: main, stripe, light, bare: '#ff9fa6', extra: '#cfe8ff', nose: '#4b3436', line: '#33201f', iris: '#7a4b2c', ...more });
const looks = (more: Partial<Looks> = {}): Looks => ({ eye: [0.25, 0, 0.16, 0.185], mouth: [-0.17, 1.1, -1], brow: [0.26, 0.25, 0], blush: [0.42, -0.17, 0.75], grin: 0, ...more });

/* ── Pieces that many have ── */

/** A big round head with full cheeks. */
const SKULL: Blob[] = [['e', 0, 0, 0, 0.58, 0.53, 0.53], ['E', 0.2, -0.15, 0.05, 0.4, 0.34, 0.39, 0.2]];
/** Two feelers with a ball at their tips. */
const feelers = (long = 0.46, more: Partial<Limb> = {}, tint: Tint = 5, ball = 0.062): Limb => ({
  role: 'feeler', up: 1, at: [0.17, 0.44, 0.08], way: [2.86, 0.5, 0], curl: [-0.3, 0.12], joints: 3, long, step: 0.0165,
  blobs: [['s', 0, 0.06, 0, 0, -long, 0, 0.032, 0.024, 0.02, tint, 0], ['e', 0, -long - 0.02, 0, ball, ball, ball, 0.03, tint, 0]], ...more,
});
/** A short round arm. */
const arms = (at: V3, tint: Tint = 5, long = 0.3, more: Partial<Limb> = {}): Limb => ({
  role: 'arm', hand: 1, at, way: [0.55, 0.75, 0], curl: [0.12, 0.3], joints: 2, long, step: 0.018, fur: 0,
  blobs: [['s', 0, 0, 0, 0, -long, 0, 0.066, 0.06, 0.02, tint, 0], ['e', 0, -long, 0, 0.074, 0.074, 0.074, 0.03, tint, 0]], ...more,
});
/** A short leg with a round foot. */
const legs = (at: V3, foot: [number, number], long = 0.24, tint: Tint = 5, more: Partial<Limb> = {}): Limb => ({
  role: 'leg', at, foot, way: [0.35, 0.3, 0], joints: 2, long, step: 0.018,
  blobs: [['s', 0, 0.02, 0, 0, -long, 0, 0.07, 0.064, 0.02, tint, 0], ['e', 0, -long + 0.012, 0.045, 0.088, 0.058, 0.115, 0.03, tint, 0]], ...more,
});
/** A clear wing, long and round at its end. */
const clear = (at: V3, way: V3, air: V3, long: number, wide: number, more: Partial<Limb> = {}, tint: Tint = 4): Limb => ({
  role: 'wing', veins: 1, at, way, air, joints: 1, long, step: 0.02, swing: 0.5, fur: 0,
  blobs: [['e', 0, -long * 0.6, 0, wide, long * 0.42, 0.026, 0.02, tint, 0], ['e', 0, -long * 0.3, 0, wide * 0.5, long * 0.34, 0.026, 0.12, tint, 0]], ...more,
});
const FLYER = ['fly', 'hover', 'glide', 'flower', 'wink'] as const;
/** Rings round the body. */
const rings = (tint: Tint, ...at: [number, number][]): Paint[] => at.map(([from, to]) => [tint, 'y', from, to, 0.014, 0.003]);
/** Round spots on both sides, given on the front of an egg. */
const dots = (tint: Tint, list: readonly [number, number, number, number][]): Paint[] => list.map(([x, y, z, r]) => [tint, x ? 'B' : 'b', x, y, z, r, r, r, 0.1]);

const bug = (own: Pick<Kind, 'coat'> & Partial<Omit<Kind, 'critter'>>, critter: Partial<Critter> & Pick<Critter, 'limbs'>): Kind => ({
  tall: 2.12, fur: [0, 0, 0], skull: SKULL, head: [], limbs: [0, 0], face: looks(),
  torso: [['e', 0, 0, 0, 0.38, 0.38, 0.36]],
  ...own,
  critter: { gait: 'fly', high: 0.45, low: 0.38, lean: [0, 0.35, 0.95], head: [0, 0.7, 0.05], ball: [0.56, 0.38], beat: 8, plays: FLYER, ...critter },
});

/* ── Those that fly ── */

const bee = bug({
  coat: coat('#ffc62e', '#43302f', '#fff1c4', { extra: '#bfe3ff', nose: '#43302f' }), fur: [0.018, 0.022, 0],
  torso: [['e', 0, 0.02, 0, 0.39, 0.37, 0.37], ['e', 0, -0.12, -0.12, 0.34, 0.33, 0.36, 0.2], ['s', 0, -0.26, -0.4, 0, -0.33, -0.57, 0.05, 0.012, 0.05, 1, 0]],
  paint: { torso: [...rings(1, [-0.1, 0.05], [-0.36, -0.22], [0.2, 0.31])] },
  more: [{ bone: 'chest', step: 0.02, fur: 0.05, blobs: [['o', 0, 0.1, 0.02, 0.26, 0.09, 0.09, 0.03, 2]] }],
}, {
  limbs: [
    feelers(), arms([0.3, 0.16, 0.16]), legs([0.16, -0.26, 0.08], [0.18, 0.12]),
    clear([0.13, 0.2, -0.3], [1.95, -0.45, 0], [2.0, -0.35, 0.1], 1.0, 0.27), clear([0.14, 0.1, -0.31], [1.3, -0.5, 0], [1.45, -0.4, 0.1], 0.72, 0.21, { late: 0.5 }),
  ],
  gait: 'hover', beat: 9, waddle: 0.1,
});

const upper = 1.02;
const lower = 0.72;
const butterfly = bug({
  coat: coat('#ff9466', '#8b4bd6', '#ffe2c2', { bare: '#ff6fa8', extra: '#ffc04d', nose: '#6b3a63', iris: '#7a3f8f', line: '#3a1c36' }), fur: [0.018, 0.022, 0], wide: 2.3,
  torso: [['e', 0, 0.02, 0, 0.33, 0.36, 0.32], ['e', 0, -0.16, -0.03, 0.27, 0.3, 0.27, 0.16]],
  paint: { torso: [[2, 'b', 0, -0.02, 0.3, 0.2, 0.3, 0.24, 0.1]] },
}, {
  limbs: [
    feelers(0.5, { curl: [-0.52, 0.1], way: [2.95, 0.45, 0] }), arms([0.25, 0.16, 0.14], 0, 0.27), legs([0.13, -0.3, 0.05], [0.15, 0.1], 0.2, 0),
    {
      role: 'wing', veins: 2, at: [0.08, 0.2, -0.27], way: [2.2, -0.42, 0], air: [2.0, -0.25, 0.1], joints: 1, long: upper, step: 0.024, swing: 0.62,
      blobs: [['e', 0.09, -upper * 0.62, 0, 0.36, 0.4, 0.03, 0.02, 1, 0], ['e', 0.0, -upper * 0.3, 0, 0.19, 0.34, 0.03, 0.12, 1, 0], ['e', 0.2, -upper * 0.84, 0, 0.21, 0.2, 0.03, 0.12, 1, 0]],
      paint: [[3, 'b', 0.09, -0.6, 0, 0.29, 0.35, 0.2, 0.06], [3, 'b', 0, -0.28, 0, 0.13, 0.32, 0.2, 0.06], [0, 'b', 0.06, -0.52, 0, 0.21, 0.29, 0.2, 0.08], [4, 'b', 0.04, -0.4, 0, 0.13, 0.22, 0.2, 0.1], ...[[0.36, -0.62, 0.042], [0.31, -0.84, 0.05], [0.16, -0.98, 0.042], [-0.02, -0.96, 0.036]].map(([x, y, r]): Paint => [2, 'b', x, y, 0, r, r, 0.2, 0.12])],
    },
    {
      role: 'wing', veins: 2, at: [0.08, 0.06, -0.28], way: [1.3, -0.45, 0], air: [1.35, -0.3, 0.1], joints: 1, long: lower, step: 0.024, swing: 0.55, late: 0.5,
      blobs: [['e', -0.03, -lower * 0.62, 0, 0.29, 0.29, 0.03, 0.02, 1, 0], ['e', 0, -lower * 0.3, 0, 0.16, 0.25, 0.03, 0.12, 1, 0]],
      paint: [[3, 'b', -0.03, -0.42, 0, 0.225, 0.24, 0.2, 0.06], [4, 'b', -0.02, -0.36, 0, 0.14, 0.18, 0.2, 0.08], [2, 'b', -0.12, -0.67, 0, 0.038, 0.038, 0.2, 0.12], [2, 'b', 0.05, -0.68, 0, 0.038, 0.038, 0.2, 0.12]],
    },
  ],
  beat: 2.6, high: 0.45,
});

/** Half of a hard shell. It hangs from the shoulders, and swings out to let the wings go. */
const shell = (tint: Tint, wide: number, long: number, deep: number, paint: Paint[] = [], more: Partial<Limb> = {}): Limb => ({
  role: 'shell', at: [0.03, 0.3, -0.1], way: [0.04, 0, 0], air: [1.15, -0.75, 0.35], joints: 1, long, step: 0.022, fur: 0,
  blobs: [['e', wide * 0.24, -long * 0.47, -deep * 0.3, wide * 0.8, long * 0.62, deep * 0.86, 0.02, tint, 0]], paint, ...more,
});
const ladybug = bug({
  coat: coat('#f0402f', '#3b2a33', '#ffd9c8', { bare: '#f0402f', extra: '#d6ecff', nose: '#3b2a33' }), tall: 2.06, fur: [0, 0, 0],
  torso: [['e', 0, 0, 0, 0.42, 0.4, 0.38, 0.05, 1]],
  paint: { head: dots(1, [[0.36, 0.38, 0.12, 0.1], [0.5, 0.1, -0.16, 0.11], [0.2, 0.3, -0.4, 0.12]]) },
}, {
  limbs: [
    feelers(0.4), arms([0.34, 0.12, 0.2], 5, 0.27), legs([0.18, -0.28, 0.08], [0.2, 0.13]), legs([0.26, -0.22, -0.02], [0.36, -0.02], 0.26, 5, { way: [0.7, -0.1, 0] }),
    shell(3, 0.52, 0.68, 0.5, dots(1, [[0.24, -0.08, -0.44, 0.1], [0.2, -0.42, -0.58, 0.1], [0.44, -0.24, -0.3, 0.1], [0.42, -0.56, -0.28, 0.09]])),
    clear([0.1, 0.2, -0.24], [1.0, -0.8, 0], [1.75, -0.5, 0.1], 1.0, 0.26, { hidden: 1 }),
  ],
  high: 0.46, waddle: 0.12,
});
/** A horn that curls inwards. */
const horn: Blob[] = [['S', 0.2, 0.38, 0.12, 0.34, 0.66, 0.16, 0.085, 0.068, 0.05, 1], ['S', 0.34, 0.66, 0.16, 0.3, 0.86, 0.18, 0.068, 0.056, 0.04, 1], ['S', 0.3, 0.86, 0.18, 0.15, 0.92, 0.2, 0.056, 0.05, 0.04, 1], ['S', 0.15, 0.92, 0.2, 0.11, 0.82, 0.22, 0.05, 0.05, 0.03, 1]];
const beetle = bug({
  coat: coat('#1f9ea0', '#1d4f63', '#bff3ea', { bare: '#12a79d', extra: '#c9eef5', nose: '#1f3b4d', line: '#0f2a35', iris: '#1b8f8f' }), tall: 2.12, head: horn,
  torso: [['e', 0, 0, 0, 0.43, 0.42, 0.38, 0.05, 1]],
  paint: { head: [[1, 'b', 0, 0.3, -0.4, 0.7, 0.55, 0.42, 0.06]] },
  face: looks({ blush: [0.42, -0.17, 0.6] }),
}, {
  limbs: [
    arms([0.35, 0.12, 0.2], 5, 0.29), legs([0.18, -0.3, 0.08], [0.2, 0.14], 0.26), legs([0.28, -0.22, -0.02], [0.4, -0.02], 0.28, 5, { way: [0.7, -0.1, 0] }),
    shell(3, 0.54, 0.74, 0.5, [], { at: [0.025, 0.32, -0.1] }), clear([0.1, 0.2, -0.24], [1.0, -0.8, 0], [1.75, -0.5, 0.1], 1.05, 0.27, { hidden: 1 }),
  ],
  high: 0.5, waddle: 0.12, beat: 7,
});

const TAIL = 1.15;
const dragonfly = bug({
  coat: coat('#35b4e8', '#1b7fc2', '#c9f1ff', { extra: '#cdeaff', nose: '#1d5f94', iris: '#2f6fd0', line: '#123a57' }), tall: 2.0, wide: 2.4,
  torso: [['e', 0, 0.03, 0, 0.27, 0.29, 0.26]],
  paint: { torso: [[2, 'b', 0, 0, 0.26, 0.16, 0.24, 0.16, 0.1]] },
}, {
  limbs: [
    feelers(0.4, {}, 5, 0.055), arms([0.2, 0.08, 0.12], 5, 0.23), legs([0.11, -0.2, 0.06], [0.13, 0.12], 0.2),
    {
      role: 'tail', one: 1, at: [0, -0.1, -0.12], way: [1.15, -Math.PI / 2, 0], air: [0.42, -Math.PI / 2, 0], curl: [0.14, 0], joints: 5, long: TAIL, step: 0.02,
      blobs: [0, 1, 2, 3, 4, 5].map((i): Blob => ['e', 0, -0.06 - i * 0.2, 0, 0.135 - i * 0.011, 0.125, 0.135 - i * 0.011, 0.035]).concat([['e', 0, -TAIL - 0.05, 0, 0.085, 0.1, 0.085, 0.04, 1]]),
      paint: rings(1, [-0.19, -0.13], [-0.39, -0.33], [-0.59, -0.53], [-0.79, -0.73], [-0.99, -0.93]),
    },
    clear([0.13, 0.2, -0.17], [1.85, -0.28, 0], [1.8, -0.22, 0.15], 1.12, 0.17, { swing: 0.36 }), clear([0.13, 0.08, -0.18], [1.35, -0.34, 0], [1.38, -0.3, 0.15], 0.98, 0.19, { swing: 0.36, late: 1.6 }),
  ],
  gait: 'hover', high: 0.36, low: 0.32, head: [0, 0.62, 0.06], lean: [0, 0.1, 0.9], ball: [0.56, 0.26], beat: 9,
});

const firefly = bug({
  coat: coat('#3d4270', '#262a4c', '#ffd766', { bare: '#cfd3fb', extra: '#ffe45c', nose: '#2b2f52', iris: '#8a5a2c', line: '#2b1d20' }), fur: [0.014, 0, 0],
  torso: [['e', 0, -0.05, -0.03, 0.37, 0.37, 0.37, 0.05, 4], ['e', 0, 0.24, 0, 0.3, 0.18, 0.28, 0.08, 0]],
  paint: { head: [[2, 'B', 0.2, -0.05, 0.5, 0.3, 0.32, 0.44, 0.06], [2, 'b', 0, -0.2, 0.5, 0.36, 0.24, 0.42, 0.06]] },
}, {
  limbs: [feelers(), arms([0.26, 0.2, 0.14], 5, 0.27), legs([0.14, -0.3, 0.07], [0.16, 0.12], 0.22), clear([0.13, 0.24, -0.26], [1.75, -0.5, 0], [1.9, -0.35, 0.1], 0.98, 0.25, {}, 3), clear([0.13, 0.14, -0.27], [1.15, -0.55, 0], [1.35, -0.4, 0.1], 0.74, 0.2, { late: 0.5 }, 3)],
  glow: { at: [0, -0.08, 0], size: 0.8 }, beat: 7,
});

/* ── Those that walk ── */

const SEG = 0.31;
const caterpillar = bug({
  coat: coat('#8edb3f', '#5fae2a', '#f6e35a', { extra: '#ffd84d', nose: '#4a6b2a', line: '#24350f', iris: '#4f7a2a' }), tall: 1.95, wide: 2.0, fur: [0.014, 0.016, 0], turn: 0.5,
  torso: [['e', 0, 0, 0, 0.36, 0.36, 0.34], ['e', 0, 0.24, 0.02, 0.3, 0.24, 0.28, 0.12]],
  paint: { torso: [[2, 'b', 0, -0.02, 0.32, 0.25, 0.44, 0.26, 0.08]] },
}, {
  limbs: [
    feelers(0.36), arms([0.27, 0.16, 0.16], 2, 0.21), legs([0.15, -0.24, 0.1], [0.17, 0.14], 0.2, 2),
    {
      role: 'tail', one: 1, at: [0, -0.08, -0.12], way: [1.5, -Math.PI / 2, 0], curl: [0.03, 0.16], joints: 5, long: SEG * 5, step: 0.026, fur: 0.016,
      // the ground is on the side of -x
      blobs: [0.33, 0.33, 0.32, 0.29, 0.25].flatMap((r, i): Blob[] => [['e', 0, -SEG * (i + 0.72), 0, r, r * 0.86, r, 0.035], ...(i < 4 ? [-1, 1].map((s): Blob => ['e', -0.27 + 0.012 * i, -SEG * (i + 0.72), s * 0.14, 0.09, 0.075, 0.085, 0.02, 2]) : [])]),
    },
  ],
  gait: 'walk', high: 0.42, low: 0.36, lean: [0, 0, 0], waddle: 0.05, plays: ['flower', 'wink'],
});

const spiderLeg = (at: V3, foot: [number, number], more: Partial<Limb> = {}): Limb => ({
  role: 'leg', at, foot, way: [1.0, Math.atan2(at[2], at[0]) * 0.8, 0], knee: [1, 2.2, 0], joints: 2, long: 0.98, step: 0.02, fur: 0.012,
  blobs: [['s', 0, 0, 0, 0, -0.49, 0, 0.075, 0.066, 0.02], ['s', 0, -0.49, 0, 0, -0.94, 0, 0.066, 0.052, 0.02], ['e', 0, -0.95, 0.02, 0.07, 0.062, 0.08, 0.03, 1]], ...more,
});
const spider = bug({
  coat: coat('#9a5fe0', '#6f3cb4', '#d9c2ff', { bare: '#ff8fc0', extra: '#ff7ab0', nose: '#5b2f96', iris: '#7440c4', line: '#2c1546' }), tall: 1.72, wide: 2.1, fur: [0.024, 0, 0],
  skull: [['e', 0, 0, 0, 0.66, 0.58, 0.6]], torso: [],
  paint: { head: [[2, 'b', 0, -0.42, 0.4, 0.42, 0.26, 0.4, 0.16]] },
  face: looks({ eye: [0.25, 0.02, 0.165, 0.19], mouth: [-0.18, 1.15, -1], fangs: 1, blush: [0.43, -0.16, 0.8] }),
}, {
  limbs: [
    feelers(0.4, { at: [0.18, 0.5, 0.08] }), spiderLeg([0.42, -0.12, 0.34], [0.62, 0.62], { hand: 1, way: [1.1, 0.9, 0] }), spiderLeg([0.52, -0.14, 0.12], [0.98, 0.24]), spiderLeg([0.52, -0.14, -0.12], [0.98, -0.2]), spiderLeg([0.42, -0.12, -0.32], [0.7, -0.6]),
  ],
  gait: 'walk', high: 0.72, low: 0.6, head: undefined, ball: [0.6, 0.2], waddle: 0.05, plays: ['flower', 'wink'],
});

export const BUGS: Record<string, Kind> = { bee, butterfly, ladybug, caterpillar, spider, dragonfly, firefly, beetle };
