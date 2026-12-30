import { MOMENTS, PLAYS } from '../solid/acts.ts';
import type { Mood } from '../solid/acts.ts';
import { BONE, BONES, LONG, TAIL } from './body.ts';
import type { Kind } from './body.ts';
import { clamp, mix, smooth } from './clay.ts';
import type { V3 } from './clay.ts';
import { along, cross, frame, knee, reach, times, turned, unit } from './frames.ts';
import type { Frame } from './frames.ts';
import { crawl, limbed } from './crawl.ts';
import type { Crawl } from './crawl.ts';
import { feathered, soar } from './soar.ts';
import type { Perch } from './soar.ts';
export { reach, rows, times, turned } from './frames.ts';
export type { Frame };

// How a small animal with four legs holds itself. A stance says where the body, the head and the four paws are;
// the legs in between work themselves out. Stances blend, so it gets up, walks, sits and curls up without a jump.
// Lengths are units of the body (it sits two high), angles are radians. Everything is seen from the front: x is your right.

/** x, y, z, then nod (down is positive), turn (to your right) and roll (its right ear down to your left is positive). */
type Six = [x: number, y: number, z: number, nod: number, turn: number, roll: number];
export interface Stance {
  /** The hips, and how far the back leans forward: 0 is upright, a quarter turn is on all fours. */
  hips: Six;
  /** The chest, from the hips on. */
  bend: [nod: number, turn: number, roll: number, long: number];
  head: Six;
  /** Paws: where they are and how they are turned. A nod of minus a quarter turn shows their pads. */
  paws: [Six, Six, Six, Six];
  /** Which way the knees and elbows point, from the straight line: 1 is all the way forward. */
  knee: [number, number];
  /** The tail: the way it leaves the body and how much that changes to its tip. `round` 0 is straight back, a quarter turn is to your right. */
  tail: [round: number, up: number, roundMore: number, upMore: number];
  ears: [[back: number, out: number], [back: number, out: number]];
  /** Wings and all that, see soar.ts. */
  bird?: Perch;
  /** All its limbs, see crawl.ts. */
  critter?: Crawl;
}
export interface Face {
  /** Eyes, left and right on the picture: 1 open, 0 closed. */
  open: [number, number];
  /** How they close: 1 is a happy arch, -1 is asleep. */
  arch: number;
  /** Where the pupils go, -1 to 1, and how big they are, 1 is normal. */
  gaze: [number, number]; pupil: number;
  /** Mouth: how far open, 1 round like an O or 0 a grin, and the corners: 1 up, -1 down. */
  mouth: number; round: number; smile: number;
  /** Brows: cross 1, sad -1. And how high. */
  cross: number; brow: number;
  dizzy: number; tears: number;
}
const six = (x: number, y: number, z: number, nod = 0, turn = 0, roll = 0): Six => [x, y, z, nod, turn, roll];
/** The same on both sides. */
const pair = (x: number, y: number, z: number, nod = 0, turn = 0, roll = 0): [Six, Six] => [six(-x, y, z, nod, -turn, -roll), six(x, y, z, nod, turn, roll)];

export const SIT: Stance = {
  hips: six(0, 0.33, -0.06, 0.1), bend: [0.02, 0, 0, 0.21], head: six(0, 1.29, 0.06),
  paws: [...pair(0.165, 0.082, 0.33, 0, 0.05), ...pair(0.4, 0.08, 0.16, 0, 0.32)], knee: [-0.2, 1.4],
  tail: [1.15, -0.1, 0.35, 1.75], ears: [[0, 0], [0, 0]],
};
const STAND: Stance = {
  hips: six(0, 0.47, -0.36, 1.46), bend: [-0.12, 0, 0, 0.36], head: six(0, 1.02, 0.42),
  paws: [...pair(0.165, 0.082, 0.17), ...pair(0.2, 0.08, -0.4, 0, 0.05)], knee: [-0.6, 0.9],
  tail: [0.12, 0.75, 0.2, 1.1], ears: [[0, 0], [0, 0]],
};
/** Front low, hips high: before a leap, and to stretch. */
const BOW: Stance = {
  hips: six(0, 0.56, -0.44, 1.85), bend: [-0.1, 0, 0, 0.4], head: six(0, 0.72, 0.46, -0.04),
  paws: [...pair(0.27, 0.082, 0.5, 0, 0.1), ...pair(0.21, 0.08, -0.46, 0, 0.08)], knee: [-0.9, 0.8],
  tail: [0.1, 0.9, 0.3, 1.3], ears: [[0, 0], [0, 0]],
};
/** Flying: all four stretched out. */
const LEAP: Stance = {
  hips: six(0, 0.56, -0.4, 1.35), bend: [-0.15, 0, 0, 0.42], head: six(0, 1.1, 0.42, -0.12),
  paws: [...pair(0.2, 0.52, 0.86, -0.9, 0.05), ...pair(0.2, 0.3, -0.92, 1.0, 0.1)], knee: [-0.3, 0.3],
  tail: [0.1, 0.5, 0, 0.8], ears: [[-0.5, 0], [-0.5, 0]],
};
/** Curled up: head on its paws, the tail round in front. */
const CURL: Stance = {
  hips: six(0.5, 0.33, -0.1, 1.45, -1.2), bend: [0.05, -0.1, 0, 0.34], head: six(-0.3, 0.55, 0.26, 0.06, 0.1, 0.12),
  paws: [six(-0.52, 0.09, 0.7, 0, 0.1), six(-0.06, 0.09, 0.74, 0, -0.1), six(0.3, 0.08, -0.3, 0, -0.6), six(0.5, 0.08, 0.34, 0, -0.9)], knee: [-0.4, 1.2],
  tail: [1.75, -0.12, 2.75, 0.16], ears: [[0, 0.15], [0, 0.25]],
};
/** On its hind legs, arms free. */
const UP: Stance = {
  hips: six(0, 0.5, -0.04, 0.02), bend: [0, 0, 0, 0.22], head: six(0, 1.52, 0.1),
  paws: [...pair(0.44, 0.66, 0.26, -0.6, 0, 0.5), ...pair(0.2, 0.08, 0.08, 0, 0.25)], knee: [-0.2, 0.9],
  tail: [1.3, 0.1, 0.3, 1.5], ears: [[0, 0], [0, 0]],
};
/** On its back, looked at from above its feet. */
const BACK: Stance = {
  hips: six(0, 0.36, 0.24, -0.95), bend: [0.2, 0, 0, 0.26], head: six(0, 1.03, -0.16, -0.1),
  paws: [...pair(0.46, 0.72, 0.42, -1.15, 0, -0.35), ...pair(0.42, 0.42, 0.76, -1.3, 0.25, -0.15)], knee: [0.4, 0.8],
  tail: [1.9, 0.05, 1.0, 0.6], ears: [[0, 0.2], [0, 0.2]],
};
/** Lying on its belly, paws in front, chin low. */
const LOAF: Stance = {
  hips: six(0, 0.33, -0.42, 1.4), bend: [-0.05, 0, 0, 0.34], head: six(0, 0.68, 0.34, 0.04),
  paws: [...pair(0.24, 0.085, 0.72, 0, 0.06), ...pair(0.42, 0.08, -0.12, 0, 0.35)], knee: [-0.4, 1.2],
  tail: [0.7, 0.1, 1.9, 0.25], ears: [[0, 0], [0, 0]],
};
/** For whoever has no legs: flat on the ground, with its neck up. */
const SLUG: Stance = { ...SIT, hips: six(0, 0.2, 0, 0), bend: [0, 0, 0, 0.2], head: six(0, 1.0, 0.44) };
/** Plumped down on its bottom like a bear: feet in front, hands on its belly. */
const PLOP: Stance = {
  hips: six(0, 0.385, -0.02, 0.0), bend: [0.02, 0, 0, 0.21], head: six(0, 1.27, 0.04),
  paws: [...pair(0.335, 0.43, 0.3, 0.55, -0.55, 0.3), ...pair(0.29, 0.105, 0.42, -0.35, 0.3)], knee: [0.1, 0.5],
  tail: [1.15, -0.1, 0.35, 1.75], ears: [[0, 0], [0, 0]],
};
export const STANCES = { SIT, PLOP, STAND, BOW, LEAP, CURL, UP, BACK, LOAF, SLUG };
/** Needs its arms free, so whoever stands on all fours sits up for it. */
const ARMS = new Set(['swat', 'fury', 'wave', 'groom', 'scratch', 'kiss', 'yawn', 'dance', 'twirl']);

type Deep = number | Deep[];
const lerp = (a: Deep, b: Deep, k: number): Deep => (Array.isArray(a) ? a.map((v, i) => lerp(v, (b as Deep[])[i], k)) : mix(a, b as number, k));
export const blend = (a: Stance, b: Stance, k: number): Stance =>
  k <= 0.001 ? a : (Object.fromEntries(Object.keys(a).map((key) => [key, lerp(a[key as keyof Stance] as Deep, b[key as keyof Stance] as Deep, clamp(k))])) as unknown as Stance);

const hill = (t: number, a: number, b: number) => smooth(0, a, t) * (1 - smooth(b, 1, t));
const hump = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI));
const TAU = Math.PI * 2;

/** What all of it does at once. Lengths are units of the body. */
export interface Whole { turn: number; dip: number; lean: number; lift: number; tall: number }
/** What else decides how it stands. */
export interface Extra {
  /** Eyes shut, from outside. */
  shut: number;
  dizzy: boolean;
  /** Where a blow should land, seen from the middle of the body, in units. */
  at?: readonly [x: number, y: number] | null;
}

/** From a mood to a stance and a face. */
export function hold(m: Mood, more: Extra, kind: Kind): { stance: Stance; face: Face; whole: Whole } {
  if (kind.bird) return soar(m, more, kind);
  if (kind.critter) return crawl(m, more, kind);
  const { clock: c, cuddle, hug, t, play, sleep, look, run } = m;
  const w: Whole = { turn: 0, dip: 0, lean: 0, lift: 0, tall: 0 };
  const go = clamp(m.stride);
  const env = play ? hill(t, 0.14, 0.82) : 0;
  const mine = m.hand > 0 ? 1 : 0;
  const way = m.hand;

  // which stance, mostly
  const slug = kind.rest === 'SLUG';
  // sitting up takes a third of a second, however short the act is
  const rise = play ? Math.min(0.48, 0.34 / PLAYS[play][0]) : 1;
  const free = Math.max(ARMS.has(play) ? hill(t, rise, 1 - rise) : 0, hug, cuddle) * (1 - go);
  const own_ = STANCES[kind.rest ?? 'SIT'];
  const rest = own_ === PLOP ? PLOP : blend(own_, SIT, free);
  let s = blend(blend(rest, CURL, sleep * (1 - go)), STAND, smooth(0.05, 0.6, go));
  const crouch = m.crouch * (1 - go * 0.5);
  s = blend(s, BOW, crouch);
  const leap = play === 'pounce' ? smooth(0.36, 0.56, t) * (1 - smooth(0.72, 0.92, t)) : 0;
  s = blend(s, LEAP, leap);
  const over = play === 'belly' ? hill(t, 0.2, 0.82) : 0;
  s = blend(s, BACK, over);
  const up = play === 'dance' ? env : play === 'twirl' ? env : hug > cuddle ? hug * 0.55 : 0;
  s = blend(s, UP, up * (1 - go));
  const stretch = play === 'yawn' ? hill(t, 0.3, 0.75) : 0;
  const bow = play === 'stretch' ? hill(t, 0.3, 0.76) : 0;
  s = blend(s, BOW, bow);
  if (slug) s = blend(SLUG, { ...SLUG, head: six(0, 0.62, 0.62, 0.1) }, Math.max(sleep, crouch, bow));
  s = structuredClone(s);
  const high = kind.neck ?? 0;
  if (high) {
    // a long neck goes up when it stands, and forwards when it reaches
    const low = Math.max(sleep * 0.9, bow * 0.6, crouch * 0.5, leap * 0.5, over * 0.7);
    s.head[1] += high * (1 - low);
    s.head[2] += high * 0.35 * Math.max(leap, crouch, bow);
  }
  const own = kind.tail?.pose;
  if (own) own.forEach((v, i) => (s.tail[i] = mix(v, s.tail[i], 0.3 * go + 0.5 * sleep)));
  const { hips, bend, head, paws, tail, ears } = s;
  const f: Face = { open: [1, 1], arch: 1, gaze: [clamp(look[0] * 1.9, -1, 1), clamp(look[1] * 2.4, -1, 1)], pupil: 1, mouth: 0, round: 0, smile: 1, cross: 0, brow: 0, dizzy: Number(more.dizzy), tears: 0 };
  let [wag, fast] = [own ? 0.05 : 0.12, 2.1];

  // it breathes
  const breath = Math.sin(c * (sleep > 0.5 ? 1.7 : 2.6));
  head[1] += 0.008 * breath * (1 - go);
  bend[3] += 0.006 * breath;

  // the head follows what it looks at, and takes the shoulders along a little
  head[4] += look[0] * 1.15;
  head[3] += look[1] * 0.95;
  head[5] -= look[0] * 0.1;
  head[0] += look[0] * 0.1;
  bend[1] += look[0] * 0.3 * (1 - go);

  if (go > 0.001) {
    // walking, the legs go crosswise; running, the front ones reach out together and the hind ones push
    const p = m.phase;
    const reach = (0.17 + 0.2 * run) * go;
    const high = (0.1 + 0.07 * run) * go;
    paws.forEach((q, i) => {
      const at = p + (i === 0 || i === 3 ? 0 : Math.PI) * (1 - run) + run * (i < 2 ? (i ? 0.5 : 0) : Math.PI + (i === 3 ? 0.5 : 0));
      q[2] += Math.sin(at) * reach;
      const lift = Math.max(0, Math.cos(at));
      q[1] += lift * high;
      q[3] += (lift * 0.7 - Math.max(0, -Math.sin(at)) * 0.25) * go * (i < 2 ? 1 : 1.2);
    });
    const beat = Math.sin(p * (2 - run) + 0.6);
    hips[1] += (0.018 * beat + run * 0.05 * Math.sin(p)) * go;
    hips[3] += run * 0.16 * Math.sin(p) * go;
    head[1] += (0.02 * Math.sin(p * (2 - run)) - 0.05 * run) * go;
    head[2] += 0.06 * run * go;
    head[5] += 0.045 * Math.sin(p) * (1 - run) * go;
    hips[5] += 0.05 * Math.sin(p) * (1 - run) * go;
    for (const e of ears) e[0] -= (0.1 + 0.35 * run + 0.08 * Math.abs(beat)) * go;
    tail[1] -= 0.35 * run * go;
    fast += 4 * go;
    f.mouth = Math.max(f.mouth, 0.75 * smooth(0.3, 0.9, go));
  }
  // an ear twitches when you least expect it
  const twitch = (from: number) => hump(((c + from) % 5.3) / 0.22) + hump((((c + from) % 5.3) - 0.3) / 0.2) * 0.7;
  ears[0][1] += twitch(0) * 0.28;
  ears[1][1] += twitch(2.9) * 0.28;
  // and it blinks
  const blink = hump(((c + 1.3) % 4.1) / 0.17) + hump((((c + 1.3) % 12.3) - 0.24) / 0.17);
  let shut = Math.min(1, blink) * (1 - sleep);

  if (sleep > 0.001) {
    f.arch = mix(1, -1, smooth(0.2, 0.6, sleep));
    shut = Math.max(shut, smooth(0.1, 0.7, sleep));
    head[1] += 0.014 * breath * sleep;
    hips[1] += 0.012 * breath * sleep;
    wag *= 1 - 0.85 * sleep;
    f.gaze = [0, 0];
  }
  if (crouch > 0.001) {
    hips[0] += Math.sin(c * 21) * 0.055 * crouch;
    hips[5] += Math.sin(c * 21) * 0.1 * crouch;
    for (const e of ears) e[0] += 0.12 * crouch;
    f.pupil += 0.22 * crouch;
    f.mouth = Math.max(f.mouth, 0.5 * crouch);
    fast += 9 * crouch;
  }
  if (leap) {
    f.mouth = Math.max(f.mouth, leap);
    f.pupil += 0.15 * leap;
  }

  // fond of you: it rubs its head on you and treads
  if (cuddle > 0.001) {
    const rub = Math.sin(c * 3.4);
    head[5] += (0.22 * rub + 0.08) * cuddle;
    head[4] += 0.2 * Math.cos(c * 3.4) * cuddle;
    head[0] += 0.07 * rub * cuddle;
    head[3] -= 0.12 * cuddle;
    w.tall += Math.sin(c * 26) * 0.004 * cuddle; // purring
    for (const e of ears) (e[1] += 0.22 * cuddle, e[0] -= 0.1 * cuddle);
    for (const i of [0, 1]) (paws[i][1] += 0.11 * Math.max(0, Math.sin(c * 5 + i * Math.PI)) * cuddle, paws[i][2] += 0.08 * cuddle);
    shut = Math.max(shut, cuddle);
    f.mouth = Math.max(f.mouth, 0.35 * cuddle);
    tail[1] += 0.3 * cuddle;
  }
  if (hug > 0.001) {
    const beat = Math.sin(c * 5.2);
    w.tall += 0.018 * beat * hug;
    w.lean += 0.05 * Math.sin(c * 2.6) * hug;
    head[5] += 0.2 * hug;
    head[3] += 0.08 * hug;
    for (const i of [0, 1] as const) {
      const out = i ? 1 : -1;
      const to = six(out * (0.2 + 0.02 * beat), 0.72, 0.62, -0.7, -out * 0.5, out * 0.9);
      paws[i] = lerp(paws[i], to, hug) as Six;
    }
    shut = Math.max(shut, hug);
    f.mouth = Math.max(f.mouth, 0.3 * hug);
    fast += 3 * hug;
  }

  /** Bring a front paw somewhere: `k` 1 is all the way. */
  const put = (i: 0 | 1, k: number, x: number, y: number, z: number, nod = 0, turn = 0, roll = 0) => { paws[i] = lerp(paws[i], six(x, y, z, nod, turn, roll), clamp(k)) as Six; };
  /** One blow: `k` from 0 to 1, the paw goes up, comes down hard and returns. */
  const strike = (k: number, i: 0 | 1, hard: number) => {
    const out = i ? 1 : -1;
    const rise = smooth(0, 0.3, k) * (1 - smooth(0.3, 0.45, k));
    const down = smooth(0.3, 0.45, k) * (1 - smooth(0.62, 1, k));
    const to = more.at ?? [out * 0.12, 0];
    put(i, rise, out * 0.8, 1.05, 0.5, -1.5, 0, out * 0.25);
    put(i, down, clamp(to[0], -0.7, 0.7), clamp(0.62 + to[1] * 0.6, 0.2, 1.2), 0.86, -0.5, 0, 0);
    bend[1] += out * (0.2 * rise - 0.3 * down) * hard;
    bend[0] += (0.22 * down - 0.08 * rise) * hard;
    head[4] -= out * 0.12 * down;
    head[5] += out * (0.1 * rise - 0.14 * down);
    head[2] += 0.1 * down * hard;
    head[1] -= 0.05 * down * hard;
  };
  if (play === 'swat') {
    strike(t, mine, 1);
    f.pupil += 0.2 * env;
    f.mouth = Math.max(f.mouth, 0.8 * hill(t, 0.3, 0.7));
    for (const e of ears) e[0] += 0.1 * env;
  }
  if (play === 'fury') {
    const n = 5;
    strike((t * n) % 1, (Math.floor(t * n) + mine) % 2 ? 1 : 0, 0.8);
    f.cross = env;
    f.mouth = Math.max(f.mouth, env);
    f.smile = mix(1, -0.6, env);
    f.pupil -= 0.25 * env;
    for (const e of ears) (e[0] -= 0.5 * env, e[1] += 0.3 * env);
    tail[3] += 0.3 * env;
    fast += 10 * env;
    wag += 0.12 * env;
  }
  if (play === 'wave') {
    const swing = Math.sin(t * TAU * 4) * env;
    put(mine, env, way * (0.88 + 0.07 * swing), 1.0, 0.4, -1.45, 0, way * (-0.12 - 0.42 * swing));
    head[5] += 0.14 * way * env;
    head[0] -= 0.1 * way * env;
    bend[2] += 0.08 * way * env;
    shut = Math.max(shut, 0.95 * hill(t, 0.25, 0.6));
    f.mouth = Math.max(f.mouth, env);
  }
  if (play === 'groom') {
    // lick, lick, then over the ear
    const lick = Math.sin(t * TAU * 5);
    const ear = smooth(0.52, 0.62, t) * (1 - smooth(0.84, 0.95, t));
    put(mine, env, mix(way * 0.13, way * 0.5, ear), mix(0.8 + 0.03 * lick, 1.06 + 0.1 * lick, ear), mix(0.8, 0.78, ear), mix(-0.9, -0.1, ear), mix(0, -way * 0.4, ear), mix(-way * 0.5, way * 1.0, ear));
    head[3] += (0.16 + 0.1 * ear + 0.05 * lick * (1 - ear)) * env;
    head[5] += way * (0.26 * ear - 0.06) * env;
    head[4] += way * 0.12 * env;
    ears[mine][1] += (0.3 + 0.2 * lick) * ear;
    ears[mine][0] -= 0.4 * ear;
    shut = Math.max(shut, 0.96 * env);
    f.mouth = Math.max(f.mouth, 0.55 * (0.5 + 0.5 * lick) * (env - ear));
  }
  if (play === 'scratch') {
    // the hind foot comes up behind the ear
    const quick = Math.sin(t * TAU * 11);
    const q = 2 + mine;
    paws[q] = lerp(paws[q], six(way * (0.74 + 0.03 * quick), 0.84 + 0.07 * quick, 0.34, -0.5, -way * 0.3, way * 0.5), env) as Six;
    head[5] -= way * (0.34 + 0.04 * quick) * env;
    head[0] += way * 0.1 * env;
    head[1] -= 0.1 * env;
    hips[5] += way * 0.16 * env;
    ears[mine][1] += 0.25 * quick * env;
    shut = Math.max(shut, env);
    f.mouth = Math.max(f.mouth, 0.3 * env);
  }
  if (play === 'yawn') {
    head[3] -= 0.32 * stretch;
    head[1] += 0.05 * stretch;
    f.mouth = Math.max(f.mouth, 1.15 * stretch);
    f.round = stretch;
    f.arch = -1;
    shut = Math.max(shut, stretch);
    for (const e of ears) (e[1] += 0.28 * stretch, e[0] -= 0.3 * stretch);
    for (const i of [0, 1]) (paws[i][2] += 0.24 * stretch, paws[i][0] *= 1 + 0.3 * stretch);
    bend[0] += 0.12 * stretch;
  }
  if (bow) {
    // bottom up, arms out, and a long shiver
    hips[1] += 0.06 * bow;
    head[1] += 0.12 * bow;
    head[3] -= 0.16 * bow;
    w.turn += way * 0.75 * bow;
    head[4] -= way * 0.35 * bow;
    for (const i of [0, 1]) (paws[i][2] += 0.16 * bow, paws[i][0] *= 0.8);
    w.tall += 0.004 * Math.sin(c * 30) * bow;
    shut = Math.max(shut, bow);
    f.mouth = Math.max(f.mouth, 0.4 * hill(t, 0.5, 0.6));
    for (const e of ears) e[0] -= 0.3 * bow;
  }
  if (play === 'wink') {
    const k = smooth(0.16, 0.28, t) * (1 - smooth(0.76, 0.9, t));
    f.open[mine] = 1 - k;
    head[5] += way * 0.2 * k;
    f.mouth = Math.max(f.mouth, 0.4 * k);
    shut = 0;
  }
  if (play === 'surprise') {
    const jolt = hump(t / 0.3);
    w.lift += 0.3 * jolt;
    w.tall += 0.05 * jolt;
    head[1] += 0.05 * env;
    head[2] -= 0.07 * env;
    head[3] -= 0.06 * env;
    f.pupil -= 0.22 * env;
    f.brow = 1.3 * env;
    f.mouth = Math.max(f.mouth, 0.85 * env);
    f.round = env;
    for (const e of ears) (e[0] += 0.12 * env, e[1] -= 0.08 * env);
    for (const i of [0, 1] as const) put(i, jolt, (i ? 1 : -1) * 0.42, 0.7, 0.55, -1.1, 0, (i ? 1 : -1) * -0.2);
    tail[3] += 0.5 * env;
    shut = Math.min(shut, 1 - env);
  }
  if (play === 'sad') {
    head[1] -= 0.05 * env;
    head[3] += 0.17 * env;
    head[5] += 0.05 * Math.sin(c * 1.6) * env;
    f.cross = -0.85 * env;
    f.brow = 0.5 * env;
    f.smile = mix(1, -1, env);
    f.pupil += 0.12 * env;
    f.tears = smooth(0.15, 0.4, t) * (1 - smooth(0.85, 1, t));
    for (const e of ears) (e[1] += 0.42 * env, e[0] -= 0.25 * env);
    wag *= 1 - 0.85 * env;
    tail[3] -= 1.1 * env;
  }
  if (play === 'tilt') {
    const over = (smooth(0.1, 0.25, t) - 2 * smooth(0.45, 0.6, t) + smooth(0.82, 0.96, t)) * way;
    head[5] += 0.42 * over;
    head[0] -= 0.09 * over;
    head[3] -= 0.05 * env;
    for (const e of ears) e[0] += 0.12 * env;
    f.pupil += 0.14 * env;
    f.brow += 0.7 * env;
    f.smile = mix(1, 0.5, env);
  }
  if (play === 'dance') {
    const beat = Math.sin(t * TAU * 4);
    w.lean += 0.09 * beat * env;
    w.turn += 0.26 * Math.sin(t * TAU * 2) * env;
    w.lift += 0.07 * Math.abs(beat) * env;
    head[5] -= 0.2 * beat * env;
    for (const i of [0, 1] as const) put(i, env, (i ? 1 : -1) * 0.82, 1.0 + (i ? 0.2 : -0.2) * beat, 0.36, -1.2, 0, (i ? 1 : -1) * -0.2 + 0.3 * beat);
    for (const i of [2, 3]) paws[i][1] += Math.max(0, (i % 2 ? 1 : -1) * beat) * 0.09 * env;
    shut = Math.max(shut, 0.95 * env);
    f.mouth = Math.max(f.mouth, env);
    fast += 4 * env;
  }
  if (play === 'kiss') {
    const [to, out] = [hill(t, 0.2, 0.42), smooth(0.4, 0.55, t) * (1 - smooth(0.85, 1, t))];
    put(mine, to, way * 0.12, 0.88, 0.82, -1.2, 0, -way * 0.45);
    put(mine, out, way * 0.44, 0.86, 0.95, -1.35, 0, way * 0.1);
    head[5] += way * 0.12 * out;
    head[3] -= 0.1 * out;
    f.open[mine ? 0 : 1] = 1 - Math.max(to * 0, out);
    shut = Math.max(shut, to);
    f.round = to;
    f.mouth = Math.max(f.mouth, 0.22 * to, 0.6 * out);
  }
  if (play === 'twirl') {
    w.turn += TAU * smooth(0.12, 0.86, t);
    w.lift += 0.34 * hump((t - 0.1) / 0.75);
    for (const i of [0, 1] as const) put(i, env, (i ? 1 : -1) * 0.84, 1.0, 0.3, -1.2, 0, (i ? -1 : 1) * 0.3);
    f.mouth = Math.max(f.mouth, env);
    shut = Math.max(shut, 0.9 * env);
  }
  if (over) {
    paws.forEach((q, i) => (q[1] += 0.05 * Math.sin(c * 6 + i * 1.8) * over, q[2] += 0.06 * Math.cos(c * 6 + i * 1.8) * over));
    w.lean += 0.08 * Math.sin(c * 3.2) * over;
    head[5] += 0.16 * Math.sin(c * 3.2) * over;
    shut = Math.max(shut, over);
    f.mouth = Math.max(f.mouth, over);
  }
  if (more.dizzy) {
    head[5] += 0.16 * Math.sin(c * 7);
    head[4] += 0.12 * Math.cos(c * 7);
    f.mouth = Math.max(f.mouth, 0.45);
    f.round = 0.6;
    f.smile = -0.4;
  }
  if (kind.face.sleepy && !more.dizzy) {
    // asleep unless it has something to do
    const awake = Math.max(go, play && play !== 'yawn' ? env : 0, crouch);
    shut = Math.max(shut, 1 - 0.62 * awake);
    if (shut > 0.9 && !cuddle && !hug) f.arch = -1;
    if (!awake) f.gaze = [0, 0];
  }
  if (slug && over) w.lean += 0.5 * Math.sin(t * Math.PI * 4) * over;
  shut = clamp(Math.max(shut, more.dizzy ? 0 : more.shut));
  if (kind.face.grin && f.smile > 0.9 && !sleep) f.mouth = Math.max(f.mouth, kind.face.grin);
  f.open = [f.open[0] * (1 - shut), f.open[1] * (1 - shut)];

  // the tail is never still
  tail[0] += wag * 1.4 * Math.sin(c * fast * 1.3) * (1 - 0.6 * sleep);
  tail[2] += wag * 3 * Math.sin(c * fast * 1.3 - 1.1);
  tail[3] += wag * 0.9 * Math.sin(c * fast * 0.9 - 0.6);
  return { stance: s, face: f, whole: w };
}

/* ── From a stance to bones ── */

const HIP: V3 = [0.2, -0.05, 0.02];
const SHOULDER: V3 = [0.185, 0.17, 0.13];
/** Every bone, in the body. */
export function bones(s: Stance, kind: Kind, start: readonly V3[], clock = 0, lively = 0): Frame[] {
  if (s.bird) return feathered(s, kind);
  if (s.critter) return limbed(s, kind);
  const out: Frame[] = Array.from({ length: BONES });
  const hips = turned(s.hips);
  out[BONE.hips] = hips;
  out[BONE.chest] = times(hips, turned([0, s.bend[3], 0, s.bend[0], s.bend[1], s.bend[2]]));
  out[BONE.head] = turned(s.head);
  for (const [i, bone] of [BONE.earL, BONE.earR].entries()) out[bone] = times(out[BONE.head], turned([...start[bone], -s.ears[i][0], 0, (i ? 1 : -1) * -s.ears[i][1]]));
  const flat = clamp(hips[4]);
  const fat = mix(1, kind.fat ?? 1, 0.8);
  for (const i of [0, 1]) {
    const side = i ? 1 : -1;
    const wrist = turned(s.paws[i]);
    const from = reach(out[BONE.chest], SHOULDER[0] * side * fat, SHOULDER[1], SHOULDER[2] * flat);
    const to: V3 = [wrist[9], wrist[10], wrist[11]];
    const arm = i ? BONE.armR : BONE.armL;
    const elbow = knee(from, to, LONG.arm, LONG.fore, [side * 0.5, -0.4, s.knee[0]]);
    const front: V3 = [0, Math.abs(to[1] - from[1]) < 0.2 ? 0.6 : 0.1, 1];
    out[arm] = along(from, elbow, front, LONG.arm);
    out[arm + 1] = along(elbow, to, front, LONG.fore);
    out[arm + 2] = wrist;
    const foot = turned(s.paws[2 + i]);
    const hip = reach(hips, HIP[0] * side * fat, HIP[1], HIP[2]);
    const at: V3 = [foot[9], foot[10], foot[11]];
    const thigh = i ? BONE.thighR : BONE.thighL;
    const bent = knee(hip, at, LONG.thigh, LONG.shin, [side * 0.25, 0.35, s.knee[1]]);
    const ahead: V3 = [side * 0.12, 0.25, 1];
    out[thigh] = along(hip, bent, ahead, LONG.thigh);
    out[thigh + 1] = along(bent, at, ahead, LONG.shin);
    out[thigh + 2] = foot;
  }
  // the tail hangs together: each piece starts where the last one ends
  const long = kind.tail?.long ?? 0.05;
  let at = reach(hips, 0, -0.2, -0.24 * fat);
  let x: V3 = [1, 0, 0];
  for (let i = 0; i < TAIL; i++) {
    const k = i / (TAIL - 1);
    const [round, up] = [s.tail[0] + s.tail[2] * k, s.tail[1] + s.tail[3] * k];
    const y: V3 = [Math.sin(round) * Math.cos(up), Math.sin(up), -Math.cos(round) * Math.cos(up)];
    const z = unit(cross(x, y));
    x = cross(y, z);
    out[BONE.tail + i] = frame(x, y, z, at);
    at = [at[0] + y[0] * long, at[1] + y[1] * long, at[2] + y[2] * long];
  }
  // the neck spans whatever is between the chest and the head
  out[BONE.neck] = along(reach(out[BONE.head], 0, -0.28, -0.06), reach(out[BONE.chest], 0, 0.16, 0.02), [0, 0.2, 1], LONG.neck);
  const wings = kind.more?.some((p) => p.bone === 'wing');
  if (wings) {
    const beat = 0.12 * Math.sin(clock * 2.2) + lively * 0.6 * Math.sin(clock * 17);
    for (const i of [0, 1]) out[BONE.more + i] = times(out[BONE.chest], turned([(i ? 0.13 : -0.13) * fat, 0.16, -0.2 * fat, 0, (i ? 1 : -1) * (0.35 - beat), (i ? 1 : -1) * 0.15]));
    out[BONE.more + 2] = out[BONE.chest];
  } else {
    // a trunk hangs from the face and swings after the head
    let m = times(out[BONE.head], turned([0, -0.17, 0.5, -0.32 - s.head[3] * 0.6 - lively * 0.5, 0, 0]));
    for (let i = 0; i < 3; i++) {
      out[BONE.more + i] = m;
      m = times(m, turned([0, -LONG.more, 0, 0.16 - lively * 0.75 + 0.07 * Math.sin(clock * 1.9 - i), 0, 0.09 * Math.sin(clock * 1.4 - i * 0.8) - s.head[4] * 0.12]));
    }
  }
  return out;
}
export { MOMENTS, PLAYS };
