import { gaitOf, playsOf } from '../pets/can.ts';
import { bounds } from '../geometry.ts';
import type { Play } from './acts.ts';
import { Instinct } from './instinct.ts';
import type { Gait } from './instinct.ts';
import { stanceOf } from './stance.ts';
import { drive } from './stage.ts';
import type { Solid, SolidOptions } from './stage.ts';

// A drawing in 3D that leaves its place and runs after the pointer, over the whole page.

export interface ChaseOptions extends Omit<SolidOptions, 'follow' | 'drag' | 'poke' | 'view' | 'room' | 'shadow'> {
  /** Its height in pixels. */
  size?: number;
  /** How eagerly it follows, 1 is normal. */
  speed?: number;
  /** A ring where you click. */
  ring?: boolean;
}
export interface Chaser {
  set(options: Partial<Pick<ChaseOptions, 'look' | 'colors' | 'ink' | 'weight' | 'depth' | 'speed' | 'ring'>>): void;
  /** Ask it to do something: strike, hug, wave, yawn. See PLAYS. */
  play(what: Play): void;
  stop(): void;
}

/** Room round the drawing for tails, leaps and turns, as a share of its size. */
const ROOM = 0.55;
const GAITS: Record<string, Gait> = { hop: 'hop', squish: 'hop', tilt: 'hop', pulse: 'hop', spin: 'hop', float: 'fly', swim: 'fly', rumble: 'drive' };

export function chase({ size = 96, speed = 1, ring = true, ...options }: ChaseOptions): Chaser {
  const { art } = options;
  const box = bounds(art.marks.flatMap((k) => k.pts));
  const middle = (box.y0 + box.y1) / 2;
  const side = art.side ?? 0;
  // a duck swims in its picture, but it has legs to run on
  const swims = art.body?.motion === 'swim' && stanceOf(art.marks, side).legs.size > 0;
  const gait = swims ? 'walk' : GAITS[art.body?.motion ?? ''] ?? 'walk';
  const all = size * (1 + ROOM * 2);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  // in the top layer, so that it runs over everything, and never in the way of a click
  canvas.popover = 'manual';
  canvas.style.cssText = `position:fixed;inset:0 auto auto 0;z-index:2147483647;margin:0;border:0;padding:0;background:none;width:${all}px;height:${all}px;max-width:none;max-height:none;pointer-events:none;will-change:transform`;
  document.body.append(canvas);
  canvas.showPopover?.();

  const mind = new Instinct(innerWidth - size, innerHeight - size * 0.8, { size, speed, gait: gaitOf(art.pet) ? 'walk' : gait, wings: gaitOf(art.pet), own: playsOf(art.pet) });
  const sense = { x: NaN, y: NaN, scroll: 0, press: false, down: false, hand: undefined as -1 | 1 | undefined, wide: innerWidth, high: innerHeight };
  const off = new AbortController();
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => addEventListener(type, fn, { signal: off.signal, passive: true, capture: true });
  const point = (e: PointerEvent) => Object.assign(sense, { x: e.clientX, y: e.clientY });
  on('pointermove', point);
  on('pointerdown', (e) => {
    point(e);
    // the left button is one paw, the right button the other
    if (e.button === 1) return;
    Object.assign(sense, { press: true, down: !e.button, hand: e.button ? 1 : undefined });
    if (ring && !figure.quiet()) ripple(e.clientX, e.clientY);
  });
  for (const type of ['pointerup', 'pointercancel', 'blur'] as const) on(type, () => { sense.down = false; });
  on('wheel', (e) => { sense.scroll += e.deltaY * (e.deltaMode ? 16 : 1); });
  // a dialog that opens later would cover it
  document.addEventListener('toggle', (e) => {
    if (e.target === canvas || (e as ToggleEvent).newState !== 'open' || !canvas.isConnected) return;
    canvas.hidePopover?.();
    canvas.showPopover?.();
  }, { signal: off.signal, capture: true });

  const figure: Solid & { quiet(): boolean } = drive(canvas, { ...options, follow: 0, drag: false, poke: false, room: ROOM, shadow: true }, (dt, still) => {
    // people who asked for less motion have no one running about
    canvas.style.visibility = still ? 'hidden' : '';
    if (still) return null;
    Object.assign(sense, { wide: innerWidth, high: innerHeight });
    const known = sense.x === sense.x;
    const s = mind.step(dt, known ? sense : { ...sense, x: mind.at.x - size * 0.8, y: mind.at.y });
    [sense.scroll, sense.press] = [0, false];
    // whole device pixels keep the picture sharp
    const ratio = devicePixelRatio || 1;
    const snap = (v: number) => Math.round(v * ratio) / ratio;
    canvas.style.transform = `translate3d(${snap(s.x - all / 2)}px,${snap(s.y - all / 2 - ((middle - art.size / 2) / art.size) * size)}px,0)`;
    return {
      // one drawn from the side already looks left or right
      yaw: side ? s.heading * 0.94 - (side * Math.PI) / 2 : s.heading * 0.8,
      pitch: 0.16, twist: s.twist, dip: s.dip, lean: s.lean, lift: s.lift, tall: s.tall, wide: s.wide, shut: s.shut, mood: s.mood, asleep: s.asleep, dizzy: s.doing === 'dizzy',
      hit: s.hit < 1 && known ? { x: (sense.x - s.x) / size, y: (sense.y - s.y) / size + (middle - art.size / 2) / art.size, t: s.hit, paw: !!art.limbs } : null,
      slow: s.doing === 'sleep' && s.asleep > 3,
    };
  });
  return {
    set({ speed: pace, ring: rings, ...rest }) {
      if (pace !== undefined) mind.speed = pace;
      if (rings !== undefined) ring = rings;
      figure.set(rest);
    },
    play: (what) => mind.play(what),
    stop() {
      off.abort();
      figure.stop();
      canvas.remove();
    },
  };

  function ripple(x: number, y: number) {
    const el = document.createElement('i');
    el.setAttribute('aria-hidden', 'true');
    el.popover = 'manual';
    el.style.cssText = `position:fixed;inset:${y - 22}px auto auto ${x - 22}px;box-sizing:border-box;width:44px;height:44px;margin:0;padding:0;background:none;border:3px solid #ff4d5e;border-radius:50%;pointer-events:none;z-index:2147483646`;
    document.body.append(el);
    el.showPopover?.();
    el.animate([{ transform: 'scale(.2)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' }).onfinish = () => el.remove();
  }
}
