import '../../src/bodies.ts';
import { colorsOf } from 'wobblekin';
import { PLAYS, SOLIDS, hold, mount, petOf, solidArt, suits } from 'wobblekin/solid';
import type { Play, Solid, SolidId } from 'wobblekin/solid';
import type { Stage } from 'wobblekin/creatures';
import { playsOf } from '../../vendor/wobblekin/src/lib/pets/can.ts';
import { CREATURES, HERDS, creature } from '../../src/creatures.ts';
import { cell } from './crowd.ts';
import { downloads } from './downloads.ts';
import { run } from './runner.ts';
import type { Runner } from './runner.ts';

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

/* ── The podium ── */

const podium = $('.podium');
const ones = all('.one');
// a phone draws the front rows, and shows pictures of the rest
for (const [i, el] of ones.entries()) if (mouse || i < 27) live(el, el.dataset.id!, { follow: 1.2 });
const spots = () => ones.map((el) => ({ el, box: el.getBoundingClientRect(), z: Number(el.style.zIndex) }));
/** Whoever is under the pointer: the one in front, and only its body. */
const under = (x: number, y: number) => spots().filter(({ el, box: b }) => !el.classList.contains('is-away') && Math.hypot((x - b.x - b.width / 2) / (b.width * 0.38), (y - b.y - b.height * 0.52) / (b.height * 0.46)) < 1).sort((a, b) => b.z - a.z)[0]?.el;
podium.addEventListener('pointermove', (e) => { podium.style.cursor = under(e.clientX, e.clientY) ? 'pointer' : ''; });
podium.addEventListener('click', (e) => {
  const el = under(e.clientX, e.clientY);
  if (!el) return;
  choose({ key: el.dataset.id!, out: true });
});

/* ── Who is out ── */

const now = { key: 'cat', out: false, look: 'fluffy' as SolidId, size: mouse ? 116 : 88, far: 0.78, colors: {} as Record<string, Record<string, string>> };
let runner: Runner | null = null;
let who = '';
function release() {
  const want = now.out && fast && !calm.matches && !still ? `${now.key} ${now.size}` : '';
  const looks = { look: now.look, far: now.far, colors: now.colors[now.key] ?? {} };
  if (want === who) return runner?.set(looks);
  who = want;
  runner?.stop();
  runner = null;
  for (const el of ones) el.classList.toggle('is-away', !!want && el.dataset.id === now.key);
  if (!want) return;
  const from = ones.find((el) => el.dataset.id === now.key)?.getBoundingClientRect();
  const seen = from && from.bottom > 0 && from.top < innerHeight;
  runner = run(now.key, now.size, seen ? [from.x + from.width / 2, from.y + from.height / 2] : [innerWidth * 0.8, innerHeight * 0.7], looks);
}
function choose(change: Partial<typeof now>) {
  Object.assign(now, change);
  release();
  paint();
}

let still = false;
const pause = $<HTMLButtonElement>('#pause');
let grand: Stage | null = null;
let top: Stage | null = null;
pause.addEventListener('click', () => {
  still = !still;
  hold(still);
  grand?.hold(still);
  top?.hold(still);
  pause.setAttribute('aria-pressed', String(still));
  pause.setAttribute('aria-label', still ? 'Let the creatures move' : 'Pause the creatures');
  release();
});
calm.addEventListener('change', release);
// the cat comes down as soon as there is a mouse to run after
if (mouse && fast) addEventListener('pointermove', () => {
  const ready = setInterval(() => {
    if (now.out || !ones.find((el) => el.dataset.id === 'cat')!.classList.contains('is-live')) return void (now.out && clearInterval(ready));
    clearInterval(ready);
    choose({ out: true });
  }, 200);
}, { once: true });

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

/* ── What they do ── */

for (const el of all('[data-play]')) near(el, () => {
  const it = live(el, el.dataset.id!, { follow: 1, room: 0.16, poke: true });
  const plays = el.dataset.play!.split(' ').filter(Boolean) as Play[];
  let i = 0;
  if (!it || !plays.length) return;
  const next = () => { if (!still && !calm.matches) it.play(plays[i++ % plays.length]); };
  setInterval(next, 3800);
  el.closest('.card')!.addEventListener('pointerenter', next);
});
for (const el of all('[data-stand]')) near(el, () => void live(el, el.dataset.stand!, { follow: 1.2, poke: true }));

/* ── The large ones ── */

const scene = $('.scene');
const tabs = all<HTMLButtonElement>('[data-large]');
const pictures = Object.fromEntries(all<HTMLImageElement>('.scene img').map((img) => [img.dataset.of!, img]));
let large = 'dragon';
let Beasts: typeof import('wobblekin/creatures').BEASTS | undefined;
function enlarge(id: string) {
  large = id;
  for (const t of tabs) t.setAttribute('aria-pressed', String(t.dataset.large === id));
  for (const [of, img] of Object.entries(pictures)) img.classList.toggle('is-on', of === id);
  scene.classList.remove('is-live');
  if (Beasts) grand?.show(Beasts.find((b) => b.id === id)!, 0);
}
for (const t of tabs) t.addEventListener('click', () => enlarge(t.dataset.large!));
near(scene, async () => {
  if (!fast) return;
  const { BEASTS, stage } = await import('wobblekin/creatures');
  Beasts = BEASTS;
  const canvas = scene.querySelector('canvas')!;
  grand = stage(canvas, { drag: false, ready: () => scene.classList.add('is-live') });
  grand?.hold(still);
  canvas.addEventListener('click', () => grand?.act());
  enlarge(large);
});
// the dragon on top of the podium is alive too, once everyone below it is
if (mouse && fast && !calm.matches) setTimeout(async () => {
  const host = $('[data-big="dragon"]');
  const { BEASTS, stage } = await import('wobblekin/creatures');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  top = stage(canvas, { backdrop: false, drag: false, ready: () => host.classList.add('is-live') });
  top?.show(BEASTS.find((b) => b.id === 'dragon')!, 0);
  top?.hold(still);
}, 6000);
