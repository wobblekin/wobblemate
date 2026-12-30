import { solidArt } from 'wobblekin/solid';
import type { Play, SolidId } from 'wobblekin/solid';
import { bounds } from '../../vendor/wobblekin/src/lib/geometry.ts';
import { gaitOf, playsOf } from '../../vendor/wobblekin/src/lib/pets/can.ts';
import { Instinct } from '../../vendor/wobblekin/src/lib/solid/instinct.ts';
import { drive } from '../../vendor/wobblekin/src/lib/solid/stage.ts';

// The creature that is out. It does here what it does on the desktop, and never takes a click either.

const ROOM = 0.55;
export interface Looks { look: SolidId; colors?: Record<string, string>; /** How far from the pointer it stops, as a share of its size. */ far: number }
export interface Runner { /** Out of nothing, after a wait. */ grow(wait: number, ms: number): void; set(looks: Looks): void; play(what: Play): void; /** Gone at once, or after it has shrunk away. */ stop(ms?: number): void }

/** Its own bit of ground: how low its middle is, where it is drawn, and what goes on while it is there. */
export interface Ground { host: HTMLElement; /** Its place in the row, nearer ones before those further off. */ layer: number; floor(x: number): number; /** Far off: drawn less often, and it glides from one drawing to the next. */ far?: boolean; each(mind: Instinct, sense: Sense): void }
type Sense = { x: number; y: number; scroll: number; press: boolean; down: boolean; hand?: -1 | 1; wide: number; high: number };
export function run(id: string, size: number, from: [number, number], { far, ...looks }: Looks, own?: Ground): Runner {
  const art = solidArt(id);
  const box = bounds(art.marks.flatMap((k) => k.pts));
  const drop = ((box.y0 + box.y1) / 2 - art.size / 2) / art.size;
  const all = size * (1 + ROOM * 2);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'runner';
  canvas.style.width = canvas.style.height = `${all}px`;
  (own?.host ?? document.body).append(canvas);
  if (own) canvas.style.zIndex = String(own.layer);
  if (own?.far) canvas.style.transition = 'transform 70ms linear';
  const mind = new Instinct(...from, { size, gait: 'walk', wings: gaitOf(art.pet), own: playsOf(art.pet) });
  mind.reach = far;
  const off = new AbortController();
  const sense: Sense = { x: NaN, y: NaN, scroll: 0, press: false, down: false, hand: undefined, wide: innerWidth, high: innerHeight };
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => addEventListener(type, fn, { signal: off.signal, passive: true, capture: true });
  on('pointermove', (e) => Object.assign(sense, { x: e.clientX, y: e.clientY }));
  on('pointerdown', (e) => { if (e.button !== 1) Object.assign(sense, { x: e.clientX, y: e.clientY, press: true, down: !e.button, hand: e.button ? 1 : undefined }); });
  for (const type of ['pointerup', 'pointercancel', 'blur'] as const) on(type, () => (sense.down = false));
  if (!own) on('wheel', (e) => (sense.scroll += e.deltaY * (e.deltaMode ? 16 : 1)));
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
    if (still || (own && !canvas.offsetParent)) return null;
    Object.assign(sense, { wide: innerWidth, high: innerHeight });
    if (own) {
      mind.at.y = own.floor(mind.at.x);
      own.each(mind, sense);
    }
    const known = sense.x === sense.x;
    const s = mind.step(dt, known ? (own ? { ...sense, y: mind.at.y - size * 0.05 } : sense) : { ...sense, x: mind.at.x, y: mind.at.y });
    [sense.scroll, sense.press] = [0, false];
    if (own) s.y = own.floor(mind.at.x);
    const ratio = devicePixelRatio || 1;
    const snap = (v: number) => Math.round(v * ratio) / ratio;
    canvas.style.transform = `translate3d(${snap(s.x - all / 2)}px,${snap(s.y - all / 2 - drop * size)}px,0)${pop ? ` scale(${swell()})` : ''}`;
    return {
      yaw: s.heading * 0.8, pitch: 0.16, twist: s.twist, dip: s.dip, lean: s.lean, lift: s.lift, tall: s.tall, wide: s.wide, shut: s.shut, mood: s.mood, asleep: s.asleep, dizzy: s.doing === 'dizzy',
      hit: s.hit < 1 && known && !own ? { x: (sense.x - s.x) / size, y: (sense.y - s.y) / size + drop, t: s.hit, paw: !!art.limbs } : null,
      slow: !!own?.far || (s.doing === 'sleep' && s.asleep > 3),
    };
  });
  return { grow: (wait, ms) => { pop = { from: performance.now() + wait, ms, way: 1 }; }, set: ({ far: reach, ...l }) => { mind.reach = reach; figure.set({ colors: {}, ...l }); }, play: (what) => mind.play(what), stop: (ms = 0) => {
    off.abort();
    const end = () => (figure.stop(), canvas.remove());
    if (!ms) return end();
    pop = { from: performance.now(), ms, way: -1 };
    setTimeout(end, ms);
  } };
}
