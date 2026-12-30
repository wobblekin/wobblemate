import type { Mood } from '../solid/acts.ts';
import { ARM, COVERTS, PLUME, PRIMARIES, QUILLS, SECONDARIES, rootOf } from './bird.ts';
import type { Bird } from './bird.ts';
import { BONE, LONG, MOST, TAIL } from './body.ts';
import type { Kind } from './body.ts';
import { clamp, mix, smooth } from './clay.ts';
import type { V3 } from './clay.ts';
import { NONE, along, cross, flipped, frame, knee, reach, times, turned, unit } from './frames.ts';
import type { Frame } from './frames.ts';
import type { Extra, Face, Stance, Whole } from './pose.ts';

// How a bird holds itself: on its feet, taking off, beating its wings, hanging in the air, gliding and coming down.
// Units and angles are those of pose.ts.

type Six = Stance['head'];
/** A wing. open: 0 folded, 1 spread; up: the tip rises; fore: it swings forward; flat: 0 shows its face to you, a quarter turn lies on the air;
 *  fan: how far its feathers spread; bend: its hand bends up, or down. */
type Wing = [open: number, up: number, fore: number, flat: number, fan: number, bend: number];
/** What a bird has besides a stance. */
export interface Perch {
  wings: [Wing, Wing];
  /** From how it is held at rest to how it is held in the air, how far it is fanned, and sideways. */
  tail: [air: number, fan: number, turn: number];
  jaw: number;
  /** 1 stretches the neck out in front. */
  reach: number;
  star: number; branch: number;
}
interface Pose { hips: Six; head: Six; feet: [Six, Six]; wings: [Wing, Wing]; more: [air: number, fan: number, turn: number, reach: number] }

const TAU = Math.PI * 2;
const hill = (t: number, a: number, b: number) => smooth(0, a, t) * (1 - smooth(b, 1, t));
const hump = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI));
type Deep = number | Deep[];
const lerp = <T extends Deep>(a: T, b: T, k: number): T => (Array.isArray(a) ? a.map((v, i) => lerp(v, (b as Deep[])[i], k)) : mix(a as number, b as number, k)) as T;
const blend = (a: Pose, b: Pose, k: number): Pose => (k <= 0.001 ? a : (Object.fromEntries(Object.entries(a).map(([n, v]) => [n, lerp(v as Deep, b[n as keyof Pose] as Deep, clamp(k))])) as unknown as Pose));
const deep = <T extends Deep>(v: T): T => (Array.isArray(v) ? v.map(deep) : v) as T;
const copy = (p: Pose): Pose => ({ hips: deep(p.hips), head: deep(p.head), feet: deep(p.feet), wings: deep(p.wings), more: deep(p.more) });
const both = <T extends number[]>(make: (side: -1 | 1) => T): [T, T] => [make(-1), make(1)];
const wings = (...w: Wing): [Wing, Wing] => [[...w], [...w]];
const FOLD: Wing = [0, 0, 0, 0, 0, 0];

/** Where something is that turns with the hips: `at` as it is when the bird stands. */
const level = (b: Bird, hips: Six): Frame => turned([hips[0], hips[1], hips[2], hips[3] - (b.lean ?? 0), hips[4], hips[5]]);
const SOLE = 0.045;
/** The stances of one bird. */
function stances(b: Bird) {
  const lean = b.lean ?? 0;
  const long = b.leg[0] + b.leg[1];
  const ground = (x = 0, z = 0): [Six, Six] => both((s) => [s * (b.hip[0] + x), SOLE, b.hip[2] + 0.02 + z, 0, s * 0.24, 0]);
  /** Feet that hang from the body instead. */
  const hang = (hips: Six, down: number, back: number, nod: number): [Six, Six] => {
    const m = level(b, hips);
    return both((s) => { const [x, y, z] = reach(m, s * b.hip[0], b.hip[1], b.hip[2]); return [x, y + long * down, z + long * back, nod, s * 0.12, 0]; });
  };
  const low = Math.min(b.high, 0.53);
  const fly: Six = [0, b.high + 0.1, 0, Math.max(lean, 1.02), 0, 0];
  const hover: Six = [0, b.high + 0.1, 0, mix(lean, 0.34, 0.6), 0, 0];
  const glide: Six = [0, b.high + 0.1, 0, Math.max(lean, 1.16), 0, 0];
  const squat: Six = [0, mix(b.high, low, 0.75), -0.04, lean + 0.34, 0, 0];
  const back: Six = [0, 0.42, 0.12, -0.72, 0, 0];
  return {
    STAND: { hips: [0, b.high, 0, lean, 0, 0], head: [0, 0, 0, 0, 0, 0], feet: ground(), wings: wings(...FOLD), more: [0, 0, 0, 0] },
    /** Sunk on to its feet, with its head between its shoulders. */
    NEST: { hips: [0, low, 0, lean, 0, 0], head: [0, b.neck ? -0.34 : -0.1, b.neck ? -0.12 : 0.03, 0.22, 0, 0], feet: ground(0, 0.05), wings: wings(0.03, 0.06, 0, 0, 0, 0), more: [0, 0, 0, 0] },
    /** Low, wings back and up: the moment before it is off. */
    SQUAT: { hips: squat, head: [0, -0.05, 0.05, -0.12, 0, 0], feet: ground(0.02), wings: wings(0.75, 1.0, -0.5, 0.5, 0.6, 0), more: [0.4, 0.3, 0, 0.2] },
    FLY: { hips: fly, head: [0, 0.05, 0, -0.06, 0, 0], feet: hang(fly, -0.25, -0.8, 1.5), wings: wings(1, 0.2, 0, 0.92, 0.9, 0), more: [1, 0.75, 0, 1] },
    HOVER: { hips: hover, head: [0, 0.02, 0, 0, 0, 0], feet: hang(hover, -0.72, -0.1, 0.55), wings: wings(1, 0.3, 0.12, 0.42, 1, 0), more: [0.6, 1, 0, 0.12] },
    GLIDE: { hips: glide, head: [0, 0.06, 0, -0.08, 0, 0], feet: hang(glide, -0.1, -0.85, 1.6), wings: wings(1, 0.26, 0.05, 0.86, 1, 0.12), more: [1, 0.6, 0, 1] },
    /** Feet first, wings wide against the air. */
    LAND: { hips: hover, head: [0, 0.02, 0.02, 0.1, 0, 0], feet: hang(hover, -0.72, 0.5, -0.45), wings: wings(1, 0.75, 0.2, 0.12, 1, 0), more: [0.3, 1, 0, 0] },
    BACK: { hips: back, head: [0, 0, 0.06, 0.1, 0, 0], feet: hang(back, 0.35, 0.8, -1.1), wings: wings(0.8, 0.25, 0.2, 0.05, 0.8, 0), more: [0, 0.6, 0, 0] },
  } satisfies Record<string, Pose>;
}
const known = new WeakMap<Bird, ReturnType<typeof stances>>();
const stancesOf = (b: Bird) => known.get(b) ?? (known.set(b, stances(b)), known.get(b)!);

/** From a mood to a stance and a face, for a bird. */
export function soar(m: Mood, more: Extra, kind: Kind): { stance: Stance; face: Face; whole: Whole } {
  const b = kind.bird!;
  const S = stancesOf(b);
  const { clock: c, cuddle, hug, t, play, sleep, look, run, air } = m;
  const w: Whole = { turn: 0, dip: 0, lean: 0, lift: 0, tall: 0 };
  const env = play ? hill(t, 0.14, 0.82) : 0;
  const mine = m.hand > 0 ? 1 : 0;
  const way = m.hand;
  const go = clamp(m.stride) * (1 - air);
  const fast = clamp(m.stride) * air;
  const f: Face = { open: [1, 1], arch: 1, gaze: [clamp(look[0] * 1.9, -1, 1), clamp(look[1] * 2.4, -1, 1)], pupil: 1, mouth: 0, round: 0, smile: 1, cross: 0, brow: 0, dizzy: Number(more.dizzy), tears: 0 };
  let shut = 0;

  // which stance, mostly
  const aloft = smooth(0, 1, air);
  const gliding = play === 'glide' ? hill(clamp((t - 0.2) / 0.62), 0.16, 0.86) : 0;
  const flying = play === 'fly' ? hill(clamp((t - 0.14) / 0.6), 0.2, 0.8) : 0;
  const leap = play === 'pounce' ? smooth(b.reach ? 0.33 : 0.36, b.reach ? 0.54 : 0.5, t) * (1 - smooth(0.76, 0.94, t)) : 0;
  const over = play === 'belly' ? hill(t, 0.2, 0.82) : 0;
  const inAir = blend(blend(S.HOVER, S.FLY, Math.max(fast, flying)), S.GLIDE, gliding);
  let s = blend(S.STAND, S.NEST, Math.max(sleep, 0.5 * m.sit) * (1 - go));
  s = blend(s, S.SQUAT, Math.max(m.crouch * (1 - go * 0.5), air < 0.5 && ['fly', 'glide', 'hover'].includes(play) ? smooth(0, 0.06, t) * (1 - smooth(0.12, 0.26, t)) * (1 - air * 2) : 0));
  s = blend(s, inAir, aloft);
  // on its way down it brakes
  s = blend(s, S.LAND, Math.max(m.climb < 0 ? hump(air) * smooth(0, 1, -m.climb) : 0, leap));
  s = blend(s, S.BACK, over);
  s = copy(s);
  const { hips, head, feet, wings: [L, R], more: tail } = s;
  const pair = [L, R] as const;

  // it breathes, looks about in small quick turns, and its head goes first
  const breath = Math.sin(c * (sleep > 0.5 ? 1.7 : 2.6));
  head[1] += 0.008 * breath;
  const calm = (1 - sleep) * (1 - Math.max(cuddle, hug, env));
  const nth = Math.floor(c / 1.7);
  const spot = (n: number) => { const v = Math.sin(n * 91.7) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };
  const quick = smooth(0, 0.09, c / 1.7 - nth);
  head[5] += 0.11 * mix(spot(nth - 1), spot(nth), quick) * calm;
  head[4] += look[0] * 1.15 + 0.1 * mix(spot(nth + 40), spot(nth + 41), quick) * calm;
  head[3] += look[1] * 0.95;
  hips[4] += look[0] * 0.25 * (1 - go);
  tail[2] += 0.16 * hump(((c + 0.8) % 3.7) / 0.5) * Math.sin(c * 26) * calm;
  let jaw = 0;

  // the beat of its wings: down with all feathers open, up with the hand folded in
  const beat = m.flap * b.beat * TAU;
  const flap = (much: number, i: 0 | 1, lag = 0) => {
    if (much < 0.002) return;
    const [k, d] = [Math.cos(beat - lag), Math.sin(beat - lag)];
    const q = pair[i];
    q[1] += 0.78 * k * much;
    q[0] = mix(q[0], q[0] * (1 - 0.24 * Math.max(0, -d)), much);
    q[2] += 0.2 * d * much;
    q[3] -= 0.22 * d * much;
    q[5] += 0.75 * d * much;
  };
  const effort = aloft * (1 - 0.94 * gliding) * (1 + 0.3 * clamp(m.climb, 0, 1)) * (1 - 0.18 * Math.max(fast, flying));
  for (const i of [0, 1] as const) flap(effort, i);
  if (aloft) {
    // lifted by each beat, and never quite in one spot
    w.lift += aloft * (0.36 + 0.03 * Math.sin(c * 2.1)) + 0.035 * Math.sin(beat - 0.5) * effort * Math.min(1, 4 / b.beat);
    hips[0] += 0.05 * Math.sin(c * 1.3) * aloft;
    head[0] += 0.05 * Math.sin(c * 1.3) * aloft;
    hips[3] += 0.03 * Math.sin(beat) * effort;
    for (const i of [0, 1]) feet[i][2] += 0.02 * Math.sin(c * 3 + i * 2) * aloft;
    f.mouth = Math.max(f.mouth, 0.55 * Math.max(flying, gliding, fast));
  }
  if (play === 'fly' || play === 'glide') {
    // round in a small circle, leaning into it
    const a = smooth(0.16, 0.84, t) * TAU * way;
    const k = hill(clamp((t - 0.12) / 0.76), 0.2, 0.8);
    w.turn += 0.75 * Math.sin(a) * k;
    w.lean -= 0.24 * Math.cos(a) * way * k;
    w.lift += (play === 'fly' ? 0.12 * Math.sin(a * 2) : 0.22 * Math.sin(t * Math.PI)) * k;
    head[4] -= 0.4 * Math.sin(a) * k;
  }

  if (go > 0.001) {
    // left, right; the head stays behind and catches up, as birds do
    const p = m.phase;
    const long = b.leg[0] + b.leg[1];
    const stride = Math.min(0.34, 0.1 + long * 0.45) * (0.75 + 0.45 * run) * go;
    for (const i of [0, 1]) {
      const at = p + i * Math.PI;
      const lift = Math.max(0, Math.cos(at));
      feet[i][2] += Math.sin(at) * stride;
      feet[i][1] += lift * (0.06 + long * 0.22 + 0.05 * run) * go;
      feet[i][3] += (lift * 0.75 - Math.max(0, -Math.sin(at)) * 0.3) * go;
    }
    const roll = (b.waddle ?? 0.05) * go;
    hips[5] += Math.sin(p + 0.5) * roll;
    hips[0] += Math.sin(p + 0.5) * roll * 0.3;
    head[5] -= Math.sin(p + 0.5) * roll * 0.5;
    hips[1] += 0.03 * Math.abs(Math.cos(p)) * go;
    hips[3] += (0.05 + 0.3 * run) * go;
    head[2] += 0.06 * Math.sin(p * 2 + 0.8) * (1 - 0.5 * run) * go;
    for (const q of pair) (q[0] += 0.42 * run * go, q[1] += (0.12 + 0.3 * run) * go, q[2] -= 0.4 * run * go, q[3] += 0.5 * run * go);
    tail[2] += 0.12 * Math.sin(p) * go;
    f.mouth = Math.max(f.mouth, 0.7 * smooth(0.4, 0.9, go * (0.4 + run)));
  }
  // and it blinks
  const blink = hump(((c + 1.3) % 4.1) / 0.17) + hump((((c + 1.3) % 12.3) - 0.24) / 0.17);
  shut = Math.min(1, blink) * (1 - sleep);
  if (sleep > 0.001) {
    f.arch = mix(1, -1, smooth(0.2, 0.6, sleep));
    shut = Math.max(shut, smooth(0.1, 0.7, sleep));
    hips[1] += 0.012 * breath * sleep;
    head[1] += 0.012 * breath * sleep;
    f.gaze = [0, 0];
  }
  if (m.crouch > 0.001) {
    hips[5] += Math.sin(c * 21) * 0.08 * m.crouch;
    f.pupil += 0.2 * m.crouch;
  }

  /** Bring a wing into some position. */
  const set = (i: 0 | 1, k: number, to: Wing) => { const q = lerp(pair[i] as Wing, to, clamp(k)); q.forEach((v, n) => (pair[i][n] = v)); };
  const near: Wing = [0.62, -0.12, 1.45, 0.05, 0.35, -0.75];
  if (cuddle > 0.001) {
    const rub = Math.sin(c * 3.4);
    head[5] += (0.24 * rub + 0.08) * cuddle;
    head[4] += 0.2 * Math.cos(c * 3.4) * cuddle;
    head[3] -= 0.1 * cuddle;
    for (const i of [0, 1] as const) set(i, cuddle, [0.22, 0.25 + 0.1 * Math.sin(c * 11 + i), 0.1, 0, 0.3, 0]);
    w.tall += Math.sin(c * 24) * 0.004 * cuddle;
    shut = Math.max(shut, cuddle);
    f.mouth = Math.max(f.mouth, 0.3 * cuddle);
  }
  if (hug > 0.001) {
    for (const i of [0, 1] as const) set(i, hug, [0.7, -0.05 + 0.05 * Math.sin(c * 5.2), 1.3, 0.05, 0.5, -0.7]);
    head[5] += 0.2 * hug;
    head[3] += 0.08 * hug;
    w.lean += 0.05 * Math.sin(c * 2.6) * hug;
    w.tall += 0.018 * Math.sin(c * 5.2) * hug;
    shut = Math.max(shut, hug);
    f.mouth = Math.max(f.mouth, 0.3 * hug);
  }
  /** One blow: the wing goes back and comes round, and the beak goes with it. */
  const strike = (k: number, i: 0 | 1, hard: number, peck: number) => {
    hard *= b.reach ? 0.45 : 1 - 0.3 * clamp((b.lean ?? 0) * 2); // a long neck, or a level back, makes the most of a small turn
    const out = i ? 1 : -1;
    const back = smooth(0, 0.3, k) * (1 - smooth(0.3, 0.46, k));
    const hit = smooth(0.3, 0.46, k) * (1 - smooth(0.62, 1, k));
    set(i, back, [0.95, 0.85, -0.5, 0.1, 0.8, 0.3]);
    set(i, hit, [0.95, -0.15 - 0.4 * clamp(more.at?.[1] ?? 0, -1, 1) * -1, 1.35, 0.1, 0.7, -0.45]);
    hips[4] += out * (0.24 * back - 0.4 * hit) * hard;
    hips[3] += (0.12 * hit - 0.08 * back) * hard;
    head[3] += (0.34 * hit - 0.16 * back) * peck;
    head[2] += (0.08 * hit - 0.04 * back) * peck;
    head[4] += clamp(more.at?.[0] ?? 0, -0.6, 0.6) * 0.4 * hit;
  };
  if (play === 'swat') {
    strike(t, mine, 1, 1);
    f.mouth = Math.max(f.mouth, 0.7 * hill(t, 0.3, 0.7));
  }
  if (play === 'fury') {
    const n = 5;
    strike((t * n) % 1, (Math.floor(t * n) + mine) % 2 ? 1 : 0, 0.7, 1.2);
    f.cross = env;
    f.mouth = Math.max(f.mouth, env);
    f.smile = mix(1, -0.6, env);
    f.pupil -= 0.2 * env;
    tail[1] += 0.9 * env;
    w.tall += 0.02 * Math.sin(c * 40) * env;
  }
  if (leap) {
    f.mouth = Math.max(f.mouth, leap);
    for (const i of [0, 1] as const) flap(0.6 * leap, i);
  }
  if (play === 'wave') {
    const swing = Math.sin(t * TAU * 4);
    set(mine, env, [0.95, 0.72 + 0.34 * swing, 0.15, 0.05, 0.75, 0.35 * Math.cos(t * TAU * 4)]);
    head[5] += 0.16 * way * env;
    hips[5] += 0.06 * way * env;
    shut = Math.max(shut, 0.95 * hill(t, 0.25, 0.6));
    f.mouth = Math.max(f.mouth, env);
  }
  if (play === 'groom') {
    // it reaches round and runs its beak through the feathers
    const nib = Math.sin(t * TAU * 9);
    set(mine, env, [0.42, 0.32, 0.25, 0.1, 0.8, 0]);
    head[4] += way * (1.22 + 0.06 * nib) * env;
    head[3] += (0.42 + 0.05 * nib) * env;
    head[5] += way * 0.2 * env;
    head[0] += way * 0.1 * env;
    head[1] -= 0.05 * env;
    shut = Math.max(shut, 0.96 * env);
    jaw = 0.25 * (0.5 + 0.5 * nib) * env;
  }
  if (play === 'scratch') {
    const quick_ = Math.sin(t * TAU * 11);
    const top = reach(level(b, hips), ...b.head);
    feet[mine] = lerp(feet[mine], [way * (top[0] * way + 0.42 * b.ball[0] / 0.6 + 0.03 * quick_), Math.min(top[1] - 0.25 * (b.ball[0] / 0.6) + 0.06 * quick_, b.high + 0.5), 0.3, -0.9, 0, way * 0.3], env);
    head[5] -= way * (0.42 + 0.04 * quick_) * env;
    head[1] -= 0.08 * env;
    hips[5] -= way * 0.1 * env;
    set(mine ? 0 : 1, env, [0.6, 0.35, 0, 0, 0.6, 0]);
    shut = Math.max(shut, env);
  }
  if (play === 'yawn') {
    const k = hill(t, 0.3, 0.75);
    head[3] -= 0.34 * k;
    f.mouth = Math.max(f.mouth, 1.2 * k);
    f.arch = -1;
    shut = Math.max(shut, k);
    for (const i of [0, 1] as const) set(i, k, [0.75, 0.35, -0.1, 0.05, 0.8, 0.1]);
    w.tall += 0.03 * k;
  }
  if (play === 'stretch') {
    // one wing and the leg of the same side, as far as they go
    const k = hill(t, 0.3, 0.76);
    set(mine, k, [1, -0.32, -0.25, 0.1, 1, 0]);
    feet[mine][0] += way * 0.22 * k;
    feet[mine][2] -= 0.2 * k;
    feet[mine][3] += 0.7 * k;
    feet[mine][1] += 0.05 * k;
    hips[5] += way * 0.2 * k;
    head[5] -= way * 0.24 * k;
    tail[1] += k;
    shut = Math.max(shut, k);
    f.mouth = Math.max(f.mouth, 0.3 * k);
  }
  if (play === 'wink') {
    const k = smooth(0.16, 0.28, t) * (1 - smooth(0.76, 0.9, t));
    f.open[mine] = 1 - k;
    head[5] += way * 0.2 * k;
    f.mouth = Math.max(f.mouth, 0.5 * k);
    shut = 0;
  }
  if (play === 'surprise') {
    const jolt = hump(t / 0.3);
    w.lift += 0.28 * jolt;
    head[1] += 0.05 * env;
    f.pupil -= 0.2 * env;
    f.brow = 1.3 * env;
    f.mouth = Math.max(f.mouth, 0.9 * env);
    f.round = env;
    for (const i of [0, 1] as const) set(i, env, [0.8, 0.55 + 0.3 * jolt, 0.1, 0.05, 1, 0.2]);
    tail[1] += env;
    shut = Math.min(shut, 1 - env);
  }
  if (play === 'sad') {
    head[1] -= 0.06 * env;
    head[3] += 0.24 * env;
    head[5] += 0.05 * Math.sin(c * 1.6) * env;
    hips[1] -= 0.03 * env;
    for (const i of [0, 1] as const) set(i, env, [0.2, 0.05, 0.05, 0, 0, 0]);
    f.cross = -0.85 * env;
    f.brow = 0.5 * env;
    f.smile = mix(1, -1, env);
    f.pupil += 0.12 * env;
    f.tears = smooth(0.15, 0.4, t) * (1 - smooth(0.85, 1, t));
  }
  if (play === 'tilt') {
    const side = (smooth(0.1, 0.18, t) - 2 * smooth(0.48, 0.56, t) + smooth(0.86, 0.96, t)) * way;
    head[5] += 0.52 * side;
    head[0] -= 0.08 * side;
    f.pupil += 0.14 * env;
    f.brow += 0.7 * env;
  }
  if (play === 'dance') {
    const p = Math.sin(t * TAU * 4);
    w.turn += 0.26 * Math.sin(t * TAU * 2) * env;
    hips[5] += 0.14 * p * env;
    head[5] -= 0.2 * p * env;
    head[2] += 0.05 * Math.sin(t * TAU * 8) * env;
    w.lift += 0.08 * Math.abs(p) * env;
    for (const i of [0, 1] as const) {
      set(i, env, [0.85, 0.35 + (i ? 0.5 : -0.5) * p, 0.1, 0.05, 0.9, (i ? -0.3 : 0.3) * p]);
      feet[i][1] += Math.max(0, (i ? 1 : -1) * p) * 0.1 * env;
    }
    tail[1] += env;
    shut = Math.max(shut, 0.95 * env);
    f.mouth = Math.max(f.mouth, env);
  }
  if (play === 'kiss') {
    const [to, out] = [hill(t, 0.2, 0.42), smooth(0.4, 0.55, t) * (1 - smooth(0.85, 1, t))];
    set(mine, to, [near[0], 0.42, near[2], near[3], near[4], -0.95]);
    set(mine, out, [0.85, 0.35, 1.05, 0.05, 0.7, 0.1]);
    head[5] += way * 0.12 * out;
    head[3] -= 0.1 * out;
    f.open[mine ? 0 : 1] = 1 - out;
    shut = Math.max(shut, to);
    f.mouth = Math.max(f.mouth, 0.15 * to, 0.6 * out);
  }
  if (play === 'twirl') {
    w.turn += TAU * smooth(0.12, 0.86, t) * way;
    w.lift += 0.34 * hump((t - 0.1) / 0.75);
    for (const i of [0, 1] as const) set(i, env, [1, 0.3, 0, 0.1, 1, 0.25]);
    tail[1] += env;
    f.mouth = Math.max(f.mouth, env);
    shut = Math.max(shut, 0.9 * env);
  }
  if (over) {
    for (const i of [0, 1]) (feet[i][1] += 0.05 * Math.sin(c * 7 + i * 2.4) * over, feet[i][2] += 0.05 * Math.cos(c * 7 + i * 2.4) * over);
    for (const i of [0, 1] as const) pair[i][1] += 0.2 * Math.sin(c * 6 + i) * over;
    w.lean += 0.1 * Math.sin(c * 3.2) * over;
    shut = Math.max(shut, over);
    f.mouth = Math.max(f.mouth, over);
  }
  if (play === 'flap') {
    // on its toes, chest out, beating the air
    const k = hill(t, 0.16, 0.8);
    for (const i of [0, 1] as const) (set(i, k, [1, 0.3, 0.05, 0.2, 1, 0]), flap(0.95 * k, i));
    hips[3] -= 0.2 * k;
    head[1] += 0.04 * k;
    w.lift += 0.05 * k * Math.abs(Math.sin(beat));
    tail[1] += k;
    f.mouth = Math.max(f.mouth, 0.8 * k);
  }
  let [star, branch] = [0, 0];
  if (play === 'perch') {
    // up on a branch, a look to both sides, and down again
    const k = smooth(0.12, 0.24, t) * (1 - smooth(0.8, 0.92, t));
    branch = smooth(0, 0.12, t) * (1 - smooth(0.9, 1, t));
    w.lift += 0.2 * k + 0.16 * (hump((t - 0.1) / 0.16) + hump((t - 0.78) / 0.16));
    const out = hump((t - 0.08) / 0.2) + hump((t - 0.76) / 0.2);
    for (const i of [0, 1] as const) (set(i, out, [1, 0.5, 0, 0.2, 1, 0]), flap(out * 0.8, i));
    for (const i of [0, 1]) (feet[i][3] += 0.1 * k, feet[i][4] *= 1 - 0.7 * k);
    hips[5] += 0.05 * Math.sin(c * 2.3) * k;
    head[4] += 0.55 * Math.sin(smooth(0.25, 0.78, t) * TAU) * k;
    tail[2] += 0.1 * Math.sin(c * 5) * k;
  }
  if (play === 'star') {
    star = smooth(0.08, 0.25, t) * (1 - smooth(0.86, 0.98, t));
    const k = hill(t, 0.2, 0.84);
    set(mine, k, [0.78, 0.3 + 0.1 * Math.sin(t * TAU * 3), 0.95, 0.05, 0.4, -0.3]);
    head[4] += way * 0.32 * k;
    head[5] += way * 0.1 * k;
    f.gaze = [mix(f.gaze[0], way * 0.8, k), f.gaze[1]];
    f.mouth = Math.max(f.mouth, 0.8 * k);
    w.lift += 0.06 * Math.abs(Math.sin(t * TAU * 3)) * k;
    if (t > 0.45 && t < 0.75) shut = Math.max(shut, hill((t - 0.45) / 0.3, 0.2, 0.8));
  }
  if (more.dizzy) {
    head[5] += 0.16 * Math.sin(c * 7);
    head[4] += 0.12 * Math.cos(c * 7);
    for (const i of [0, 1] as const) set(i, 0.6, [0.6, 0.3 + 0.2 * Math.sin(c * 7 + i * 3), 0, 0.1, 0.7, 0]);
    f.mouth = Math.max(f.mouth, 0.45);
    f.smile = -0.4;
  }
  shut = clamp(Math.max(shut, more.dizzy ? 0 : more.shut));
  f.open = [f.open[0] * (1 - shut), f.open[1] * (1 - shut)];
  for (const q of pair) q[0] = clamp(q[0]);
  // feet stay on the ground, and out of it
  for (const q of feet) q[1] = Math.max(q[1], SOLE);
  jaw = Math.min(1.2, Math.max(jaw, f.mouth));

  const m0 = level(b, hips);
  const flat = turned([hips[0], hips[1], hips[2], 0, hips[4], 0]);
  const near_ = reach(m0, ...b.head);
  const far = b.reach ? reach(flat, ...b.reach) : near_;
  const at = near_.map((v, i) => mix(v, far[i], tail[3]));
  const placed: Six = [at[0] + head[0], at[1] + head[1], at[2] + head[2], head[3], head[4], head[5]];
  return {
    face: f, whole: w,
    stance: {
      hips, bend: [0, 0, 0, LONG.spine], head: placed, paws: [feet[0], feet[1], feet[0], feet[1]], knee: [0, 0], tail: [0, 0, 0, 0], ears: [[0, 0], [0, 0]],
      bird: { wings: [L, R], tail: [tail[0], tail[1], tail[2]], jaw, reach: tail[3], star: star * way, branch },
    },
  };
}

/* ── From a stance to bones ── */

const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const swing = (a: V3, b: V3, angle: number): [V3, V3] => { const [c, s] = [Math.cos(angle), Math.sin(angle)]; return [[0, 1, 2].map((i) => a[i] * c + b[i] * s) as unknown as V3, [0, 1, 2].map((i) => b[i] * c - a[i] * s) as unknown as V3]; };
const about = (axis: V3, v: V3, angle: number): V3 => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [n, k] = [cross(axis, v), (axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2]) * (1 - c)];
  return [0, 1, 2].map((i) => v[i] * c + n[i] * s + axis[i] * k) as unknown as V3;
};
/** A bone from `at` along `way`, modelled downwards, with its back to `back`. */
const lay = (way: V3, back: V3, at: V3): Frame => { const y: V3 = [-way[0], -way[1], -way[2]]; return frame(cross(y, back), y, back, at); };

/** The right wing: three bones of the arm, and all its feathers. Angles in the wing count from its length towards its trailing edge. */
function wingOf(b: Bird, [open, up, fore, flat, fan, bend]: Wing, chest: Frame, body: Frame): Frame[] {
  const { wing: { size, at, off = 0 } } = b;
  const root = reach(chest, ...at);
  const turn = (m: Frame, v: V3): V3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
  // folded it lies along the body, and swings out from it a little when it is raised
  const shut = clamp(up) * 0.5 + off;
  const [u0, d0] = [turn(chest, unit([Math.sin(shut) + 0.03, -Math.cos(shut), 0.02])), turn(chest, unit([Math.cos(shut), Math.sin(shut), 0.12]))];
  const lean = (v: V3) => about([0, 0, 1], about([0, 1, 0], v, -fore), up);
  const [u1, d1] = [turn(body, lean([1, 0, 0])), turn(body, lean([0, Math.sin(flat), -Math.cos(flat)]))];
  const k = smooth(0, 1, open);
  let u = unit(lerp([...u0], [...u1], k) as unknown as V3);
  let d = lerp([...d0], [...d1], k) as unknown as V3;
  const on = u[0] * d[0] + u[1] * d[1] + u[2] * d[2];
  d = unit(plus(d, u, -on));
  const v = cross(d, u);
  const go = (angle: number, a = u): V3 => { const [c, s] = [Math.cos(angle), Math.sin(angle)]; return [a[0] * c + v[0] * s, a[1] * c + v[1] * s, a[2] * c + v[2] * s]; };

  const out: Frame[] = [];
  const arm = go(mix(0.95, -0.42, k));
  const elbow = plus(root, arm, ARM[0] * size * mix(0.8, 1, k));
  out[0] = lay(arm, d, root);
  [u, d] = swing(u, d, bend * 0.35);
  const fold = go(mix(-2.75, 0.08, k));
  const wrist = plus(elbow, fold, ARM[1] * size);
  const back = d;
  out[1] = lay(fold, d, elbow);
  const inner = u;
  [u, d] = swing(u, d, bend * 0.75);
  const palm = go(mix(0.3, 0.12, k));
  out[2] = lay(palm, d, wrist);
  /** One feather. Each lies a little over the next, like tiles. */
  const put = (n: number, a: V3, angle: number, axis: V3, face: V3, high: number, flex = 0) => {
    let way = go(angle, axis);
    let normal = face;
    if (flex) [way, normal] = swing(way, normal, flex);
    const m = lay(way, about(way, normal, mix(0.06, -0.2, k)), plus(a, face, high));
    // folded, they lie broad over one another
    const broad = mix(1.45, 1, k);
    for (let e = 0; e < 3; e++) m[e] *= broad;
    out[3 + n] = m;
  };
  const spread = mix(0.72, 1.12, fan);
  // on a level body they point along it, not up over its back
  const tuck = 1 - 0.5 * clamp((b.lean ?? 0) / 1.1);
  for (let i = 0; i < PRIMARIES; i++) {
    const s = i / (PRIMARIES - 1);
    const wide = 1.32 - mix(0.12, 1.2, s) * spread;
    put(i, plus(wrist, palm, ARM[2] * size * rootOf(i, PRIMARIES)), mix((0.5 - 0.42 * s) * tuck, wide, k), u, d, mix(-0.012 - 0.004 * i, -0.004 - 0.003 * i, k), bend * 0.35 * s);
  }
  for (let i = 0; i < SECONDARIES; i++) {
    const s = i / (SECONDARIES - 1);
    put(PRIMARIES + i, plus(elbow, fold, ARM[1] * size * rootOf(i, SECONDARIES)), mix((1.0 - 0.62 * s) * tuck, 1.72 - 0.4 * s, k), inner, back, mix(0.034 - 0.006 * i, 0.004 - 0.002 * i, k), 0);
  }
  for (let i = 0; i < COVERTS; i++) {
    const hand = i >= 5;
    const s = hand ? (i - 5) / 2 : i / 4;
    const a = hand ? plus(wrist, palm, ARM[2] * size * (0.1 + 0.8 * s)) : plus(elbow, fold, ARM[1] * size * (0.02 + 0.95 * s));
    put(PRIMARIES + SECONDARIES + i, a, hand ? mix(0.42 - 0.34 * s, 1.2 - 0.85 * s * spread, k) : mix((1.05 - 0.6 * s) * tuck, 1.68 - 0.36 * s, k), hand ? u : inner, hand ? d : back, mix(0.058 - 0.004 * i, 0.012, k), hand ? bend * 0.2 * s : 0);
  }
  const cover = lay(go(0.42 * tuck), d, plus(plus(root, d, 0.03 + 0.012 * size), u, -0.05 * size));
  const whole = 1 - smooth(0.05, 0.45, open);
  out[3 + QUILLS - 1] = whole > 0.01 ? (cover.map((v, i) => (i < 9 ? v * whole : v)) as Frame) : NONE;
  return out;
}

/** Every bone of a bird, in the body. */
export function feathered(s: Stance, kind: Kind): Frame[] {
  const b = kind.bird!;
  const p = s.bird!;
  const out: Frame[] = Array.from({ length: MOST }, () => NONE);
  const hips = turned(s.hips);
  const chest = times(hips, turned([0, s.bend[3], 0, s.bend[0], s.bend[1], s.bend[2]]));
  const head = turned(s.head);
  [out[BONE.hips], out[BONE.chest], out[BONE.head]] = [hips, chest, head];
  out[PLUME.jaw] = times(head, turned([...b.beak.hinge, p.jaw * b.beak.gape, 0, 0]));
  out[PLUME.crest] = times(head, turned([...(b.crestAt ?? [0, 0.4, 0]), -0.12 * p.jaw, 0, 0]));

  // open wings lie on the air, whichever way the body leans
  const body = turned([0, 0, 0, 0, s.hips[4], s.hips[5]]);
  for (const i of [0, 1]) {
    const w = i ? wingOf(b, p.wings[1], chest, body) : wingOf(b, p.wings[0], flipped(chest), flipped(body)).map(flipped);
    for (let n = 0; n < 3; n++) out[(i ? BONE.armR : BONE.armL) + n] = w[n];
    for (let n = 0; n < QUILLS; n++) out[PLUME.quill + i * QUILLS + n] = w[3 + n];
  }

  // the tail opens like a hand of cards
  const { tail } = b;
  const from = reach(hips, ...tail.at);
  const col = (m: Frame, i: number): V3 => [m[i * 3], m[i * 3 + 1], m[i * 3 + 2]];
  const [hx, hy, hz] = [0, 1, 2].map((i) => col(hips, i));
  const x = about(hy, hx, p.tail[2]);
  const half = mix(tail.fan[0], tail.fan[1], clamp(p.tail[1]));
  tail.feathers.forEach((f, i) => {
    const up = mix(tail.lift[0], tail.lift[1], p.tail[0]) + (f.up ?? 0);
    const mid = plus([-hy[0] * Math.cos(up), -hy[1] * Math.cos(up), -hy[2] * Math.cos(up)], hz, -Math.sin(up));
    const deep = unit(plus(mid, x, -(mid[0] * x[0] + mid[1] * x[1] + mid[2] * x[2])));
    const normal = cross(x, deep);
    const way = swing(deep, x, f.side * half)[0];
    out[PLUME.tail + i] = lay(way, about(way, normal, 0.12 * f.side), plus(from, normal, 0.03 * (0.5 - Math.abs(f.side)) + 0.004 * (i % 2)));
  });

  // legs: what looks like a knee is a heel, and bends backwards
  const m = level(b, s.hips);
  for (const i of [0, 1]) {
    const side = i ? 1 : -1;
    const foot = turned(s.paws[2 + i]);
    const hip = reach(m, b.hip[0] * side, b.hip[1], b.hip[2]);
    // short legs only stretch so far
    const [dx, dy, dz] = [foot[9] - hip[0], foot[10] - hip[1], foot[11] - hip[2]];
    const pull = Math.min(1, ((b.leg[0] + b.leg[1]) * 1.9) / (Math.hypot(dx, dy, dz) || 1));
    const at: V3 = [hip[0] + dx * pull, hip[1] + dy * pull, hip[2] + dz * pull];
    foot.set(at, 9);
    const bent = knee(hip, at, b.leg[0], b.leg[1], [side * 0.1, 0, -1]);
    const ahead: V3 = [0, 0.2, 1];
    const thigh = i ? BONE.thighR : BONE.thighL;
    out[thigh] = along(hip, bent, ahead, b.leg[0]);
    out[thigh + 1] = along(bent, at, ahead, b.leg[1]);
    out[thigh + 2] = foot;
  }

  // the neck: one curve from the shoulders to the back of the head
  if (b.neck && kind.tail) {
    const [a, go, into, back] = b.neck;
    const p0 = reach(chest, ...a);
    const p3 = reach(head, ...into);
    const slack = 1 - 0.55 * p.reach;
    const p1 = reach(chest, a[0] + go[0] * slack, a[1] + go[1] * slack, a[2] + go[2] * slack);
    const p2 = reach(head, into[0] + back[0] * slack, into[1] + back[1] * slack, into[2] + back[2] * slack);
    const spot = (k: number): V3 => [0, 1, 2].map((e) => (1 - k) ** 3 * p0[e] + 3 * k * (1 - k) ** 2 * p1[e] + 3 * k * k * (1 - k) * p2[e] + k ** 3 * p3[e]) as unknown as V3;
    let last = col(chest, 0);
    for (let i = 0; i < TAIL; i++) {
      const [c, d] = [spot(i / TAIL), spot((i + 1) / TAIL)];
      const way = plus(d, c, -1);
      const y = unit(way);
      const z = unit(cross(last, y));
      last = cross(y, z);
      const long = Math.hypot(...way) / kind.tail.long;
      out[BONE.tail + i] = frame(last, [y[0] * long, y[1] * long, y[2] * long], z, c);
    }
  }
  if (p.star) {
    const side = Math.sign(p.star);
    const hand = out[side > 0 ? PLUME.quill + QUILLS + 3 : PLUME.quill + 3];
    const tip = reach(hand, 0, -0.3 * b.wing.size, 0);
    const k = Math.abs(p.star);
    out[PLUME.star] = turned([tip[0], tip[1] + 0.2, tip[2] + 0.12, 0, 0, -0.15 * side]).map((v, i) => (i < 9 ? v * k : v)) as Frame;
  }
  if (p.branch) out[PLUME.branch] = Float32Array.of(p.branch, 0, 0, 0, p.branch, 0, 0, 0, p.branch, 0, SOLE - 0.1, b.hip[2] + 0.06);
  return out;
}
