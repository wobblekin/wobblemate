// What the light is like at every hour.

type Rgb = [number, number, number];
const hex = (s: string): Rgb => [1, 3, 5].map((i) => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2) as Rgb;
/** Hour, top of the sky, foot of the sky, the light itself, the light in the shade, the bright and the dark side of a cloud, how many stars. */
const TIMES: [number, string, string, string, string, string, string, number][] = [
  [4.5, '#0b1440', '#3a3f86', '#3a4f94', '#2a3a78', '#3f4a86', '#232c5e', 0.7],
  [5.8, '#4a62c4', '#ffb49a', '#ffb38c', '#6f7fc0', '#ffd0c0', '#a78bc4', 0.1],
  [7, '#3f86ea', '#ffe0bd', '#ffe2b4', '#8fb0dc', '#fff3e6', '#c8c4e6', 0],
  [9.4, '#0a4fd0', '#a4dbff', '#fff4d8', '#9cc4e6', '#ffffff', '#b9d3f2', 0],
  [13, '#0a52d2', '#a8e0ff', '#fffbe8', '#a4cdec', '#ffffff', '#bdd9f5', 0],
  [16.5, '#2f74dc', '#ffe2ae', '#ffe3a4', '#9ab4d4', '#fff2da', '#cdbfd6', 0],
  [19, '#3a4aa8', '#ff8f5e', '#ff9a58', '#7a6aa6', '#ffb48a', '#8a5f9c', 0],
  [20.3, '#1d2468', '#b8568a', '#8a5a9c', '#4a4488', '#a0609c', '#46407e', 0.4],
  [21.8, '#0a1140', '#2f3c88', '#5068b4', '#2c3c80', '#46549c', '#1e2860', 1],
  [24, '#060b2e', '#1f2f74', '#5470bc', '#28387c', '#3a4a90', '#18224f', 1],
];
export interface Light { top: Rgb; foot: Rgb; sun: Rgb; shade: Rgb; cloud: Rgb; under: Rgb; stars: number; /** Towards the sun, or at night the moon. */ way: Rgb; night: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function lightAt(hour: number): Light {
  const h = Math.min(24, Math.max(4.5, hour));
  const i = Math.max(0, Math.min(TIMES.length - 2, TIMES.findIndex((t) => t[0] > h) - 1));
  const [a, b] = [TIMES[i], TIMES[i + 1]];
  const t = h >= 24 ? 1 : (h - a[0]) / (b[0] - a[0]);
  const c = (n: 1 | 2 | 3 | 4 | 5 | 6) => { const [p, q] = [hex(a[n]), hex(b[n])]; return p.map((v, k) => mix(v, q[k], t)) as Rgb; };
  const night = Math.min(1, Math.max(0, h > 12 ? (h - 19.6) / 1.4 : (5.6 - h) / 1));
  // the sun goes over from the left to the right and sets behind the hills; then the moon takes the same way
  const s = night >= 0.5 ? (h > 12 ? (h - 20.2) / 11 + 0.16 : 0.85) : (h - 5.2) / 14.4;
  const moon = night >= 0.5;
  const [across, high] = [moon ? mix(-0.1, 0.78, s) : mix(-0.5, 0.44, s), Math.sin(Math.max(0, Math.min(1, s)) * Math.PI) * (moon ? 0.19 : 0.62) - 0.015];
  const way: Rgb = [Math.sin(across) * Math.sqrt(1 - high * high), high, Math.cos(across) * Math.sqrt(1 - high * high)];
  return { top: c(1), foot: c(2), sun: c(3), shade: c(4), cloud: c(5), under: c(6), stars: mix(a[7], b[7], t), way, night };
}
