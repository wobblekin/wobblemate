// What a figure that follows the pointer wants to do, worked out in plain numbers: no page and no
// clock of its own, so it can be tested with a made-up pointer. The idea and the manners (run after it,
// stop beside it, tap where you click, doze off) come from Meow Cursor by Angus, MIT licence:
// https://github.com/ang09356684/meow-cursor

import { Mood, PLAYS, able, momentsOf } from './acts.ts';
import type { Play, Wings } from './acts.ts';

export type Gait = 'walk' | 'hop' | 'fly' | 'drive';
export type Doing = 'chase' | 'wait' | 'sit' | 'sleep' | 'wake' | 'roll' | 'dizzy' | Play;
export interface Sense {
  x: number; y: number;
  /** Wheel travel since the last step, in pixels. */
  scroll: number;
  /** The button went down since the last step. */
  press: boolean;
  /** The paw to strike with, left out: the other one each time. */
  hand?: -1 | 1;
  /** The button is down. */
  down?: boolean;
  /** The size of the window it has to stay in. */
  wide: number; high: number;
}
/** How it stands right now. Lengths are shares of its own size, angles are radians. */
export interface Stand {
  /** The middle of its body, in pixels. */
  x: number; y: number;
  /** Which way it goes: 0 towards you, a quarter turn is right, minus that is left. */
  heading: number;
  /** The head goes first. */
  twist: number;
  mood: Mood;
  /** Seconds since a blow landed, 0 to 1 while it shows. */
  hit: number;
  /** Forward and down, or back and up; and from side to side. */
  dip: number; lean: number;
  lift: number; tall: number; wide: number;
  /** Eyes: 0 open, 1 closed. */
  shut: number;
  /** Seconds asleep. */
  asleep: number;
  doing: Doing;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hump = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI));
const TAU = Math.PI * 2;
/** Seconds without the pointer moving. */
const SIT = 4;
const SLEEP = 14;
/** Held down this long, the pointer gets a hug. */
const HOLD = 0.32;
/** Acts that need it on its feet. */
const STANDING: readonly string[] = ['dance', 'twirl', 'belly', 'pounce', 'swat', 'fury', 'hug'];
const DIZZY = 1.9;
/** How long its lead is, unless you say otherwise. */
export const LEAD = 0.78;

/** A spring that never overshoots. Exact for any step, so a slow frame cannot make it jump. */
function ease(from: number, speed: number, to: number, stiff: number, dt: number): [number, number] {
  const [d, e] = [from - to, Math.exp(-stiff * dt)];
  const k = speed + stiff * d;
  return [to + (d + k * dt) * e, (speed - stiff * k * dt) * e];
}

export class Instinct {
  size: number;
  gait: Gait;
  /** How it gets about if it is a bird, a bug or lives in the sea. */
  wings?: Wings;
  /** What it can do besides what everyone can. */
  own: readonly Play[];
  /** How eager it is: 1 is normal. */
  speed: number;
  /** How far from the pointer it stops, as a share of its size. */
  reach = LEAD;
  at: Stand;
  #v = [0, 0];
  #turn = 0;
  #aim = 0;
  #pace = 0;
  #still = 0;
  #spot = [NaN, NaN];
  #busy = false;
  #clock = 0;
  #sit = 0;
  #sleep = 0;
  #waking = 0;
  #tap = 9;
  #combo = 0;
  #down = 0;
  #next = 0;
  /** It started this by itself, so it drops it the moment you want something. */
  #own = false;
  #stride = 0;
  #leap: { x: number; y: number; tx: number; ty: number } | null = null;
  #seed: number;
  #roll = 0;
  #rolling = 0;
  #dizzy = 9;
  #swings: { t: number; far: number }[] = [];
  #way = 0;
  #edge = 0;
  /** Seconds since it had a reason to be in the air. */
  #near = 9;
  constructor(x: number, y: number, { size = 96, gait = 'walk' as Gait, speed = 1, seed = Math.random(), wings = undefined as Wings | undefined, own = [] as readonly Play[] } = {}) {
    this.#seed = Math.floor(seed * 2147483646) + 1;
    [this.size, this.gait, this.speed, this.wings, this.own] = [size, gait, speed, wings, own];
    this.at = { x, y, heading: 0, twist: 0, mood: new Mood(), hit: 1, dip: 0, lean: 0, lift: 0, tall: 1, wide: 1, shut: 0, asleep: 0, doing: 'wait' };
  }

  #any() {
    return (this.#seed = (this.#seed * 16807) % 2147483647) / 2147483647;
  }
  /** Ask it for something. It leaves whatever it was at. */
  play(what: Play, hand: -1 | 0 | 1 = 0) {
    this.at.mood.start(able(what, this.own), hand);
    this.#own = false;
    this.#leap = null;
    this.#still = Math.min(this.#still, SIT - 1);
  }

  step(dt: number, now: Sense): Stand {
    const { at, size } = this;
    const { mood } = at;
    if (!(dt > 0)) return at;
    dt = Math.min(dt, 0.1);
    this.#clock += dt;
    const near = (tau: number) => 1 - Math.exp(-dt / tau);

    const went = Math.hypot(now.x - this.#last[0], now.y - this.#last[1]);
    this.#last = [now.x, now.y];
    const off = Math.hypot(now.x - at.x, now.y - at.y) / size;
    // a hand that goes over it slowly is stroking it
    if (off < 0.55 && went > 0 && went / dt < size * 9) mood.stroke(went / size);

    // is the pointer still? A shaky hand does not count as moving
    if (!(Math.hypot(now.x - this.#spot[0], now.y - this.#spot[1]) <= 3)) {
      if (this.#sleep > 0.5 && this.#waking <= 0) this.#waking = 0.55;
      [this.#spot, this.#still] = [[now.x, now.y], 0];
    } else this.#still += dt;
    this.#shaken(now.x);
    if (now.press) {
      this.#combo = this.#tap < 0.45 ? this.#combo + 1 : 0;
      [this.#tap, this.#still] = [0, Math.min(this.#still, SIT - 1)];
      // far away it leaps on it, close by it strikes, and clicked again and again it loses its temper
      if (this.#combo >= 2) { if (mood.play !== 'fury') this.play('fury'); }
      else if (off > (this.reach > 1 ? 1 : 1.9) && this.gait !== 'drive' && mood.play !== 'pounce') this.play('pounce');
      else if (mood.play !== 'pounce') this.play('swat', now.hand);
    }
    this.#down = now.down ? this.#down + dt : 0;
    if (this.#own && (this.#down > HOLD || mood.petted)) mood.play = '';
    mood.step(dt, this.#down > HOLD);
    if (mood.play === 'fury' ? Math.floor(mood.t * 5 + 0.55) > Math.floor((mood.t - dt / PLAYS.fury[0]) * 5 + 0.55) : (mood.play === 'swat' && mood.t > 0.42 && mood.t - dt / PLAYS.swat[0] <= 0.42) || (mood.play === 'pounce' && mood.t > 0.78 && mood.t - dt / PLAYS.pounce[0] <= 0.78)) at.hit = 0;
    at.hit = Math.min(1, at.hit + dt / 0.34);
    this.#tap += dt;
    this.#dizzy += dt;
    this.#waking -= dt;

    // It is on a lead: only the end of the lead is a place to go, so it never fidgets beside the pointer.
    const lead = size * (this.reach + (0.42 - this.reach) * mood.hug);
    let [dx, dy] = [at.x - now.x, at.y - now.y];
    let far = Math.hypot(dx, dy);
    if (far < 1) [dx, dy, far] = [at.heading > 0 ? -1 : 1, 0.2, 1.02];
    const pouncing = mood.play === 'pounce';
    const want = far < lead ? lead * 0.86 : lead;
    const keep = (v: number, most: number) => clamp(v, Math.min(size * 0.5, most / 2), Math.max(most - size * 0.5, most / 2));
    let end = [keep(now.x + (dx / far) * want, now.wide), keep(now.y + (dy / far) * want, now.high)];
    // no room on this side: it goes round to where there is more
    if (Math.hypot(end[0] - now.x, end[1] - now.y) < lead * 0.75) end = [keep(now.x + (now.x < now.wide / 2 ? want : -want), now.wide), keep(now.y, now.high)];
    // in a corner the end of the lead may be out of reach: as near as it can get is near enough
    const there = Math.hypot(end[0] - at.x, end[1] - at.y) < size * 0.015;
    if (!there && (far > lead * (this.#busy ? 1.02 : 1.3) || (far < lead * 0.72 && this.#still > 1.2 && mood.cuddle < 0.1 && mood.hug < 0.1))) this.#busy = true;
    else if (Math.hypot(...this.#v) < 4) this.#busy = false;
    const rest = pouncing || this.#waking > 0 || this.#dizzy < DIZZY || !this.#busy;
    const goal = rest ? [at.x, at.y] : end;
    const stiff = 5.8 * this.speed;
    const [x0, y0] = [at.x, at.y];
    [at.x, this.#v[0]] = ease(at.x, this.#v[0], goal[0], stiff, dt);
    [at.y, this.#v[1]] = ease(at.y, this.#v[1], goal[1], stiff, dt);

    let leap = 0;
    if (pouncing) {
      mood.crouch += (Number(mood.t < 0.38) - mood.crouch) * near(0.05);
      if (mood.t > 0.4) {
        // the way is set when it leaves the ground
        this.#leap ??= { x: at.x, y: at.y, tx: keep(now.x + (dx / far) * Math.min(lead, size * LEAD) * 0.7, now.wide), ty: keep(now.y + (dy / far) * Math.min(lead, size * LEAD) * 0.7, now.high) };
        const { x, y, tx, ty } = this.#leap;
        const k = smooth(0.38, 0.8, mood.t);
        [at.x, at.y, this.#v] = [x + (tx - x) * k, y + (ty - y) * k, [0, 0]];
        leap = hump((mood.t - 0.4) / 0.4);
      }
    } else {
      this.#leap = null;
      mood.crouch *= 1 - near(0.06);
    }

    // the ground is seen at a slant, so a step up the screen is a longer one
    const gone = leap ? 0 : Math.hypot(at.x - x0, (at.y - y0) / 0.6) / size;
    this.#pace += (gone / dt - this.#pace) * near(0.06);
    const run = smooth(2.6, 6, this.#pace);
    this.#stride += (smooth(0.12, 0.7, this.#pace) - this.#stride) * near(0.06);
    const stride = this.#stride;
    [mood.stride, mood.run] = [this.gait === 'walk' || this.gait === 'hop' ? stride : 0, run];
    // whoever has wings takes a few steps on foot, and flies when it is further; it hovers beside you for a while before it lands
    if (this.wings === 'fly' || this.wings === 'hover') {
      this.#near = this.#busy && (off > 2.1 + Math.max(0, this.reach - LEAD) || (mood.aloft && this.#pace > 0.5)) && !pouncing ? 0 : this.#near + dt;
      mood.aloft = this.#dizzy > DIZZY && (this.wings === 'hover' ? this.#still < SLEEP - 1 : this.#near < 1.5);
      mood.stride = stride;
    }
    // in the water it always floats, and `air` says how fast it swims
    if (this.wings === 'swim') {
      this.#near = this.#busy && this.#pace > 0.7 && !pouncing ? 0 : this.#near + dt;
      mood.aloft = this.#dizzy > DIZZY && this.#near < 0.5;
      mood.stride = stride;
    }
    // steps are as long as the way they cover, up to a rate that legs can still be seen at
    const step = this.gait === 'hop' ? 1.1 : 0.62 + 0.5 * run;
    mood.phase = (mood.phase + Math.min(gone / step, dt * 3.4) * TAU) % (TAU * 2);

    // Which way to face: after the pointer while it goes, half towards you while it waits
    const after = Math.atan2(now.x - at.x, (now.y - at.y) / 0.6);
    const waits = smooth(0.35, 1.1, this.#still) * Number(!this.#busy);
    // it turns to whatever it strikes, but never so far that you cannot see it
    const aims = pouncing || mood.play === 'swat' || mood.play === 'fury';
    const most = aims ? 1.25 : 0.75 - 0.35 * mood.hug;
    const calm = clamp(after, -most, most) * (1 - 0.8 * this.#sleep) * (mood.play && !aims ? 0.45 : 1);
    if (aims && !this.#busy) this.#aim = calm;
    else if (this.#busy || this.#still > 0.35 || Math.abs(after - this.#aim) > 0.5) this.#aim = after + (calm - after) * waits;
    // turn past you, never past its own back, unless the back is the shorter way by far
    let turn = this.#aim;
    if (Math.abs(turn - at.heading) > Math.PI && Math.min(Math.abs(turn), Math.abs(at.heading)) > 1.9) at.heading += turn > at.heading ? TAU : -TAU;
    turn = this.#aim;
    [at.heading, this.#turn] = ease(at.heading, this.#turn, turn, 8, dt);
    at.twist += (clamp(turn - at.heading, -0.9, 0.9) * 0.45 - at.twist) * near(0.07);

    // rest: sit, then sleep
    const moments = momentsOf(this.own);
    const fond = mood.cuddle > 0.1 || mood.hug > 0.1;
    const idle = this.#busy || this.#dizzy < DIZZY || fond || mood.play === 'swat' || mood.play === 'fury' || pouncing ? 0 : this.#still;
    if (!idle) this.#next = 2.2 + this.#any() * 1.5;
    else if (idle > this.#next && idle < SLEEP - 1.5) {
      if (!mood.play) (mood.start(moments[Math.floor(this.#any() * moments.length)]), (this.#own = true));
      this.#next = idle + 3.6 + this.#any() * 2.5;
    } else if (this.#busy && mood.play && this.#own) mood.play = ''; // no time for that now
    const awake = 1 - this.#sleep;
    mood.look[0] += (clamp(after - at.heading, -0.55, 0.55) * awake * (mood.play ? 0.3 : 1) - mood.look[0]) * near(0.09);
    mood.look[1] += (clamp((now.y - at.y) / size, -1.5, 1.5) * 0.2 * awake - mood.look[1]) * near(0.09);
    this.#sleep += (Number(idle > SLEEP) - this.#sleep) * near(idle > SLEEP ? 0.7 : 0.16);
    this.#sit += (Number(idle > SIT && !STANDING.includes(mood.play)) * (1 - this.#sleep) - this.#sit) * near(0.22);
    at.asleep = idle > SLEEP ? at.asleep + dt : 0;

    // a wheel turns it over, and it always comes to rest the right way up
    if (now.scroll) this.#rolling = clamp(this.#rolling + now.scroll * 0.045, -13, 13);
    this.#roll += this.#rolling * dt;
    this.#rolling *= Math.exp(-dt * 3.2);
    if (Math.abs(this.#rolling) < 4) {
      this.#rolling *= Math.exp(-dt * 8);
      this.#roll += (Math.round(this.#roll / TAU) * TAU - this.#roll) * near(0.13);
    }
    if (Math.abs(this.#roll) > TAU) this.#roll %= TAU;
    const tumbling = Math.abs(Math.sin(this.#roll / 2));

    // put it together
    [mood.sit, mood.sleep] = [this.#sit, this.#sleep];
    const s = Math.sin(mood.phase);
    const beat = this.gait === 'hop' ? Math.abs(Math.sin(mood.phase / 2)) : Math.abs(s);
    const breath = Math.sin(this.#clock * (this.#sleep > 0.5 ? 1.7 : 2.6));
    const bounce = { walk: 0.022 + 0.045 * run, hop: 0.2, fly: 0, drive: 0.008 }[this.gait] * stride;
    at.lift = bounce * beat + tumbling * 0.12 + leap * 0.5;
    at.tall = 1 + breath * (0.012 + 0.012 * this.#sleep) - 0.03 * this.#sit - 0.09 * this.#sleep + leap * 0.08;
    at.dip = stride * (this.gait === 'drive' ? 0.03 : 0.05 + 0.13 * run);
    at.lean = this.gait === 'walk' ? Math.cos(mood.phase) * 0.05 * stride : 0;
    if (mood.air) {
      // up, and into the bend
      at.lift = at.lift * (1 - mood.air) + mood.air * 0.16;
      at.dip *= 1 - mood.air;
      at.lean = at.lean * (1 - mood.air) - clamp(this.#v[0] / size / 9, -0.3, 0.3) * mood.air;
    }
    if (this.gait === 'hop') at.tall += stride * (beat - 0.55) * 0.14;
    if (this.gait === 'fly') {
      at.lift += (0.09 + 0.035 * Math.sin(this.#clock * 3.1)) * awake;
      at.lean += 0.05 * Math.sin(this.#clock * 1.7) * awake;
      at.dip += 0.1 * stride;
    }
    if (this.#waking > 0) {
      // a long stretch before it goes
      const t = hump(1 - this.#waking / 0.55);
      at.tall += 0.14 * t;
      at.dip -= 0.16 * t;
    }
    let shut = this.#sleep;
    if (this.#dizzy < DIZZY) {
      const t = this.#dizzy / DIZZY;
      at.heading += TAU * 2 * dt * (1 - smooth(0.4, 0.65, t));
      if (at.heading > Math.PI) at.heading -= TAU;
      at.lean += Math.sin(this.#clock * 11) * 0.22 * smooth(0.35, 0.6, t) * (1 - smooth(0.75, 1, t));
      shut = Math.max(shut, smooth(0.35, 0.5, t) * (1 - smooth(0.8, 0.95, t)));
    }
    at.dip += this.#roll;
    at.shut = shut;
    at.wide = 1 + (1 - at.tall) * 0.45;
    at.doing = this.#dizzy < DIZZY ? 'dizzy' : tumbling > 0.05 ? 'roll' : mood.play ? mood.play : mood.hug > 0.3 ? 'hug' : mood.cuddle > 0.3 ? 'cuddle' : this.#waking > 0 ? 'wake' : this.#busy ? 'chase' : idle > SLEEP ? 'sleep' : idle > SIT ? 'sit' : 'wait';
    return at;
  }

  /** Back and forth, back and forth, all about as wide: someone is shaking the pointer. */
  #shaken(x: number) {
    const t = this.#clock;
    if (!this.#way) {
      if (Math.abs(x - this.#edge) > 4) [this.#way, this.#edge] = [Math.sign(x - this.#edge), x];
      return;
    }
    if ((x - this.#edge) * this.#way >= 0) this.#edge = x;
    else if (Math.abs(x - this.#edge) > 12) {
      const last = this.#swings.at(-1);
      this.#swings.push({ t, far: last ? Math.abs(this.#edge - this.#from) : 0 });
      this.#from = this.#edge;
      [this.#way, this.#edge] = [-this.#way, x];
    }
    this.#swings = this.#swings.filter((s) => t - s.t < 1.2);
    const some = this.#swings.slice(-4).map((s) => s.far);
    if (this.#swings.length >= 6 && Math.min(...some) > 60 && Math.min(...some) > Math.max(...some) * 0.4 && this.#dizzy > DIZZY) {
      this.#dizzy = 0;
      this.#swings = [];
    }
  }
  #from = 0;
  #last = [NaN, NaN];
}
