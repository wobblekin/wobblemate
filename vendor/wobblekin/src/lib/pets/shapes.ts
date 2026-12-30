import { clamp, egg, melt, mix, smooth, span, stick, stroke } from './clay.ts';
import type { Field, Part, Skin, V3 } from './clay.ts';

// Shapes and their colours as plain data, and how data becomes something to model.

/** What colour a shape has: coat, stripe, light, bare skin, the extra one, or the wet nose. */
export type Tint = 0 | 1 | 2 | 3 | 4 | 5;
/** A soft shape. In capitals it is on both sides. Lengths in units; `k` is how softly it melts into the others.
 *  e: an egg     x y z  rx ry rz  k tint fur
 *  s: a stick    x y z  x y z  r r  k tint fur
 *  o: a ring     x y z  R r  high  k tint fur
 *  q: quills on an egg  x y z  rx ry rz  how many, long, thick, k tint fur, droop, front limit, lower limit
 *  w: lumps on an egg   x y z  rx ry rz  how many, thick, k tint fur, front limit, lower limit */
export type Blob = readonly [kind: string, ...numbers: number[]];
/** Where a colour goes on top of the shapes. In capitals it is on both sides.
 *  b: inside an egg  x y z  rx ry rz  soft
 *  y: a band         from, to, soft, ragged
 *  m: a muzzle       half width, middle, half height, half width between the eyes, its top
 *  t: a spiral seen from the side   z y  distance between turns, width, radius
 *  strokes, u v  u v  width width soft: f seen from the front, h from behind, s from the side, c over the crown, r round the body */
export type Paint = readonly [tint: Tint, kind: string, ...numbers: number[]];

const max = Math.max;
/** Shares along a chain of bones, soft at each joint. `at` counts bones: 1.5 is the middle of the second. */
export const chain = (first: number, at: number, count: number, soft: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const share = (i ? smooth(-soft, soft, at - i) : 1) * (i < count - 1 ? 1 - smooth(-soft, soft, at - i - 1) : 1);
    if (share > 0.002) out.push([first + i, share]);
  }
  return out;
};


/* ── Shapes ── */

const isUpper = (s: string) => s !== s.toLowerCase();
interface Shape { at: Field; k: number; tint: number; fur: number; low: V3; high: V3 }
/** Points spread evenly over a ball. */
const spread = (n: number): V3[] => Array.from({ length: n }, (_, i) => {
  const y = 1 - ((i + 0.5) * 2) / n;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
});
export const box = (points: readonly V3[], r: number): [V3, V3] => [0, 1].map((hi) => [0, 1, 2].map((i) => (hi ? Math.max(...points.map((p) => p[i])) + r : Math.min(...points.map((p) => p[i])) - r)) as unknown as V3) as [V3, V3];
/** Data to shapes. Quills and lumps become many, so that each spot only has to look at those nearby. */
export function shape([kind, ...n]: Blob): Shape[] {
  const two = isUpper(kind);
  const wide = (points: V3[]) => (two ? [...points, ...points.map(([x, y, z]): V3 => [-x, y, z])] : points);
  const [c, r] = [n.slice(0, 3) as unknown as V3, n.slice(3, 6) as unknown as V3];
  switch (kind.toLowerCase()) {
    case 'e': {
      const [low, high] = box(wide([[c[0] - r[0], c[1] - r[1], c[2] - r[2]], [c[0] + r[0], c[1] + r[1], c[2] + r[2]]]), 0);
      return [{ at: (x, y, z) => egg(two ? Math.abs(x) : x, y, z, c, r), k: n[6] ?? 0.1, tint: n[7] ?? 0, fur: n[8] ?? -1, low, high }];
    }
    case 's': {
      const [low, high] = box(wide([c, r]), Math.max(n[6], n[7]));
      return [{ at: (x, y, z) => stick(two ? Math.abs(x) : x, y, z, c, r, n[6], n[7]), k: n[8] ?? 0.05, tint: n[9] ?? 0, fur: n[10] ?? -1, low, high }];
    }
    case 'o': {
      const [low, high] = box([[c[0] - n[3], c[1] - n[5] + n[4], c[2] - n[3]], [c[0] + n[3], c[1] + n[5] - n[4], c[2] + n[3]]], n[4]);
      return [{ at: (x, y, z) => span(span(x - c[0], z - c[2]) - n[3], ((y - c[1]) * n[4]) / n[5]) - n[4], k: n[6] ?? 0.03, tint: n[7] ?? 0, fur: n[8] ?? -1, low, high }];
    }
    case 'q': {
      const [count, long, thick, k, tint, fur = 0, droop = 0.4, front = 0.3, under = -1] = n.slice(6);
      return spread(count).filter((p) => p[2] < front && p[1] > under).map((p) => {
        const a: V3 = [c[0] + p[0] * r[0], c[1] + p[1] * r[1], c[2] + p[2] * r[2]];
        const way = [p[0] / r[0], p[1] / r[1] - droop * (1.2 - p[1]) * 1.6, p[2] / r[2] - 0.35 * droop];
        const l = span(way[0], way[1], way[2]) / long;
        const b: V3 = [a[0] + way[0] / l, a[1] + way[1] / l, a[2] + way[2] / l];
        const [low, high] = box([a, b], thick);
        return { at: (x: number, y: number, z: number) => stick(x, y, z, a, b, thick, thick * 0.22), k, tint, fur, low, high };
      });
    }
    default: {
      const [count, thick, k, tint, fur = 0, front = 2, under = -1] = n.slice(6);
      return spread(count).filter((p) => p[2] < front && p[1] > under).map((p) => {
        const a: V3 = [c[0] + p[0] * r[0], c[1] + p[1] * r[1], c[2] + p[2] * r[2]];
        const [low, high] = box([a], thick);
        return { at: (x: number, y: number, z: number) => span(x - a[0], y - a[1], z - a[2]) - thick, k, tint, fur, low, high };
      });
    }
  }
}

/* ── Colours ── */

export type Look = [stripe: number, light: number, bare: number, extra: number];
export const put = (m: Look, tint: number, k: number) => {
  if (k <= 0) return;
  for (let i = 0; i < 4; i++) m[i] = mix(m[i], tint === i + 1 ? 1 : tint === 5 && i === 3 ? -1 : 0, k);
};
/** How much of a colour goes here. `a` is x without its side. */
export function amount([, kind, ...n]: Paint, x: number, y: number, z: number): number {
  const u = isUpper(kind) ? Math.abs(x) : x;
  switch (kind.toLowerCase()) {
    case 'b': {
      const soft = n[6] ?? 0.12;
      return smooth(1 + soft, 1 - soft, span((u - n[0]) / n[3], (y - n[1]) / n[4], (z - n[2]) / n[5]));
    }
    case 'y': {
      const at = y + (n[3] ?? 0.005) * Math.sin(Math.atan2(x, z) * 9);
      return smooth(n[0] - n[2], n[0] + n[2], at) * smooth(n[1] + n[2], n[1] - n[2], at);
    }
    case 'm': {
      const [wide, mid, high, blaze, top] = n;
      const a = Math.abs(x);
      const lip = wide * Math.sqrt(clamp(1 - ((y - mid) / high) ** 2)) + 0.03 * Math.sin(y * 60);
      const under = smooth(mid + 0.13, mid - 0.01, y) * smooth(wide + 0.16, wide + 0.04, a);
      const between = blaze > 0 ? smooth(0.03, -0.02, a - blaze * smooth(top - 0.04, mid + 0.21, y)) * smooth(top, top - 0.11, y) : 0;
      return smooth(0.05, 0.3, z) * max(smooth(0.05, -0.05, a - lip) * smooth(mid + high + 0.065, mid + high - 0.015, y), between, under);
    }
    case 't': {
      const [far, turn] = [span(z - n[0], y - n[1]), Math.atan2(y - n[1], z - n[0]) / (Math.PI * 2)];
      const off = Math.abs((((far / n[2] - turn) % 1) + 1) % 1 - 0.5) * n[2];
      return smooth(n[3] + 0.012, n[3] - 0.012, off) * smooth(n[4], n[4] - 0.04, far) * smooth(0.06, 0.12, Math.abs(x));
    }
    case 'f': return stroke(u, y, [n[0], n[1]], [n[2], n[3]], n[4], n[5], n[6] ?? 0.025) * smooth(0.05, 0.15, z);
    case 'h': return stroke(u, y, [n[0], n[1]], [n[2], n[3]], n[4], n[5], n[6] ?? 0.025) * smooth(-0.2, -0.26, z);
    case 's': return stroke(z, y, [n[0], n[1]], [n[2], n[3]], n[4], n[5], n[6] ?? 0.025) * smooth(n[7] ?? 0.02, (n[7] ?? 0.02) + 0.09, u);
    case 'c': {
      // the angle over the crown, from the brow to the nape
      let up = Math.atan2(y, z);
      if (up < -1.2) up += Math.PI * 2;
      return stroke(u, up, [n[0], n[1]], [n[2], n[3]], n[4], n[5], n[6] ?? 0.03) * (n[1] > 1.6 ? smooth(0, -0.12, z) : 1);
    }
    default: return stroke(Math.abs(Math.atan2(x, -z)) * (isUpper(kind) ? 1 : Math.sign(x) || 1), y, [n[0], n[1]], [n[2], n[3]], n[4], n[5], n[6] ?? 0.022);
  }
}

export interface Mould { low: V3; high: V3; step: number; parts: Part[] }
export type Bones = Part['bones'];
/** Shapes and paint as parts for the sculptor. Plain ones are one part; quills and lumps are parts of their own. */
export function mould(blobs: readonly Blob[], paint: readonly Paint[], step: number, bones: Bones, fur: (x: number, y: number, z: number, m: Look) => number, way: (x: number, y: number, z: number, m: Look) => V3): Mould {
  const [plain, many] = [blobs.filter(([k]) => !/[qw]/i.test(k)).flatMap(shape), blobs.filter(([k]) => /[qw]/i.test(k)).flatMap(shape)];
  const field: Field = (x, y, z) => {
    let d = plain[0].at(x, y, z);
    for (let i = 1; i < plain.length; i++) d = melt(d, plain[i].at(x, y, z), plain[i].k);
    return d;
  };
  const skin = (list: readonly Shape[]) => (x: number, y: number, z: number): Skin => {
    const m: Look = [0, 0, 0, 0];
    let own = -1;
    if (list.length > 1) {
      const far = list.map((s) => s.at(x, y, z));
      const least = Math.min(...far);
      let [sum, long, some] = [0, 0, 0];
      far.forEach((d, i) => {
        const w = Math.exp((least - d) / 0.012);
        if (w < 0.004) return;
        sum += w;
        const { tint } = list[i];
        if (tint) m[tint === 5 ? 3 : tint - 1] += tint === 5 ? -w : w;
        if (list[i].fur >= 0) (long += w * list[i].fur, some += w);
      });
      for (let i = 0; i < 4; i++) m[i] /= sum;
      if (some > sum / 2) own = long / some;
    } else {
      put(m, list[0].tint, 1);
      own = list[0].fur;
    }
    for (const p of paint) if (!(p[1] === 'keep')) put(m, p[0], amount(p, x, y, z));
    return { marks: [m[0], m[1], m[2]], extra: m[3], fur: own >= 0 ? own : fur(x, y, z, m), way: way(x, y, z, m) };
  };
  const all = [...plain, ...many];
  const [low] = box(all.map((s) => s.low), 0.07);
  const [, high] = box(all.map((s) => s.high), 0.07);
  return { low, high, step, parts: [{ at: field, k: 0.01, skin: skin(plain), bones }, ...many.map((s): Part => ({ at: s.at, k: s.k, skin: skin([s]), bones }))] };
}
