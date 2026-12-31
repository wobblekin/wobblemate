import { solidArt } from 'wobblekin/solid';
import type { Play, SolidId } from 'wobblekin/solid';
import { bounds } from '../../vendor/wobblekin/src/lib/geometry.ts';
import { gaitOf, playsOf } from '../../vendor/wobblekin/src/lib/pets/can.ts';
import { Instinct } from '../../vendor/wobblekin/src/lib/solid/instinct.ts';
import { drive } from '../../vendor/wobblekin/src/lib/solid/stage.ts';

// The creature that is out. It does here what it does on the desktop, and never takes a click either.

const ROOM = 0.55;
/** `room`: it stays in that element, and otherwise has the whole page. */
export interface Looks { look: SolidId; colors?: Record<string, string>; /** How far from the pointer it stops, as a share of its size. */ far: number }
export interface Runner { asleep(): boolean; /** Out of nothing, after a wait. */ grow(wait: number, ms: number): void; set(looks: Looks): void; play(what: Play): void; /** Gone at once, or after it has shrunk away. */ stop(ms?: number): void }

type Sense = { x: number; y: number; scroll: number; press: boolean; down: boolean; hand?: -1 | 1; wide: number; high: number };
export function run(id: string, size: number, from: [number, number], { far, ...looks }: Looks, room?: HTMLElement): Runner {
  const art = solidArt(id);
  const box = bounds(art.marks.flatMap((k) => k.pts));
  const drop = ((box.y0 + box.y1) / 2 - art.size / 2) / art.size;
  const all = size * (1 + ROOM * 2);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'runner';
  canvas.style.width = canvas.style.height = `${all}px`;
  (room ?? document.body).append(canvas);
  const mind = new Instinct(...from, { size, gait: 'walk', wings: gaitOf(art.pet), own: playsOf(art.pet) });
  mind.reach = far;
  const off = new AbortController();
  const sense: Sense = { x: NaN, y: NaN, scroll: 0, press: false, down: false, hand: undefined, wide: innerWidth, high: innerHeight };
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => addEventListener(type, fn, { signal: off.signal, passive: true, capture: true });
  // in a room it goes as near to the pointer as the walls let it
  const at = (e: PointerEvent) => {
    if (!room) return { x: e.clientX, y: e.clientY, inside: true };
    const b = room.getBoundingClientRect();
    const [x, y] = [e.clientX - b.left, e.clientY - b.top];
    return { x: Math.min(b.width, Math.max(0, x)), y: Math.min(b.height, Math.max(0, y)), inside: x > 0 && y > 0 && x < b.width && y < b.height };
  };
  on('pointermove', (e) => { const { x, y } = at(e); Object.assign(sense, { x, y }); });
  on('pointerdown', (e) => { const { x, y, inside } = at(e); if (inside && e.button !== 1) Object.assign(sense, { x, y, press: true, down: !e.button, hand: e.button ? 1 : undefined }); });
  for (const type of ['pointerup', 'pointercancel', 'blur'] as const) on(type, () => (sense.down = false));
  if (!room) on('wheel', (e) => (sense.scroll += e.deltaY * (e.deltaMode ? 16 : 1)));
  let seen = true;
  const eye = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
  if (room) eye.observe(room);
  // until there is a mouse it goes for a stroll
  let [spot, next] = [0, 0];
  const STROLL = room && room.clientWidth < 600 ? [[0.3, 0.27], [0.68, 0.24], [0.48, 0.3]] : [[0.62, 0.72], [0.36, 0.8], [0.8, 0.5], [0.52, 0.42]];
  let pop: { from: number; ms: number; way: 1 | -1 } | null = null;
  /** How much of its size it has: it springs up a little too far, and goes without a fuss. */
  const swell = () => {
    const { from, ms, way } = pop!;
    const t = Math.min(1, Math.max(0, (performance.now() - from) / ms));
    if (way < 0) return 1 - t * t;
    if (t === 1) pop = null;
    return 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
  };
  const figure = drive(canvas, { art, ...looks, follow: 0, drag: false, poke: false, room: ROOM, shadow: true }, (dt, still) => {
    if (still || !seen) return null;
    Object.assign(sense, room ? { wide: room.clientWidth, high: room.clientHeight } : { wide: innerWidth, high: innerHeight });
    const known = sense.x === sense.x;
    if (!known && room && performance.now() > next) [spot, next] = [(spot + 1) % STROLL.length, performance.now() + 3600];
    const goal = known ? sense : { ...sense, x: room ? STROLL[spot][0] * sense.wide : mind.at.x, y: room ? STROLL[spot][1] * sense.high : mind.at.y };
    const s = mind.step(dt, goal);
    [sense.scroll, sense.press] = [0, false];
    const ratio = devicePixelRatio || 1;
    const snap = (v: number) => Math.round(v * ratio) / ratio;
    canvas.style.transform = `translate3d(${snap(s.x - all / 2)}px,${snap(s.y - all / 2 - drop * size)}px,0)${pop ? ` scale(${swell()})` : ''}`;
    return {
      yaw: s.heading * 0.8, pitch: 0.16, twist: s.twist, dip: s.dip, lean: s.lean, lift: s.lift, tall: s.tall, wide: s.wide, shut: s.shut, mood: s.mood, asleep: s.asleep, dizzy: s.doing === 'dizzy',
      hit: s.hit < 1 && known ? { x: (sense.x - s.x) / size, y: (sense.y - s.y) / size + drop, t: s.hit, paw: !!art.limbs } : null,
      slow: s.doing === 'sleep' && s.asleep > 3,
    };
  });
  return { asleep: () => mind.at.asleep > 0, grow: (wait, ms) => { pop = { from: performance.now() + wait, ms, way: 1 }; }, set: ({ far: reach, ...l }) => { mind.reach = reach; figure.set({ colors: {}, ...l }); }, play: (what) => mind.play(what), stop: (ms = 0) => {
    off.abort();
    eye.disconnect();
    const end = () => (figure.stop(), canvas.remove());
    if (!ms) return end();
    pop = { from: performance.now(), ms, way: -1 };
    setTimeout(end, ms);
  } };
}
