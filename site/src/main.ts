import '../../src/bodies.ts';
import { colorsOf } from 'wobblekin';
import { PLAYS, SOLIDS, hold, mount, petOf, solidArt, suits } from 'wobblekin/solid';
import type { Play, Solid, SolidId } from 'wobblekin/solid';
import type { Stage } from 'wobblekin/creatures';
import { playsOf } from '../../vendor/wobblekin/src/lib/pets/can.ts';
import { CREATURES, HERDS, creature } from '../../src/creatures.ts';
import { HERD, STAR, atField, atHill, cell } from './herd.ts';
import { downloads } from './downloads.ts';
import { height } from './land.ts';
import { jelly } from './jelly.ts';
import { Meadow } from './meadow.ts';
import { turns } from '../../vendor/wobblekin/src/lib/solid/stage.ts';
import { run } from './runner.ts';
import type { Runner } from './runner.ts';
import { World } from './world.ts';

const $ = <T extends Element = HTMLElement>(what: string) => document.querySelector<T>(what)!;
const all = <T extends Element = HTMLElement>(what: string) => [...document.querySelectorAll<T>(what)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** A mouse to follow, and a computer to draw everyone at once. */
const mouse = !matchMedia('(pointer: coarse)').matches;
/** Without a graphics card the processor would have to draw everyone, and the page would crawl: then there are pictures. */
const fast = (() => {
  const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!g) return false;
  // some browsers do not own up to it, but the name of what draws gives it away
  const name = String(g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER));
  g.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
})();
const PICTURES = import.meta.glob<string>('../../public/creatures/fluffy/*.webp', { eager: true, query: '?url', import: 'default' });
void downloads();
if (mouse && !calm.matches) all('.jelly').forEach(jelly);

/** Runs once, shortly before an element comes into view. */
const near = (el: Element, then: () => void) => new IntersectionObserver(([e], o) => e.isIntersecting && (o.disconnect(), then()), { rootMargin: '300px' }).observe(el);
/** A canvas over a picture. The picture goes when the first drawing is there. */
function live(host: HTMLElement, id: string, options: Partial<Parameters<typeof mount>[1]> = {}): Solid | null {
  if (!fast) return null;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const fresh = [canvas.width, canvas.height].join();
  const it = mount(canvas, { art: solidArt(id), look: 'fluffy', drag: false, poke: false, shadow: true, ...options });
  const look = setInterval(() => {
    if ([canvas.width, canvas.height].join() === fresh) return;
    clearInterval(look);
    host.classList.add('is-live');
  }, 120);
  return it;
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

let still = false;
const now = { key: 'cat', out: false, look: 'fluffy' as SolidId, size: mouse ? 116 : 88, far: 0.78, colors: {} as Record<string, Record<string, string>> };

/* ── The meadow, and the sun over it ── */

const host = $('#world');
const [hill, day, dawn] = [$('#hill'), $('#day'), $('#dawn')];
const meadow = new Meadow($('#herd'));
const STILLS = import.meta.glob<string>('../pictures/land/*.webp', { eager: true, query: '?url', import: 'default' });
const HOURS = [9, 12, 15.5, 18.65, 23];
let world: World | null = null;
if (fast) try {
  world = new World($('#back'), $('#front'), !mouse);
  world.seat(HERD);
} catch (e) { console.warn(e); }
if (!world) for (const name of ['hill', ...HOURS.map(String), 'dawn']) host.prepend(Object.assign(new Image(), { src: STILLS[`../pictures/land/${name}.webp`], alt: '', id: `still-${name}` }));

type Place = 'hill' | 'field' | 'none';
let place: Place = 'none';
let sharp = Math.min(devicePixelRatio || 1, 1.5);
let stage = 0;
const pointer = { x: NaN, y: NaN, moved: false };
addEventListener('pointermove', (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY, moved: true }), { passive: true });
const size = () => {
  const [wide, high] = [host.clientWidth, host.clientHeight];
  sharp = Math.min(sharp, Math.sqrt((mouse ? 1.7e6 : 1.2e6) / (wide * high)));
  world?.size(wide, high, sharp);
  meadow.size(wide, high);
  fresh = true;
};
let fresh = true;
let seen = '';
let before = 0;
let slow = 0;
let turn = 0;
const born = performance.now();
/** Which of the three open places is on the screen now, and how far through it you are. */
function where(): { place: Place; hour: number; part: number; close: boolean } {
  const high = innerHeight;
  const box = (el: Element) => el.getBoundingClientRect();
  const h = box(hill);
  if (h.bottom > 4) return { place: 'hill', hour: 9.4, part: clamp(-h.top / h.height), close: false };
  const d = box(day);
  if (d.top < high && d.bottom > 4) {
    const part = clamp(-d.top / (d.height - high));
    const at = part * HOURS.length * 0.9999;
    stage = Math.min(HOURS.length - 1, Math.floor(at));
    // an hour lingers, and then the sun hurries on to the next
    const into = smooth(0.62, 1, at - stage);
    return { place: 'field', hour: HOURS[stage] + (HOURS[Math.min(stage + 1, HOURS.length - 1)] - HOURS[stage]) * into, part, close: false };
  }
  const e = box(dawn);
  if (e.top < high) return { place: 'hill', hour: 5.75 + 0.75 * clamp((high - e.top) / e.height), part: 0, close: true };
  return { place: 'none', hour: 0, part: 0, close: false };
}
function frame(time: number) {
  requestAnimationFrame(frame);
  const gap = time - before;
  before = time;
  const at = where();
  if (at.place !== place) {
    place = at.place;
    host.dataset.place = place;
    fresh = true;
    release();
  }
  if (place === 'none') return;
  const stop = still || calm.matches;
  const [wide, high] = [meadow.view.wide, meadow.view.high];
  const eye = place === 'field' ? atField(at.part) : atHill(wide, high, at.part, at.close);
  // you lean a little to where the mouse is
  if (mouse && !stop && pointer.x === pointer.x) {
    lean[0] += ((pointer.x / wide - 0.5) - lean[0]) * Math.min(1, gap / 500);
    lean[1] += ((pointer.y / high - 0.5) - lean[1]) * Math.min(1, gap / 500);
    eye.x += lean[0] * 0.5;
    eye.y -= lean[1] * 0.16;
  }
  meadow.view.look(eye);
  const key = [place, at.hour.toFixed(3), eye.x.toFixed(4), eye.y.toFixed(4), eye.z.toFixed(4), eye.pitch.toFixed(4)].join();
  if (place === 'hill' && (!stop || fresh || key !== seen)) meadow.place(time / 1000, stop);
  if (place === 'field') tell(at.hour);
  if (world) {
    // a slow computer gets a coarser meadow, and if that is not enough a calmer one
    if (gap < 250) slow += (gap - slow) * 0.04;
    if (slow > 21 && time - born > 6000 && ++turn > 60) { turn = 0; if (!sparse) sparse = true; else if (sharp > 0.7) { sharp *= 0.84; world.size(wide, high, sharp); fresh = true; } }
    if (stop && !fresh && key === seen) return;
    if (sparse && !fresh && (skip = !skip)) return;
    const { x, y, moved } = pointer;
    if (moved && !stop && mouse) {
      const spot = meadow.view.ground(x, y);
      if (spot && spot[1] < 40) world.touch(spot, 0.45 + spot[1] * 0.035, 0.85);
      pointer.moved = false;
    }
    world.look(eye);
    world.hour = at.hour;
    world.grow = calm.matches ? 1 : clamp((time - born) / 1700);
    world.draw(stop ? 0 : Math.min(0.1, (sparse ? 2 : 1) * gap / 1000), place === 'hill');
    host.classList.add('is-drawn');
  } else {
    const name = place === 'hill' ? (at.close ? 'dawn' : 'hill') : String(HOURS[stage]);
    if (name !== seenStill) { seenStill = name; host.querySelectorAll('img[id]').forEach((img) => img.classList.toggle('is-on', img.id === `still-${name}`)); }
  }
  [seen, fresh] = [key, false];
}
const lean = [0, 0];
let sparse = false;
let skip = false;
let seenStill = '';

/* ── The day ── */

const hours = all('.hour');
let told = -1;
function tell(hour: number) {
  if (told !== stage) {
    told = stage;
    hours.forEach((el, i) => { el.classList.toggle('is-on', i === stage); el.classList.toggle('is-over', i < stage); });
    nextPlay = 0;
  }
  // the evening falls on its fur as well
  const dusk = smooth(17, 19.5, hour) * (1 - smooth(20, 21.5, hour));
  const dark = smooth(19.5, 22, hour);
  $('#star').style.setProperty('--light', dusk + dark > 0.01 ? `brightness(${(1 - 0.12 * dusk - 0.42 * dark).toFixed(2)}) saturate(${(1 - 0.25 * dark).toFixed(2)}) sepia(${(0.22 * dusk).toFixed(2)})` : 'none');
}
let nextPlay = 0;
let nth = 0;
let awake = 0;
let bed: number | undefined;
/** What it is asked to do at that hour, over and over. */
const ACTS: Play[][] = [[], ['swat', 'pounce', 'fury'], ['dance', 'hug', 'twirl', 'kiss'], ['groom', 'yawn', 'stretch', 'scratch'], []];
let star: { key: string; it: Runner } | null = null;
let starPicture: HTMLElement | null = null;
const starAt = () => meadow.view.at(meadow.view.eye.x, height(meadow.view.eye.x, STAR.z), STAR.z);
function lead() {
  const want = place === 'field' ? now.key : '';
  const looks = { look: now.look, far: 0.5, colors: now.colors[now.key] ?? {} };
  if (star?.key === want) return star.it.set(looks);
  star?.it.stop();
  star = null;
  starPicture?.remove();
  starPicture = null;
  if (world) world.walker = null;
  if (!want) return;
  const [, y, k] = starAt();
  const tall = Math.round(Math.min(k * STAR.size, innerWidth * 0.62));
  if (!fast || calm.matches) {
    starPicture = Object.assign(document.createElement('div'), { className: 'star' });
    starPicture.append(Object.assign(new Image(), { src: PICTURES[`../../public/creatures/fluffy/${want}.webp`], alt: '' }));
    starPicture.style.cssText = `width:${tall}px;top:${y - tall * 0.93}px`;
    $('#star').append(starPicture);
    return;
  }
  const it = run(want, tall, [innerWidth * 0.5, y], looks, {
    host: $('#star'),
    floor: () => starAt()[1] - tall * 0.43,
    each(mind, sense) {
      const time = performance.now() / 1000;
      if (sense.press) awake = time + 7;
      // without a mouse it goes for a stroll
      if (!mouse || sense.x !== sense.x) sense.x = innerWidth * (0.5 + 0.3 * Math.sin(time * 0.35));
      if (stage === 4 && time > awake) {
        // deep in the night a moving mouse does not wake it, only a click does
        [sense.x, sense.press] = [bed ??= mind.at.x + tall * 0.5, false];
        if (!mind.at.asleep) for (let i = 0; i < 4; i++) mind.step(0.1, { ...sense, y: mind.at.y - tall * 0.05 });
      } else bed = undefined;
      if (ACTS[stage].length && time > nextPlay && !mind.at.mood.play) {
        if (nextPlay) mind.play(ACTS[stage][nth++ % ACTS[stage].length]);
        nextPlay = time + (nextPlay ? 2.6 : 0.5);
      }
      const [mid, , k] = starAt();
      const x = meadow.view.eye.x + (mind.at.x - mid) / k;
      if (world) world.walker = { x, z: STAR.z, wide: 0.5 * STAR.size * 0.7 };
      world?.touch([x, STAR.z + 0.15], 0.55, 0.28);
    },
  });
  star = { key: want, it };
}

/* ── Who is out ── */

let runner: Runner | null = null;
let who = '';
function release() {
  lead();
  // in the day there is one big one already
  const want = now.out && fast && !calm.matches && !still && place !== 'field' ? `${now.key} ${now.size}` : '';
  const looks = { look: now.look, far: now.far, colors: now.colors[now.key] ?? {} };
  if (want === who) return runner?.set(looks);
  who = want;
  runner?.stop();
  runner = null;
  const own = meadow.small.find((o) => o.id === now.key);
  for (const o of meadow.small) o.el.classList.toggle('is-away', !!want && o === own);
  if (!want) return;
  runner = run(now.key, now.size, own && place === 'hill' ? [own.box[0], own.box[1]] : [innerWidth * 0.8, innerHeight * 0.7], looks);
}
function choose(change: Partial<typeof now>) {
  Object.assign(now, change);
  release();
  paint();
}
// a click on someone in the grass calls them out; the words lie over the meadow, so the whole page listens
const free = (e: Event) => place === 'hill' && !(e.target as Element).closest('a, button, .sheet, .nav, .eyes, .dawn__foot');
addEventListener('click', (e) => {
  const one = free(e) && meadow.under(e.clientX, e.clientY);
  if (one) choose({ key: one.id, out: true });
});
if (mouse) addEventListener('pointermove', (e) => { document.body.style.cursor = free(e) && meadow.under(e.clientX, e.clientY) ? 'pointer' : ''; }, { passive: true });

const pause = $<HTMLButtonElement>('#pause');
let grand: Stage | null = null;
let top: Stage | null = null;
pause.addEventListener('click', () => {
  still = !still;
  hold(still);
  grand?.hold(still);
  top?.hold(still);
  pause.setAttribute('aria-pressed', String(still));
  pause.setAttribute('aria-label', still ? 'Play the animation' : 'Pause the animation');
  release();
});
calm.addEventListener('change', release);

/* ── Everyone wakes up ── */

size();
new ResizeObserver(size).observe(host);
if (!calm.matches) { host.classList.add('rises'); setTimeout(() => host.classList.remove('rises'), 3200); }
requestAnimationFrame(frame);
if (fast) {
  turns(14);
  // the nearest first; a phone draws those, and shows pictures of the rest
  const sitting = meadow.small.filter((o) => !o.el.classList.contains('flies')).sort((a, b) => a.z - b.z);
  const alive = sitting.slice(0, mouse ? 80 : 20).map((o) => live(o.el, o.id, { follow: 1.2 }));
  if (mouse && !calm.matches) meadow.fly();
  // whoever hangs in the air beats its wings
  const wings = meadow.small.map((o) => o.bob ? alive[sitting.indexOf(o)] ?? null : null).filter((it) => it !== null);
  let beat = 0;
  setInterval(() => { if (place === 'hill' && !still && !calm.matches) wings[beat++ % wings.length]?.play('fly'); }, 620);
}
// the cat comes down as soon as there is a mouse to run after
if (mouse && fast) addEventListener('pointermove', () => {
  const ready = setInterval(() => {
    if (!now.out && !meadow.small.find((o) => o.id === 'cat')!.el.classList.contains('is-live')) return;
    clearInterval(ready);
    if (!now.out && place === 'hill') setTimeout(() => !now.out && choose({ out: true }), 900);
  }, 200);
}, { once: true });
// the dragon behind the hill is alive too, once everyone before it is
if (mouse && fast && !calm.matches) setTimeout(async () => {
  if (slow > 18 || place !== 'hill') return;
  const lair = meadow.large.find((o) => o.id === 'dragon')!.el;
  const { BEASTS, stage: theatre } = await import('wobblekin/creatures');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  lair.append(canvas);
  top = theatre(canvas, { backdrop: false, drag: false, ready: () => lair.classList.add('is-live') });
  top?.show(BEASTS.find((b) => b.id === 'dragon')!, 0);
  top?.hold(still);
}, 6500);

/* ── The bar at the top comes back when you go up ── */

const nav = $('.nav');
let last = 0;
addEventListener('scroll', () => {
  const y = scrollY;
  if (Math.abs(y - last) < 6 && y > 40) return;
  nav.classList.toggle('is-top', y < 40);
  nav.classList.toggle('is-gone', y > 40 && y > last);
  last = y;
}, { passive: true });

/* ── The app's window ── */

const button = (text: string, press: () => void, on?: boolean) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: press });
  if (on !== undefined) b.setAttribute('aria-pressed', String(on));
  return b;
};
/** Those in sight in the list are alive. */
const arrivals = new IntersectionObserver((list) => {
  for (const { target, isIntersecting } of list) if (isIntersecting) (arrivals.unobserve(target), live(target as HTMLElement, (target as HTMLElement).dataset.id!));
}, { rootMargin: '60px' });
const small = CREATURES.filter((c) => !c.large);
let group = 'All';
const tiles = small.map((c) => {
  const b = button('', () => choose({ key: c.key, out: true }), false);
  const picture = document.createElement('i');
  picture.style.cssText = cell(c.id);
  b.append(picture, c.name);
  picture.dataset.id = c.id;
  if (mouse) arrivals.observe(picture);
  $('#grid').append(b);
  return { b, c };
});
const find = $<HTMLInputElement>('#find');
const [back, onward] = [$<HTMLButtonElement>('#back'), $<HTMLButtonElement>('#on')];
let page = 0;
/** As many as fit: a list that scrolls by itself would catch the wheel on its way down the page. */
function filter() {
  const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
  const found = tiles.filter(({ c }) => (group === 'All' || group === c.group) && words.every((w) => c.words.includes(w)));
  const grid = $('#grid');
  const across = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const fit = Math.max(1, across * Math.max(1, Math.floor((grid.clientHeight + 4) / 105)));
  const pages = Math.max(1, Math.ceil(found.length / fit));
  page = Math.min(page, pages - 1);
  const shown = new Set(found.slice(page * fit, (page + 1) * fit));
  for (const t of tiles) t.b.hidden = !shown.has(t);
  $('#none').hidden = !!found.length;
  $('#page').textContent = `${page + 1} of ${pages}`;
  back.disabled = !page;
  onward.disabled = page === pages - 1;
}
const groups = () => $('#groups').replaceChildren(...['All', ...HERDS].map((g) => button(g, () => { group = g; page = 0; groups(); filter(); }, g === group)));
find.addEventListener('input', () => { page = 0; filter(); });
back.addEventListener('click', () => { page--; filter(); });
onward.addEventListener('click', () => { page++; filter(); });
groups();
new ResizeObserver(filter).observe($('#grid'));

let portrait: { key: string; it: Solid | null } | null = null;
let shown = '';
let open = false;
function paint() {
  const { key } = now;
  if (!open) return;
  const colors = now.colors[key] ?? {};
  if (portrait?.key === key) portrait.it?.set({ look: now.look, colors });
  else {
    portrait?.it?.stop();
    const host = $('#now');
    host.replaceChildren(Object.assign(document.createElement('img'), { src: PICTURES[`../../public/creatures/fluffy/${key}.webp`], alt: '' }));
    host.classList.remove('is-live');
    portrait = { key, it: live(host, key, { look: now.look, colors, drag: true, poke: true }) };
  }
  $('#name').textContent = creature(key).name;
  $('#out').textContent = now.out ? 'Call it home' : 'Let it out';
  for (const t of tiles) t.b.setAttribute('aria-pressed', String(t.c.key === key));
  $('#looks').replaceChildren(...(Object.keys(SOLIDS) as SolidId[]).map((look) => button(SOLIDS[look].label, () => choose({ look, out: true }), look === now.look)));
  if (shown === key) return;
  shown = key;
  $('#plays').replaceChildren(...(Object.keys(PLAYS) as Play[]).filter((p) => suits(p, playsOf(petOf(key)))).slice(0, 9).map((p) => button(PLAYS[p][1], () => (runner ?? portrait?.it)?.play(p))));
  $('#colours').replaceChildren(...colorsOf(key).slice(0, 6).map((fill, i) => {
    const input = Object.assign(document.createElement('input'), { type: 'color', value: colors[fill] ?? fill });
    input.setAttribute('aria-label', `Colour ${i + 1}`);
    input.addEventListener('input', () => choose({ colors: { ...now.colors, [key]: { ...now.colors[key], [fill]: input.value } } }));
    return input;
  }));
}
$('#out').addEventListener('click', () => choose({ out: !now.out }));
$<HTMLInputElement>('#size').addEventListener('change', (e) => choose({ size: Number((e.target as HTMLInputElement).value), out: true }));
$<HTMLInputElement>('#far').addEventListener('input', (e) => choose({ far: Number((e.target as HTMLInputElement).value), out: true }));
near($('.window'), () => { open = true; paint(); });

for (const el of all('[data-stand]')) near(el, () => void live(el, el.dataset.stand!, { follow: 1.5, poke: true }));

/* ── The large ones ── */

const scene = $('.large__scene');
const tabs = all<HTMLButtonElement>('[data-large]');
const pictures = Object.fromEntries(all<HTMLImageElement>('.large__scene img').map((img) => [img.dataset.of!, img]));
let large = '';
let Beasts: typeof import('wobblekin/creatures').BEASTS | undefined;
function enlarge(id: string) {
  if (large === id) return;
  large = id;
  for (const t of tabs) t.setAttribute('aria-pressed', String(t.dataset.large === id));
  for (const [of, img] of Object.entries(pictures)) img.classList.toggle('is-on', of === id);
  scene.classList.remove('is-live');
  if (Beasts) grand?.show(Beasts.find((b) => b.id === id)!, 0);
}
for (const t of tabs) t.addEventListener('click', () => (large === t.dataset.large ? grand?.act() : enlarge(t.dataset.large!)));
near(scene, async () => {
  if (!fast) return enlarge('dragon');
  const { BEASTS, stage: theatre } = await import('wobblekin/creatures');
  Beasts = BEASTS;
  const canvas = scene.querySelector('canvas')!;
  grand = theatre(canvas, { drag: false, shift: innerWidth > 900 ? [0.3, 0] : [0, 0.2], ready: () => scene.classList.add('is-live') });
  grand?.hold(still);
  canvas.addEventListener('click', () => grand?.act());
  enlarge('dragon');
});
