// What each creature sounds like, worked out in plain numbers like their bodies: no recordings.
// A call is a few notes. A note is a voice (harmonics shaped by a mouth), breath through the same mouth, or both.

export const RATE = 44100;
/** One value, or several that it glides through from start to end. */
type Curve = number | readonly number[];
interface Note {
  /** Seconds: when it starts and how long it takes. */
  at: number; long: number;
  /** Hertz. */
  pitch: Curve;
  /** The resonances of the mouth in hertz. Left out, it whistles. */
  mouth?: readonly Curve[];
  loud?: number;
  /** How quickly the higher harmonics fade: 1 is sharp, 2 is soft. */
  dull?: number;
  /** How much of it is breath. */
  air?: number;
  /** Rattles: times a second, and how deep. */
  rough?: readonly [number, number];
  /** Trembles: times a second, and by which share of its pitch. */
  shake?: readonly [number, number];
  /** Shares of its length to swell and to fade. */
  ease?: readonly [number, number];
}
type More = Omit<Note, 'at' | 'long' | 'pitch'>;

const at = (c: Curve, t: number) => {
  if (typeof c === 'number') return c;
  const x = Math.max(0, Math.min(1, t)) * (c.length - 1);
  const i = Math.min(c.length - 2, Math.floor(x));
  const k = (1 - Math.cos((x - i) * Math.PI)) / 2;
  return c[i] + (c[i + 1] - c[i]) * k;
};
const times = (c: Curve, k: number): Curve => (typeof c === 'number' ? c * k : c.map((v) => v * k));
const n = (from: number, long: number, pitch: Curve, more: More = {}): Note => ({ at: from, long, pitch, ...more });
/** The same call again and again. */
const again = (count: number, every: number, note: (i: number) => Note) => Array.from({ length: count }, (_, i) => { const it = note(i); return { ...it, at: it.at + i * every }; });
/** The same call from a larger or smaller body: `up` is the pitch, `head` the mouth, `slow` the time. */
const like = (notes: Note[], { up = 1, head = up, slow = 1 }: { up?: number; head?: number; slow?: number }): Note[] =>
  notes.map((v) => ({ ...v, at: v.at * slow, long: v.long * slow, pitch: times(v.pitch, up), mouth: v.mouth?.map((m) => times(m, head)) }));

const AH = [850, 1350, 2700], OO = [360, 820, 2400], EH = [600, 1900, 2800], MM = [260, 950, 2300];

/* Calls that several of them share */
const meow = [n(0, 0.72, [560, 760, 820, 700, 520], { mouth: [[300, 520, 980, 760, 400], [1500, 2500, 1900, 1250, 850], 3300], dull: 0.9, air: 0.06, shake: [6, 0.012], ease: [0.16, 0.4] })];
const woof = again(2, 0.3, (i) => n(0, 0.19, i ? [330, 430, 190] : [300, 400, 180], { mouth: [[450, 900, 450], [1000, 1500, 900], 2600], air: 0.28, rough: [62, 0.4], ease: [0.07, 0.6] }));
const roar = [n(0, 1.25, [105, 150, 165, 120, 80], { mouth: [[350, 700, 760, 480, 320], [900, 1250, 1200, 900, 750], 2400], dull: 0.7, air: 0.35, rough: [31, 0.65], ease: [0.2, 0.5] })];
const bleat = [n(0, 0.8, [330, 370, 350, 320], { mouth: [EH[0], EH[1], EH[2]], dull: 0.8, air: 0.08, rough: [9.5, 0.6], shake: [9.5, 0.03], ease: [0.08, 0.3] })];
const squeak = again(3, 0.13, (i) => n(0, 0.085, [2500 + i * 180, 3500 + i * 180, 2700], { dull: 3, ease: [0.15, 0.5] }));
const blub = (low: number) => again(3, 0.17, (i) => n(0, 0.11, [low * (1 + i * 0.22), low * (2.1 + i * 0.35)], { dull: 3.2, ease: [0.08, 0.55] }));
const bells = (...notes: number[]) => notes.map((hz, i) => n(i * 0.12, 0.42, hz, { dull: 2.6, ease: [0.02, 0.95], loud: 1 - i * 0.12 }));
const buzz = (hz: number, long: number) => [n(0, long, [hz, hz * 1.18, hz * 0.95, hz * 1.1], { mouth: [500, 1500, 3200], dull: 0.6, rough: [hz / 9, 0.35], shake: [7, 0.03], ease: [0.2, 0.3] })];
const clicks = (count: number, every: number, hz: number) => again(count, every, () => n(0, 0.022, [hz, hz * 0.6], { air: 0.5, mouth: [hz, hz * 1.8, hz * 2.6], ease: [0.05, 0.85] }));
const honk = (hz: number) => again(2, 0.36, (i) => n(0, 0.26, [hz, hz * (1.25 - i * 0.12), hz * 1.05], { mouth: [650, 1400, 2700], dull: 0.55, rough: [48, 0.25], ease: [0.08, 0.35] }));
const hum = (hz: number) => [n(0, 0.95, [hz, hz * 1.14, hz * 1.05, hz * 0.92], { mouth: MM, dull: 1.5, shake: [5, 0.02], ease: [0.25, 0.45] })];
const snort = again(2, 0.27, (i) => n(0, 0.17, [170 + i * 30, 260 + i * 50, 200], { mouth: [560, 1500, 2600], air: 0.35, rough: [74, 0.75], ease: [0.1, 0.4] }));
const chirps = (...pairs: [number, number][]) => pairs.map(([a, b], i) => n(i * 0.15, 0.1, [a, b], { dull: 3.2, ease: [0.14, 0.45] }));
const bark = again(3, 0.24, () => n(0, 0.18, [420, 540, 380], { mouth: [[600, 950, 650], [1300, 1600, 1200], 2700], dull: 0.7, air: 0.15, rough: [55, 0.4], ease: [0.08, 0.45] }));

const CALLS: Record<string, Note[]> = {
  // animals
  cat: meow,
  'sleepy-cat': [...like(meow, { up: 0.84, slow: 1.25 }), n(0.95, 0.75, 27, { mouth: [220, 600, 1500], dull: 0.4, air: 0.3, loud: 0.35, ease: [0.3, 0.4] })],
  dog: woof,
  husky: [n(0, 1.35, [330, 520, 640, 610, 420], { mouth: [[350, 480, 620, 480, 360], [800, 950, 1100, 950, 800], 2400], dull: 1.2, shake: [5, 0.015], ease: [0.2, 0.4] })],
  'runner-dog': like(woof, { up: 1.55, head: 1.3, slow: 0.72 }),
  bunny: again(2, 0.16, (i) => n(0, 0.09, [900 + i * 160, 1250 + i * 160, 950], { mouth: [900, 1900, 3400], dull: 1.8, air: 0.12, ease: [0.2, 0.5] })),
  bear: like(roar, { up: 1.12, slow: 0.8 }),
  panda: like(bleat, { up: 1.35, head: 1.1, slow: 0.7 }),
  fox: again(2, 0.29, (i) => n(0, 0.2, [720, 1150 - i * 100, 560], { mouth: [[600, 1100, 700], [1500, 2100, 1400], 3300], dull: 0.8, air: 0.14, ease: [0.08, 0.5] })),
  frog: again(2, 0.24, (i) => n(0, 0.17, i ? [310, 420] : [220, 260], { mouth: [i ? 900 : 550, i ? 1900 : 1300, 2700], dull: 0.6, rough: [58, 0.85], ease: [0.1, 0.3] })),
  pig: snort,
  elephant: [n(0, 1.05, [380, 560, 690, 640, 430], { mouth: [[700, 1100, 1300, 900], [1900, 2300, 2500, 2000], 3500], dull: 0.35, air: 0.12, rough: [37, 0.35], ease: [0.1, 0.35] })],
  mouse: squeak,
  lion: like(roar, { up: 1.25, head: 1.15, slow: 0.85 }),
  tiger: [...like(roar, { up: 1.4, head: 1.2, slow: 0.62 }), n(0.9, 0.3, [190, 130], { mouth: [500, 1100, 2400], air: 0.4, rough: [34, 0.7], loud: 0.6 })],
  hedgehog: again(5, 0.11, (i) => n(0, 0.07, 240 + i * 12, { mouth: [1100, 2500, 4200], air: 0.85, ease: [0.25, 0.45] })),
  sloth: [n(0, 1.3, [780, 900, 860, 640], { mouth: [450, 2100, 3000], dull: 1.4, air: 0.1, shake: [3.5, 0.02], ease: [0.25, 0.5] })],
  turtle: [n(0, 0.42, [330, 420, 300], { mouth: [500, 1300, 2500], air: 0.5, dull: 1.2, ease: [0.25, 0.5] })],
  snail: [n(0, 0.3, [420, 620], { dull: 2.8, ease: [0.3, 0.5] }), n(0.34, 0.12, [700, 980], { dull: 3, ease: [0.1, 0.5] })],
  koala: again(3, 0.33, (i) => n(0, 0.26, [115, 165 - i * 14, 105], { mouth: [420, 1000, 2100], air: 0.25, rough: [41, 0.7], ease: [0.15, 0.4] })),
  cow: [n(0, 1.35, [135, 175, 190, 180, 140], { mouth: [[250, 380, 560, 430, 330], [700, 800, 1000, 820, 700], 2300], dull: 0.75, air: 0.04, ease: [0.18, 0.35] })],
  monkey: [...again(3, 0.2, (i) => n(0, 0.14, [430 + i * 70, 580 + i * 70], { mouth: OO, dull: 1, air: 0.08, ease: [0.15, 0.4] })), ...again(2, 0.2, () => n(0.64, 0.15, [820, 980, 760], { mouth: AH, dull: 0.8, air: 0.12, ease: [0.1, 0.4] }))],
  giraffe: hum(118),
  hippo: again(4, 0.24, (i) => n(0, 0.19, [120 - i * 5, 165 - i * 8, 105], { mouth: [420, 900, 2100], dull: 0.7, air: 0.15, rough: [29, 0.5], ease: [0.1, 0.4] })),
  crocodile: [n(0, 1.1, [58, 72, 66, 52], { mouth: [300, 800, 1900], dull: 0.4, air: 0.3, rough: [19, 0.7], ease: [0.25, 0.4] })],
  raccoon: again(6, 0.085, (i) => n(0, 0.062, [620 + (i % 2) * 180, 860], { mouth: [800, 1900, 3100], dull: 0.9, air: 0.18, ease: [0.12, 0.4] })),
  deer: like(bleat, { up: 1.75, head: 1.2, slow: 0.55 }),
  squirrel: again(5, 0.1, (i) => n(0, 0.055, [1700 - i * 60, 2500], { mouth: [1900, 3300, 5200], air: 0.25, dull: 1.4, ease: [0.08, 0.5] })),
  hamster: like(squeak, { up: 0.86, slow: 1.15 }),
  sheep: bleat,
  llama: hum(265),
  otter: again(3, 0.17, (i) => n(0, 0.12, [1250, 1950 + i * 120, 1450], { mouth: [1500, 2700, 4000], dull: 1.6, air: 0.06, ease: [0.12, 0.4] })),
  capybara: [...again(4, 0.07, () => n(0, 0.04, 310, { mouth: [600, 1500, 2600], rough: [45, 0.4] })), n(0.34, 0.28, [900, 1350, 1200], { dull: 2.6, ease: [0.2, 0.5] })],
  dinosaur: like(roar, { up: 1.75, head: 1.4, slow: 0.72 }),
  horse: [n(0, 1.25, [760, 1020, 880, 620, 380], { mouth: [[800, 1100, 900, 650], [1700, 2100, 1800, 1400], 3000], dull: 0.6, air: 0.14, shake: [11, 0.085], rough: [11, 0.35], ease: [0.08, 0.4] })],
  kangaroo: again(3, 0.16, () => n(0, 0.08, [260, 190], { mouth: [700, 1500, 2700], air: 0.45, rough: [50, 0.4], ease: [0.08, 0.6] })),
  bat: again(4, 0.09, (i) => n(0, 0.05, [5200 - i * 200, 3300], { dull: 3, ease: [0.1, 0.5] })),
  'red-panda': again(5, 0.12, (i) => n(0, 0.085, [1050, 1420 - i * 50, 1100], { mouth: [1100, 2100, 3500], dull: 1.5, ease: [0.15, 0.4] })),
  goat: like(bleat, { up: 1.25, head: 1.05, slow: 0.85 }),
  // birds
  chick: chirps([3100, 4200], [3200, 4400], [3000, 4100]),
  owl: [n(0, 0.22, [390, 420], { dull: 2.4, air: 0.06, ease: [0.25, 0.4] }), n(0.34, 0.12, 400, { dull: 2.4, air: 0.06, ease: [0.25, 0.4] }), n(0.5, 0.5, [400, 430, 380], { dull: 2.4, air: 0.07, ease: [0.18, 0.5] })],
  penguin: [n(0, 0.24, [300, 360], { mouth: EH, dull: 0.6, rough: [38, 0.6] }), n(0.28, 0.55, [420, 520, 380], { mouth: EH, dull: 0.6, rough: [33, 0.7], ease: [0.1, 0.4] })],
  duck: again(3, 0.24, (i) => n(0, 0.17, [270 - i * 12, 235 - i * 12], { mouth: [[900, 1150, 850], [2000, 2300, 1900], 3100], dull: 0.35, air: 0.12, rough: [68, 0.35], ease: [0.05, 0.35], loud: 1 - i * 0.18 })),
  toucan: again(3, 0.21, () => n(0, 0.14, [520, 440], { mouth: [1000, 1800, 2900], dull: 0.5, rough: [72, 0.6], ease: [0.06, 0.4] })),
  flamingo: honk(330),
  parrot: [n(0, 0.32, [1050, 1500, 900], { mouth: [1300, 2500, 3800], dull: 0.5, air: 0.2, rough: [85, 0.45], ease: [0.06, 0.4] }), n(0.38, 0.16, [620, 760], { mouth: EH, dull: 0.7 }), n(0.56, 0.3, [760, 560], { mouth: [[560, 380], [1000, 800], 2500], dull: 0.7, ease: [0.1, 0.45] })],
  robin: chirps([2700, 3500], [3900, 3000], [2500, 4100], [3600, 3100], [2900, 4300]),
  pigeon: [n(0, 0.24, [270, 330], { mouth: OO, dull: 1.8, rough: [21, 0.6], ease: [0.2, 0.3] }), n(0.27, 0.5, [350, 400, 320], { mouth: OO, dull: 1.8, rough: [23, 0.65], ease: [0.15, 0.4] }), n(0.82, 0.24, [300, 250], { mouth: OO, dull: 1.8, rough: [21, 0.5], ease: [0.15, 0.5] })],
  rooster: [n(0, 0.13, [620, 700], { mouth: EH, dull: 0.5 }), n(0.16, 0.11, [760, 800], { mouth: AH, dull: 0.5 }), n(0.3, 0.24, [900, 1080], { mouth: AH, dull: 0.5, rough: [60, 0.2] }), n(0.57, 0.13, [840, 900], { mouth: OO, dull: 0.5 }), n(0.73, 0.68, [980, 1120, 900, 620], { mouth: [[850, 900, 500], [1400, 1500, 900], 2900], dull: 0.45, rough: [55, 0.22], ease: [0.08, 0.45] })],
  peacock: [n(0, 0.34, [760, 1120], { mouth: [[400, 850], [2100, 1500], 3100], dull: 0.6, ease: [0.1, 0.15] }), n(0.33, 0.5, [1130, 700], { mouth: [[900, 480], [1500, 900], 3000], dull: 0.6, ease: [0.05, 0.5] })],
  swan: honk(470),
  pelican: again(2, 0.28, () => n(0, 0.2, [150, 125], { mouth: [650, 1300, 2300], dull: 0.5, air: 0.2, rough: [36, 0.7] })),
  hummingbird: [n(0, 0.62, [58, 66, 60], { mouth: [240, 520, 1100], dull: 0.8, air: 0.25, loud: 0.45, ease: [0.25, 0.35] }), ...again(3, 0.13, (i) => n(0.12, 0.05, [5200 + i * 250, 4300], { dull: 3.2 }))],
  woodpecker: again(9, 0.055, (i) => n(0, 0.045, [620, 380], { mouth: [900, 1700, 2900], air: 0.5, dull: 1, ease: [0.03, 0.85], loud: 0.6 + 0.4 * Math.sin((i / 8) * Math.PI) })),
  sparrow: chirps([3600, 4700], [4300, 3500], [3700, 4900], [4200, 3600]),
  ostrich: again(3, 0.36, (i) => n(0, i === 2 ? 0.5 : 0.25, [92, 118, 88], { mouth: OO, dull: 1.3, air: 0.08, ease: [0.2, 0.45] })),
  // bugs
  bee: buzz(215, 0.75),
  butterfly: [...again(4, 0.09, () => n(0, 0.07, 120, { mouth: [900, 2200, 4200], air: 0.95, loud: 0.3, ease: [0.4, 0.5] })), ...bells(1568, 2093).map((b) => ({ ...b, at: b.at + 0.12 }))],
  ladybug: bells(1319, 1760, 2349),
  caterpillar: again(4, 0.13, (i) => n(0, 0.08, [480 + (i % 2) * 130, 700 + (i % 2) * 130], { dull: 2.4, ease: [0.12, 0.5] })),
  spider: again(8, 0.06, (i) => n(0, 0.05, 700 * 1.0595 ** [0, 3, 6, 3, 7, 3, 6, 10][i], { dull: 2.2, ease: [0.04, 0.8] })),
  dragonfly: buzz(330, 0.55),
  firefly: bells(2093, 2637, 3136, 4186),
  beetle: [...clicks(2, 0.1, 1700), ...buzz(145, 0.55).map((b) => ({ ...b, at: 0.22 }))],
  // sea
  octopus: blub(210),
  whale: [n(0, 1, [190, 330, 520, 380], { mouth: [500, 1100, 2100], dull: 1.6, shake: [4.5, 0.02], ease: [0.25, 0.3] }), n(0.95, 0.8, [360, 250, 420], { mouth: [500, 1100, 2100], dull: 1.6, ease: [0.2, 0.5] })],
  fish: blub(420),
  jellyfish: [n(0, 0.95, [310, 520, 340, 560, 380], { dull: 2.2, shake: [7, 0.05], ease: [0.25, 0.5] })],
  crab: [...clicks(2, 0.09, 2300), ...clicks(3, 0.09, 2600).map((c) => ({ ...c, at: c.at + 0.3 }))],
  narwhal: [...clicks(5, 0.05, 1500), n(0.3, 0.6, [900, 1500, 1250, 1900], { dull: 2.6, ease: [0.15, 0.4] })],
  shark: [n(0, 0.55, [82, 110, 74], { mouth: [380, 900, 1900], dull: 0.7, air: 0.3, rough: [24, 0.6], ease: [0.2, 0.4] }), ...clicks(1, 0, 900).map((c) => ({ ...c, at: 0.6, long: 0.05 }))],
  seahorse: [...clicks(2, 0.12, 1900), ...blub(620).slice(0, 2).map((b) => ({ ...b, at: b.at + 0.27 }))],
  starfish: bells(1047, 1568, 2093, 1568),
  pufferfish: [n(0, 0.65, [280, 480, 950], { mouth: [700, 1700, 3000], dull: 1.4, air: 0.2, shake: [16, 0.03], ease: [0.15, 0.1] }), n(0.68, 0.1, [900, 400], { dull: 2.4 })],
  dolphin: [...clicks(8, 0.032, 2700), n(0.3, 0.3, [2300, 4100, 3300], { dull: 3, ease: [0.12, 0.3] }), n(0.62, 0.26, [2700, 4600], { dull: 3, ease: [0.12, 0.4] })],
  squid: [n(0, 0.24, 300, { mouth: [[700, 2300], [1700, 4100], 5200], air: 0.95, ease: [0.1, 0.5] }), n(0.27, 0.11, [360, 820], { dull: 3 })],
  shell: [n(0, 1.6, 200, { mouth: [[380, 850, 420], [1100, 2100, 1200], 3300], air: 1, ease: [0.4, 0.5] })],
  seal: bark,
  coral: [...blub(330), ...blub(480).map((b) => ({ ...b, at: b.at + 0.5, loud: 0.7 }))],
  angler: blub(105),
  // the large ones
  'large-phoenix': [n(0, 0.9, [1250, 2150, 1800, 1150], { mouth: [1700, 3000, 4400], dull: 0.7, air: 0.12, rough: [26, 0.25], ease: [0.08, 0.5] }), ...bells(2349, 3136, 3951).map((b) => ({ ...b, at: b.at + 0.45, loud: 0.3 }))],
  'large-quetzal': [n(0, 0.34, [1350, 1850], { dull: 2.5, ease: [0.15, 0.35] }), n(0.42, 0.55, [1850, 1250], { dull: 2.5, shake: [6, 0.02], ease: [0.12, 0.5] })],
  'large-dragon': [...like(roar, { up: 0.72, head: 0.85, slow: 1.15 }), n(0.9, 0.85, 150, { mouth: [[500, 1300], [1500, 2700], 4200], air: 1, loud: 0.5, ease: [0.3, 0.6] })],
  'large-goldfish': [...blub(300), n(0.55, 0.14, [500, 1150], { dull: 3 })],
  'large-snake': [n(0, 1.1, 200, { mouth: [3800, 5600, 7800], air: 1, rough: [24, 0.18], ease: [0.15, 0.5] })],
  'large-lion': roar,
  'large-tiger': like([...roar, n(1.3, 0.35, [150, 105], { mouth: [500, 1100, 2400], air: 0.4, rough: [32, 0.7], loud: 0.6 })], { up: 1.1, slow: 0.85 }),
};

/** It calls when you click it, is cross when it catches you, glad when it ate, and crunches its food. */
export type Tone = 'call' | 'cross' | 'glad' | 'bite';
const bite = again(3, 0.075, (i) => n(0, 0.06, 180, { mouth: [900 + i * 220, 2400, 4600], air: 1, rough: [90, 0.5], ease: [0.05, 0.7], loud: 1 - i * 0.22 }));
function notesOf(key: string, tone: Tone): Note[] {
  if (tone === 'bite') return bite;
  const own = CALLS[key] ?? CALLS.cat;
  if (tone === 'cross') return like(own, { up: 0.82, head: 0.92, slow: 0.85 }).map((v) => ({ ...v, dull: (v.dull ?? 1) * 0.8, rough: v.rough ?? [42, 0.45] }));
  if (tone === 'glad') return like(own, { up: 1.14, head: 1.05, slow: 0.8 });
  return own;
}

/** How far a mouth lets a pitch through. */
const through = (hz: number, mouth: readonly number[]) => mouth.reduce((sum, f, i) => { const d = (hz - f) / (70 + f * 0.09); return sum + [1, 0.6, 0.3][i] / (1 + d * d); }, 0.015);
const MOST = 48;
const EVERY = 64;
/** Adds one note to the sound. */
function sing(out: Float32Array, v: Note, noise: () => number) {
  const from = Math.round(v.at * RATE);
  const long = Math.round(v.long * RATE);
  const { air = 0, dull = 1, loud = 1, ease: [rise, fall] = [0.1, 0.35] } = v;
  const one = new Float32Array(long);
  const [gains, steps] = [new Float64Array(MOST), new Float64Array(MOST)];
  const band = [0, 1, 2].map(() => ({ a: 0, b: 0, c: 0, y1: 0, y2: 0 }));
  let phase = noise() * 0.5;
  for (let i = 0; i < long; i++) {
    const t = i / long;
    const s = i / RATE;
    const hz = at(v.pitch, t) * (1 + (v.shake ? v.shake[1] * Math.sin(2 * Math.PI * v.shake[0] * s) : 0));
    if (i % EVERY === 0) {
      const mouth = v.mouth?.map((m) => at(m, t + EVERY / long));
      for (let k = 0; k < MOST; k++) {
        const f = hz * (k + 1);
        // nothing near the highest pitch that the sound can hold
        const gain = f > RATE * 0.42 ? 0 : (mouth ? through(f, mouth) : 1) / (k + 1) ** dull;
        if (!i) gains[k] = gain;
        steps[k] = (gain - gains[k]) / EVERY;
      }
      const holes = mouth ?? [hz, hz * 2, hz * 3];
      for (const [k, b] of band.entries()) {
        const f = Math.min(holes[k] ?? 3000, RATE * 0.4);
        const r = Math.exp((-Math.PI * (90 + f * 0.16)) / RATE);
        [b.a, b.b, b.c] = [(1 - r) * [1, 0.7, 0.4][k], 2 * r * Math.cos((2 * Math.PI * f) / RATE), r * r];
      }
    }
    phase += hz / RATE;
    let voice = 0;
    if (air < 1) for (let k = 0; k < MOST; k++) {
      gains[k] += steps[k];
      if (gains[k] > 1e-5) voice += gains[k] * Math.sin(2 * Math.PI * phase * (k + 1));
    }
    let breath = 0;
    if (air) {
      const x = noise();
      for (const b of band) {
        const y = b.a * x + b.b * b.y1 - b.c * b.y2;
        [b.y2, b.y1] = [b.y1, y];
        breath += y;
      }
    }
    const swell = Math.sin((Math.min(1, t / rise) * Math.PI) / 2) ** 2 * Math.sin((Math.min(1, (1 - t) / fall) * Math.PI) / 2) ** 2;
    const rattle = v.rough ? 1 - v.rough[1] * (0.5 + 0.5 * Math.sin(2 * Math.PI * v.rough[0] * s)) : 1;
    one[i] = ((1 - air) * voice + air * breath * 6) * swell * rattle;
  }
  // every note as loud as it says, whatever its mouth lets through
  const top = one.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-9);
  for (let i = 0; i < long && from + i < out.length; i++) out[from + i] += (one[i] / top) * loud;
}

/** The sound of a creature from -1 to 1, RATE numbers a second. */
export function sound(key: string, tone: Tone = 'call'): Float32Array {
  const notes = notesOf(key, tone);
  const out = new Float32Array(Math.ceil((Math.max(...notes.map((v) => v.at + v.long)) + 0.03) * RATE));
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (const v of notes) sing(out, v, noise);
  // about equally loud to the ear, and never cut off
  let [power, heard, top] = [0, 0, 0];
  for (const x of out) {
    top = Math.max(top, Math.abs(x));
    if (Math.abs(x) > 0.02) [power, heard] = [power + x * x, heard + 1];
  }
  const k = Math.min(0.9 / top, 0.2 / Math.sqrt(power / Math.max(1, heard)));
  return out.map((x) => x * k);
}
export const hasVoice = (key: string) => key in CALLS;

/** A sound file: 16 bits, one channel. `loud` from 0 to 1, `up` plays it higher and faster. */
export function wav(samples: Float32Array, loud: number, up = 1): Uint8Array {
  const rate = Math.round(RATE * up);
  const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (p: number, s: string) => [...s].forEach((c, i) => out.setUint8(p + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt '); out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); out.setUint16(22, 1, true); out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  text(36, 'data'); out.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => out.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x * loud)) * 32767), true));
  return new Uint8Array(out.buffer);
}
