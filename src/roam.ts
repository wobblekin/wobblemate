import { Instinct } from '../vendor/wobblekin/src/lib/solid/instinct.ts';
import type { Sense, Stand } from '../vendor/wobblekin/src/lib/solid/instinct.ts';
import type { Desk, Pointer } from './app.ts';

/** Room round a creature for tails, leaps and turns, as a share of its size: the same as on a web page. */
export const ROOM = 0.55;
export const windowOf = (size: number) => Math.ceil(size * (1 + ROOM * 2));

/** How near it comes to its food, as a share of its size. */
const NEAR = 0.62;
/** Seconds to a bite, and how many it takes. */
export const BITE = 0.8;
export const BITES = 3;

/** Turns what the desktop says about the pointer into what a creature notices, and what it wants into a place for its window. */
export class Roam {
  desk: Desk;
  size: number;
  mind: Instinct;
  #pointer?: Pointer;
  #press = 0;
  #hand?: -1 | 1;
  /** Something to eat, in units of the desktop, and for how long it has been at it. */
  #food?: { x: number; y: number; t: number; reach: number };
  /** `drop` is how far its middle is below the middle of its picture, as a share of its size. */
  drop: number;
  constructor(desk: Desk, size: number, drop: number, manners: { gait?: Instinct['gait']; wings?: Instinct['wings']; own?: Instinct['own'] }) {
    [this.desk, this.size, this.drop] = [desk, size * desk.unit, drop];
    this.mind = new Instinct(desk.wide - this.size, desk.high - this.size * 0.9, { size: this.size, ...manners });
  }
  /** The pointer as it is now. Presses are counted, so one between two frames is not lost. */
  feel(p: Pointer) {
    const was = this.#pointer;
    if (was && p.lefts !== was.lefts) [this.#press, this.#hand] = [1, undefined];
    if (was && p.rights !== was.rights) [this.#press, this.#hand] = [1, 1];
    this.#pointer = p;
  }
  /** Puts food down for it: it leaves the pointer and goes there. */
  dine(x: number, y: number) {
    this.#food = { x, y, t: 0, reach: this.#food?.reach ?? this.mind.reach };
    this.mind.reach = NEAR;
  }
  /** How far from the pointer it stops. */
  set reach(v: number) {
    if (this.#food) this.#food.reach = v;
    else this.mind.reach = v;
  }
  get known() {
    return !!this.#pointer?.known;
  }
  /** `touched`: you clicked on it. `bites` of its food are gone, and with the last one it is done. */
  step(dt: number): Stand & { to: [number, number]; from: [number, number]; touched: boolean; bites?: number } {
    const { desk, size, mind } = this;
    const p = this.#pointer;
    // while nobody says where the pointer is, it minds its own business
    const hand = p?.known ? { x: p.x - desk.x, y: p.y - desk.y } : { x: mind.at.x - size * 0.8, y: mind.at.y };
    const food = this.#food;
    const at = food ? { x: food.x - desk.x, y: food.y - desk.y } : hand;
    const touched = !!this.#press && !!p?.known && Math.hypot(hand.x - mind.at.x, hand.y - mind.at.y) < size * 0.5;
    const sense: Sense = { ...at, scroll: 0, press: !!this.#press && !food, hand: this.#hand, down: !!p?.known && p.left && !food, wide: desk.wide, high: desk.high };
    this.#press = 0;
    const s = mind.step(dt, sense);
    let nod = 0;
    let bites: number | undefined;
    if (food) {
      // in a corner it cannot come as near
      if (s.doing !== 'chase' && s.doing !== 'wake' && Math.hypot(at.x - s.x, at.y - s.y) < size * 1.2) food.t += dt;
      if (food.t) mind.at.mood.play = '';
      nod = food.t ? Math.max(0, Math.sin((food.t / BITE) * Math.PI * 2 - Math.PI / 2)) : 0;
      bites = Math.min(BITES, Math.floor(food.t / BITE + 0.25));
      if (bites === BITES) {
        this.#food = undefined;
        mind.reach = food.reach;
      }
    }
    const half = (windowOf(size / desk.unit) * desk.unit) / 2;
    return Object.assign(Object.create(s) as Stand, {
      dip: s.dip + nod * 0.3, touched, bites,
      to: [desk.x + s.x - half, desk.y + s.y - half - this.drop * size] as [number, number],
      from: [(at.x - s.x) / size, (at.y - s.y) / size + this.drop] as [number, number],
    });
  }
}
