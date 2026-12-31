import '@fontsource-variable/instrument-sans';
import './bodies.ts';
import './bubble.css';
import { mount, petOf, pointAt, solidArt } from 'wobblekin/solid';
import type { Play, Solid } from 'wobblekin/solid';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { bounds } from '../vendor/wobblekin/src/lib/geometry.ts';
import { gaitOf, playsOf } from '../vendor/wobblekin/src/lib/pets/can.ts';
import { drive } from '../vendor/wobblekin/src/lib/solid/stage.ts';
import { desk, dish, feed, fit, focusWho, keep, kept, onAsk, onChoice, onFeed, onFocus, onServed, onTray, serve, setDish, step } from './app.ts';
import type { Desk, Pointer } from './app.ts';
import type { Choice } from './choice.ts';
import { CREATURES, creature } from './creatures.ts';
import { ate, loves } from './meals.ts';
import type { Food } from './meals.ts';
import { BITE, BITES, ROOM, Roam, windowOf } from './roam.ts';
import { rehearse, speak } from './speak.ts';

// The creature on the desktop. Its window is small, see-through and moves with it.

const calm = matchMedia('(prefers-reduced-motion: reduce)');
interface Out {
  play(what: Play): void; set(c: Choice): void; stop(): void;
  /** Where food goes, its middle, in units of the desktop. */
  table(): [number, number];
  /** The food is there: go and eat. */
  dine(at: [number, number]): void;
}
const newCanvas = () => {
  const canvas = document.createElement('canvas');
  document.body.replaceChildren(canvas);
  return canvas;
};
/** Says something above its head. */
let hush = 0;
function say(text: string, seconds = 5) {
  clearTimeout(hush);
  document.querySelector('.say')?.remove();
  document.body.append(Object.assign(document.createElement('div'), { className: 'say', textContent: text }));
  hush = window.setTimeout(() => document.querySelector('.say')?.remove(), seconds * 1000);
}

/* Food. It lies on the desktop in a window of its own */
let meal: { food: Food; at: [number, number]; bites: number } | null = null;
/** Asked for while nobody was out. */
let waiting: Food | null = null;
const plate = () => last.size * 0.62;
async function lay(food: Food) {
  if (meal) return;
  if (!out) {
    waiting = food;
    return keep({ out: true });
  }
  meal = { food, at: out.table(), bites: 0 };
  patience();
  const half = (plate() * around.unit) / 2;
  await setDish({ food, look: last.look, bites: 0, turn: Date.now() });
  await serve(plate(), [meal.at[0] - half, meal.at[1] - half]);
}
/** Whatever goes wrong, the next helping is not refused for ever. */
let patient = 0;
function patience() {
  clearTimeout(patient);
  patient = window.setTimeout(clear, 30_000);
}
void onServed(() => meal && out?.dine(meal.at));
function bitten(bites: number) {
  if (!meal || bites <= meal.bites) return;
  meal.bites = bites;
  patience();
  const { food } = meal;
  speak(last.key, 'bite');
  if (bites < BITES) return void setDish({ ...dish()!, bites });
  clear();
  keep({ meals: ate(kept(), food) });
  out?.play('cuddle');
  setTimeout(() => speak(last.key, 'glad'), 450);
  if (loves(last.key).includes(food)) setTimeout(() => out?.play('dance'), 3500);
}
function clear() {
  if (!meal) return;
  meal = null;
  serve(0).catch(console.error);
}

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
  roam.reach = c.far;
  let there = [NaN, NaN];
  const figure = drive(newCanvas(), { art, look: c.look, colors: c.colors[id] ?? {}, follow: 0, drag: false, poke: false, room: ROOM, shadow: true }, (dt, still) => {
    if (still) return null;
    const s = roam.step(dt);
    if (s.touched) speak(c.key);
    if (s.bites) bitten(s.bites);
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
  return {
    // on the side where there is more room, a little run away
    table: () => {
      const { x, y } = roam.mind.at;
      const k = roam.size;
      return [around.x + x + (x < around.wide / 2 ? 2.4 : -2.4) * k, around.y + Math.min(around.high - k * 0.4, Math.max(k * 0.4, y + k * 0.22))];
    },
    dine: ([x, y]) => roam.dine(x, y - roam.size * 0.22),
    play: (what) => roam.mind.play(what), set: (n) => { roam.reach = n.far; figure.set({ look: n.look, colors: n.colors[id] ?? {} }); }, stop: () => figure.stop(),
  };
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

  canvas.addEventListener('click', () => speak(c.key), { signal: off.signal });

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
  let chewing = 0;
  return {
    table: () => [spot[0] + w * (large ? 0.3 : 0.24), spot[1] + h * 0.72],
    dine: () => {
      let bites = 0;
      clearInterval(chewing);
      chewing = window.setInterval(() => {
        bites++;
        if (bites === BITES) clearInterval(chewing);
        else if (!large) act('tilt');
        bitten(bites);
      }, BITE * 1000);
    },
    play: (what) => act(what),
    set: (n) => set(n),
    stop() {
      ended = true;
      clearInterval(timer);
      clearInterval(chewing);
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
let around: Desk;
async function show(c: Choice) {
  const { large } = creature(c.key);
  const stays = large || c.way === 'stays' || calm.matches;
  const next = c.out ? JSON.stringify([c.key, stays, c.size]) : '';
  if (next === made) return out?.set(c);
  made = next;
  const mine = ++turn;
  clear();
  out?.stop();
  out = null;
  if (!c.out) {
    document.body.replaceChildren();
    return fit(10, 10, false);
  }
  const box: [number, number] = large ? [c.size * 3.6, c.size * 2.4] : [windowOf(c.size), windowOf(c.size)];
  await fit(...box, true);
  around = await desk();
  if (mine !== turn) return;
  out = stays ? sitter(c, around, box) : follower(c, around);
  void focusWho(creature(c.key).name);
  rehearse(c.key);
  if (waiting) {
    const food = waiting;
    waiting = null;
    setTimeout(() => void lay(food).catch(console.error), 900);
  }
}
let last = kept();
const again = (c = last) => { last = c; show(c).catch(console.error); };
void onChoice(again);
void onAsk((play) => out?.play(play as Play));
void onFeed((food) => void lay(food).catch(console.error));
let cross = 0;
void onFocus(({ is, left, what }) => {
  if (!out) return;
  const minutes = Math.ceil(left / 60);
  if (is === 'started') (say(`Focus time: ${minutes} minutes`), out.play('stretch'));
  if (is === 'done') (say('Well done! Focus time is over.', 8), out.play('dance'), speak(last.key, 'glad'));
  if (is === 'caught' && performance.now() > cross) {
    // several pages can be caught at once
    cross = performance.now() + 4000;
    say(what === 'scrolling' ? 'Enough scrolling. Back to work!' : `No ${what} now. Back to work!`, 7);
    out.play('fury');
    speak(last.key, 'cross');
  }
});
void onTray((what) => {
  if (what === 'feed') void feed(loves(kept().key)[0]);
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
