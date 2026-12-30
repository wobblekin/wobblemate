import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FIRST, revive } from '../src/choice.ts';
import { CREATURES } from '../src/creatures.ts';
import { Roam, windowOf } from '../src/roam.ts';
import type { Desk, Pointer } from '../src/app.ts';
import { BEASTS } from '../vendor/wobblekin/src/lib/beasts/index.ts';
import { PETS } from '../vendor/wobblekin/src/lib/pets/index.ts';

test('every creature of Wobblekin is here, with its picture', () => {
  assert.deepEqual(CREATURES.filter((c) => !c.large).map((c) => c.id).sort(), [...PETS].sort());
  assert.deepEqual(CREATURES.filter((c) => c.large).map((c) => [c.id, c.name]), BEASTS.map((b) => [b.id, b.name]));
  assert.equal(new Set(CREATURES.map((c) => c.key)).size, CREATURES.length);
  for (const c of CREATURES) assert.ok(existsSync(new URL(`../public/${c.picture}`, import.meta.url)), c.key);
});

test('a choice that was kept comes back, and nonsense does not', () => {
  const mine = { ...FIRST, key: 'owl', way: 'stays' as const, size: 80, spot: [5, 6] as [number, number] };
  assert.deepEqual(revive(JSON.stringify(mine)), mine);
  for (const bad of [null, '', '{', 'null', '{"key":"unicorn","size":"x","colors":3}']) assert.deepEqual(revive(bad), FIRST);
  assert.equal(revive('{"size":9999}').size, 200);
});

/** Two screens, the second one to the left, and twice as many pixels as points. */
const desk: Desk = { x: -1920, y: 0, wide: 3840, high: 1080, unit: 2 };
const at = (x: number, y: number, more: Partial<Pointer> = {}): Pointer => ({ known: true, x, y, left: false, lefts: 0, rights: 0, ...more });
const run = (r: Roam, seconds: number) => { let s = r.step(1 / 60); for (let i = 0; i < seconds * 60; i++) s = r.step(1 / 60); return s; };

test('it comes to the pointer on any screen, and its window with it', () => {
  const r = new Roam(desk, 100, 0, {});
  for (const [x, y] of [[-1500, 500], [1200, 700]]) {
    r.feel(at(x, y));
    const { to } = run(r, 4);
    const half = windowOf(100);
    const far = Math.hypot(to[0] + half - x, to[1] + half - y);
    assert.ok(far > 80 && far < 320, `${far} from the pointer`);
  }
});

test('it keeps the distance you choose, also in a corner, and settles there', () => {
  for (const size of [56, 128, 200]) for (const far of [0.6, 0.78, 2, 4]) for (const [x, y] of [[0, 500], [-1900, 20], [1900, 1060], [0, 10], [-1500, 540]]) {
    const r = new Roam(desk, size, 0, {});
    r.mind.reach = far;
    r.feel(at(x, y));
    const { to, doing } = run(r, 20);
    const half = windowOf(size);
    const off = Math.hypot(to[0] + half - x, to[1] + half - y) / (size * 2);
    assert.ok(off > far * 0.6 && off < far * 1.35, `${off} instead of ${far}, size ${size}, at ${x},${y}`);
    assert.equal(doing, 'sleep', `size ${size}, ${far} away, at ${x},${y}`);
  }
});

test('a click between two frames is felt once', () => {
  const r = new Roam(desk, 100, 0, {});
  r.feel(at(0, 500));
  run(r, 4);
  r.feel(at(0, 500, { lefts: 1 }));
  assert.equal(r.step(1 / 60).doing, 'swat');
  run(r, 1);
  r.feel(at(0, 500, { lefts: 1 }));
  assert.notEqual(r.step(1 / 60).doing, 'swat');
});

test('it stays where it is while the pointer is unknown', () => {
  const r = new Roam(desk, 100, 0, {});
  const a = run(r, 1).to;
  r.feel(at(99, 99, { known: false }));
  const b = run(r, 3).to;
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 5);
});

test('updates are signed, and come over a safe line', () => {
  const { bundle, plugins } = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'));
  assert.equal(bundle.createUpdaterArtifacts, true);
  assert.ok(plugins.updater.pubkey.length > 100);
  for (const e of plugins.updater.endpoints) assert.match(e, /^https:\/\//);
});
