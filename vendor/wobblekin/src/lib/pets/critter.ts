import type { Play, Wings } from '../solid/acts.ts';
import type { Kind } from './body.ts';
import type { V3 } from './clay.ts';
import { CUBE, clamp } from './clay.ts';
import { chain, mould } from './shapes.ts';
import type { Blob, Mould, Paint } from './shapes.ts';

// Small creatures that are neither beast nor bird: a head, a body if there is one, and any number of limbs. Each limb is a
// chain of bones with a role, and the role is what makes it move: see crawl.ts.

export interface Limb {
  /** arm: reaches and holds. leg: stands on the ground. wing: beats. shell: lies over the wings and opens. feeler: listens. tail, tentacle: sway. fin: steers. claw: a finger that snaps. spout: water. */
  role: 'arm' | 'leg' | 'wing' | 'shell' | 'feeler' | 'tail' | 'tentacle' | 'fin' | 'claw' | 'spout';
  /** It leaves the head, and not the body. */
  up?: 1;
  /** It leaves the end of another limb: which one. That has to come before it. */
  on?: number;
  /** Only one, in the middle. All others come in pairs, given as the right one. */
  one?: 1;
  /** The pair it uses as hands. */
  hand?: 1;
  at: V3;
  /** Out from hanging down (a quarter turn is sideways, a half turn is up), from there to the front, and round itself. */
  way: V3;
  /** The same while it is in the air. */
  air?: V3;
  /** How much the way changes at each joint: out, and to the front. */
  curl?: readonly [number, number];
  joints: number;
  long: number;
  /** Modelled hanging down, with its face to you. */
  blobs: readonly Blob[];
  paint?: readonly Paint[];
  step?: number;
  fur?: number;
  /** A leg: where it stands, and which way its knee points. */
  foot?: readonly [x: number, z: number];
  knee?: V3;
  /** A wing: 1 is clear with fine veins, 2 is coloured. Hidden ones only show when it is about to fly. */
  veins?: 1 | 2;
  hidden?: 1;
  /** How far it swings, and how late after the others. */
  swing?: number; late?: number;
  /** Which way a wave along it goes: up and down, and from side to side. */
  sway?: readonly [number, number];
}
export interface Critter {
  gait: Wings;
  /** Where the middle of its body is: standing, and asleep. */
  high: number; low?: number;
  /** How far it leans forward: standing, in the air, and in a hurry. */
  lean?: V3;
  /** The middle of the head, from that of the body. Without it the head is the body. */
  head?: V3;
  /** Size of head and body, for the shade between them. */
  ball: readonly [number, number];
  limbs: readonly Limb[];
  /** Beats of its wings in a second. */
  beat?: number;
  /** How much its body rolls from side to side as it walks. */
  waddle?: number;
  /** Its extra colour shines by itself, round this spot of its body, or of one of its limbs. */
  glow?: { limb?: number; at: V3; size: number };
  /** It has grown on to something, so it only leans back where others roll over. */
  rooted?: 1;
  /** How much larger it is when it blows itself up. */
  puff?: number;
  /** What it can do besides the usual. */
  plays?: readonly Play[];
}

/** The flower it can hold has a bone of its own, and then come the limbs. */
export const FLOWER = 27;
const FIRST = 28;
const PETALS = 6;
const layouts = new WeakMap<Critter, { left: number; right: number }[]>();
/** The first bone of each limb, on both sides. One in the middle is on the right. */
export function layout(c: Critter) {
  let all = layouts.get(c);
  if (!all) {
    let next = FIRST;
    all = c.limbs.map(({ joints, one }) => {
      const left = next;
      next += one ? joints : joints * 2;
      return { left, right: one ? left : left + joints };
    });
    layouts.set(c, all);
  }
  return all;
}
/** What each bone moves, for the shaders: 1 the head, 7 a clear wing, 8 a coloured one, 9 the flower; fractions tell neighbours apart. */
export function piecesOf(c: Critter, into: Float32Array) {
  into[2] = 1;
  into[FLOWER] = 9;
  layout(c).forEach(({ left, right }, i) => {
    const { joints, veins } = c.limbs[i];
    for (const [side, first] of [left, right].entries()) for (let j = 0; j < joints; j++) into[first + j] = veins ? 6 + veins : 0.13 * (1 + ((i + side) % 3));
  });
}

/** The least a stick or a wing needs to leave no gaps when it is made of bricks. */
const [THICK, FLAT] = [CUBE * 0.78, CUBE * 0.62];
export const stout = (list: readonly Blob[]): Blob[] => list.map(([kind, ...n]): Blob => {
  if (/s/i.test(kind)) (n[6] = Math.max(n[6], THICK), n[7] = Math.max(n[7], THICK));
  else if (/e/i.test(kind)) for (const i of [3, 4, 5]) n[i] = Math.max(n[i], FLAT);
  return [kind, ...n];
});
/** Everything but the head and the body. `twin` is how many bones further the right one is. */
export function* limbsOf(kind: Kind, blocky = false): Generator<Mould & { twin?: number }> {
  const c = kind.critter!;
  for (const [i, { left }] of layout(c).entries()) {
    const l = c.limbs[i];
    const part = l.long / l.joints;
    const soft = l.role === 'leg' || l.role === 'arm' ? 0.3 : 0.5;
    yield {
      ...mould(blocky ? stout(l.blobs) : l.blobs, l.paint ?? [], l.step ?? 0.02, l.joints > 1 ? (_, y) => chain(left, clamp(-y / part, 0, l.joints - 0.01), l.joints, soft) : () => [[left, 1]], () => l.fur ?? 0, () => [0, -1, 0.1]),
      twin: l.one ? undefined : l.joints,
    };
  }
  if (!c.plays?.includes('flower')) return;
  const s = blocky ? 1.3 : 1;
  const petals = Array.from({ length: PETALS }, (_, i): Blob => {
    const a = (i / PETALS) * Math.PI * 2 + 0.3;
    return ['e', Math.cos(a) * 0.115 * s, 0.3 + Math.sin(a) * 0.115 * s, 0.02, 0.078 * s, 0.078 * s, 0.036 * s, 0.012, 2, 0];
  });
  yield mould([
    ['s', 0, -0.2, 0, 0, 0.28, -0.01, 0.024 * s, 0.022 * s, 0.01, 4, 0], ['e', 0.085, -0.02, 0, 0.085, 0.04, 0.026, 0.02, 4, 0], ['e', -0.075, 0.05, 0, 0.075, 0.036, 0.026, 0.02, 4, 0],
    ...petals, ['e', 0, 0.3, 0.045, 0.07 * s, 0.07 * s, 0.045 * s, 0.01, 1, 0],
  ], [], 0.015, () => [[FLOWER, 1]], () => 0, () => [0, -1, 0]);
}
