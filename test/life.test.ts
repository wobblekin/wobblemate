import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Desk, Pointer } from '../src/app.ts';
import { FIRST } from '../src/choice.ts';
import { CREATURES } from '../src/creatures.ts';
import { FOODS, appetite, ate, fullness, isFood, loves } from '../src/meals.ts';
import { BITES, Roam } from '../src/roam.ts';
import { RATE, hasVoice, sound, wav } from '../src/voice.ts';
import { characters } from '../vendor/wobblekin/src/lib/index.ts';

test('every creature has a voice of its own, short, clear and never cut off', () => {
  const heard = new Map<string, string>();
  for (const { key } of CREATURES) {
    assert.ok(hasVoice(key), `${key} has no voice`);
    const s = sound(key);
    const seconds = s.length / RATE;
    assert.ok(seconds > 0.15 && seconds < 2.4, `${key} takes ${seconds} s`);
    const top = s.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    assert.ok(top > 0.15 && top <= 0.901, `${key} peaks at ${top}`);
    assert.ok(Math.abs(s[0]) < 0.02 && Math.abs(s.at(-1)!) < 0.02, `${key} clicks`);
    const print = Buffer.from(s.slice(0, 9000).buffer).toString('base64');
    assert.ok(!heard.has(print), `${key} sounds like ${heard.get(print)}`);
    heard.set(print, key);
  }
});

test('a sound file says what is in it', () => {
  const file = new DataView(wav(new Float32Array([0, 1, -1, 5]), 0.5).buffer);
  assert.equal(file.byteLength, 52);
  assert.equal(file.getUint32(24, true), RATE);
  assert.deepEqual([44, 46, 48, 50].map((p) => file.getInt16(p, true)), [0, 16384, -16383, 32767]);
});

test('food fills it, favourites more, and hours later it is hungry again', () => {
  for (const { key } of CREATURES) for (const f of loves(key)) assert.ok(isFood(f), `${key} loves ${f}`);
  for (const f of Object.keys(FOODS)) assert.ok(characters.some((c) => c.id === f), f);
  const now = 1e12;
  const other = ate(FIRST, 'carrot', now).cat;
  const best = ate(FIRST, 'milk', now).cat;
  assert.ok(best.full > other.full);
  assert.equal(appetite(fullness(undefined, now)), 'Hungry');
  let c = FIRST;
  for (let i = 0; i < 9; i++) c = { ...c, meals: ate(c, 'milk', now) };
  assert.equal(fullness(c.meals.cat, now), 1);
  assert.equal(fullness(c.meals.cat, now + 9 * 36e5), 0);
  assert.equal(c.meals.dog, undefined);
});

const desk: Desk = { x: -1920, y: 0, wide: 3840, high: 1080, unit: 1 };
const at = (x: number, y: number, more: Partial<Pointer> = {}): Pointer => ({ known: true, x, y, left: false, lefts: 0, rights: 0, ...more });

test('it leaves the pointer for its food, eats all of it, and comes back', () => {
  for (const size of [56, 200]) for (const far of [0.6, 4]) for (const [x, y] of [[500, 500], [-1880, 1050], [1900, 20]]) {
    const r = new Roam(desk, size, 0, {});
    r.reach = far;
    r.feel(at(0, 500));
    for (let i = 0; i < 240; i++) r.step(1 / 60);
    r.dine(x, y);
    const bites: number[] = [];
    for (let i = 0; i < 60 * 12 && bites.at(-1) !== BITES; i++) {
      // clicks meanwhile are not for the food
      if (i === 30) r.feel(at(0, 500, { lefts: 1 }));
      const s = r.step(1 / 60);
      assert.notEqual(s.doing, 'swat');
      if (s.bites && s.bites !== bites.at(-1)) bites.push(s.bites);
    }
    assert.deepEqual(bites, [1, 2, 3], `size ${size}, food at ${x},${y}`);
    assert.equal(r.mind.reach, far);
    const s = r.step(1 / 60);
    assert.equal(s.bites, undefined);
  }
});

test('a click on it is felt, one beside it is not', () => {
  const r = new Roam(desk, 100, 0, {});
  r.feel(at(0, 500));
  for (let i = 0; i < 300; i++) r.step(1 / 60);
  r.feel(at(0, 500, { lefts: 1 }));
  assert.equal(r.step(1 / 60).touched, false);
  const { x, y } = r.mind.at;
  r.feel(at(desk.x + x, desk.y + y, { lefts: 2 }));
  assert.equal(r.step(1 / 60).touched, true);
  assert.equal(r.step(1 / 60).touched, false);
});

test('the browser helper covers what never ends, and leaves the rest alone', () => {
  new Function(readFileSync(new URL('../browser/rules.js', import.meta.url), 'utf8'))();
  const { cut, endless } = (globalThis as unknown as { wobblemate: { cut(h: string, p: string): string; endless(h: string, p: string): boolean } }).wobblemate;
  const cuts: [string, string, string][] = [
    ['www.youtube.com', '/shorts/abc', 'Shorts'], ['m.youtube.com', '/shorts', 'Shorts'], ['www.youtube.com', '/watch', ''], ['www.youtube.com', '/@shorts/videos', ''],
    ['www.instagram.com', '/reels/', 'Reels'], ['www.instagram.com', '/reel/abc/', 'Reels'], ['www.instagram.com', '/someone/reels/', 'Reels'], ['www.instagram.com', '/direct/inbox/', ''], ['www.instagram.com', '/reelsfan/', ''],
    ['www.facebook.com', '/reel/1', 'Reels'], ['www.tiktok.com', '/', 'TikTok'], ['notyoutube.com', '/shorts/abc', ''],
  ];
  for (const [host, path, what] of cuts) assert.equal(cut(host, path), what, host + path);
  const pages: [string, string, boolean][] = [
    ['www.youtube.com', '/', true], ['www.youtube.com', '/watch', false], ['www.instagram.com', '/', true], ['www.instagram.com', '/direct/inbox/', false],
    ['x.com', '/home', true], ['x.com', '/someone/status/1', false], ['www.reddit.com', '/r/pics/', true], ['www.reddit.com', '/r/pics/comments/1/a/', false], ['example.com', '/', false],
  ];
  for (const [host, path, on] of pages) assert.equal(endless(host, path), on, host + path);
});

test('the helper and the app agree on their door', () => {
  const text = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const port = text('src-tauri/src/focus.rs').match(/PORT: u16 = (\d+)/)![1];
  assert.ok(text('browser/background.js').includes(`http://127.0.0.1:${port}'`));
  // nothing but this computer
  assert.deepEqual(JSON.parse(text('browser/manifest.json')).host_permissions, ['http://127.0.0.1/*']);
});
