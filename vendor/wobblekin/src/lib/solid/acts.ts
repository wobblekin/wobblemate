import type { Pose, Rig } from './rig.ts';

// What a figure can do with its joints, in plain numbers. The same acts work for a cat, a duck and a slice of
// toast: whoever has paws strikes with them, a bird pecks and beats its wings, and the rest throws itself forward.

/** Everything it can be asked to do, how long it takes in seconds, and what it is called. */
export const PLAYS = {
  swat: [0.6, 'Paw attack'], fury: [1.65, 'Fury'], pounce: [1.2, 'Pounce'],
  hug: [2.8, 'Hug'], cuddle: [3.3, 'Cuddle'], kiss: [2.2, 'Blow a kiss'],
  wave: [2.5, 'Wave'], groom: [3.4, 'Groom'], scratch: [2.1, 'Scratch'], yawn: [2.7, 'Yawn'],
  tilt: [2.3, 'Curious'], dance: [3.4, 'Dance'], twirl: [1.5, 'Twirl'], belly: [3.8, 'Belly up'],
  stretch: [2.6, 'Stretch'], surprise: [1.5, 'Surprised'], sad: [3.2, 'Sad'],
  fly: [5.2, 'Fly'], hover: [4.2, 'Hover'], glide: [4.8, 'Glide'], flap: [2.4, 'Flap'], perch: [4.4, 'Perch'], star: [3.4, 'Hold a star'],
  flower: [4.2, 'Hold a flower'], wink: [1.6, 'Wink'],
  swim: [5.2, 'Swim'], bubbles: [3.4, 'Blow bubbles'], spout: [3.2, 'Spout water'], puff: [3, 'Puff up'], snap: [2.2, 'Snap claws'],
} as const satisfies Record<string, readonly [number, string]>;
export type Play = keyof typeof PLAYS;
/** What it does by itself now and then, when nobody asks for anything. */
export const MOMENTS: readonly Play[] = ['groom', 'tilt', 'wave', 'scratch', 'yawn', 'dance', 'twirl', 'kiss', 'belly', 'stretch'];

/** How whoever has no four legs gets about: on foot, through the air as well, hardly ever landing, or afloat. */
export type Wings = 'walk' | 'fly' | 'hover' | 'swim';
/** What only some can do. */
const SPECIAL: readonly Play[] = ['fly', 'hover', 'glide', 'flap', 'perch', 'star', 'flower', 'wink', 'swim', 'bubbles', 'spout', 'puff', 'snap'];
/** Whether that suits it. `own` is what it can do besides what everyone can, see ../pets/can.ts. */
export const suits = (what: Play, own: readonly Play[] = []) => !SPECIAL.includes(what) || own.includes(what);
/** What it does when it is asked for that. */
export const able = (what: Play, own: readonly Play[] = []): Play => {
  if (suits(what, own)) return what;
  if (own.includes('flap')) return 'flap';
  const away = ['fly', 'hover', 'glide', 'swim'].includes(what);
  return away ? (own.includes('swim') ? 'swim' : own.includes('fly') ? 'fly' : 'twirl') : 'wave';
};
/** The same as MOMENTS, with what it can do besides. Whoever has feathers does not roll on its back for no reason. */
export const momentsOf = (own: readonly Play[] = []): readonly Play[] => [...MOMENTS.filter((p) => p !== 'belly' || !own.includes('flap')), ...own.filter((p) => p !== 'perch' && p !== 'star')];

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Up at the start, down at the end. */
const hill = (t: number, a: number, b: number) => smooth(0, a, t) * (1 - smooth(b, 1, t));
const hump = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI));
const TAU = Math.PI * 2;

/** How it feels and what it is at. Shares run from 0 to 1. */
export class Mood {
  play: Play | '' = '';
  /** How far into the act, 0 to 1, and which hand it uses: -1 is its picture left. */
  t = 0;
  hand: -1 | 1 = 1;
  clock = 0;
  /** Being petted, held tight, fond of you: that one makes the hearts. */
  cuddle = 0; hug = 0; love = 0;
  sit = 0; sleep = 0;
  /** Steps: how much, where in the step, and how much of a run it is. */
  stride = 0; phase = 0; run = 0;
  /** Where it looks: turn and nod of the head, on top of the body. */
  look: [number, number] = [0, 0];
  /** Lies in wait. */
  crouch = 0;
  /** In the air: whether it should be, how much of it is so far, and how fast that changes. */
  aloft = false;
  air = 0; climb = 0;
  /** Beats of its wings so far, for a bird that beats them once a second. */
  flap = 0;
  /** Seconds since it left the ground or came back to it. */
  dust = 9;
  #rubbed = 0;
  /** `hand` set to 0 uses the other one each time. */
  start(play: Play, hand: -1 | 0 | 1 = 0) {
    this.hand = hand || (this.hand > 0 ? -1 : 1);
    [this.play, this.t] = [play, 0];
  }
  /** Someone is stroking it: `much` is the way the hand went, in sizes of the figure. */
  stroke(much: number) {
    this.#rubbed = Math.min(1.6, this.#rubbed + much * 0.55);
  }
  get petted() { return this.#rubbed > 0.45; }
  step(dt: number, held = false) {
    const near = (tau: number) => 1 - Math.exp(-dt / tau);
    this.clock += dt;
    if (this.play) {
      this.t += dt / PLAYS[this.play][0];
      if (this.t >= 1) [this.play, this.t] = ['', 0];
    }
    // it crouches, and then it is up; coming down takes longer
    const { play, t } = this;
    const up = play === 'fly' || play === 'hover' || play === 'glide' || play === 'swim' ? t > 0.09 && t < 0.86 : this.aloft;
    const was = this.air;
    this.air += clamp(Number(up) - this.air, -dt / 0.75, dt / 0.5);
    this.climb += ((this.air - was) / dt - this.climb) * near(0.07);
    if ((was === 0) !== (this.air === 0)) this.dust = 0;
    this.dust += dt;
    this.flap += dt * (1 + 0.35 * clamp(this.climb, -0.6, 1));
    this.#rubbed = Math.max(0, this.#rubbed - dt * 0.55);
    const asked = this.play ? hill(this.t, 0.16, 0.84) : 0;
    this.cuddle += (Math.max(Number(this.petted), this.play === 'cuddle' ? asked : 0) - this.cuddle) * near(0.18);
    this.hug += (Math.max(Number(held), this.play === 'hug' ? asked : 0) - this.hug) * near(0.12);
    this.love += (Math.max(this.cuddle, this.hug, this.play === 'kiss' && this.t > 0.45 ? 1 : 0, this.play === 'belly' ? asked * 0.7 : 0) - this.love) * near(0.15);
  }
}

/** What the body as a whole does, on top of its joints. */
export interface Whole {
  turn: number; dip: number; lean: number; lift: number; tall: number;
  /** Steps down, in units of the drawing. */
  drop: number;
  shut: number;
}

/** From a mood to a pose. */
export function posture(m: Mood, { has, leg, side, unit }: Rig, high: number): { pose: Pose; whole: Whole } {
  const { clock: c, cuddle, hug, t, play, sleep, look } = m;
  const w: Whole = { turn: 0, dip: 0, lean: 0, lift: 0, tall: 0, drop: 0, shut: 0 };
  const spine = { p: 0, y: 0, r: 0 };
  const head = { p: look[1], y: look[0], r: 0 };
  const ears = [{ p: 0, o: 0 }, { p: 0, o: 0 }];
  const root = { r: 0, up: 0 };
  // short arms and big heads: a paw that reaches out stretches a little, or it would vanish in a cheek
  const arms = [{ p: 0, y: 0, o: 0, s: 1 }, { p: 0, y: 0, o: 0, s: 1 }];
  const fore = [{ p: 0, y: 0, r: 0 }, { p: 0, y: 0, r: 0 }];
  const claw = [0, 0];
  const legs = [0, 1, 2, 3].map(() => ({ p: 0, o: 0, up: 0 }));
  let [wag, tailUp, fast, mouth] = [0.14, 0, 2.1, 0];
  const limb = has.arms === 'limb';
  const wing = has.arms === 'wing';
  const four = has.legs === 4;
  const busy = play === 'swat' || play === 'fury' || play === 'pounce';

  // steps: legs by turns, crosswise on four, and the arms against them
  if (m.stride > 0.001) {
    const [s, k] = [Math.sin(m.phase) * m.stride, Math.cos(m.phase)];
    const far = Math.asin(clamp((high * 0.15) / leg, 0, 0.8));
    legs.forEach((l, i) => {
      const way = side ? (i === 0 || i === 3 ? 1 : -1) : i % 2 ? 1 : -1;
      l.p = -s * way * far;
      l.up = Math.max(0, k * way) * m.stride * high * 0.075;
    });
    if (limb) for (const i of [0, 1]) {
      arms[i].p += (i ? 1 : -1) * s * (0.55 + 0.5 * m.run) - 0.35 * m.run * m.stride;
      fore[i].p -= 0.4 * m.run * m.stride;
    }
    spine.y += s * 0.08;
    head.r += s * 0.05;
    head.p -= 0.1 * m.run * m.stride;
    for (const e of ears) e.p -= m.stride * (0.12 + 0.4 * m.run + 0.12 * Math.abs(k));
    tailUp += 0.25 * m.stride;
    fast += 5 * m.stride;
  }

  // sitting down: legs out in front, a bird tucks them in
  const sit = Math.max(m.sit, sleep) * (1 - m.stride);
  if (sit > 0.001 && has.legs) {
    if (limb) {
      for (const l of legs) (l.p -= 1.05 * sit, l.o += 0.2 * sit);
      w.drop += Math.max(0, leg - unit * 0.3) * 0.35 * sit;
      for (const a of arms) (a.p -= 0.34 * sit, a.o += 0.1 * sit);
    } else if (four) {
      w.dip -= 0.24 * m.sit;
      for (const i of [0, 1]) legs[i].p += 0.24 * m.sit;
      for (const i of [2, 3]) legs[i].p -= 0.7 * m.sit;
      w.drop += leg * 0.22 * sit;
      for (const i of [0, 1, 2, 3]) legs[i].p -= (i < 2 ? 1.1 : -1.1) * sleep;
      w.drop += leg * 0.42 * sleep;
    } else w.drop += leg * 0.3 * sit;
  }
  if (sleep > 0.001) {
    head.p += (0.34 + 0.03 * Math.sin(c * 1.7)) * sleep;
    head.r += 0.16 * sleep;
    for (const e of ears) e.o += 0.22 * sleep;
    for (const f of fore) f.p -= 0.5 * sleep;
    w.shut = sleep;
    wag *= 1 - sleep * 0.75;
  }
  // an ear twitches when you least expect it
  const twitch = (from: number) => hump(((c + from) % 5.3) / 0.22) + hump((((c + from) % 5.3) - 0.3) / 0.2) * 0.7;
  ears[0].o += twitch(0) * 0.3;
  ears[1].o += twitch(2.9) * 0.3;

  if (m.crouch > 0.001) {
    // low at the front, hips up and wiggling
    const k = m.crouch;
    w.dip += 0.26 * k;
    w.tall -= 0.13 * k;
    w.turn += Math.sin(c * 21) * 0.13 * k;
    head.p -= 0.32 * k;
    for (const e of ears) e.p += 0.25 * k;
    for (const a of arms) a.p -= 0.5 * k;
    tailUp += 0.3 * k;
    fast += 9 * k;
    w.shut -= 0.5 * k; // eyes wide
  }

  // fond of you
  if (cuddle > 0.001) {
    const rub = Math.sin(c * 3.4);
    head.r += (0.2 * rub + 0.12) * cuddle;
    head.y += 0.2 * Math.cos(c * 3.4) * cuddle;
    head.p -= 0.12 * cuddle;
    w.lean += 0.07 * rub * cuddle;
    w.tall += Math.sin(c * 26) * 0.006 * cuddle; // purring
    w.shut = Math.max(w.shut, cuddle);
    for (const e of ears) (e.o += 0.24 * cuddle, e.p -= 0.12 * cuddle);
    for (const [i, a] of arms.entries()) if (limb) (a.p -= (0.95 + 0.12 * Math.sin(c * 5 + i * 3)) * cuddle, a.y += (i ? -0.35 : 0.35) * cuddle, fore[i].p -= 0.6 * cuddle, a.s += 0.2 * cuddle);
    else a.o += (0.35 + 0.2 * Math.sin(c * 9)) * cuddle;
    tailUp += 0.45 * cuddle;
  }
  if (hug > 0.001) {
    const beat = Math.sin(c * 5.2);
    w.dip += 0.1 * hug;
    w.tall += 0.025 * beat * hug;
    w.lean += 0.07 * Math.sin(c * 2.6) * hug;
    head.r += 0.26 * hug;
    head.p += 0.12 * hug;
    w.shut = Math.max(w.shut, hug);
    for (const [i, a] of arms.entries()) {
      if (limb) (a.p -= 1.12 * hug, a.o += 0.3 * hug, a.s += 0.42 * hug, fore[i].r += (i ? -0.6 : 0.6) * hug, fore[i].p -= 0.12 * beat * hug);
      else (a.y += (i ? -0.8 : 0.8) * hug, a.o += 0.25 * hug);
    }
    if (four) for (const i of [0, 1]) legs[i].p -= 0.8 * hug;
    tailUp += 0.3 * hug;
    fast += 4 * hug;
  }

  /** One blow: `k` from 0 to 1, the paw goes up, comes down hard and returns. */
  const strike = (k: number, i: 0 | 1, hard: number) => {
    const up = smooth(0, 0.3, k) * (1 - smooth(0.3, 0.46, k));
    const down = smooth(0.3, 0.46, k) * (1 - smooth(0.62, 1, k));
    const way = i ? 1 : -1;
    claw[i] = Math.max(claw[i], hill(k, 0.2, 0.75));
    if (limb) {
      arms[i].p -= 2.0 * up + 1.32 * down;
      arms[i].o += 0.5 * up - 0.1 * down;
      arms[i].s += 0.42 * up + 0.7 * down;
      fore[i].p -= 0.45 * up - 0.1 * down;
      spine.y += way * (0.3 * up - 0.42 * down) * hard;
      w.dip += (0.2 * down - 0.1 * up) * hard;
    } else if (four) {
      legs[i].p -= 1.5 * up + 1.05 * down;
      head.p -= 0.2 * up;
      w.dip += (0.1 * down - 0.13 * up) * hard;
    } else if (wing) {
      arms[i].o += 1.3 * up;
      arms[i ? 0 : 1].o += 0.8 * up;
      head.p += 0.55 * down - 0.35 * up;
      w.dip += (0.34 * down - 0.14 * up) * hard;
    } else {
      head.p += 0.5 * down - 0.3 * up;
      w.dip += (0.42 * down - 0.16 * up) * hard;
      w.lift += 0.1 * up;
    }
    w.lift += 0.03 * up * hard;
    head.p += 0.1 * down;
    head.r -= way * 0.12 * down;
  };
  const env = play ? hill(t, 0.14, 0.82) : 0;
  const mine = m.hand > 0 ? 1 : 0;
  const way = m.hand;
  if (busy) for (const e of ears) (e.p -= 0.45 * env, e.o += 0.25 * env);
  if (play === 'swat') strike(t, mine, 1);
  if (play === 'fury') {
    const n = 5;
    strike((t * n) % 1, (Math.floor(t * n) + mine) % 2 ? 1 : 0, 0.8);
    mouth = env;
    fast += 10 * env;
    tailUp += 0.5 * env;
  }
  if (play === 'pounce') {
    // both paws first
    const over = smooth(0.4, 0.55, t) * (1 - smooth(0.8, 1, t));
    for (const i of [0, 1] as const) {
      claw[i] = over;
      if (limb) (arms[i].p -= 1.75 * over, arms[i].o += 0.25 * over, arms[i].s += 0.6 * over);
      if (wing) arms[i].o += (0.9 + 0.4 * Math.sin(c * 40)) * over;
      if (four) legs[i].p -= 1.1 * over;
      if (limb) legs[i].p += 0.6 * over;
    }
    if (four) for (const i of [2, 3]) legs[i].p += 0.8 * over;
    mouth = 0.6 * over;
    w.dip += 0.2 * over;
  }
  if (play === 'wave') {
    const swing = Math.sin(t * TAU * 4) * env;
    if (limb) (arms[mine].p -= 0.35 * env, arms[mine].o += (2.0 + 0.16 * swing) * env, arms[mine].s += 0.42 * env, fore[mine].r += (way * 0.3 + 0.4 * swing) * env);
    else if (four) (legs[mine].p -= (1.15 + 0.3 * Math.sin(t * TAU * 4)) * env, w.dip -= 0.1 * env);
    else for (const a of arms) a.o += (0.6 + 0.6 * Math.sin(t * TAU * 5)) * env;
    head.r += 0.16 * way * env;
    w.lift += 0.03 * Math.abs(swing);
  }
  if (play === 'groom') {
    // lick, lick, then over the ear
    const lick = Math.sin(t * TAU * 5);
    const over = smooth(0.55, 0.68, t) * env;
    if (limb) (arms[mine].p -= (1.2 + 0.25 * over + 0.08 * lick) * env, arms[mine].y -= way * 0.4 * (env - over), arms[mine].o += 0.25 * over, arms[mine].s += (1.0 + 0.1 * over) * env, fore[mine].p -= (0.05 + 0.12 * lick) * env);
    else if (four) legs[mine].p -= 1.0 * env;
    else if (wing) arms[mine].o += 0.8 * env;
    head.p += (limb ? 0.04 : 0.22) * env + 0.08 * lick * env;
    head.r -= way * (limb ? 0.18 : -0.28) * env;
    head.y += way * (limb ? 0.15 : 0.6) * env;
    w.shut = Math.max(w.shut, 0.85 * env);
    mouth = Math.max(mouth, 0.3 * (0.5 + 0.5 * lick) * (env - over));
  }
  if (play === 'scratch') {
    const quick = Math.sin(t * TAU * 11);
    if (limb) (arms[mine].p -= 0.5 * env, arms[mine].o += (2.5 + 0.1 * quick) * env, arms[mine].s += 0.5 * env, fore[mine].r += way * (0.5 + 0.25 * quick) * env);
    else if (four) legs[2 + mine].p -= (0.9 + 0.35 * quick) * env;
    else for (const a of arms) a.o += 0.3 * (1 + quick) * env;
    head.r += way * (0.3 + 0.05 * quick) * env;
    ears[mine].o += 0.3 * quick * env;
    w.shut = Math.max(w.shut, env);
    w.lean += 0.012 * quick * env;
  }
  if (play === 'yawn') {
    const k = hill(t, 0.35, 0.7);
    mouth = Math.max(mouth, k);
    head.p -= 0.42 * k;
    w.shut = Math.max(w.shut, k);
    w.tall += 0.07 * k;
    for (const [i, a] of arms.entries()) limb ? (a.p -= 0.2 * k, a.o += (i === mine ? 2.3 : 1.95) * k, a.s += 0.35 * k) : (a.o += 0.9 * k);
    for (const e of ears) (e.o += 0.3 * k, e.p -= 0.25 * k);
  }
  if (play === 'stretch') {
    // down in front, then up on its toes
    const [low, high] = [hill(clamp(t / 0.6), 0.35, 0.7), hill(clamp((t - 0.5) / 0.5), 0.4, 0.6)];
    w.dip += 0.4 * low - 0.12 * high;
    w.tall += 0.1 * high - 0.07 * low;
    head.p -= 0.4 * low + 0.2 * high;
    w.shut = Math.max(w.shut, low, high);
    for (const a of arms) limb ? (a.p -= 1.3 * low + 0.3 * high, a.o += 2.2 * high, a.s += 0.4 * low + 0.3 * high) : (a.o += 0.9 * high);
    if (four) for (const i of [0, 1]) legs[i].p -= 0.6 * low;
    tailUp += 0.6 * low;
  }
  if (play === 'surprise') {
    const jolt = hump(t / 0.3);
    w.lift += 0.16 * jolt;
    w.tall += 0.09 * env + 0.05 * jolt;
    w.dip -= 0.13 * env;
    w.shut -= 0.6 * env; // eyes wide
    head.p -= 0.1 * env;
    mouth = Math.max(mouth, 0.7 * env);
    for (const e of ears) e.p += 0.2 * env;
    for (const [i, a] of arms.entries()) limb ? (a.p -= 0.7 * env, a.o += 0.7 * env, fore[i].p -= 0.7 * env) : (a.o += 0.9 * env);
    tailUp += 0.6 * env;
  }
  if (play === 'sad') {
    head.p += 0.34 * env;
    head.r += 0.1 * Math.sin(c * 1.6) * env;
    w.dip += 0.08 * env;
    w.tall -= 0.05 * env;
    w.shut = Math.max(w.shut, 0.45 * env);
    for (const e of ears) (e.o += 0.4 * env, e.p -= 0.2 * env);
    wag *= 1 - 0.8 * env;
  }
  if (play === 'tilt') {
    const over = (smooth(0.1, 0.25, t) - 2 * smooth(0.45, 0.6, t) + smooth(0.82, 0.96, t)) * way;
    head.r += 0.36 * over;
    head.p -= 0.06 * env;
    for (const e of ears) e.p += 0.14 * env;
    w.shut -= 0.35 * env;
    w.lean += 0.05 * over;
  }
  if (play === 'dance') {
    const beat = Math.sin(t * TAU * 4);
    w.lean += 0.13 * beat * env;
    w.turn += 0.3 * Math.sin(t * TAU * 2) * env;
    w.lift += 0.06 * Math.abs(beat) * env;
    spine.r -= 0.12 * beat * env;
    head.r += 0.2 * beat * env;
    for (const [i, a] of arms.entries()) limb ? (a.p -= 0.3 * env, a.o += (1.6 + (i ? 0.65 : -0.65) * beat) * env, a.s += 0.32 * env) : (a.o += (0.5 + (i ? 0.5 : -0.5) * beat) * env);
    legs.forEach((l, i) => (l.up += Math.max(0, (i % 2 ? 1 : -1) * beat) * high * 0.05 * env));
    w.shut = Math.max(w.shut, 0.8 * env);
    fast += 5 * env;
  }
  if (play === 'kiss') {
    const [to, out] = [hill(t, 0.2, 0.42), smooth(0.4, 0.55, t) * (1 - smooth(0.85, 1, t))];
    if (limb) (arms[mine].p -= 1.2 * to + 1.4 * out, arms[mine].y -= way * 0.42 * to, arms[mine].s += 1.0 * to + 0.85 * out, fore[mine].p -= 0.05 * to, arms[mine].o += 0.2 * out);
    else if (wing) arms[mine].o += 1.1 * (to + out);
    else if (four) legs[mine].p -= 1.0 * (to + out);
    head.p += 0.04 * to - 0.14 * out;
    head.r += way * 0.14 * out;
    w.dip += 0.1 * out;
    w.shut = Math.max(w.shut, to, out * 0.9);
  }
  if (play === 'twirl') {
    w.turn += TAU * smooth(0.12, 0.86, t);
    w.lift += 0.16 * hump((t - 0.1) / 0.75);
    for (const [i, a] of arms.entries()) limb ? (a.p -= 0.1 * env, a.o += (1.55 + (i ? 0.1 : 0)) * env, a.s += 0.3 * env) : (a.o += 1.1 * env);
    for (const l of legs) l.o += 0.12 * env;
  }
  if (play === 'belly') {
    // over on its back, paws in the air
    const k = hill(t, 0.2, 0.8);
    if (side) {
      // one on all fours rolls over its side
      root.r = 2.75 * k;
      root.up = (high / 2) * (1 - Math.cos(root.r));
    } else w.dip -= 1.3 * k;
    w.lift += 0.22 * hump(t / 0.2) - (side ? 0.1 : 0.16) * k;
    w.lean += 0.12 * Math.sin(c * 3.2) * k;
    for (const [i, a] of arms.entries()) limb ? (a.p -= (1.45 + 0.3 * Math.sin(c * 6 + i * 2)) * k, a.o += 0.25 * k, fore[i].p -= 0.85 * k) : (a.o += (0.6 + 0.3 * Math.sin(c * 8 + i)) * k);
    legs.forEach((l, i) => ((l.p -= (side ? 0 : 0.85) * k + 0.3 * Math.sin(c * 7 + i * 1.7) * k), (l.o += 0.2 * k)));
    head.p += 0.4 * k;
    head.r += 0.16 * Math.sin(c * 3.2) * k;
    w.shut = Math.max(w.shut, k);
    fast += 2 * k;
  }

  const wave = (lag: number) => Math.sin(c * fast * 1.3 - lag);
  const [L, R] = [0, 1];
  return {
    whole: w,
    pose: {
      root, spine, head,
      earL: ears[L], earR: ears[R],
      armL: arms[L], armR: arms[R], foreL: fore[L], foreR: fore[R],
      clawL: { s: claw[L] }, clawR: { s: claw[R] },
      legL: legs[0], legR: legs[1], hindL: legs[2], hindR: legs[3],
      tail1: { y: wag * wave(0), r: 0, p: -tailUp * 0.5 }, tail2: { y: wag * 1.3 * wave(0.9), p: -tailUp * 0.4 }, tail3: { y: wag * 1.6 * wave(1.8), p: -tailUp * 0.3 },
      mouth: { s: mouth },
    },
  };
}
