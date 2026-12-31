import '../../src/bodies.ts';
import { colorsOf, draw } from 'wobblekin';
import { PLAYS, SOLIDS, hold, mount, petOf, solidArt, suits } from 'wobblekin/solid';
import type { Play, Solid, SolidId } from 'wobblekin/solid';
import type { Stage } from 'wobblekin/creatures';
import { playsOf } from '../../vendor/wobblekin/src/lib/pets/can.ts';
import { CREATURES, HERDS, creature } from '../../src/creatures.ts';
import { FOODS, appetite, loves } from '../../src/meals.ts';
import type { Food } from '../../src/meals.ts';
import { downloads } from './downloads.ts';
import { cell } from './faces.ts';
import { run } from './runner.ts';
import type { Runner } from './runner.ts';
import { voices } from './voices.ts';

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
const PICTURES = import.meta.glob<string>('../../public/creatures/{fluffy/*,dragon,tiger,lion,phoenix,quetzal,goldfish,snake}.webp', { eager: true, query: '?url', import: 'default' });
const picture = (name: string) => Object.assign(new Image(), { src: PICTURES[`../../public/creatures/${name}.webp`], alt: '', draggable: false });
/** Runs once, shortly before an element comes into view. */
const near = (el: Element, then: () => void) => new IntersectionObserver(([e], o) => e.isIntersecting && (o.disconnect(), then()), { rootMargin: '300px' }).observe(el);
const button = (text: string, press: () => void, on?: boolean) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: press });
  if (on !== undefined) b.setAttribute('aria-pressed', String(on));
  return b;
};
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
/** A picture that comes alive, and becomes someone else when you choose another. */
function sitter(host: HTMLElement, options: Partial<Parameters<typeof mount>[1]> = {}) {
  let key = '';
  let it: Solid | null = null;
  return {
    show(id: string) {
      if (id === key) return;
      key = id;
      it?.stop();
      host.classList.remove('is-live');
      host.replaceChildren(picture(`fluffy/${id}`));
      it = live(host, id, options);
    },
    set: (o: Partial<Parameters<typeof mount>[1]>) => it?.set(o),
    play: (what: Play) => it?.play(what),
  };
}

let still = false;
const now = { key: 'cat', out: false, look: 'fluffy' as SolidId, size: mouse ? 116 : 88, far: 0.78, colors: {} as Record<string, Record<string, string>> };

/* ── The desktop at the top ── */

const desk = $('#desk');
const small = innerWidth < 640;
let pet: { key: string; it: Runner } | null = null;
let stands: HTMLElement | null = null;
function visit() {
  const looks = { look: now.look, far: now.far, colors: now.colors[now.key] ?? {} };
  if (!fast || calm.matches) {
    stands?.remove();
    stands = Object.assign(document.createElement('div'), { className: 'desk__still' });
    stands.append(picture(`fluffy/${now.key}`));
    return desk.append(stands);
  }
  if (pet?.key === now.key) return pet.it.set(looks);
  pet?.it.stop();
  const size = small ? 104 : 148;
  pet = { key: now.key, it: run(now.key, size, [desk.clientWidth * 0.52, desk.clientHeight * (small ? 0.27 : 0.6)], looks, desk) };
}
visit();
calm.addEventListener('change', () => { pet?.it.stop(); pet = null; stands?.remove(); visit(); release(); });

// the list ticks itself off as you try things; the third one is yours to tick
const ticks = all<HTMLInputElement>('.win--list input');
desk.addEventListener('pointermove', () => (ticks[0].checked = true), { once: true });
desk.addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest('label, button')) ticks[1].checked = true; });
setInterval(() => { if (ticks[0].checked && pet?.it.asleep()) ticks[3].checked = true; }, 1000);
if (!mouse) all('.win--list label span').forEach((el, i) => (el.textContent = ['Tap a spot and it goes there', 'Tap again to see it strike', 'Tick this while it is standing on it', 'Leave it alone until it falls asleep'][i]));
const clock = () => ($('#clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
clock();
setInterval(clock, 10_000);

/* ── Out on the page, when you let it ── */

let runner: Runner | null = null;
let who = '';
function release() {
  const want = now.out && fast && !calm.matches ? `${now.key} ${now.size}` : '';
  const looks = { look: now.look, far: now.far, colors: now.colors[now.key] ?? {} };
  if (want === who) return runner?.set(looks);
  who = want;
  runner?.stop();
  runner = want ? run(now.key, now.size, [innerWidth * 0.3, innerHeight * 0.5], looks) : null;
}
function choose(change: Partial<typeof now>) {
  Object.assign(now, change);
  release();
  visit();
  paint();
  eat();
  guard();
}

let beast: Stage | null = null;
const pauses = all<HTMLButtonElement>('[data-pause]');
for (const b of pauses) b.addEventListener('click', () => {
  still = !still;
  hold(still);
  beast?.hold(still);
  for (const p of pauses) {
    p.setAttribute('aria-pressed', String(still));
    p.textContent = still ? 'Play animation' : 'Pause animation';
  }
});

/* ── The app's window ── */

/** Those in sight in the list are alive. */
const arrivals = new IntersectionObserver((list) => {
  for (const { target, isIntersecting } of list) if (isIntersecting) (arrivals.unobserve(target), live(target as HTMLElement, (target as HTMLElement).dataset.id!));
}, { rootMargin: '60px' });
let group = 'All';
const tiles = CREATURES.filter((c) => !c.large).map((c) => {
  const b = button('', () => choose({ key: c.key }), false);
  const face = document.createElement('i');
  face.style.cssText = cell(c.id);
  face.dataset.id = c.id;
  b.append(face, c.name);
  if (mouse) arrivals.observe(face);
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

const portrait = sitter($('#now'), { drag: true, poke: true });
let shown = '';
let open = false;
function paint() {
  const { key } = now;
  if (!open) return;
  const colors = now.colors[key] ?? {};
  portrait.show(key);
  portrait.set({ look: now.look, colors });
  $('#name').textContent = creature(key).name;
  $('#out').textContent = now.out ? 'Call it home' : 'Let it out';
  for (const t of tiles) t.b.setAttribute('aria-pressed', String(t.c.key === key));
  $('#looks').replaceChildren(...(Object.keys(SOLIDS) as SolidId[]).map((look) => button(SOLIDS[look].label, () => choose({ look }), look === now.look)));
  if (shown === key) return;
  shown = key;
  $('#plays').replaceChildren(...(Object.keys(PLAYS) as Play[]).filter((p) => suits(p, playsOf(petOf(key)))).slice(0, 9).map((p) => button(PLAYS[p][1], () => (runner ?? portrait).play(p))));
  $('#colours').replaceChildren(...colorsOf(key).slice(0, 6).map((fill, i) => {
    const input = Object.assign(document.createElement('input'), { type: 'color', value: colors[fill] ?? fill });
    input.setAttribute('aria-label', `Colour ${i + 1}`);
    input.addEventListener('input', () => choose({ colors: { ...now.colors, [key]: { ...now.colors[key], [fill]: input.value } } }));
    return input;
  }));
}
$('#out').addEventListener('click', () => choose({ out: !now.out }));
$<HTMLInputElement>('#size').addEventListener('change', (e) => choose({ size: Number((e.target as HTMLInputElement).value), out: true }));
$<HTMLInputElement>('#far').addEventListener('input', (e) => choose({ far: Number((e.target as HTMLInputElement).value) }));
near($('.window'), () => { open = true; paint(); });

/* ── The large ones ── */

const lair = $('#lair');
const names = all<HTMLButtonElement>('[data-large]');
const ALTS: Record<string, string> = { dragon: 'A red dragon with spread wings on bare rock', tiger: 'A tiger standing in snow', lion: 'A lion on dry sand', phoenix: 'A burning phoenix in the dark', quetzal: 'A green bird with a very long tail', goldfish: 'A goldfish with long fins under water', snake: 'A coiled snake with its head up' };
let large = 'dragon';
let meet: ((id: string) => void) | undefined;
for (const b of names) b.addEventListener('click', () => {
  large = b.dataset.large!;
  for (const n of names) n.setAttribute('aria-pressed', String(n === b));
  const img = Object.assign(picture(large), { alt: ALTS[large], width: 1600, height: 1000 });
  lair.querySelector('img')!.replaceWith(img);
  lair.classList.remove('is-live');
  meet?.(large);
});
near(lair, async () => {
  if (!fast || calm.matches || !mouse) return;
  const { BEASTS, stage } = await import('wobblekin/creatures');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  lair.append(canvas);
  beast = stage(canvas, { drag: false, ready: () => lair.classList.add('is-live') });
  if (!beast) return canvas.remove();
  beast.hold(still);
  meet = (id) => beast!.show(BEASTS.find((b) => b.id === id)!, 0);
  meet(large);
  lair.addEventListener('click', () => beast!.act());
});

/* ── Food and voices ── */

const eater = sitter($('#eater'), { follow: 0.7 });
let hungry = 0.3;
let meal = 0;
let fed = '';
/** The bites, as [across, down, size] in percent, as on the desktop. */
const BITES = [[], [[84, 22, 17], [98, 40, 17], [68, 8, 14]], [[84, 22, 17], [98, 40, 17], [68, 8, 14], [66, 40, 20], [48, 22, 18], [84, 62, 20], [30, 6, 16], [96, 80, 16]]];
const drawn = (f: Food) => draw(f, { style: 'flat', motion: false, decorative: true });
const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));
async function feed(food: Food) {
  const mine = ++meal;
  const dish = $('#dish');
  dish.innerHTML = drawn(food);
  for (const bites of BITES) {
    dish.style.maskImage = bites.map(([x, y, r]) => `radial-gradient(circle at ${x}% ${y}%, transparent ${r}%, #000 calc(${r}% + 1px))`).join(', ');
    await nap(620);
    if (mine !== meal) return;
  }
  dish.replaceChildren();
  hungry = Math.min(1, hungry + (loves(now.key).includes(food) ? 0.4 : 0.25));
  $('#appetite').textContent = appetite(hungry);
  eater.play('cuddle');
}
function eat() {
  if (!open || fed === now.key) return;
  fed = now.key;
  eater.show(fed);
  hungry = 0.3;
  meal++;
  $('#dish').replaceChildren();
  $('#appetite').textContent = appetite(hungry);
  const best = loves(fed);
  $('#foods').replaceChildren(...[...best, ...(Object.keys(FOODS) as Food[]).filter((f) => !best.includes(f))].map((f) => {
    const b = button('', () => void feed(f));
    b.innerHTML = drawn(f);
    b.setAttribute('aria-label', best.includes(f) ? `${FOODS[f]}, a favourite` : FOODS[f]);
    return b;
  }));
}
near($('#care'), () => { open = true; paint(); eat(); voices($('#voices'), (id) => picture(`fluffy/${id}`)); });

/* ── Focus time ── */

const keeper = sitter($('#guard'), { follow: 1 });
function guard() {
  $('[data-who]').textContent = creature(now.key).name.toLowerCase();
  if (guarding) keeper.show(now.key);
}
let guarding = false;
near($('#focus'), () => { guarding = true; guard(); });
const times = all<HTMLButtonElement>('#times button');
for (const b of times) b.addEventListener('click', () => {
  for (const t of times) t.setAttribute('aria-pressed', String(t === b));
  $('#left').textContent = String(parseInt(b.textContent!));
  keeper.play('fury');
});

for (const el of all('[data-stand]')) near(el, () => void live(el, el.dataset.stand!, { follow: 1.4, poke: true }));

/* ── The menu on a phone ── */

const [nav, more] = [$('#nav'), $('#more')];
const menu = (on: boolean) => { nav.classList.toggle('is-open', on); more.setAttribute('aria-expanded', String(on)); };
more.addEventListener('click', () => menu(!nav.classList.contains('is-open')));
$('#menu').addEventListener('click', () => menu(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { menu(false); more.focus(); } });

void downloads();
