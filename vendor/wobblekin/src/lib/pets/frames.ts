import { clamp, span } from './clay.ts';
import type { V3 } from './clay.ts';

// How a bone lies in the body, and what can be done with that.

/** Three columns and a place: how a bone lies in the body. */
export type Frame = Float32Array;
export const frame = (x: V3, y: V3, z: V3, at: V3): Frame => Float32Array.of(...x, ...y, ...z, ...at);
/** Turned by a roll, then a nod, then a turn. */
export function turned([x, y, z, nod, turn, roll]: readonly number[]): Frame {
  const [a, b, c, d, e, f] = [Math.cos(nod), Math.sin(nod), Math.cos(turn), Math.sin(turn), Math.cos(roll), Math.sin(roll)];
  return frame([c * e + d * b * f, a * f, -d * e + c * b * f], [-c * f + d * b * e, a * e, d * f + c * b * e], [d * a, -b, c * a], [x, y, z]);
}
export const times = (m: Frame, n: Frame): Frame => {
  const o = new Float32Array(12);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = m[r] * n[c * 3] + m[3 + r] * n[c * 3 + 1] + m[6 + r] * n[c * 3 + 2] + (c === 3 ? m[9 + r] : 0);
  return o;
};
export const reach = (m: Frame, x: number, y: number, z: number): V3 => [m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]];
export const unit = (v: V3): V3 => { const l = span(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** A bone from a to b, modelled along minus y, that keeps its front towards `front`. */
export const along = (a: V3, b: V3, front: V3, long: number): Frame => {
  const way = less(a, b);
  const far = span(...way);
  const y = unit(way);
  const x = unit(cross(y, front));
  const s = far / long;
  // longer makes it a little thinner
  const w = 1 / Math.sqrt(clamp(s, 0.8, 1.25));
  const z = cross(x, y);
  return frame([x[0] * w, x[1] * w, x[2] * w], [y[0] * s, y[1] * s, y[2] * s], [z[0] * w, z[1] * w, z[2] * w], a);
};
/** Where the joint in the middle goes when a leg reaches from a to b. */
export const knee = (a: V3, b: V3, one: number, two: number, side: V3): V3 => {
  const way = less(b, a);
  const far = span(...way);
  const y = unit(way);
  const most = one + two;
  const near = far >= most ? 0 : Math.sqrt(Math.max(0, one * one - ((far * far + one * one - two * two) / (2 * far)) ** 2));
  const on = far >= most ? (far * one) / most : (far * far + one * one - two * two) / (2 * far);
  const off = side[0] * y[0] + side[1] * y[1] + side[2] * y[2];
  const out = unit([side[0] - y[0] * off, side[1] - y[1] * off, side[2] - y[2] * off]);
  return [a[0] + y[0] * on + out[0] * near, a[1] + y[1] * on + out[1] * near, a[2] + y[2] * on + out[2] * near];
};
/** The same bone on the other side. */
export const flipped = (m: Frame): Frame => Float32Array.of(m[0], -m[1], -m[2], -m[3], m[4], m[5], -m[6], m[7], m[8], -m[9], m[10], m[11]);
/** What is not there lies far out of the picture. */
export const NONE: Frame = Float32Array.of(1e-4, 0, 0, 0, 1e-4, 0, 0, 0, 1e-4, 0, -90, 0);
/** Four of them to a bone: three rows from the piece it was modelled in to the body, and which piece that is. */
export const ROW = 16;
export function rows(all: readonly Frame[], start: readonly V3[], into: Float32Array) {
  all.forEach((m, b) => {
    const [x, y, z] = start[b];
    for (let r = 0; r < 3; r++) into.set([m[r], m[3 + r], m[6 + r], m[9 + r] - m[r] * x - m[3 + r] * y - m[6 + r] * z], b * ROW + r * 4);
  });
}
