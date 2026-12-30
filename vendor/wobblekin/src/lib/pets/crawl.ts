import type { Mood } from '../solid/acts.ts';
import { BONE, LONG, MOST } from './body.ts';
import type { Kind } from './body.ts';
import { clamp, mix, smooth, span } from './clay.ts';
import type { V3 } from './clay.ts';
import { FLOWER, layout } from './critter.ts';
import type { Limb } from './critter.ts';
import { NONE, along, cross, flipped, frame, knee, reach, times, turned } from './frames.ts';
import type { Frame } from './frames.ts';
import type { Extra, Face, Stance, Whole } from './pose.ts';

// How a small creature with any number of limbs holds itself. Legs reach for the ground, all other limbs are bent joint
// by joint, and what they do comes from their role. Units and angles are those of pose.ts.

/** How one limb is held: out, to the front, round itself, how that changes at each joint, its size, a wave that runs along it, and 1 for a leg that leaves the ground. */
interface Hold { out: number; fore: number; round: number; curl: number; sweep: number; size: number; wave: number; phase: number; free: number }
export interface Crawl { limbs: [Hold, Hold][]; /** Where legs stand, for the two sides. */ feet: ([V3, V3] | null)[]; aloft: number; /** How far it has blown itself up. */ puff: number; flower: number; mine: 0 | 1; hand: number }

const TAU = Math.PI * 2;
const SOLE = 0.045;
const hill = (t: number, a: number, b: number) => smooth(0, a, t) * (1 - smooth(b, 1, t));
const hump = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI));

/** From a mood to a stance and a face. */
export function crawl(m: Mood, more: Extra, kind: Kind): { stance: Stance; face: Face; whole: Whole } {
  const b = kind.critter!;
  const { clock: c, cuddle, hug, t, play, sleep, look, run, air } = m;
  const w: Whole = { turn: 0, dip: 0, lean: 0, lift: 0, tall: 0 };
  const env = play ? hill(t, 0.14, 0.82) : 0;
  const [mine, way] = [m.hand > 0 ? 1 : 0, m.hand];
  const go = clamp(m.stride) * (1 - air);
  const fast = clamp(m.stride) * air;
  const f: Face = { open: [1, 1], arch: 1, gaze: [clamp(look[0] * 1.9, -1, 1), clamp(look[1] * 2.4, -1, 1)], pupil: 1, mouth: 0, round: 0, smile: 1, cross: 0, brow: 0, dizzy: Number(more.dizzy), tears: 0 };
  let shut = 0;
  const aloft = smooth(0, 1, air);
  const gliding = play === 'glide' ? hill(clamp((t - 0.2) / 0.62), 0.16, 0.86) : 0;
  const swims = b.gait === 'swim';
  const flying = play === 'fly' || play === 'swim' ? hill(clamp((t - 0.14) / 0.6), 0.2, 0.8) : 0;
  const leap = play === 'pounce' ? smooth(0.34, 0.52, t) * (1 - smooth(0.74, 0.94, t)) : 0;
  const over = play === 'belly' ? hill(t, 0.2, 0.82) * (b.rooted ? 0.28 : 1) : 0;
  const dash = Math.max(fast, flying, gliding);
  const down = sleep * (1 - go) * (1 - aloft);
  /** Whoever swims floats, until it lies down on the sand. */
  const float = swims ? 1 - down : 0;
  const puff = b.puff ? b.puff * Math.max(play === 'puff' ? smooth(0.08, 0.2, t) * (1 - smooth(0.8, 0.96, t)) * (1 + 0.05 * Math.sin(c * 9)) : 0, play === 'surprise' ? 0.8 * env : play === 'fury' ? 0.35 * env : 0) : 0;
  /** Something rising and falling in the middle of an act. */
  const jet = play === 'spout' ? smooth(0.26, 0.36, t) * (1 - smooth(0.78, 0.94, t)) : 0;

  // the body
  const lean = b.lean ?? [0, 0, 0];
  const squat = Math.max(m.crouch * (1 - go * 0.5), air < 0.5 && ['fly', 'glide', 'hover'].includes(play) ? smooth(0, 0.06, t) * (1 - smooth(0.12, 0.26, t)) * (1 - air * 2) : 0);
  const low = b.low ?? b.high * 0.82;
  const hips: Stance['hips'] = [0, mix(mix(b.high, low, Math.max(down, squat * 0.7)), b.high + 0.06, aloft), 0, mix(lean[0], mix(lean[1], lean[2], dash), aloft) + 0.12 * squat, 0, 0];
  const head: Stance['head'] = [0, 0, 0, 0.16 * down - 0.1 * squat, 0, 0];

  // the limbs, as they are when nothing happens
  const hand = b.limbs.findIndex((l) => l.hand);
  const beat = m.flap * (b.beat ?? 6) * TAU;
  const effort = (1 - 0.94 * gliding) * (1 + 0.25 * clamp(m.climb, 0, 1));
  /** How open its shell is. */
  const open = Math.max(aloft, play === 'flap' || play === 'surprise' ? env : 0, leap);
  const limbs = b.limbs.map((l, n): [Hold, Hold] => [0, 1].map((side): Hold => {
    const s = side ? 1 : -1;
    const [k, to] = [l.role === 'wing' || l.role === 'shell' ? open : aloft, l.air ?? l.way];
    const h: Hold = { out: mix(l.way[0], to[0], k), fore: mix(l.way[1], to[1], k), round: mix(l.way[2], to[2], k), curl: l.curl?.[0] ?? 0, sweep: l.curl?.[1] ?? 0, size: 1, wave: 0, phase: 0, free: 0 };
    const late = l.late ?? 0;
    if (l.role === 'wing') {
      const much = (l.swing ?? 0.5) * effort * Math.max(aloft, leap);
      h.out += much * Math.cos(beat - late);
      h.round += 0.5 * much * Math.sin(beat - late);
      h.sweep += 0.3 * much * Math.sin(beat - late);
      // at rest they open and close, slowly
      const slow = l.hidden ? 0 : (l.swing ?? 0.5) * 0.3 * (1 - open) * (1 - down);
      h.out += slow * 0.5 * Math.sin(c * 1.7 - late);
      h.fore -= slow * (0.7 + Math.sin(c * 1.7 - late));
      h.out -= 0.45 * down;
      h.fore -= 0.35 * down;
      if (l.hidden) h.size = smooth(0.05, 0.6, open);
    } else if (l.role === 'shell') h.out += 0.07 * Math.sin(beat) * open;
    else if (l.role === 'feeler') {
      h.wave = 0.07 * (1 - down);
      h.phase = c * 2.1 + s * 0.6 + n;
      if (l.one) (h.out += 0.06 * Math.sin(c * 1.3) + 0.3 * dash, h.wave = 0.05);
      else h.fore += 0.12 * Math.sin(c * 1.3 + s) - 0.55 * dash - 0.4 * run * go;
      h.curl += -0.12 * down * Math.sign(l.way[0] - 1.5);
      h.sweep += 0.3 * down;
    } else if (l.role === 'tail' && swims) {
      // it is what drives a swimmer
      h.wave = (0.09 + 0.17 * Math.max(aloft, dash)) * (l.swing ?? 1) * (1 - 0.85 * down);
      h.phase = beat;
    } else if (l.role === 'tail') {
      h.fore += 0.12 * Math.sin(c * 1.6) * (1 - down);
      h.wave = 0.05 + 0.09 * aloft;
      h.phase = c * 2.2;
    } else if (l.role === 'tentacle') {
      h.wave = (0.1 + 0.1 * aloft) * (1 - 0.6 * down);
      h.phase = c * 2 + n * 1.9 + side * 0.8;
      // arms close behind it with each push
      const push = Math.sin(beat) * (l.swing ?? 0) * (0.35 + 0.65 * aloft) * (1 - down);
      h.out += push * Math.sign(1.6 - h.out);
      h.curl -= 0.35 * push;
    } else if (l.role === 'fin') {
      const much = (l.swing ?? 1) * (1 - down);
      h.out += 0.16 * Math.sin(c * 2.4 + n) * much;
      h.fore += 0.12 * Math.cos(c * 2.4 + n) * much;
      if (l.hand) (h.fore -= 0.75 * dash, h.out -= 0.2 * dash);
    } else if (l.role === 'claw') {
      // now and then it snaps, and much more when it is excited
      const eager = Math.max(play === 'snap' || play === 'fury' || play === 'dance' ? env : 0, play === 'swat' && side === mine ? 1 - smooth(0.4, 0.5, t) : 0, play === 'wave' && side === mine ? env : 0);
      h.out += 0.1 + 0.55 * Math.max(eager * Math.abs(Math.sin(play === 'swat' ? 1.5 : t * TAU * 5 + side)), 0.7 * hump(((c + side * 1.7 + 0.6) % 3.7) / 0.35) * (1 - down));
    } else if (l.role === 'spout') {
      h.size = (1 - down) * (play === 'spout' ? mix(1, 0.12, smooth(0.04, 0.2, t) * (1 - smooth(0.26, 0.34, t))) + 0.75 * jet : 1) * (0.94 + 0.06 * Math.sin(c * 5.3));
      h.round = 0.12 * Math.sin(c * 2.3);
    } else if (l.role === 'arm') {
      h.out += 0.05 * Math.sin(c * 2.2 + side + n) + 0.12 * aloft;
      h.fore += (0.35 * Math.sin(m.phase + side * Math.PI + n * 1.7) - 0.2 * run) * go;
    }
    return h;
  }) as [Hold, Hold]);
  const roles = (role: Limb['role'], tell: (h: Hold, side: 0 | 1, l: Limb) => void) => b.limbs.forEach((l, n) => { if (l.role === role) for (const i of [0, 1] as const) tell(limbs[n][i], i, l); });

  // it breathes, and looks about
  const breath = Math.sin(c * (sleep > 0.5 ? 1.7 : 2.6));
  const calm = (1 - sleep) * (1 - Math.max(cuddle, hug, env));
  head[1] += 0.008 * breath;
  head[5] += 0.05 * Math.sin(c * 0.83) * calm;
  head[4] += look[0] * 1.1 + 0.07 * Math.sin(c * 0.61) * calm;
  head[3] += look[1] * 0.9;
  hips[4] += look[0] * 0.25 * (1 - go);
  if (swims) {
    // up and down with the water, and the body answers its tail
    w.lift += float * (0.1 + 0.035 * Math.sin(c * 1.5)) + 0.16 * aloft + 0.1 * puff;
    hips[5] += 0.035 * Math.sin(c * 1.1 + 0.8) * float;
    const { sway = [0, 1] } = b.limbs.find((l) => l.role === 'tail') ?? { sway: [0, 0] as const };
    const push = Math.sin(beat + 2.4) * (0.35 + 0.65 * Math.max(aloft, dash)) * float;
    hips[3] += 0.09 * sway[0] * push + 0.03 * Math.sin(c * 1.5 + 1.4) * float;
    hips[4] += 0.09 * sway[1] * push;
    f.mouth = Math.max(f.mouth, 0.45 * dash);
  } else if (aloft) {
    w.lift += aloft * (0.36 + 0.035 * Math.sin(c * 2.1)) + 0.02 * Math.sin(beat) * aloft * Math.min(1, 4 / (b.beat ?? 6));
    hips[0] += 0.05 * Math.sin(c * 1.3) * aloft;
    hips[5] += 0.06 * Math.sin(c * 1.3 + 0.8) * aloft;
    f.mouth = Math.max(f.mouth, 0.5 * dash);
  }
  if (play === 'fly' || play === 'glide' || play === 'swim') {
    // round in a small circle, leaning into it
    const a = smooth(0.16, 0.84, t) * TAU * way;
    const k = hill(clamp((t - 0.12) / 0.76), 0.2, 0.8);
    w.turn += 0.75 * Math.sin(a) * k;
    w.lean -= 0.24 * Math.cos(a) * way * k;
    w.lift += (play === 'glide' ? 0.2 * Math.sin(t * Math.PI) : 0.12 * Math.sin(a * 2)) * k;
    // over the waves: nose up, nose down
    if (swims) hips[3] -= 0.26 * Math.cos(a * 2) * k;
    head[4] -= 0.4 * Math.sin(a) * k;
  }

  // steps: every other leg, on both sides, while the rest stand
  let nth = 0;
  const feet = b.limbs.map((l): [V3, V3] | null => {
    if (l.role !== 'leg') return null;
    const [x, z] = l.foot ?? [l.at[0], l.at[2]];
    const step = nth++;
    return [0, 1].map((side): V3 => {
      const p = m.phase + (step + side) * Math.PI;
      const lift = Math.max(0, Math.cos(p));
      const far = Math.min(0.26, 0.08 + l.long * 0.28) * (0.8 + 0.4 * run) * go;
      return [(side ? 1 : -1) * x, SOLE + lift * (0.06 + l.long * 0.12) * go, z + Math.sin(p) * far];
    }) as [V3, V3];
  });
  if (go > 0.001) {
    const roll = (b.waddle ?? 0.06) * go;
    hips[5] += Math.sin(m.phase + 0.5) * roll;
    hips[1] += 0.03 * Math.abs(Math.cos(m.phase)) * go;
    hips[3] += (0.04 + 0.16 * run) * go;
    head[5] -= Math.sin(m.phase + 0.5) * roll * 0.5;
    roles('tail', (h) => { h.wave = Math.max(h.wave, 0.2 * go); h.phase = m.phase; });
    f.mouth = Math.max(f.mouth, 0.6 * smooth(0.4, 0.9, go * (0.4 + run)));
  }
  // and it blinks
  const blink = hump(((c + 1.3) % 4.1) / 0.17) + hump((((c + 1.3) % 12.3) - 0.24) / 0.17);
  shut = Math.min(1, blink) * (1 - sleep);
  if (sleep > 0.001) {
    f.arch = mix(1, -1, smooth(0.2, 0.6, sleep));
    shut = Math.max(shut, smooth(0.1, 0.7, sleep));
    hips[1] += 0.01 * breath * sleep;
    f.gaze = [0, 0];
  }
  if (m.crouch > 0.001) {
    hips[5] += Math.sin(c * 21) * 0.07 * m.crouch;
    f.pupil += 0.2 * m.crouch;
  }

  /** Bring one of its hands somewhere: out, to the front, and how much more of both at each joint. */
  const reachOut = (i: 0 | 1, k: number, out: number, fore: number, curl = 0, sweep = 0) => {
    if (hand < 0 || k < 0.001) return;
    const h = limbs[hand][i];
    [h.out, h.fore, h.curl, h.sweep, h.free] = [mix(h.out, out, k), mix(h.fore, fore, k), mix(h.curl, curl, k), mix(h.sweep, sweep, k), Math.max(h.free, k)];
    h.wave *= 1 - k;
  };
  const both = (k: number, out: number, fore: number, curl = 0, sweep = 0) => { for (const i of [0, 1] as const) reachOut(i, k, out, fore, curl, sweep); };
  /** Feelers up when it is keen, down when it is sad. */
  const perk = (k: number) => roles('feeler', (h) => { h.curl *= 1 - clamp(k); h.sweep = h.sweep * (1 - clamp(k)) + 0.25 * Math.max(0, -k); h.out -= 0.4 * Math.max(0, -k) * Math.sign(h.out - 1.5); });
  if (cuddle > 0.001) {
    const rub = Math.sin(c * 3.4);
    head[5] += (0.2 * rub + 0.06) * cuddle;
    head[3] -= 0.08 * cuddle;
    both(cuddle, 0.9 + 0.1 * rub, 1.1, 0.2, 0.3);
    roles('wing', (h) => { h.out += 0.16 * Math.sin(c * 13) * cuddle * (1 - aloft); });
    w.tall += Math.sin(c * 24) * 0.004 * cuddle;
    shut = Math.max(shut, cuddle);
    f.mouth = Math.max(f.mouth, 0.3 * cuddle);
  }
  if (hug > 0.001) {
    both(hug, 1.25 + 0.06 * Math.sin(c * 5.2), 0.95, 0, 0.7);
    head[5] += 0.18 * hug;
    head[3] += 0.06 * hug;
    w.lean += 0.05 * Math.sin(c * 2.6) * hug;
    w.tall += 0.018 * Math.sin(c * 5.2) * hug;
    shut = Math.max(shut, hug);
    f.mouth = Math.max(f.mouth, 0.3 * hug);
  }
  /** One blow with a hand, and the whole body goes with it. */
  const strike = (k: number, i: 0 | 1, hard: number) => {
    const s = i ? 1 : -1;
    const back = smooth(0, 0.3, k) * (1 - smooth(0.3, 0.46, k));
    const hit = smooth(0.3, 0.46, k) * (1 - smooth(0.62, 1, k));
    const heavy = b.limbs[hand]?.role === 'arm' && b.limbs[hand].long > 0.45;
    const swing = heavy && hard < 1 ? 0.52 : 1;
    // a long soft arm has further to go for the same blow, so it swings back less
    if (b.limbs[hand]?.role === 'tentacle') reachOut(i, back, 1.2, 0.85, 0.15);
    else if (heavy) reachOut(i, back * swing, 1.95, 0.3, 0.3);
    else reachOut(i, back, 2.1, -0.2, 0.2);
    reachOut(i, hit * swing, 1.55 + 0.4 * clamp(more.at?.[1] ?? 0, -1, 1), 1.35, 0, 0.2);
    hips[4] += s * (0.22 * back - 0.36 * hit) * hard;
    hips[3] += (0.14 * hit - 0.1 * back) * hard;
    head[3] += (0.14 * hit - 0.1 * back) * hard;
    if (hand < 0) w.dip += (0.3 * hit - 0.16 * back) * hard;
  };
  if (play === 'swat') {
    strike(t, mine as 0 | 1, 1);
    f.mouth = Math.max(f.mouth, 0.7 * hill(t, 0.3, 0.7));
  }
  if (play === 'fury') {
    strike((t * 5) % 1, (Math.floor(t * 5) + mine) % 2 ? 1 : 0, 0.7);
    f.cross = env;
    f.mouth = Math.max(f.mouth, 0.9 * env);
    f.smile = mix(1, -0.6, env);
    f.pupil -= 0.15 * env;
    roles('wing', (h) => { h.out += 0.12 * Math.sin(c * 40) * env; });
    w.tall += 0.02 * Math.sin(c * 40) * env;
  }
  if (leap) {
    both(leap, 1.8, 1.0);
    f.mouth = Math.max(f.mouth, leap);
  }
  if (play === 'wave') {
    reachOut(mine as 0 | 1, env, 2.35 + 0.4 * Math.sin(t * TAU * 4), 0.35, 0.15);
    head[5] += 0.14 * way * env;
    hips[5] += 0.05 * way * env;
    shut = Math.max(shut, 0.95 * hill(t, 0.25, 0.6));
    f.mouth = Math.max(f.mouth, env);
  }
  if (play === 'groom') {
    // it draws its feelers through its hands
    const rub = Math.sin(t * TAU * 6);
    both(env, 2.05 + 0.3 * rub, 0.95, 0.2, 0.25);
    head[3] += (0.18 + 0.06 * rub) * env;
    roles('feeler', (h) => { h.fore += (0.5 + 0.25 * rub) * env; });
    shut = Math.max(shut, 0.96 * env);
  }
  if (play === 'scratch') {
    reachOut(mine as 0 | 1, env, 2.5 + 0.18 * Math.sin(t * TAU * 10), 0.1, 0.5);
    head[5] += way * (0.3 + 0.05 * Math.sin(t * TAU * 10)) * env;
    shut = Math.max(shut, env);
  }
  if (play === 'yawn' || play === 'stretch') {
    const k = hill(t, 0.3, 0.75);
    both(k, 2.5, 0.1, 0.1);
    perk(k * 0.8);
    w.tall += 0.05 * k;
    head[3] -= 0.22 * k;
    shut = Math.max(shut, k);
    if (play === 'yawn') (f.mouth = Math.max(f.mouth, 1.1 * k), f.round = k, f.arch = -1);
    else (f.mouth = Math.max(f.mouth, 0.3 * k), hips[5] += way * 0.14 * k);
  }
  if (play === 'surprise') {
    const jolt = hump(t / 0.3);
    w.lift += 0.24 * jolt;
    f.pupil -= 0.2 * env;
    f.brow = 1.3 * env;
    f.mouth = Math.max(f.mouth, 0.9 * env);
    f.round = env;
    both(env, 1.9 + 0.3 * jolt, 0.4);
    perk(env);
    shut = Math.min(shut, 1 - env);
  }
  if (play === 'sad') {
    head[1] -= 0.04 * env;
    head[3] += 0.2 * env;
    head[5] += 0.05 * Math.sin(c * 1.6) * env;
    perk(-env);
    roles('wing', (h) => { h.out -= 0.5 * env; });
    // long arms lie on the ground, short ones hang
    if (b.limbs[hand]?.role === 'tentacle') both(env, 1.15, 0.95, 0.1);
    else both(env, 0.25, 0.3);
    f.cross = -0.85 * env;
    f.brow = 0.5 * env;
    f.smile = mix(1, -1, env);
    f.pupil += 0.12 * env;
    f.tears = smooth(0.15, 0.4, t) * (1 - smooth(0.85, 1, t));
  }
  if (play === 'tilt') {
    const side = (smooth(0.1, 0.2, t) - 2 * smooth(0.46, 0.58, t) + smooth(0.84, 0.96, t)) * way;
    head[5] += 0.4 * side;
    f.pupil += 0.14 * env;
    f.brow += 0.7 * env;
    roles('feeler', (h, i) => { h.fore += (i ? 0.5 : -0.5) * side; });
  }
  if (play === 'dance') {
    const p = Math.sin(t * TAU * 4);
    w.turn += 0.26 * Math.sin(t * TAU * 2) * env;
    hips[5] += 0.14 * p * env;
    head[5] -= 0.2 * p * env;
    w.lift += 0.08 * Math.abs(p) * env;
    for (const i of [0, 1] as const) reachOut(i, env, 1.8 + (i ? 0.5 : -0.5) * p, 0.4, 0.1);
    feet.forEach((pair, n) => pair?.forEach((at, i) => { pair[i] = [at[0], at[1] + Math.max(0, ((i + n) % 2 ? 1 : -1) * p) * 0.1 * env, at[2]]; }));
    shut = Math.max(shut, 0.95 * env);
    f.mouth = Math.max(f.mouth, env);
  }
  if (play === 'kiss') {
    const [to, out] = [smooth(0, 0.2, t) * (1 - smooth(0.46, 0.58, t)), smooth(0.4, 0.55, t) * (1 - smooth(0.85, 1, t))];
    reachOut(mine as 0 | 1, to, 2.0, 1.05, 0.1, 0.5);
    reachOut(mine as 0 | 1, out, 1.7, 1.0, 0.1);
    head[5] += way * 0.12 * out;
    f.open[mine ? 0 : 1] = 1 - out;
    shut = Math.max(shut, to);
    f.round = 0.8 * Math.max(to, out);
    f.mouth = Math.max(f.mouth, 0.3 * Math.max(to, out));
  }
  if (play === 'wink') {
    const k = smooth(0.16, 0.28, t) * (1 - smooth(0.76, 0.9, t));
    f.open[mine] = 1 - k;
    head[5] += way * 0.2 * k;
    head[3] -= 0.06 * k;
    w.lift += 0.08 * hump((t - 0.14) / 0.24);
    reachOut(mine as 0 | 1, 0.8 * k, 1.9, 0.8, 0.1, 0.3);
    f.mouth = Math.max(f.mouth, 0.55 * k);
    shut = 0;
  }
  if (play === 'twirl') {
    w.turn += TAU * smooth(0.12, 0.86, t) * way;
    w.lift += 0.34 * hump((t - 0.1) / 0.75);
    both(env, 1.75, 0.1);
    f.mouth = Math.max(f.mouth, env);
    shut = Math.max(shut, 0.9 * env);
  }
  if (over) {
    // on its back, all legs in the air
    w.dip -= 1.05 * over;
    w.lift += 0.1 * over;
    head[3] += 0.55 * over;
    for (const pair of limbs) for (const [i, h] of pair.entries()) if (feet[limbs.indexOf(pair)]) (h.free = Math.max(h.free, over), h.fore += 0.4 * over, h.out += (0.3 + 0.3 * Math.sin(c * 7 + i * 2.4)) * over);
    both(over, 1.3 + 0.25 * Math.sin(c * 6), 0.9);
    w.lean += 0.1 * Math.sin(c * 3.2) * over;
    shut = Math.max(shut, over);
    f.mouth = Math.max(f.mouth, over);
  }
  if (play === 'bubbles') {
    // a deep breath, and then one after another
    const breathe = hump(t / 0.24);
    const blow = smooth(0.2, 0.3, t) * (1 - smooth(0.78, 0.9, t));
    const puffs = 0.5 + 0.5 * Math.sin(t * TAU * 7);
    w.tall += 0.05 * breathe - 0.02 * puffs * blow;
    head[3] -= 0.16 * env;
    f.round = env;
    f.mouth = Math.max(f.mouth, 0.5 * breathe, (0.22 + 0.2 * puffs) * blow);
    f.brow = 0.5 * env;
    both(env, 1.2 + 0.2 * puffs * blow, 0.8, 0.1, 0.2);
  }
  if (play === 'spout') {
    // it holds its breath, and out it comes
    const hold_ = smooth(0.02, 0.2, t) * (1 - smooth(0.26, 0.32, t));
    w.tall += 0.05 * jet + 0.008 * Math.sin(c * 40) * jet - 0.09 * hold_;
    head[3] += 0.12 * hold_ - 0.1 * jet;
    both(env, 1.5 + 0.35 * Math.sin(c * 9) * jet, 0.3);
    shut = Math.max(shut, hold_, 0.9 * jet);
    f.mouth = Math.max(f.mouth, 0.8 * jet);
  }
  if (play === 'puff') {
    const k = clamp(puff / (b.puff ?? 1));
    both(k, 1.6 + 0.3 * Math.sin(c * 16), 0.1);
    f.round = k;
    f.mouth = Math.max(f.mouth, 0.3 * k);
    f.pupil -= 0.12 * k;
    f.brow = 0.8 * k;
    w.lean += 0.05 * Math.sin(c * 4) * k;
  }
  if (play === 'snap') {
    const p = Math.sin(t * TAU * 5);
    for (const i of [0, 1] as const) reachOut(i, env, 2.3 + (i ? 0.16 : -0.16) * p, 0.35, 0.2);
    hips[5] += 0.08 * p * env;
    w.lift += 0.03 * Math.abs(p) * env;
    f.mouth = Math.max(f.mouth, 0.8 * env);
  }
  const flower = play === 'flower' ? smooth(0.06, 0.24, t) * (1 - smooth(0.88, 0.98, t)) : 0;
  if (play === 'flower') {
    // it holds it up, smells it, and is happy
    const k = hill(t, 0.2, 0.86);
    const smell = hump((t - 0.4) / 0.36);
    reachOut(mine as 0 | 1, k, 1.35 + 0.2 * smell, 1.05, 0.15, 0.25);
    reachOut(mine ? 0 : 1, k * 0.8, 1.1, 1.15, 0.1, 0.35);
    head[4] += way * 0.3 * k;
    head[3] += 0.2 * smell;
    head[5] += way * 0.12 * k;
    f.gaze = [mix(f.gaze[0], way * 0.7, k), mix(f.gaze[1], 0.5, k)];
    f.mouth = Math.max(f.mouth, 0.7 * k * (1 - smell));
    shut = Math.max(shut, smell);
    roles('feeler', (h, i, l) => { if (i === mine && !l.one) h.fore += 0.35 * k; });
  }
  if (more.dizzy) {
    head[5] += 0.16 * Math.sin(c * 7);
    head[4] += 0.12 * Math.cos(c * 7);
    f.mouth = Math.max(f.mouth, 0.45);
    f.round = 0.6;
    f.smile = -0.4;
  }
  shut = clamp(Math.max(shut, more.dizzy ? 0 : more.shut));
  if (kind.face.grin && f.smile > 0.9 && !sleep) f.mouth = Math.max(f.mouth, kind.face.grin);
  f.open = [f.open[0] * (1 - shut), f.open[1] * (1 - shut)];

  // the head sits on the body, or is the body
  const held = turned([hips[0], hips[1], hips[2], hips[3] - lean[0], hips[4], hips[5]]);
  const at = b.head ? reach(held, ...b.head) : [hips[0], hips[1], hips[2]];
  const placed: Stance['head'] = [at[0] + head[0], at[1] + head[1], at[2] + head[2], head[3], head[4], head[5]];
  if (!b.head) (placed[3] = head[3] * 0.7 + hips[3], placed[4] = head[4] * 0.75 + hips[4], placed[5] = head[5] * 0.8 + hips[5]);
  return {
    face: f, whole: w,
    stance: { hips, bend: [0, 0, 0, LONG.spine], head: placed, paws: [hips, hips, hips, hips], knee: [0, 0], tail: [0, 0, 0, 0], ears: [[0, 0], [0, 0]], critter: { limbs, feet, aloft, puff, flower, mine: mine as 0 | 1, hand } },
  };
}

/* ── From a stance to bones ── */

const point = (out: number, fore: number): V3 => [Math.sin(out) * Math.cos(fore), -Math.cos(out), Math.sin(out) * Math.sin(fore)];
/** The bone of a right limb that goes that way, with its face to the front when it hangs. */
function joint(out: number, fore: number, round: number, size: number, at: V3): Frame {
  const [x, y, z] = point(out, fore);
  const up: V3 = [-x, -y, -z];
  const side: V3 = [Math.cos(out) * Math.cos(fore), Math.sin(out), Math.cos(out) * Math.sin(fore)];
  const face = cross(side, up);
  const [c, s] = [Math.cos(round) * size, Math.sin(round) * size];
  return frame([side[0] * c - face[0] * s, side[1] * c - face[1] * s, side[2] * c - face[2] * s], [up[0] * size, up[1] * size, up[2] * size], [side[0] * s + face[0] * c, side[1] * s + face[1] * c, side[2] * s + face[2] * c], at);
}

export function limbed(s: Stance, kind: Kind): Frame[] {
  const [b, p] = [kind.critter!, s.critter!];
  const out: Frame[] = Array.from({ length: MOST }, () => NONE);
  const hips = turned(s.hips);
  const head = turned(s.head);
  [out[BONE.hips], out[BONE.chest], out[BONE.head]] = [hips, times(hips, turned([0, LONG.spine, 0, 0, 0, 0])), head];
  // everything is worked out for the right side; the left one is its picture in a mirror
  const [body, face] = [[flipped(hips), hips], [flipped(head), head]];
  if (p.puff && !b.head) for (const m of face) for (let i = 0; i < 9; i++) m[i] *= 1 + p.puff;
  const heels = b.head ? body : [0, 1].map((i) => (i ? turned([...s.hips]) : flipped(turned([...s.hips]))));
  layout(b).forEach(({ left, right }, n) => {
    const l = b.limbs[n];
    const part = l.long / l.joints;
    for (const side of l.one ? [1] : [0, 1]) {
      const h = p.limbs[n][side];
      const held = l.on === undefined ? null : out[layout(b)[l.on][side ? 'right' : 'left'] + b.limbs[l.on].joints - 1];
      const from = held ? (side ? held : flipped(held)) : (l.up ? face : l.role === 'leg' ? heels : body)[side];
      const first = side ? right : left;
      const give = (i: number, m: Frame) => { out[first + i] = side ? m : flipped(m); };
      if (h.size < 0.02) continue;
      const foot = p.feet[n]?.[side];
      if (foot) {
        const root = reach(from, ...l.at);
        const [x, y, z] = point(h.out, h.fore);
        const k = Math.max(p.aloft, h.free);
        // a long leg used as a hand stays bent
        const far_ = l.long * (l.hand && l.long > 0.6 ? mix(0.94, 0.7, h.free) : 0.94);
        const hang = reach(from, l.at[0] + x * far_, l.at[1] + y * far_, l.at[2] + z * far_);
        const want: V3 = [mix(side ? foot[0] : -foot[0], hang[0], k), Math.max(mix(foot[1], hang[1], k), p.aloft > 0.5 ? -9 : SOLE), mix(foot[2], hang[2], k)];
        // short legs only stretch so far
        const far = span(want[0] - root[0], want[1] - root[1], want[2] - root[2]) || 1;
        const pull = Math.min(1, (l.long * 1.12) / far);
        const to: V3 = [mix(root[0], want[0], pull), mix(root[1], want[1], pull), mix(root[2], want[2], pull)];
        const bent = l.joints > 1 ? knee(root, to, part, part, l.knee ?? [0.2, 0, 1]) : to;
        give(0, along(root, bent, [0, 0, 1], l.joints > 1 ? part : l.long));
        if (l.joints > 1) give(1, along(bent, to, [0, 0, 1], part));
        continue;
      }
      const [up, side_] = l.sway ?? (l.role === 'tail' || l.role === 'tentacle' ? [1, 0.6] : [1, 0]);
      let at: V3 = l.at;
      for (let i = 0; i < l.joints; i++) {
        const bend = h.wave * Math.sin(h.phase - i * 0.9) * (0.5 + i * 0.5);
        const m = joint(h.out + h.curl * i + bend * up, h.fore + h.sweep * i + bend * side_, h.round, h.size, at);
        give(i, times(from, m));
        const [x, y, z] = point(h.out + h.curl * i + bend * up, h.fore + h.sweep * i + bend * side_);
        at = [at[0] + x * part * h.size, at[1] + y * part * h.size, at[2] + z * part * h.size];
      }
    }
  });
  if (p.flower > 0.01 && p.hand >= 0) {
    // the flower stands upright in its hand
    const l = b.limbs[p.hand];
    const last = out[(p.mine ? layout(b)[p.hand].right : layout(b)[p.hand].left) + l.joints - 1];
    const [x, y, z] = reach(last, 0, -l.long / l.joints, 0);
    const m = turned([x, y, z + 0.05, 0.18, p.mine ? 0.1 : -0.1, p.mine ? -0.28 : 0.28]);
    out[FLOWER] = m.map((v, i) => (i < 9 ? v * p.flower : v)) as Frame;
  }
  return out;
}
