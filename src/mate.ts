import './bodies.ts';
import { mount, petOf, pointAt, solidArt } from 'wobblekin/solid';
import type { Play, Solid } from 'wobblekin/solid';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { bounds } from '../vendor/wobblekin/src/lib/geometry.ts';
import { gaitOf, playsOf } from '../vendor/wobblekin/src/lib/pets/can.ts';
import { drive } from '../vendor/wobblekin/src/lib/solid/stage.ts';
import { desk, fit, keep, kept, onAsk, onChoice, onTray, step } from './app.ts';
import type { Desk, Pointer } from './app.ts';
import type { Choice } from './choice.ts';
import { CREATURES, creature } from './creatures.ts';
import { ROOM, Roam, windowOf } from './roam.ts';

// The creature on the desktop. Its window is small, see-through and moves with it.

const calm = matchMedia('(prefers-reduced-motion: reduce)');
interface Out { play(what: Play): void; set(c: Choice): void; stop(): void }
const newCanvas = () => {
  const canvas = document.createElement('canvas');
  document.body.replaceChildren(canvas);
  return canvas;
};
/** One question at a time: a slow answer must not start a queue. */
let asking = false;
function ask(now: Parameters<typeof step>[0], answer: (p: Pointer) => void) {
  if (asking) return false;
  asking = true;
  step(now).then(answer, console.error).finally(() => (asking = false));
  return true;
}

/** Runs after the pointer, as on a web page, but over everything. It never takes a click. */
function follower(c: Choice, around: Desk): Out {
  const { id } = creature(c.key);
  const art = solidArt(id);
  const box = bounds(art.marks.flatMap((k) => k.pts));
  const drop = ((box.y0 + box.y1) / 2 - art.size / 2) / art.size;
  const roam = new Roam(around, c.size, drop, { gait: 'walk', wings: gaitOf(art.pet), own: playsOf(art.pet) });
  roam.mind.reach = c.far;
  let there = [NaN, NaN];
  const figure = drive(newCanvas(), { art, look: c.look, colors: c.colors[id] ?? {}, follow: 0, drag: false, poke: false, room: ROOM, shadow: true }, (dt, still) => {
    if (still) return null;
    const s = roam.step(dt);
    const slow = s.doing === 'sleep' && s.asleep > 3;
    // the window only moves by whole pixels, and not at all while it stands
    const to = s.to.map(Math.round) as [number, number];
    const moves = to[0] !== there[0] || to[1] !== there[1];
    if (ask({ ...(moves ? { to } : {}), slow }, (p) => roam.feel(p)) && moves) there = to;
    return {
      yaw: s.heading * 0.8, pitch: 0.16, twist: s.twist, dip: s.dip, lean: s.lean, lift: s.lift, tall: s.tall, wide: s.wide, shut: s.shut, mood: s.mood, asleep: s.asleep, dizzy: s.doing === 'dizzy',
      hit: s.hit < 1 && roam.known ? { x: s.from[0], y: s.from[1], t: s.hit, paw: !!art.limbs } : null, slow,
    };
  });
  return { play: (what) => roam.mind.play(what), set: (n) => { roam.mind.reach = n.far; figure.set({ look: n.look, colors: n.colors[id] ?? {} }); }, stop: () => figure.stop() };
}

/** Stays where it was put, looks at the pointer, does something when clicked, and can be dragged elsewhere. */
function sitter(c: Choice, around: Desk, [wide, high]: [number, number]): Out {
  const { id, large } = creature(c.key);
  const canvas = newCanvas();
  const [w, h] = [wide * around.unit, high * around.unit];
  // a screen may be gone since last time
  const inside = ([x, y]: [number, number]): [number, number] => [Math.min(around.x + around.wide - w / 2, Math.max(around.x - w / 2, x)), Math.min(around.y + around.high - h / 2, Math.max(around.y, y))];
  let spot = inside(c.spot ?? [around.x + around.wide - w * 1.1, around.y + around.high - h * 1.15]);
  let place = true;
  let held = false;
  let touch: boolean | undefined;
  let ended = false;
  const window_ = getCurrentWindow();
  const off = new AbortController();
  let press: [number, number] | null = null;
  canvas.addEventListener('pointerdown', (e) => { if (!e.button) press = [e.clientX, e.clientY]; }, { signal: off.signal });
  canvas.addEventListener('pointerup', () => (press = null), { signal: off.signal });
  canvas.addEventListener('pointermove', (e) => {
    if (!press || !e.buttons || Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 5) return;
    [press, held] = [null, true];
    void window_.startDragging();
  }, { signal: off.signal });
  let settled = 0;
  const moved = window_.onMoved(({ payload: at }) => {
    if (!held) return;
    // it comes to rest when no move follows
    clearTimeout(settled);
    settled = window.setTimeout(async () => {
      const k = around.unit === 1 ? await window_.scaleFactor() : 1; // points on macOS, pixels elsewhere
      const pixels = navigator.platform.startsWith('Mac') ? k : 1;
      spot = [at.x / pixels, at.y / pixels];
      held = false;
      keep({ spot });
    }, 400);
  });

  let small: Solid | undefined;
  let set = (_: Choice) => {};
  let act = (_?: Play) => {};
  let end = () => {};
  if (large) void import('wobblekin/creatures').then(({ BEASTS, stage }) => {
    if (ended) return;
    const beast = BEASTS.find((b) => b.id === id)!;
    const it = stage(canvas, { backdrop: false, drag: false });
    it?.show(beast, Math.min(c.coat, beast.coats.length - 1));
    canvas.addEventListener('click', () => it?.act(), { signal: off.signal });
    act = () => it?.act();
    set = (n) => it?.coat(Math.min(n.coat, beast.coats.length - 1));
    end = () => it?.stop();
  });
  else {
    small = mount(canvas, { art: solidArt(id), look: c.look, colors: c.colors[id] ?? {}, drag: false, room: ROOM, shadow: true });
    act = (what) => what && small!.play(what);
    set = (n) => small!.set({ look: n.look, colors: n.colors[id] ?? {} });
    end = () => small!.stop();
  }
  const look = (p: Pointer) => {
    if (!p.known || held) return;
    const [x, y] = [(p.x - spot[0]) / around.unit, (p.y - spot[1]) / around.unit];
    if (large) dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y }));
    else pointAt(document, x, y);
    // only its body takes clicks: what is behind the empty corners stays in reach
    const on = Math.hypot((x - wide / 2) / (wide * 0.33), (y - high * 0.55) / (high * 0.4)) < 1;
    touch = on;
  };
  let told: boolean | undefined;
  const timer = setInterval(() => {
    const next = touch ?? true;
    const sent = ask({ ...(place ? { to: spot } : {}), ...(next !== told ? { touch: next } : {}), slow: false }, look);
    if (sent) [place, told] = [false, next];
  }, 40);
  return {
    play: (what) => act(what),
    set: (n) => set(n),
    stop() {
      ended = true;
      clearInterval(timer);
      clearTimeout(settled);
      off.abort();
      void moved.then((un) => un());
      end();
    },
  };
}

let out: Out | null = null;
/** What it was made from. The rest can change while it is out. */
let made = '';
let turn = 0;
async function show(c: Choice) {
  const { large } = creature(c.key);
  const stays = large || c.way === 'stays' || calm.matches;
  const next = c.out ? JSON.stringify([c.key, stays, c.size]) : '';
  if (next === made) return out?.set(c);
  made = next;
  const mine = ++turn;
  out?.stop();
  out = null;
  if (!c.out) {
    document.body.replaceChildren();
    return fit(10, 10, false);
  }
  const box: [number, number] = large ? [c.size * 3.6, c.size * 2.4] : [windowOf(c.size), windowOf(c.size)];
  await fit(...box, true);
  const around = await desk();
  if (mine === turn) out = stays ? sitter(c, around, box) : follower(c, around);
}
let last = kept();
const again = (c = last) => { last = c; show(c).catch(console.error); };
void onChoice(again);
void onAsk((play) => out?.play(play as Play));
void onTray((what) => {
  if (what === 'toggle') keep({ out: !kept().out });
  if (what === 'surprise') {
    const small = CREATURES.filter((c) => petOf(c.id) && !c.large && c.key !== kept().key);
    keep({ key: small[Math.floor(Math.random() * small.length)].key, out: true });
  }
});
calm.addEventListener('change', () => again());
// a screen was plugged in, or its scale changed
let shape = '';
setInterval(async () => {
  if (!last.out) return;
  const now = JSON.stringify(await desk());
  if (shape && now !== shape) {
    made = '';
    again();
  }
  shape = now;
}, 5000);
again();
