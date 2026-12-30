import { Instinct } from '../vendor/wobblekin/src/lib/solid/instinct.ts';
import type { Sense, Stand } from '../vendor/wobblekin/src/lib/solid/instinct.ts';
import type { Desk, Pointer } from './app.ts';

/** Room round a creature for tails, leaps and turns, as a share of its size: the same as on a web page. */
export const ROOM = 0.55;
export const windowOf = (size: number) => Math.ceil(size * (1 + ROOM * 2));

/** Turns what the desktop says about the pointer into what a creature notices, and what it wants into a place for its window. */
export class Roam {
  desk: Desk;
  size: number;
  mind: Instinct;
  #pointer?: Pointer;
  #press = 0;
  #hand?: -1 | 1;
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
  get known() {
    return !!this.#pointer?.known;
  }
  step(dt: number): Stand & { to: [number, number]; from: [number, number] } {
    const { desk, size, mind } = this;
    const p = this.#pointer;
    // while nobody says where the pointer is, it minds its own business
    const at = p?.known ? { x: p.x - desk.x, y: p.y - desk.y } : { x: mind.at.x - size * 0.8, y: mind.at.y };
    const sense: Sense = { ...at, scroll: 0, press: !!this.#press, hand: this.#hand, down: !!p?.known && p.left, wide: desk.wide, high: desk.high };
    this.#press = 0;
    const s = mind.step(dt, sense);
    const half = (windowOf(size / desk.unit) * desk.unit) / 2;
    return Object.assign(Object.create(s) as Stand, {
      to: [desk.x + s.x - half, desk.y + s.y - half - this.drop * size] as [number, number],
      from: [(at.x - s.x) / size, (at.y - s.y) / size + this.drop] as [number, number],
    });
  }
}
