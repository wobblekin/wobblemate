import '@fontsource-variable/instrument-sans';
import './home.css';
import './bodies.ts';
import { colorsOf } from 'wobblekin';
import { PLAYS, SOLIDS, mount, petOf, solidArt, suits } from 'wobblekin/solid';
import type { Play, Solid, SolidId } from 'wobblekin/solid';
import { playsOf } from '../vendor/wobblekin/src/lib/pets/can.ts';
import { askFor, installHelper, keep, kept, onChoice, onUpdate, pointerHelp, updateNow, updateState } from './app.ts';
import type { Update } from './app.ts';
import { SIZES } from './choice.ts';
import type { Choice } from './choice.ts';
import { CREATURES, HERDS, SCENE, creature } from './creatures.ts';
import pkg from '../package.json' with { type: 'json' };

// The window where you choose who comes along.

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (text: string, press: () => void, on?: boolean) => {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: press });
  if (on !== undefined) b.setAttribute('aria-pressed', String(on));
  return b;
};

/* Who there is */
let group = 'All';
const tiles = CREATURES.map((c) => {
  const b = button('', () => keep({ key: c.key, out: true, coat: 0 }), false);
  b.append(Object.assign(document.createElement('img'), { src: c.picture, alt: '', loading: 'lazy', className: c.large ? 'large' : '' }), c.name);
  b.dataset.group = c.group;
  $('grid').append(b);
  return { b, c };
});
const find = $<HTMLInputElement>('find');
function filter() {
  const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
  let some = false;
  for (const { b, c } of tiles) {
    b.hidden = !((group === 'All' || group === c.group) && words.every((w) => c.words.includes(w)));
    some ||= !b.hidden;
  }
  $('none').hidden = some;
}
function groups() {
  $('groups').replaceChildren(...['All', ...HERDS, SCENE].map((g) => button(g, () => { group = g; groups(); filter(); }, g === group)));
}
find.addEventListener('input', filter);
groups();

/* Who it is now */
let figure: { key: string; it: Solid } | null = null;
function portrait(c: Choice) {
  const { key, id, large, picture } = creature(c.key);
  if (large) {
    figure?.it.stop();
    figure = null;
    return $('now').replaceChildren(Object.assign(document.createElement('img'), { src: picture.replace('-small', ''), alt: '' }));
  }
  const colors = c.colors[id] ?? {};
  if (figure?.key === key) return figure.it.set({ look: c.look, colors });
  figure?.it.stop();
  const canvas = document.createElement('canvas');
  $('now').replaceChildren(canvas);
  figure = { key, it: mount(canvas, { art: solidArt(id), look: c.look, colors }) };
}
let shown = '';
async function colours(c: Choice) {
  const { id, large } = creature(c.key);
  if (large) {
    const { BEASTS } = await import('wobblekin/creatures');
    if (kept().key !== c.key) return;
    return $('colours').replaceChildren(...BEASTS.find((b) => b.id === id)!.coats.map((coat, i) => {
      const b = button('', () => keep({ coat: i }), i === c.coat);
      const [one, two] = Object.values(coat.colors);
      b.className = 'coat';
      b.title = coat.name;
      b.setAttribute('aria-label', coat.name);
      b.style.background = `linear-gradient(135deg, ${one} 50%, ${two} 50%)`;
      return b;
    }));
  }
  $('colours').replaceChildren(...colorsOf(id).slice(0, 7).map((fill, i) => {
    const input = Object.assign(document.createElement('input'), { type: 'color', value: c.colors[id]?.[fill] ?? fill });
    input.setAttribute('aria-label', `Colour ${i + 1}`);
    input.addEventListener('input', () => {
      const { colors } = kept();
      keep({ colors: { ...colors, [id]: { ...colors[id], [fill]: input.value } } });
    });
    return input;
  }));
}
function paint(c: Choice) {
  const now = creature(c.key);
  portrait(c);
  $('name').textContent = now.name;
  $('out').textContent = c.out ? 'Call it home' : 'Let it out';
  for (const t of tiles) t.b.setAttribute('aria-pressed', String(t.c.key === now.key));
  $('ways').hidden = $('looks-part').hidden = $('plays-part').hidden = now.large;
  $('stays-only').hidden = !now.large;
  $('ways').replaceChildren(...([['follows', 'Follows the mouse'], ['stays', 'Stays put']] as const).map(([way, label]) => button(label, () => keep({ way, out: true }), c.way === way)));
  $('looks').replaceChildren(...(Object.keys(SOLIDS) as SolidId[]).map((look) => button(SOLIDS[look].label, () => keep({ look }), c.look === look)));
  $('reset').hidden = now.large || !Object.keys(c.colors[now.id] ?? {}).length;
  $<HTMLInputElement>('size').value = String(c.size);
  // built again only for someone else, or the colour that is being picked would close
  const next = `${now.key} ${now.large && c.coat}`;
  if (next === shown) return;
  shown = next;
  void colours(c);
  $('plays').replaceChildren(...(Object.keys(PLAYS) as Play[]).filter((p) => suits(p, playsOf(petOf(now.id)))).map((p) => button(PLAYS[p][1], () => {
    if (!kept().out) figure?.it.play(p);
    void askFor(p);
  })));
}
$('out').addEventListener('click', () => keep({ out: !kept().out }));
$('reset').addEventListener('click', () => {
  const { [creature(kept().key).id]: _, ...colors } = kept().colors;
  shown = '';
  keep({ colors });
});
const size = $<HTMLInputElement>('size');
[size.min, size.max] = SIZES.map(String);
size.addEventListener('change', () => keep({ size: Number(size.value) }));
void onChoice(paint);
paint(kept());

/* Linux on Wayland hides the pointer from apps */
const HELP = {
  helper: 'GNOME does not tell apps where the mouse is. A small helper lets your creature follow it everywhere.',
  login: 'The helper is in place. Log out and in again, and your creature follows the mouse everywhere.',
  partly: 'This desktop only shows the mouse over some windows, so your creature loses sight of it now and then.',
};
async function help() {
  const what = await pointerHelp();
  $('help').hidden = !what;
  if (!what) return;
  $('help').querySelector('p')!.textContent = HELP[what];
  $('help').querySelector('button')!.hidden = what !== 'helper';
}
$('help').querySelector('button')!.addEventListener('click', async () => {
  try {
    await installHelper();
    await help();
  } catch (e) {
    $('help').querySelector('p')!.textContent = `That did not work: ${e}`;
  }
});
void help();

/* The version */
function version(u: Update) {
  const what = 'what' in u ? u.what : '';
  $('update').textContent = { idle: '', checking: 'Looking for updates…', latest: 'Up to date', loading: `Loading ${what}…`, ready: `${what} is ready`, failed: 'Could not check for updates' }[u.is] || `Version ${pkg.version}`;
  $('update').title = u.is === 'failed' ? what : `Version ${pkg.version}`;
  $('update-do').textContent = u.is === 'ready' ? 'Restart now' : 'Check';
  $('update-do').hidden = u.is === 'checking' || u.is === 'loading';
}
$('update-do').addEventListener('click', () => void updateNow());
void onUpdate(version);
void updateState().then(version);
