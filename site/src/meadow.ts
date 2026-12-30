import { drive } from '../../vendor/wobblekin/src/lib/solid/stage.ts';
import { Mood } from '../../vendor/wobblekin/src/lib/solid/acts.ts';
import { solidArt } from 'wobblekin/solid';
import type { Solid } from 'wobblekin/solid';
import { FLYERS, HERD, HOVER, LARGE, atHill, cell } from './herd.ts';
import { View, WATER, height } from './land.ts';

// Everyone in the meadow, each in its place on the page.

const tag = (name: string, id: string, style = '') => {
  const el = document.createElement('i');
  el.className = name;
  el.dataset.id = id;
  el.style.cssText = style;
  return el;
};
interface One { el: HTMLElement; id: string; x: number; y: number; z: number; size: number; foot: number; ratio: number; bob: number; box: [number, number, number] }

export class Meadow {
  small: One[] = [];
  large: One[] = [];
  view: View;
  #flying: { it: Solid; el: HTMLElement }[] = [];
  #base = new Map<One, number>();
  host: HTMLElement;
  constructor(host: HTMLElement) {
    this.host = host;
    this.view = new View({ x: 0, y: 2, z: -1, yaw: 0, pitch: 0, lens: 2.5 }, 1, 1);
    const one = (el: HTMLElement, id: string, x: number, y: number, z: number, size: number, foot = 0.93, ratio = 1, bob = 0): One => ({ el, id, x, y, z, size, foot, ratio, bob, box: [0, 0, 0] });
    for (const m of HERD) this.small.push(one(tag(m.swims ? 'one swims' : 'one', m.id, cell(m.id)), m.id, m.x, m.swims ? WATER : height(m.x, m.z), m.z, m.size, m.swims ? 0.8 : 0.93));
    for (const [id, x, y, z, size] of HOVER) this.small.push(one(tag('one', id, cell(id)), id, x, y, z, size, 0.5, 1, 0.12));
    for (const f of FLYERS) this.small.push(one(tag('one flies', f.id, cell(f.id)), f.id, f.mid[0] + f.round[0], f.mid[1], f.mid[2], f.size, 0.5));
    for (const l of LARGE) {
      const el = tag('big', l.id);
      el.append(Object.assign(new Image(), { src: BIG[l.id], alt: '' }));
      this.large.push(one(el, l.id, l.x, height(l.x, l.z) + l.y, l.z, l.wide, l.foot, l.ratio, l.foot < 0.6 ? 0.5 : 0));
    }
    const all = [...this.small, ...this.large].sort((a, b) => b.z - a.z);
    all.forEach((o, i) => {
      o.el.style.zIndex = String(Math.round(500 - o.z * 8));
      // they come up out of the grass, the nearest first
      o.el.style.setProperty('--late', `${Math.round(200 + o.z * 55 + (i % 5) * 45)}ms`);
    });
    host.append(...all.map((o) => o.el));
  }
  /** Their pictures are as sharp as they are large where you first see them. */
  size(wide: number, high: number) {
    [this.view.wide, this.view.high] = [wide, high];
    this.view.look(atHill(wide, high, 0, false));
    for (const o of [...this.small, ...this.large]) {
      const w = Math.max(18, Math.round(this.view.at(o.x, o.y, o.z)[2] * o.size));
      this.#base.set(o, w);
      o.el.style.width = `${w}px`;
      o.el.style.height = `${w / o.ratio}px`;
    }
  }
  place(time: number, still: boolean) {
    for (const o of [...this.small, ...this.large]) {
      if (o.el.classList.contains('flies') && !still) {
        const f = FLYERS.find((k) => k.id === o.id)!;
        const [x, y, z] = way(f, time);
        [o.x, o.y, o.z] = [x, y, z];
        o.el.style.zIndex = String(Math.round(500 - z * 8));
      }
      const [px, py, k] = this.view.at(o.x, o.y + (still ? 0 : o.bob * Math.sin(time * 1.3 + o.x)), o.z);
      const w = k * o.size;
      const h = w / o.ratio;
      o.box = [px, py - h * (o.foot - 0.5), w];
      o.el.style.transform = `translate3d(${(px - w / 2).toFixed(2)}px,${(py - h * o.foot).toFixed(2)}px,0) scale(${(w / this.#base.get(o)!).toFixed(4)})`;
    }
  }
  /** Whoever is under the pointer: the one in front, and only its body. */
  under(x: number, y: number): One | undefined {
    return this.small.filter((o) => !o.el.classList.contains('is-away') && Math.hypot((x - o.box[0]) / (o.box[2] * 0.36), (y - o.box[1]) / (o.box[2] * 0.46)) < 1).sort((a, b) => a.z - b.z)[0];
  }
  /** Those in the air beat their wings, and look where they go. */
  fly() {
    for (const f of FLYERS) {
      const o = this.small.find((s) => s.id === f.id)!;
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      o.el.append(canvas);
      const mood = new Mood();
      let time = 0;
      const it = drive(canvas, { art: solidArt(f.id), look: 'fluffy', follow: 0, drag: false, poke: false, room: 0.3, shadow: false }, (dt, still) => {
        if (!canvas.offsetParent) return null;
        time = performance.now() / 1000;
        mood.aloft = !still;
        if (!still) mood.step(dt);
        const [a, b] = [way(f, time), way(f, time + 0.05)];
        const heading = Math.atan2(b[0] - a[0], -(b[2] - a[2]) * 0.6);
        o.el.classList.add('is-live');
        return { yaw: Math.max(-1.25, Math.min(1.25, heading)), pitch: 0.12, twist: 0, dip: 0.05, lean: 0, lift: 0, tall: 1, wide: 1, shut: 0, mood, asleep: 0, dizzy: false, hit: null, slow: true };
      });
      this.#flying.push({ it, el: o.el });
    }
  }
}
function way({ mid, round, time, from }: (typeof FLYERS)[number], now: number): [number, number, number] {
  const a = (now / time + from) * Math.PI * 2;
  return [mid[0] + round[0] * Math.sin(a), mid[1] + round[1] * Math.sin(a * 2.3 + 1), mid[2] + round[2] * Math.cos(a)];
}
const FILES = import.meta.glob<string>('../pictures/*.webp', { eager: true, query: '?url', import: 'default' });
const BIG: Record<string, string> = Object.fromEntries(LARGE.map((l) => [l.id, FILES[`../pictures/${l.id}.webp`]]));
