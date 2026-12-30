import { both, mix, smooth, span, stick } from './clay.ts';
import type { Field, Part, V3 } from './clay.ts';
import type { Wings } from '../solid/acts.ts';
import type { Kind } from './body.ts';
import { mould, put } from './shapes.ts';
import type { Blob, Look, Mould, Paint, Tint } from './shapes.ts';

// What a bird has on top of a body, a head and a face: wings with an upper arm, a forearm and a hand, and every
// flight feather, covert and tail feather on a bone of its own, so that a wing folds and opens as a real one does;
// a beak in two halves, and thin legs with toes. How it holds all that is in soar.ts.

/** Bones that no other animal has. Those of the right wing follow QUILLS after those of the left. */
export const PLUME = { jaw: 3, crest: 4, star: 24, branch: 25, quill: 27, tail: 71 } as const;
/** On the hand, on the forearm, and the short ones over the roots of both. */
export const PRIMARIES = 7;
export const SECONDARIES = 6;
export const COVERTS = 8;
/** One more for the soft shoulder that lies over a folded wing. */
export const QUILLS = PRIMARIES + SECONDARIES + COVERTS + 1;
/** Lengths in a wing of size one: upper arm, forearm, hand. */
export const ARM: V3 = [0.15, 0.2, 0.15];

export interface Feather {
  /** Its place in the fan, -1 to 1, and how much further up than the others. */
  side: number; up?: number;
  long: number; wide: number;
  /** How far its tip bends down, or up. */
  curl?: number;
  /** Stands on its edge and bends within its own plane, as the plumes of a rooster do. */
  blade?: 1;
  tint?: Tint; tip?: Tint;
  /** The eye of a peacock's feather: three rings. */
  eye?: readonly [Tint, Tint, Tint];
}
export interface Bird {
  /** How far its hips are above the ground, and how far it leans forward when it stands. A long body is modelled upright, too. */
  high: number; lean?: number;
  /** From the hips to the middle of the head, standing; and flying, for whoever has a neck. */
  head: V3; reach?: V3;
  /** How big the head and the body are, for the shade between them. */
  ball: readonly [head: number, body: number];
  /** Where the neck leaves the body, the way it goes, where it meets the head, and the way it comes from there. */
  neck?: readonly [from: V3, out: V3, into: V3, back: V3];
  hip: V3;
  /** Lengths of the thigh and the shank, and how thick that is. */
  leg: V3; legs?: Tint; foot: number; web?: 1;
  beak: { top: readonly Blob[]; low: readonly Blob[]; paint?: readonly Paint[]; hinge: V3; gape: number };
  crest?: readonly Blob[]; crestAt?: V3;
  wing: {
    size: number; wide: number; at: V3;
    /** Colours: long feathers, those behind the forearm, the short ones, the arm. */
    tints: readonly [Tint, Tint, Tint, Tint]; tip?: Tint;
    /** How far the folded wing stands off the body. */
    off?: number;
    /** The long feathers against all others. */
    long?: number;
  };
  tail: { at: V3; feathers: readonly Feather[]; /** Half the angle of the fan, shut and open. */ fan: readonly [number, number]; /** 0 is down along the back, a quarter turn straight back, half a turn up. */ lift: readonly [rest: number, air: number] };
  /** How it gets about: on foot, on foot and through the air, or hardly ever landing. */
  gait: Wings;
  /** Beats a second. */
  beat: number;
  /** How much it rolls from foot to foot. */
  waddle?: number;
}

/** Straight down from its root, with its back to z. */
export function feather(f: Feather, bone: number, step: number, bricks: boolean): Mould {
  const wide = bricks ? Math.max(f.wide, 0.062) : f.wide;
  const thick = bricks ? 0.034 : 0.019;
  const { long, curl = 0 } = f;
  const at: Field = (a, y, c) => {
    const [x, z] = f.blade ? [c + curl * Math.max(0, -y / long) ** 2, a] : [a, c];
    const t = -y / long;
    const bent = z + (f.blade ? 0 : curl * Math.max(0, t) ** 2) + 0.16 * Math.abs(x);
    const steep = Math.sqrt(1 + (2 * curl * Math.max(0, t)) ** 2 / long ** 2);
    const flat = stick(x, y, 0, [0, -0.02, 0], [0, -(long - wide), 0], wide * 0.5, wide) / (f.blade ? steep : 1);
    const u = x / wide;
    return both(flat, Math.abs(bent) - thick * (f.blade ? 1.5 : steep) * (1.1 - 0.35 * u * u), 0.02) / (f.blade ? 1 : steep);
  };
  const skin: Part['skin'] = (x, y) => {
    const m: Look = [0, 0, 0, 0];
    put(m, f.tint ?? 0, 1);
    if (f.tip !== undefined) put(m, f.tip, smooth(long * 0.82, long * 0.87, -y + 0.35 * Math.abs(x)));
    if (f.eye) {
      const r = span(x / wide, (y + long - wide * 1.05) / (wide * 1.15));
      put(m, f.eye[0], smooth(0.92, 0.84, r));
      put(m, f.eye[1], smooth(0.66, 0.58, r));
      put(m, f.eye[2], smooth(0.36, 0.28, r));
    }
    return { marks: [m[0], m[1], m[2]], extra: m[3], fur: 0.006, way: [Math.sign(x) * 0.5, -1, 0] };
  };
  const deep = 0.05 + 0.16 * wide;
  if (f.blade) return { low: [-0.07, -long - 0.03, -wide - 0.03 - Math.max(0, curl)], high: [0.07, wide * 0.5 + 0.05, wide + 0.03 - Math.min(0, curl)], step, parts: [{ at, k: 0.01, skin, bones: () => [[bone, 1]] }] };
  return { low: [-wide - 0.03, -long - 0.03, -deep - Math.max(0, curl)], high: [wide + 0.03, wide * 0.5 + 0.05, deep - Math.min(0, curl)], step, parts: [{ at, k: 0.01, skin, bones: () => [[bone, 1]] }] };
}
/** All feathers of a wing, from its elbow to its tip: first the long ones, then those behind the forearm, then the short ones. */
export function quills({ wing: { size, wide, tints, tip, long = 1 } }: Bird): Feather[] {
  const list: Feather[] = [];
  for (let i = 0; i < PRIMARIES; i++) list.push({ side: 0, long: size * long * [0.4, 0.45, 0.5, 0.54, 0.56, 0.55, 0.5][i], wide: size * wide * (0.072 - 0.002 * i), curl: 0.03, tint: tints[0], tip });
  for (let i = 0; i < SECONDARIES; i++) list.push({ side: 0, long: size * (0.36 + 0.012 * i), wide: size * wide * 0.078, curl: 0.03, tint: tints[1], tip });
  for (let i = 0; i < COVERTS; i++) list.push({ side: 0, long: size * (i < 5 ? 0.22 : 0.23 + 0.015 * (i - 5)), wide: size * wide * 0.07, tint: tints[2] });
  return list;
}

/** A foot: three toes in front and one behind, or a paddle. */
const toes = (s: number, web: boolean, tint: Tint): Blob[] => [
  ['e', 0, 0.01, 0, 0.055 * s, 0.05 * s, 0.055 * s, 0.03, tint, 0],
  ...([[-0.62, 0.17], [0, 0.2], [0.62, 0.17]] as const).map(([a, l]): Blob => ['s', 0, 0, 0.02 * s, Math.sin(a) * l * s, -0.012, Math.cos(a) * l * s, 0.034 * s, 0.03 * s, 0.025, tint, 0]),
  ['s', 0, 0, 0, 0, -0.01, -0.1 * s, 0.032 * s, 0.024 * s, 0.025, tint, 0],
  ...(web ? [['e', 0, -0.008, 0.1 * s, 0.1 * s, 0.022, 0.09 * s, 0.03, tint, 0] as Blob] : []),
];

/** Everything on a bird that is not its head, its body or its neck. Pieces of one side say how far the bones of the other are. */
export function* plumage(kind: Kind, bricks: boolean): Generator<Mould & { twin?: number }> {
  const b = kind.bird!;
  const fur = kind.fur[1];
  const bare = () => 0;
  const down = (): V3 => [0, -1, 0.1];
  const on = (bone: number): Part['bones'] => () => [[bone, 1]];
  const of = (blobs: readonly Blob[], bone: number, step: number, hair = bare, paint: readonly Paint[] = []) => mould(blobs, paint, step, on(bone), hair, down);

  // the beak: its lower half hangs from its hinge, with a tongue on it
  const { beak, wing, leg, legs = 5 } = b;
  yield of(beak.top, 2, 0.0135, bare, beak.paint);
  yield of(beak.low, PLUME.jaw, 0.0135, bare, beak.paint);
  if (b.crest) yield of(b.crest, PLUME.crest, 0.017, () => Math.min(0.012, kind.fur[0]));

  // the arm: three pieces, each stiff, for a wing folds flat
  const { size } = wing;
  const thick = [0.088, 0.078, 0.06];
  for (const [i, bone] of [5, 6, 7].entries()) {
    const l = ARM[i] * size;
    yield { ...of([['e', 0, -l / 2, 0, thick[i] * size, l * 0.5 + 0.055 * size, 0.056 * size, 0.03, wing.tints[3]]], bone, 0.02, () => Math.min(0.02, fur)), twin: 3 };
  }
  for (const [i, f] of quills(b).entries()) yield { ...feather(f, PLUME.quill + i, 0.0155, bricks), twin: QUILLS };
  yield { ...of([['e', 0, -0.15 * size, 0, 0.15 * size, 0.215 * size, 0.062 * size, 0.03, wing.tints[3]], ['e', 0, -0.29 * size, 0, 0.09 * size, 0.13 * size, 0.05 * size, 0.08, wing.tints[3]]], PLUME.quill + QUILLS - 1, 0.02, () => Math.min(0.02, fur)), twin: QUILLS };
  for (const [i, f] of b.tail.feathers.entries()) yield feather(f, PLUME.tail + i, f.long > 0.8 && !f.eye ? 0.02 : 0.0165, bricks);

  // the legs: a feathered thigh, a bare shank, and a foot
  const [thigh, shank, w] = leg;
  yield { ...of([['e', 0, -thigh * 0.35, 0, w * 2.6, thigh * 0.62 + 0.03, w * 2.8], ['s', 0, -thigh * 0.4, 0, 0, -thigh, 0, w * 1.6, w * 1.15, 0.05]], 11, 0.02, () => fur * 0.8), twin: 3 };
  yield { ...of([['s', 0, 0, 0, 0, -shank, 0, w * 1.12, w, 0.02, legs, 0]], 12, 0.0145), twin: 3 };
  yield { ...of(toes(b.foot, !!b.web, legs), 13, 0.0145), twin: 3 };

  // what it may hold, and what it may sit on: not there unless it is asked for
  const star: Field = (x, y, z) => {
    const a = (((Math.atan2(x, y) / (Math.PI * 2)) * 5) % 1 + 1.5) % 1 - 0.5;
    const r = span(x, y);
    const [u, v] = [Math.abs(Math.sin((a * Math.PI * 2) / 5)) * r, Math.cos((a * Math.PI * 2) / 5) * r];
    const edge = u * 0.897 + v * 0.443 - 0.105;
    return both(edge, Math.abs(z) - 0.055 + 0.16 * r, 0.035);
  };
  const plain: Part['skin'] = () => ({ marks: [0, 0, 0], extra: 0, fur: 0, way: [0, -1, 0] });
  yield { low: [-0.24, -0.24, -0.1], high: [0.24, 0.24, 0.1], step: 0.017, parts: [{ at: star, k: 0.01, skin: plain, bones: on(PLUME.star) }] };
  yield of([
    ['s', -0.85, -0.08, 0, -0.2, 0, 0.02, 0.075, 0.085, 0.03], ['s', -0.2, 0, 0.02, 0.35, -0.02, 0, 0.085, 0.078, 0.05], ['s', 0.35, -0.02, 0, 0.9, 0.1, -0.03, 0.078, 0.05, 0.05],
    ['s', 0.45, 0, 0, 0.66, 0.2, 0.05, 0.045, 0.028, 0.04], ['s', -0.55, -0.04, 0, -0.68, 0.14, 0.05, 0.04, 0.026, 0.04],
  ], PLUME.branch, 0.024);
}
/** How far apart feathers are at their roots, as a share of the bone they grow on. */
export const rootOf = (i: number, of: number) => mix(0.04, 1, i / (of - 1));
