import '../../src/bodies.ts';
import { colorsOf } from 'wobblekin';
import { PLAYS, SOLIDS, hold, mount, petOf, solidArt, suits } from 'wobblekin/solid';
import type { Play, Solid, SolidId } from 'wobblekin/solid';
import type { Stage } from 'wobblekin/creatures';
import { prepare } from '../../vendor/wobblekin/src/lib/pets/groom.ts';
import { playsOf } from '../../vendor/wobblekin/src/lib/pets/can.ts';
import { CREATURES, HERDS, creature } from '../../src/creatures.ts';
import { FRIENDS, HERD, SPARE, STAR, atField, atHill, cell } from './herd.ts';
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
const now = { key: 'cat', out: mouse && fast, look: 'fluffy' as SolidId, size: mouse ? 116 : 88, far: 0.78, colors: {} as Record<string, Record<string, string>> };

/* ── The meadow, and the sun over it ── */

const host = $('#world');
const [day, dawn] = [$('#day'), $('#dawn')];
const meadow = new Meadow($('#herd'));
const STILLS = import.meta.glob<string>('../pictures/land/*.webp', { eager: true, query: '?url', import: 'default' });
const HOURS = [9, 12, 15.5, 19, 23];
let world: World | null = null;
if (fast) try {
  world = new World($('#back'), $('#front'), !mouse);
  world.seat(HERD);
} catch (e) { console.warn(e); }
if (!world) for (const name of [...HOURS.map(String), 'dawn']) host.prepend(Object.assign(new Image(), { src: STILLS[`../pictures/land/${name}.webp`], alt: '', id: `still-${name}` }));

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
/** Which of the two open places is on the screen now, what time it is there, and how far through the day you are. */
function where(): { place: Place; hour: number; part: number } {
  const high = innerHeight;
  const d = day.getBoundingClientRect();
  if (d.bottom > 4) {
    const part = clamp(-d.top / (d.height - high));
    const at = part * HOURS.length * 0.9999;
    stage = Math.min(HOURS.length - 1, Math.floor(at));
    // an hour lingers, and then the sun hurries on to the next
    const into = smooth(0.55, 1, at - stage);
    return { place: 'field', hour: HOURS[stage] + (HOURS[Math.min(stage + 1, HOURS.length - 1)] - HOURS[stage]) * into, part };
  }
  const e = dawn.getBoundingClientRect();
  if (e.top < high) return { place: 'hill', hour: 5.75 + 0.75 * clamp((high - e.top) / e.height), part: 0 };
  return { place: 'none', hour: 0, part: 0 };
}
/** The wheel goes in steps, the sun does not. */
const sky = { place: 'none' as Place, hour: 9, part: 0 };
function glide(at: ReturnType<typeof where>, gap: number) {
  const k = at.place !== sky.place || still || calm.matches ? 1 : 1 - Math.exp(-Math.min(gap, 100) / 110);
  sky.place = at.place;
  for (const what of ['hour', 'part'] as const) {
    sky[what] += (at[what] - sky[what]) * k;
    if (Math.abs(at[what] - sky[what]) < 0.002) sky[what] = at[what];
    at[what] = sky[what];
  }
}
function frame(time: number) {
  requestAnimationFrame(frame);
  const gap = time - before;
  before = time;
  const at = where();
  glide(at, gap);
  if (at.place !== place) {
    place = at.place;
    host.dataset.place = place;
    fresh = true;
    release();
    if (place === 'hill') morning();
  }
  if (place === 'none') return;
  const stop = still || calm.matches;
  const [wide, high] = [meadow.view.wide, meadow.view.high];
  const eye = place === 'field' ? atField(at.part) : atHill(wide, high);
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
    if (slow > 20 && time - born > 1800 && ++turn > 24) { turn = 0; if (!sparse) sparse = true; else if (sharp > 0.7) { sharp *= 0.84; world.size(wide, high, sharp); fresh = true; } }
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
    const name = place === 'hill' ? 'dawn' : String(HOURS[stage]);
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
    if (star || pictured.length) cast = stage ? draw() : '';
  }
  if (!still && performance.now() > swapped + 380) lead();
  // the evening falls on its fur as well
  const dusk = smooth(17, 19.5, hour) * (1 - smooth(20, 21.5, hour));
  const dark = smooth(19.5, 22, hour);
  $('#star').style.setProperty('--light', dusk + dark > 0.01 ? `brightness(${(1 - 0.12 * dusk - 0.42 * dark).toFixed(2)}) saturate(${(1 - 0.25 * dark).toFixed(2)}) sepia(${(0.22 * dusk).toFixed(2)})` : 'none');
}
let cued = '';
let nextPlay = 0;
let nth = 0;
let awake = 0;
let bed: number | undefined;
/** What it is asked to do at that hour, over and over. */
const ACTS: Play[][] = [[], ['swat', 'pounce', 'fury'], ['dance', 'hug', 'twirl', 'kiss'], ['groom', 'yawn', 'stretch', 'scratch'], []];
let star: { key: string; it: Runner } | null = null;
let friends: { it: Runner }[] = [];
let pictured: HTMLElement[] = [];
/** Who has the hour: with every new one someone else, by chance. The morning is for whoever you chose. */
let cast = '';
let swapped = 0;
const crowd = CREATURES.filter((c) => (c.group === 'Animals' || c.group === 'Birds') && c.key !== SPARE && c.key !== 'sleepycat' && !FRIENDS.some((f) => f.id === c.key)).map((c) => c.key);
/** Shuffled, and gone through to the end before anyone comes back. The next few are modelled before their turn. */
let deck: string[] = [];
function shuffle() {
  if (deck.length < 6) deck.push(...crowd.filter((k) => !deck.includes(k)).map((k) => [Math.random(), k] as const).sort((a, b) => a[0] - b[0]).map(([, k]) => k));
}
function draw(): string {
  shuffle();
  const next = deck.findIndex((k) => k !== star?.key && k !== now.key);
  const [key] = deck.splice(next, 1);
  ready();
  return key;
}
function ready() {
  if (!fast || calm.matches) return;
  shuffle();
  for (const key of deck.slice(0, 4)) {
    const { pet } = solidArt(key);
    if (pet) prepare(pet, 0.6, () => prepare(pet, 1, () => {}));
  }
}
let stood = 0;
let cameWith = '';
let opened = false;
/** Where the ground is under that pixel, at that distance, and how many pixels a step is there. */
function under(px: number, z: number): { x: number; y: number; k: number } {
  const [mid, , k] = meadow.view.at(meadow.view.eye.x, height(meadow.view.eye.x, z), z);
  const x = meadow.view.eye.x + (px - mid) / k;
  return { x, y: meadow.view.at(x, height(x, z), z)[1], k };
}
/** Who walks where, for the grass before their feet. */
const steps = new Map<string, { x: number; z: number; size: number }>();
function treads(id: string, px: number, z: number, size: number) {
  const { x } = under(px, z);
  steps.set(id, { x, z, size });
  if (world) world.walkers = [...steps.values()];
  world?.touch([x, z + 0.15], size * 0.28, 0.28);
}
function lead() {
  const want = place === 'field' ? cast || now.key : '';
  const looks = { look: now.look, far: 0.5, colors: now.colors[want] ?? {} };
  const how = `${want} ${now.look} ${JSON.stringify(looks.colors)}`;
  if (how === cued) return;
  cued = how;
  if (star && star.key === want) return star.it.set(looks);
  // the friends stay when only the big one changes
  const others = FRIENDS.map((f) => ({ ...f, id: f.id === want ? SPARE : f.id }));
  const company = want && others.map((f) => f.id).join();
  const swap = !!star?.key && !!want;
  swapped = performance.now();
  star?.it.stop(swap ? 150 : 0);
  star = null;
  bed = undefined;
  const same = company === cameWith && !!friends.length;
  cameWith = company;
  if (!same) for (const f of friends) f.it.stop();
  if (!same) friends = [];
  for (const el of pictured) el.remove();
  pictured = [];
  if (!same) {
    steps.clear();
    if (world) world.walkers = [];
  }
  if (!want) return;
  meadow.view.look(atField(0));
  const tall = Math.round(Math.min(under(0, STAR.z).k * STAR.size, innerWidth * 0.62));
  if (!fast || calm.matches) {
    const stands = (id: string, px: number, z: number, high: number) => {
      const el = Object.assign(document.createElement('div'), { className: 'star' });
      el.append(Object.assign(new Image(), { src: PICTURES[`../../public/creatures/fluffy/${id}.webp`], alt: '' }));
      el.style.cssText = `width:${high}px;left:${px}px;top:${under(px, z).y - high * 0.93}px;z-index:${Math.round(100 - z)}`;
      $('#star').append(el);
      pictured.push(el);
    };
    for (const f of others) stands(f.id, innerWidth * (f.from + f.to) / 2, f.z, Math.round(under(0, f.z).k * f.size));
    return stands(want, innerWidth * 0.5, STAR.z, tall);
  }
  // the first time it comes running in from the side
  stood = opened ? clamp(stood, innerWidth * 0.1, innerWidth * 0.9) : -tall * 0.6;
  const it = run(want, tall, [stood, 0], looks, {
    host: $('#star'),
    layer: Math.round(100 - STAR.z),
    floor: (px) => under(px, STAR.z).y - tall * 0.43,
    each(mind, sense) {
      const time = performance.now() / 1000;
      if (sense.press) awake = time + 7;
      if (sense.x !== sense.x) sense.x = pointer.x;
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
      stood = mind.at.x;
      opened = true;
      treads('star', stood, STAR.z, tall / under(0, STAR.z).k);
    },
  });
  if (swap) it.grow(90, 380);
  if (!opened) setTimeout(ready, 1500);
  star = { key: want, it };
  if (same) return;
  friends = others.map((f, i) => {
    const high = Math.round(under(0, f.z).k * f.size);
    let [goal, next] = [innerWidth * (i % 2 ? f.to : f.from), 0];
    return { it: run(f.id, high, [innerWidth * (f.from + f.to) / 2, 0], { look: 'fluffy', far: 0.42 }, {
      host: $('#star'),
      layer: Math.round(100 - f.z),
      far: true,
      floor: (px) => under(px, f.z).y - high * 0.43,
      each(mind, sense) {
        const time = performance.now() / 1000;
        if (time > next) {
          // off to another spot, a stop on the way, and at night they stay where they are
          if (next && stage < 4) goal = innerWidth * (f.from + (f.to - f.from) * Math.random());
          next = time + 3.5 + Math.random() * 5;
        }
        Object.assign(sense, { x: goal, press: false, down: false });
        treads(f.id, mind.at.x, f.z, f.size);
      },
    }) };
  });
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
const free = (e: Event) => place === 'hill' && !(e.target as Element).closest('a, button, .sheet, .nav, .eyes, .dawn__foot > *');
addEventListener('click', (e) => {
  const one = free(e) && meadow.under(e.clientX, e.clientY);
  if (one) choose({ key: one.id, out: true });
});
if (mouse) addEventListener('pointermove', (e) => { document.body.style.cursor = free(e) && meadow.under(e.clientX, e.clientY) ? 'pointer' : ''; }, { passive: true });

const pause = $<HTMLButtonElement>('#pause');
let top: Stage | null = null;
pause.addEventListener('click', () => {
  still = !still;
  hold(still);
  top?.hold(still);
  pause.setAttribute('aria-pressed', String(still));
  pause.setAttribute('aria-label', still ? 'Play the animation' : 'Pause the animation');
  release();
});
calm.addEventListener('change', release);

/* ── Everyone on the hill, when the sun comes up ── */

let risen = false;
function morning() {
  if (risen) return;
  risen = true;
  if (!calm.matches) { host.classList.add('rises'); setTimeout(() => host.classList.remove('rises'), 3600); }
  if (!fast) return;
  turns(14);
  // the nearest first; a phone draws those, and shows pictures of the rest
  const sitting = meadow.small.filter((o) => !o.el.classList.contains('flies')).sort((a, b) => a.z - b.z);
  const alive = sitting.slice(0, mouse ? 80 : 20).map((o) => live(o.el, o.id, { follow: 1.2 }));
  if (!mouse || calm.matches) return;
  meadow.fly();
  // whoever hangs in the air beats its wings
  const wings = meadow.small.map((o) => o.bob ? alive[sitting.indexOf(o)] ?? null : null).filter((it) => it !== null);
  let beat = 0;
  setInterval(() => { if (place === 'hill' && !still && !calm.matches) wings[beat++ % wings.length]?.play('fly'); }, 620);
  // the dragon behind the hill is alive too, if the computer has power to spare
  setTimeout(async () => {
    if (slow > 18 || place !== 'hill') return;
    const lair = meadow.large.find((o) => o.id === 'dragon')!.el;
    const { BEASTS, stage: theatre } = await import('wobblekin/creatures');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    lair.append(canvas);
    top = theatre(canvas, { backdrop: false, drag: false, ready: () => lair.classList.add('is-live') });
    top?.show(BEASTS.find((b) => b.id === 'dragon')!, 0);
    top?.hold(still);
  }, 5000);
}
size();
new ResizeObserver(() => { size(); if (place === 'field') { const key = star?.key; if (star) star.key = ''; cued = cameWith = ''; if (key || pictured.length) lead(); } }).observe(host);
requestAnimationFrame(frame);

/* ── The bar at the top comes back when you go up ── */

const nav = $('.nav');
let last = 0;
addEventListener('scroll', () => {
  const y = scrollY;
  if (Math.abs(y - last) < 6 && y > 40) return;
  // white over the meadow, dark over the sheets
  nav.classList.toggle('is-top', day.getBoundingClientRect().bottom >= innerHeight || dawn.getBoundingClientRect().top < 40);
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

