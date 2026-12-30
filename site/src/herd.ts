import { FIELD, height } from './land.ts';
import type { Eye } from './land.ts';
import type { Sitter } from './world.ts';

// Where everyone sits in the meadow, and where you see them from.

/** The order of the pictures in pictures/crowd.webp, ten in a row. */
export const SHEET = 'angler bat bear bee beetle bunny butterfly capybara cat caterpillar chick coral cow crab crocodile deer dinosaur dog dolphin dragonfly duck elephant firefly fish flamingo fox frog giraffe goat hamster hedgehog hippo horse hummingbird husky jellyfish kangaroo koala ladybug lion llama monkey mouse narwhal octopus ostrich otter owl panda parrot peacock pelican penguin pig pigeon pufferfish raccoon red-panda robin rooster runner-dog seahorse seal shark sheep shell sleepy-cat sloth snail sparrow spider squid squirrel starfish swan tiger toucan turtle whale woodpecker'.split(' ');
export const cell = (id: string) => {
  const i = SHEET.indexOf(id);
  return `background-position:${((i % 10) / 9) * 100}% ${(Math.floor(i / 10) / 7) * 100}%`;
};

export interface Member extends Sitter { id: string }
/** Up the hill, row after row: how far away, from where to where, how big, and who. */
const ROWS: [z: number, from: number, to: number, size: number, who: string][] = [
  [5.2, 0.4, 3.5, 1.12, 'cat bunny panda'],
  [6.6, -0.6, 5, 1.1, 'penguin fox red-panda frog'],
  [8, 0.7, 6.4, 1.1, 'duck dog hedgehog koala pig'],
  [9.9, 1.5, 8, 1.12, 'turtle hamster raccoon elephant sheep otter'],
  [11.8, 2.4, 9.6, 1.14, 'crocodile husky capybara chick lion bear snail'],
  [13.7, 3.2, 11.4, 1.16, 'dinosaur squirrel tiger hippo monkey sleepy-cat cow caterpillar'],
  [15.6, 4.2, 13, 1.2, 'swan sloth goat kangaroo mouse horse pelican rooster ladybug'],
  [17.6, 5.2, 14, 1.24, 'flamingo llama deer runner-dog toucan giraffe spider peacock ostrich'],
];
const POOL: [id: string, x: number, z: number, size: number][] = [
  ['octopus', -1.7, 6.85, 0.92], ['whale', -3.1, 6.65, 1], ['crab', -4.45, 6.75, 0.85],
  ['fish', -2.3, 8.05, 0.95], ['seal', -3.7, 8.05, 1], ['dolphin', -5.2, 7.95, 1.05], ['jellyfish', -6.6, 8.05, 1],
  ['starfish', -1.4, 9.05, 0.95], ['narwhal', -2.8, 9.45, 1.05], ['pufferfish', -4.4, 9.35, 1], ['shark', -6, 9.45, 1.1], ['angler', -7.4, 9.35, 1.05],
  ['seahorse', -0.9, 7.75, 0.85], ['squid', -5.7, 6.75, 0.9], ['shell', -8, 8.15, 0.9], ['coral', -8.1, 7.15, 0.9],
];
export const HERD: Member[] = [
  ...ROWS.flatMap(([z, from, to, size, who], row) => {
    const ids = who.split(' ');
    return ids.map((id, i) => ({ id, size, x: from + ((to - from) * i) / (ids.length - 1) + 0.16 * Math.sin(i * 7.3 + row * 2.1), z: z + 0.42 * Math.sin(i * 4.7 + row * 1.9) }));
  }),
  ...POOL.map(([id, x, z, size]) => ({ id, x, z, size, swims: true })),
];

/** They are in the air for good: the middle of their round, how wide it is, and how long it takes. */
export const FLYERS: { id: string; size: number; mid: [number, number, number]; round: [number, number, number]; time: number; from: number }[] = [
  { id: 'parrot', size: 1.25, mid: [3.4, 5.2, 12], round: [4.4, 0.7, 3.4], time: 15, from: 0.1 },
  { id: 'owl', size: 1.35, mid: [9, 7.6, 17], round: [5, 0.5, 4], time: 22, from: 0.5 },
  { id: 'butterfly', size: 0.62, mid: [2.6, 1.9, 6], round: [1.6, 0.35, 1], time: 13, from: 0.7 },
  { id: 'pigeon', size: 1.2, mid: [10.5, 9.6, 22], round: [5, 0.8, 4], time: 26, from: 0.35 },
];
/** They keep to one spot in the air. */
export const HOVER: [id: string, x: number, y: number, z: number, size: number][] = [
  ['bee', 0.5, 1.4, 5.6, 0.5], ['hummingbird', 5.6, 3.3, 9.5, 0.75], ['robin', 11.6, 8.6, 18, 1.1],
  ['bat', 13, 9.6, 21, 1.3], ['dragonfly', -2.6, 1.55, 6.6, 0.62], ['firefly', 4.9, 2.6, 7.4, 0.55], ['beetle', 7.6, 5.1, 11.5, 0.75], ['sparrow', 5.4, 8.4, 19, 1.1], ['woodpecker', 14.6, 8.6, 19.5, 1.2],
];
/** The large ones, each as wide as this. `y` is how high above the ground. */
export const LARGE: { id: string; x: number; y: number; z: number; wide: number; ratio: number; foot: number }[] = [
  { id: 'dragon', x: 7.6, y: 2.9, z: 26, wide: 15, ratio: 960 / 624, foot: 0.9 },
  { id: 'phoenix', x: -3, y: 13.5, z: 42, wide: 7.6, ratio: 515 / 581, foot: 0.5 },
  { id: 'quetzal', x: 24.5, y: 16, z: 46, wide: 8.5, ratio: 409 / 537, foot: 0.5 },
  { id: 'lion', x: -0.7, y: 0, z: 11.2, wide: 2.5, ratio: 539 / 433, foot: 0.93 },
  { id: 'tiger', x: 1.6, y: 0, z: 23, wide: 4.6, ratio: 566 / 452, foot: 0.93 },
  { id: 'snake', x: -7, y: 0, z: 12.6, wide: 1.9, ratio: 392 / 318, foot: 0.94 },
  { id: 'goldfish', x: -6.9, y: 0.2, z: 5.9, wide: 1.2, ratio: 309 / 191, foot: 0.75 },
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** On a narrow screen you stand further back and look at the hill itself. */
const narrow = (wide: number, high: number) => Math.min(1, Math.max(0, (1.45 - wide / high) / 0.95));
export function atHill(wide: number, high: number): Eye {
  const n = narrow(wide, high);
  return { x: mix(4.4, 3, n), y: 3.4, z: mix(-4.5, -8, n), yaw: mix(0.06, 0.14, n), pitch: mix(0.245, 0.27, n), lens: mix(2.3, 2.5, n) };
}
export function atField(part: number): Eye {
  return { x: FIELD - 1.6 + part * 3.2, y: 1.75 + height(FIELD, 4), z: -1, yaw: 0.03 - part * 0.06, pitch: 0.105, lens: 2.35 };
}
/** How far from the eye the one of the day walks, and how tall it is there. */
export const STAR = { z: 5.6, size: 2 };
/** They wander about by themselves, far off: how far, how tall, and between where and where, as shares of what you see. */
export const FRIENDS = [
  { id: 'elephant', z: 17.5, size: 1.75, from: 0.12, to: 0.5 },
  { id: 'penguin', z: 14, size: 1.35, from: 0.66, to: 0.95 },
  { id: 'fox', z: 11.5, size: 1.35, from: 0.05, to: 0.34 },
  { id: 'bunny', z: 9.6, size: 1.2, from: 0.58, to: 0.9 },
];
/** Whoever goes in place of a friend who is already here, as the one you chose. */
export const SPARE = 'panda';
