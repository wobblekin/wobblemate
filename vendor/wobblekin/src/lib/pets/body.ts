import type { Bird } from './bird.ts';
import { PLUME, plumage } from './bird.ts';
import { layout, limbsOf, stout } from './critter.ts';
import type { Critter } from './critter.ts';
import { both, clamp, egg, gather, melt, mirror, mix, sculpt, smooth, span, stack, stick } from './clay.ts';
import type { Body, Field, Part, V3 } from './clay.ts';
import { amount, box, chain, mould, put, shape } from './shapes.ts';
import type { Blob, Bones, Look, Mould, Paint, Tint } from './shapes.ts';
export type { Blob, Paint, Tint };

// One way to build all furry animals. A kind is plain data: soft shapes, where its colours go, its ears, tail and face.
// So copied code carries this file once and a page of numbers for the animal that was chosen.
// Units: a cat sits two high. It looks along z, and x is your right. Each piece is modelled standing straight, round the
// joints of its own bones, and overlaps the next one, so no pose can tear it.

/** Its bones. Those of the right side follow three after those of the left. `more` are three for a trunk or two wings. */
export const BONE = { hips: 0, chest: 1, head: 2, earL: 3, earR: 4, armL: 5, foreL: 6, pawL: 7, armR: 8, foreR: 9, handR: 10, thighL: 11, shinL: 12, footL: 13, thighR: 14, shinR: 15, footR: 16, tail: 17, neck: 23, more: 24 } as const;
export const TAIL = 6;
export const BONES = 27;
/** With a bone for each feather. */
export const MOST = 100;
/** Lengths between joints. */
export const LONG = { arm: 0.23, fore: 0.23, thigh: 0.2, shin: 0.2, tail: 0.165, spine: 0.2, neck: 0.5, more: 0.17 };

export interface Ear {
  /** point, round or leaf. */
  form: 0 | 1 | 2;
  at: V3;
  /** Half as wide, how high and how thick. A pointed one is measured in cat's ears. */
  size: V3;
  /** Outwards from upright, how it faces, and forwards. */
  roll: number; yaw: number; nod: number;
  back?: Tint; inner?: Tint; tip?: Tint;
  /** Not hollow. */
  full?: 1;
  /** Fluff in the inner corner. */
  fluff?: 1;
  fur?: number;
}
export interface Piece { bone: 'head' | 'chest' | 'neck' | 'trunk' | 'wing'; blobs: readonly Blob[]; paint?: readonly Paint[]; step?: number; fur?: number }
export interface Kind {
  coat: Coat;
  /** Its height with ears, in units. */
  tall: number;
  /** How wide with its ears, if they stand out far. */
  wide?: number;
  /** Fur on the head, the body and the tail. Three zeros is smooth skin. */
  fur: V3;
  /** The usual round skull, unless it has its own. */
  skull?: readonly Blob[];
  /** What is added to the skull. */
  head: readonly Blob[];
  ears?: Ear;
  torso?: readonly Blob[];
  /** How stout the usual torso is. */
  fat?: number;
  /** Thickness of arms and legs, 0 for none. */
  limbs?: [arm: number, leg: number];
  feet?: 'paw' | 'hoof' | 'foot';
  /** The colour of its hooves. */
  hoof?: Tint;
  /** `pose` is the way it leaves the body: round, up, and how much both change to its tip. */
  tail?: { long: number; thick: V3; tint?: Tint; paint?: readonly Paint[]; pose?: readonly [number, number, number, number] };
  more?: readonly Piece[];
  paint?: { head?: readonly Paint[]; torso?: readonly Paint[]; arm?: readonly Paint[]; leg?: readonly Paint[] };
  face: Looks;
  /** How it stands when nothing happens. */
  rest?: 'SIT' | 'PLOP' | 'STAND' | 'LOAF' | 'SLUG';
  neck?: number;
  /** Wings, a beak and thin legs, in place of arms and paws. Its `tail` is then the bones of its neck. */
  bird?: Bird;
  /** Any number of limbs, in place of arms and paws. */
  critter?: Critter;
  /** Turned a little when it stands in its place, so that its body shows. */
  turn?: number;
}
/** The colours of a coat, as hex. */
export interface Coat { coat: string; stripe: string; light: string; bare: string; extra: string; nose: string; line: string; iris: string }
export interface Looks {
  /** x, y, half as wide, half as high. */
  eye: readonly [number, number, number, number];
  /** Height, size, and the line up to the nose. */
  mouth: readonly [number, number, number];
  /** Height, size and form: a cat's, a dog's, a koala's; or none. */
  nose?: readonly [number, number, 0 | 1 | 2];
  nostrils?: readonly [number, number, number, number];
  /** x, y and strength. */
  brow: readonly [number, number, number];
  blush: readonly [number, number, number];
  whiskers?: number;
  /** How far its mouth is open when it is happy. */
  grin?: number;
  /** Two small teeth, or a whole row. */
  fangs?: 1 | 2;
  /** A light ring round the eyes. */
  ring?: 1;
  /** Eyes are shut unless something happens. */
  sleepy?: 1;
}

const max = Math.max;
/** Where each bone starts in the piece it belongs to. */
export const starts = (kind: Kind): V3[] => {
  const [x, y, z] = kind.ears?.at ?? [0.4, 0.4, 0];
  if (kind.bird) {
    // each piece of a bird begins where its bone does
    const all = Array.from({ length: MOST }, (): V3 => [0, 0, 0]);
    all[BONE.chest] = [0, LONG.spine, 0];
    all[PLUME.jaw] = kind.bird.beak.hinge;
    for (let i = 0; i < TAIL; i++) all[BONE.tail + i] = [0, i * (kind.tail?.long ?? 0.05), 0];
    return all;
  }
  if (kind.critter) {
    const all = Array.from({ length: MOST }, (): V3 => [0, 0, 0]);
    all[BONE.chest] = [0, LONG.spine, 0];
    layout(kind.critter).forEach(({ left, right }, i) => {
      const { joints, long } = kind.critter!.limbs[i];
      for (const first of [left, right]) for (let j = 0; j < joints; j++) all[first + j] = [0, (-j * long) / joints, 0];
    });
    return all;
  }
  return [
    [0, 0, 0], [0, LONG.spine, 0], [0, 0, 0], [-x, y, z], [x, y, z],
    ...[0, 1].flatMap((): V3[] => [[0, 0, 0], [0, -LONG.arm, 0], [0, -LONG.arm - LONG.fore, 0]]),
    ...[0, 1].flatMap((): V3[] => [[0, 0, 0], [0, -LONG.thigh, 0], [0, -LONG.thigh - LONG.shin, 0]]),
    ...Array.from({ length: TAIL }, (_, i): V3 => [0, i * (kind.tail?.long ?? 0.05), 0]),
    [0, 0, 0],
    ...(kind.more?.some((p) => p.bone === 'wing') ? [0, 0, 0] : [0, 1, 2]).map((i): V3 => [0, -i * LONG.more, 0]),
  ];
};
/* ── Ears ── */

const TRIANGLE = [[-0.135, 0.08], [0.135, -0.08], [0.133, 0.28]] as const;
function ear(e: Ear, fur: number): Part & { low: V3; high: V3 } {
  const [ax, ay, az] = e.at;
  const [w, h, d] = e.size;
  const [cr, sr, cy, sy, cn, sn] = [Math.cos(e.roll), Math.sin(e.roll), Math.cos(e.yaw), Math.sin(e.yaw), Math.cos(e.nod), Math.sin(e.nod)];
  const high = e.form ? h : 0.42 * h;
  const small = e.form ? Math.min(1, w / 0.2) : Math.min(w, h);
  /** The space of an ear: across, up and forwards. */
  const local = (x: number, y: number, z: number): V3 => {
    const [a, b] = [Math.abs(x) - ax, y - ay];
    const c = z - az;
    const [u, v] = [a * cr - b * sr, a * sr + b * cr];
    const [p, q] = [u * cy - c * sy, c * cy + u * sy];
    return [p, v * cn - q * sn, q * cn + v * sn];
  };
  /** How far outside its outline, seen from the front. */
  const edge = (u: number, v: number) => {
    if (e.form) {
      const t = v / h;
      const taper = e.form === 2 ? (1 - 0.58 * smooth(0.45, 1.08, t)) * mix(0.68, 1, smooth(-0.1, 0.4, t)) : 1;
      return egg(u / taper, v, 0, [0, h * 0.46, 0], [w, h * 0.54, 1]) * mix(taper, 1, 0.4);
    }
    const [x, y] = [u / w, v / h];
    let [near, inside] = [9, 9];
    for (let i = 0; i < 3; i++) {
      const [a, b] = [TRIANGLE[i], TRIANGLE[(i + 1) % 3]];
      const [ex, ey, wx, wy] = [b[0] - a[0], b[1] - a[1], x - a[0], y - a[1]];
      const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey));
      near = Math.min(near, span(wx - t * ex, wy - t * ey));
      inside = Math.min(inside, (ex * wy - ey * wx) / span(ex, ey));
    }
    return ((inside > 0 ? -near : near) - 0.104) * Math.min(w, h);
  };
  const thick = (v: number, o: number) => d * (1 - 0.56 * smooth(0, high, v)) * Math.sqrt(clamp(-o / (0.15 * small), 0.05, 1));
  const rim = 0.062 * mix(1, small, 0.7);
  const parts = (x: number, y: number, z: number) => {
    const [u, v, f] = local(x, y, z);
    const o = edge(u, v);
    const deep = -f + 0.1 * (v - 0.08);
    return [u, v, o, deep, thick(v, o)] as const;
  };
  const reach = Math.max(w, h) * (e.form ? 1.25 : 0.62) + 0.06;
  return {
    k: 0.035,
    low: [-ax - reach, ay - reach, az - reach], high: [ax + reach, ay + reach, az + reach],
    at(x, y, z) {
      const [, , o, deep, back] = parts(x, y, z);
      const solid = both(both(o, deep - back, 0.05), -deep - 0.055 * mix(1, small, 0.6), 0.07 * mix(1, small, 0.6));
      return e.full ? solid : both(solid, -both(o + rim, deep - back + 0.058 * mix(1, small, 0.5), 0.05), 0.022);
    },
    skin(x, y, z) {
      const [u, v, o, deep, back] = parts(x, y, z);
      const inner = smooth(-0.71 * rim, -rim, o) * (e.full ? smooth(0.01, -0.02, deep) : smooth(-0.002, -0.016, deep - back));
      const fluff = e.fluff ? inner * smooth(0.2, 0.09, span((u + 0.09 * w) / w, ((v - 0.08) / h) * 0.8)) : 0;
      const m: Look = [0, 0, 0, 0];
      put(m, e.back ?? 0, 1);
      if (e.tip !== undefined) put(m, e.tip, smooth(high * 0.62, high * 0.74, v + 0.02 * Math.sin(u * 60)));
      put(m, e.inner ?? 3, inner);
      put(m, 2, fluff);
      return {
        marks: [m[0], m[1], m[2]], extra: m[3],
        fur: fur ? mix(e.fur ?? fur, 0.004, inner) + 0.1 * fluff : 0,
        way: fluff > 0.3 ? [Math.sign(x) * 0.9, 0.5, 0.5] : inner > 0.5 ? [0, 1, 0] : [Math.sign(x) * sr, cr, -0.3],
      };
    },
    bones(x, y, z) {
      const [, v] = local(x, y, z);
      const k = 0.94 * smooth(-0.02, 0.18, v);
      return [[BONE.head, 1 - k], [x < 0 ? BONE.earL : BONE.earR, k]];
    },
  };
}

/* ── Feet ── */

const TOES = [[-0.68, 0.5], [-0.25, 0.76], [0.25, 0.76], [0.68, 0.5]] as const;
/** A paw with four toes. `w` is half as wide as it is, `l` half as long. */
function paw(x: number, y: number, z: number, w: number, l: number) {
  const h = 0.09;
  let d = egg(x, y, z, [0, 0, 0], [w, h, l]);
  for (const [a, b] of TOES) d = melt(d, egg(x, y, z, [a * w, -0.006, b * l], [0.345 * w, 0.84 * h, 0.4 * l]), 0.03);
  d = melt(d, egg(x, y, z, [0, -0.82 * h, -0.06 * l], [0.5 * w, 0.32 * h, 0.36 * l]), 0.012);
  for (const [a, b] of TOES) d = melt(d, egg(x, y, z, [a * w * 0.94, -0.7 * h, b * l * 0.82], [0.2 * w, 0.3 * h, 0.19 * l]), 0.008);
  return d;
}
/** The pink under it: a pad of three lobes and a bean on each toe. */
function pads(x: number, y: number, z: number, w: number, l: number) {
  const [u, v] = [Math.abs(x) / w, z / l];
  let d = Math.min(span(u / 0.34, (v - 0.02) / 0.3), span((u - 0.24) / 0.26, (v + 0.18) / 0.24));
  for (const [a, b] of TOES) d = Math.min(d, span((x / w - a * 0.94) / 0.21, (v - b * 0.82) / 0.2));
  return smooth(1.25, 1, d) * smooth(-0.05, -0.062, y);
}
/** A hoof: round, wider at the ground, flat below. */
const hoof = (x: number, y: number, z: number) => both(stick(x, y, z, [0, 0.03, 0], [0, -0.08, 0.012], 0.098, 0.122), -y - 0.078, 0.03);
/** A round foot with three soft toes. */
function foot(x: number, y: number, z: number, w: number, l: number) {
  let d = egg(x, y, z, [0, 0, 0], [w, 0.088, l]);
  for (const a of [-0.62, 0, 0.62]) d = melt(d, egg(x, y, z, [a * w, -0.014, (a ? 0.66 : 0.86) * l], [0.36 * w, 0.066, 0.34 * l]), 0.02);
  return d;
}

/* ── The whole animal ── */

const HEAD: readonly Blob[] = [['e', 0, 0.03, -0.02, 0.72, 0.55, 0.595], ['E', 0.27, -0.2, 0.06, 0.475, 0.345, 0.46, 0.24]];
/** Where the front of the head is, at some height. */
const front = (at: Field, x: number, y: number) => {
  let z = 1.5;
  for (let i = 0; i < 40 && z > -0.5; i++) {
    const d = at(x, y, z);
    if (d < 0.002) break;
    z -= Math.max(0.004, d * 0.8);
  }
  return z;
};
const noseOf = ([y, s, form]: readonly [number, number, 0 | 1 | 2], z: number): Blob[] => {
  const e = (x: number, dy: number, dz: number, rx: number, ry: number, rz: number, k = 0.03): Blob => [x ? 'E' : 'e', x * s, y + dy * s, z + dz * s, rx * s, ry * s, rz * s, k * s, 5, 0];
  if (form === 2) return [e(0, 0, 0, 0.105, 0.15, 0.075), e(0, -0.05, 0.005, 0.115, 0.1, 0.075, 0.05)];
  if (form === 1) return [e(0, 0.004, 0.004, 0.074, 0.046, 0.05), e(0, -0.03, 0, 0.036, 0.03, 0.04, 0.03)];
  return [e(0.03, 0.012, 0, 0.036, 0.026, 0.034, 0.035), e(0, -0.016, -0.004, 0.026, 0.026, 0.028, 0.035), e(0, 0.014, 0, 0.05, 0.022, 0.03, 0.02)];
};
/** The field of the skull, for everything that has to sit on it. */
const skullOf = (kind: Kind): Field => {
  const list = [...(kind.skull ?? HEAD), ...kind.head].filter(([k]) => !/[qw]/i.test(k)).flatMap(shape);
  return (x, y, z) => list.reduce((d, s, i) => (i ? melt(d, s.at(x, y, z), s.k) : s.at(x, y, z)), 0);
};
const down = (): V3 => [0, -1, 0.1];

/** Model it, a little at a time, so that a page can do other things in between. `fine` 1 is for a large picture, 0 is out of bricks. */
export function* model(kind: Kind, fine = 1): Generator<void, Body> {
  const make = (parts: readonly Part[], low: V3, high: V3, step: number) => (fine ? sculpt(parts, low, high, step / fine) : stack(parts, low, high));
  const { fur, paint = {}, face, fat = 1, feet = 'paw', limbs = [1, 1], tail } = kind;
  const [eye, nose] = [face.eye, face.nose];
  const skull = skullOf(kind);
  const sleek = !fur[0];
  const all: Body[] = [];
  const cast = function* ({ parts, low, high, step }: Mould) { all.push(yield* make(parts, low, high, step)); };

  // the head: fur is short round the eyes and the mouth, and lies away from the nose
  const mouth = face.mouth[0];
  const head = mould([...(kind.skull ?? HEAD), ...(kind.critter && !fine ? stout(kind.head) : kind.head)], paint.head ?? [], 0.0235, () => [[BONE.head, 1]], (x, y, z) => {
    if (sleek) return 0;
    const a = Math.abs(x);
    const near = span((a - eye[0]) / eye[2], (y - eye[1]) / eye[3]);
    const short = z > 0 ? Math.min(0.45 + 0.55 * smooth(0.9, 1.5, near), smooth(0.03, 0.16, span(x, (y - (nose?.[0] ?? mouth)) * 1.2)), 0.3 + 0.7 * smooth(0.08, 0.3, span(x, y - mouth + 0.07))) : 1;
    return fur[0] * short + 0.03 * smooth(0.52, 0.72, a) * smooth(0.12, -0.05, y) + 0.022 * smooth(0.16, 0.02, span(x, z - 0.08)) * smooth(0.45, 0.56, y);
  }, (x, y, z) => [x, (y + 0.22) * 1.1, z - 0.75 + 0.2 * Math.abs(x)]);
  if (kind.ears) {
    const e = ear(kind.ears, fur[0]);
    head.parts.push(e);
    [head.low, head.high] = [box([head.low, e.low], 0)[0], box([head.high, e.high], 0)[1]];
  }
  yield* cast(head);
  if (nose) yield* cast(mould(noseOf(nose, front(skull, 0, nose[0]) - (nose[2] ? 0.012 : -0.004)), [], 0.0125, () => [[BONE.head, 1]], () => 0, down));

  // the hips are zero, the chest is above
  if (kind.torso?.length !== 0) yield* cast(mould(kind.torso ?? [['s', 0, 0.355 * max(0, fat - 1), 0, 0, 0.4, 0.01, 0.355 * fat, 0.258 * mix(1, fat, 0.6)], ['e', 0, -0.02, 0.02, 0.375 * fat, 0.335, 0.36 * fat, 0.1]], paint.torso ?? [], 0.03,
    (_, y) => chain(BONE.hips, y / LONG.spine, 2, 0.85), (_, y, z, m) => fur[1] && fur[1] + 0.03 * m[1] * smooth(0.1, 0.45, y) * smooth(0, 0.1, z), (x) => [x * 0.2, -1, 0.1]));

  if (tail) {
    const [long, [a, b, c]] = [tail.long * (TAIL - 0.3), tail.thick];
    const most = max(a, b, c) + 0.02;
    yield* cast({
      low: [-most, -most, -most], high: [most, long + most, most], step: Math.min(0.026, max(0.013, most / 4)),
      parts: [{
        at: (x, y, z) => { const t = clamp(y, 0, long); const k = t / long; return span(x, y - t, z) - (k < 0.5 ? mix(a, b, smooth(0, 0.5, k)) : mix(b, c, smooth(0.5, 1, k))); },
        k: 0.05,
        skin(x, y, z) {
          const m: Look = [0, 0, 0, 0];
          put(m, tail.tint ?? 0, 1);
          for (const p of tail.paint ?? []) put(m, p[0], amount(p, x, y, z));
          return { marks: [m[0], m[1], m[2]], extra: m[3], fur: fur[2], way: [0, 1, 0] };
        },
        bones: (_, y) => chain(BONE.tail, clamp(y / tail.long, 0, TAIL - 0.01), TAIL, 0.5),
      }],
    });
  }

  // from the shoulder, or the hip, straight down
  const limb = function* (name: 'arm' | 'leg', wide: number): Generator<void, Body> {
    const arm = name === 'arm';
    const [up, low] = arm ? [LONG.arm, LONG.fore] : [LONG.thigh, LONG.shin];
    const full = up + low;
    const [ahead, w, l] = arm ? [0.01, 0.13, 0.15] : [0.055, 0.122, 0.165];
    const end: Field = feet === 'hoof' ? (x, y, z) => hoof(x, y + full, z - ahead * 0.6) : feet === 'foot' ? (x, y, z) => foot(x, y + full, z - ahead, w, l) : (x, y, z) => paw(x, y + full, z - ahead, w, l);
    const upper: Field = arm
      ? (x, y, z) => Math.min(stick(x, y, z, [0, 0, 0], [0, -up, 0], 0.135 * wide, 0.112 * wide), stick(x, y, z, [0, -up, 0], [0, -full, 0], 0.112 * wide, 0.1 * wide))
      : (x, y, z) => melt(egg(x, y, z, [0, -0.045, 0], [0.185 * wide, 0.265, 0.255 * wide]), stick(x, y, z, [0, -up, 0], [0, -full, 0], 0.12 * wide, 0.09 * wide), 0.09);
    return yield* make([{
      at: (x, y, z) => melt(upper(x, y, z), end(x, y, z), 0.05),
      k: 0.05,
      skin(x, y, z) {
        const m: Look = [0, 0, 0, 0];
        for (const p of paint[name] ?? []) put(m, p[0], amount(p, x, y, z));
        if (feet === 'hoof') put(m, kind.hoof ?? 4, smooth(0.035, 0.015, y + full));
        const pink = feet === 'paw' ? pads(x, y + full, z - ahead, w, l) : feet === 'hoof' ? smooth(0.04, 0.02, y + full) : 0;
        return { marks: [m[0], m[1], m[2]], extra: m[3], fur: fur[1] && mix(mix(fur[1], 0.018, m[1]), feet === 'hoof' ? 0 : 0.004, pink), way: [0, -1, arm ? 0.25 + m[1] : -0.25 + 1.2 * m[1]] };
      },
      bones: arm
        ? (_, y) => chain(BONE.armL, y > -full + 0.03 ? -y / up : 2.2, 3, 0.3)
        : (_, y) => chain(BONE.thighL, y > -full + 0.03 ? clamp((-y - 0.02) / up, 0, 3) : 2.2, 3, 0.35),
    }], arm ? [-0.24, -0.64, -0.24] : [-0.32, -0.58, -0.38], arm ? [0.24, 0.2, 0.3] : [0.32, 0.3, 0.38], arm ? 0.02 : 0.022);
  };
  if (kind.bird || kind.critter) for (const { twin, ...m } of kind.critter ? limbsOf(kind, !fine) : plumage(kind, !fine)) {
    if (!twin) yield* cast(m);
    else {
      const one = yield* make(m.parts, m.low, m.high, m.step);
      all.push(mirror(one, 0), shifted(one, twin));
    }
  }
  else for (const [i, name] of (['arm', 'leg'] as const).entries()) if (limbs[i]) {
    // modelled as a right one, with the bones of the left
    const one = yield* limb(name, limbs[i]);
    all.push(mirror(one, 0), shifted(one, 3));
    yield;
  }

  for (const { bone, blobs, paint: colours = [], step = 0.022, fur: hair = 0 } of kind.more ?? []) {
    const tie: Bones = bone === 'trunk' ? (_, y) => chain(BONE.more, clamp(-y / LONG.more, 0, 2.99), 3, 0.5) : () => [[bone === 'wing' ? BONE.more : BONE[bone], 1]];
    const m = mould(blobs, colours, step, tie, () => hair, down);
    if (bone !== 'wing') yield* cast(m);
    else {
      const one = yield* make(m.parts, m.low, m.high, m.step);
      all.push(mirror(one, 0), shifted(one, 1));
    }
  }
  return gather(all);
}
/** The right side: as modelled, with its own bones. */
const shifted = (body: Body, by: number) => mirror({ ...mirror(body, 0) }, by);

/** For the lines of the whiskers: from the cheek outwards. */
export const whiskers = (kind: Kind): [from: V3, to: V3, sag: number][] => {
  const { whiskers: long = 0, mouth: [my] } = kind.face;
  if (!long) return [];
  const at = skullOf(kind);
  return [-1, 1].flatMap((s) => ([[0.4, 0.057, 0.5, 0.102, 0.045], [0.41, 0.002, 0.45, -0.058, 0.05], [0.37, -0.048, 0.37, -0.168, 0.045]] as const).map(([x, y, out, to, sag]): [V3, V3, number] => {
    const z = front(at, x, my + y) - 0.004;
    return [[x * s, my + y, z], [(x + out * long) * s, my + to, z - 0.03], sag];
  }));
};
