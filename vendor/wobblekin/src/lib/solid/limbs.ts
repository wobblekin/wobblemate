import { J } from './rig.ts';
import type { Hold, LimbKind, Rig } from './rig.ts';

// Arms, paws, feet and an open mouth, modelled in the round. A drawing only hints at them with a hook of ink.
// Everything is made of two forms: a ball that can be stretched, and a tube along a bend.

type V3 = [x: number, y: number, z: number];
/** Kinds of surface, as in model.ts: skin takes the outline and the fur, paint lies on it. */
export type Paint = 'skin' | 'paint' | 'glint';
/** Page coordinates: y counts down. `hold` says which joints carry a corner. */
export type Put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, what: Paint, fill: string, part: number, hold: Hold) => number;
export interface Ball { at: V3; r: V3; hold: Hold; fill: string; what: Paint; part: number }
export interface Tube { path: V3[]; r: number[]; hold: (t: number) => Hold; fill: string; part: number }

const PINK = '#ffa9bd';
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const m = Math.hypot(...a) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
/** A smooth way through three points. */
const curve = (a: V3, b: V3, c: V3, t: number): V3 => [0, 1, 2].map((i) => {
  const over = 2 * b[i] - (a[i] + c[i]) / 2;
  return (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * over + t * t * c[i];
}) as V3;

/** What to build for a figure. `front` is how far its body comes forward at a point of the page. */
export function limbsOf(rig: Rig, kind: LimbKind, front: (x: number, y: number) => number): { balls: Ball[]; tubes: Tube[] } {
  const balls: Ball[] = [];
  const tubes: Tube[] = [];
  const u = rig.unit;
  const hoof = kind === 'hoof';
  let part = 240;
  for (const arm of rig.arms) {
    const [upper, fore, claw] = arm.hand < 0 ? [J.armL, J.foreL, J.clawL] : [J.armR, J.foreR, J.clawR];
    const r = Math.min(u * 0.3, 11);
    const paw: V3 = [arm.paw[0], arm.paw[1], front(arm.paw[0], arm.paw[1]) + r * 0.55];
    const shoulder: V3 = [arm.shoulder[0], arm.shoulder[1], u * 0.12];
    const elbow: V3 = [arm.elbow[0], arm.elbow[1], Math.max(u * 0.3, (paw[2] + shoulder[2]) / 2)];
    rig.at.set([shoulder[0], -shoulder[1], shoulder[2]], upper * 3);
    rig.at.set([elbow[0], -elbow[1], elbow[2]], fore * 3);
    part++;
    const steps = 9;
    tubes.push({
      path: Array.from({ length: steps }, (_, i) => curve(shoulder, elbow, paw, i / (steps - 1))),
      r: Array.from({ length: steps }, (_, i) => r * (0.98 - 0.14 * Math.sin((i / (steps - 1)) * Math.PI))),
      hold: (t) => (t < 0.18 ? [J.spine, upper, t / 0.18] : [upper, fore, Math.max(0, Math.min(1, (t - 0.36) / 0.28))]),
      fill: arm.fill, part,
    });
    const held: Hold = [fore, fore, 0];
    const along = unit(less(paw, elbow));
    const across = unit(cross(along, [0, 0, 1]));
    const palm = unit(cross(across, along)); // away from the back of the paw
    const under: V3 = palm[2] > 0 ? [-palm[0], -palm[1], -palm[2]] : palm;
    const tip = add(paw, along, r * 0.62);
    rig.at.set([tip[0], -tip[1], tip[2]], claw * 3);
    balls.push({ at: paw, r: [r * 1.12, r * 1.1, r * 1.08], hold: held, fill: hoof ? '#5b4a45' : arm.fill, what: 'skin', part });
    if (hoof) continue;
    for (const k of [-1, 0, 1]) {
      const toe = add(add(paw, along, r * (0.8 - 0.14 * Math.abs(k))), across, k * r * 0.62);
      balls.push({ at: toe, r: [r * 0.44, r * 0.5, r * 0.5], hold: held, fill: arm.fill, what: 'skin', part });
      balls.push({ at: add(toe, under, r * 0.38), r: [r * 0.22, r * 0.24, r * 0.22], hold: held, fill: PINK, what: 'paint', part });
      // claws stay hidden until they are needed
      balls.push({ at: add(add(toe, along, r * 0.55), under, -r * 0.08), r: [r * 0.13, r * 0.42, r * 0.13], hold: [claw, claw, 0], fill: '#ffffff', what: 'glint', part });
    }
    balls.push({ at: add(add(paw, under, r * 0.94), along, -r * 0.12), r: [r * 0.56, r * 0.46, r * 0.26], hold: held, fill: PINK, what: 'paint', part });
  }
  for (const foot of rig.feet) {
    part++;
    const leg = foot.hand < 0 ? J.legL : J.legR;
    const held: Hold = [leg, leg, 0];
    const [x, y, z] = foot.at;
    const r = Math.min(u * 0.34, 14);
    balls.push({ at: [x, y, z], r: [r * 1.02, r * 0.7, r * 1.45], hold: held, fill: hoof ? '#5b4a45' : foot.fill, what: 'skin', part });
    if (hoof) continue;
    for (const k of [-1, 0, 1]) {
      const toe: V3 = [x + k * r * 0.58, y + r * 0.12, z + r * (1.28 - 0.16 * Math.abs(k))];
      balls.push({ at: toe, r: [r * 0.42, r * 0.48, r * 0.46], hold: held, fill: foot.fill, what: 'skin', part });
      balls.push({ at: add(toe, [0, r * 0.42, 0]), r: [r * 0.2, r * 0.14, r * 0.22], hold: held, fill: PINK, what: 'paint', part });
    }
    balls.push({ at: [x, y + r * 0.6, z + r * 0.35], r: [r * 0.52, r * 0.18, r * 0.5], hold: held, fill: PINK, what: 'paint', part });
  }
  if (rig.mouth) {
    const { x, y, r } = rig.mouth;
    const z = front(x, y);
    const held: Hold = [J.mouth, J.mouth, 0];
    rig.at[J.mouth * 3 + 2] = z;
    balls.push({ at: [x, y, z], r: [r, r * 1.2, 2.6], hold: held, fill: '#7c2338', what: 'paint', part: 250 });
    balls.push({ at: [x, y + r * 0.52, z + 1.4], r: [r * 0.62, r * 0.5, 2.2], hold: held, fill: '#f2587e', what: 'paint', part: 250 });
    if (!hoof) for (const k of [-1, 1]) balls.push({ at: [x + k * r * 0.5, y - r * 0.72, z + 2], r: [r * 0.15, r * 0.32, 1.4], hold: held, fill: '#ffffff', what: 'glint', part: 250 });
  }
  return { balls, tubes };
}

export function ball({ at, r, hold, fill, what, part }: Ball, put: Put, tris: number[]) {
  const big = Math.max(...r) > 4;
  const [rows, cols] = big ? [12, 18] : [6, 9];
  const first: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const [a, b] = [(i / rows) * Math.PI, (j / cols) * Math.PI * 2];
    const n: V3 = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
    first.push(put(at[0] + n[0] * r[0], at[1] + n[1] * r[1], at[2] + n[2] * r[2], n[0] / r[0], n[1] / r[1], n[2] / r[2], what, fill, part, hold));
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const k = i * (cols + 1) + j;
    tris.push(first[k], first[k + 1], first[k + cols + 2], first[k], first[k + cols + 2], first[k + cols + 1]);
  }
}
export function tube({ path, r, hold, fill, part }: Tube, put: Put, tris: number[]) {
  const sides = 14;
  const rings = path.map((c, i) => {
    const way = unit(less(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
    const a = unit(cross(way, Math.abs(way[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
    const b = cross(way, a);
    return Array.from({ length: sides }, (_, k) => {
      const t = (k / sides) * Math.PI * 2;
      const n = add([a[0] * Math.cos(t), a[1] * Math.cos(t), a[2] * Math.cos(t)], b, Math.sin(t));
      return put(...add(c, n, r[i]), ...n, 'skin', fill, part, hold(i / (path.length - 1)));
    });
  });
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const l = (k + 1) % sides;
    tris.push(rings[i - 1][k], rings[i - 1][l], rings[i][l], rings[i - 1][k], rings[i][l], rings[i][k]);
  }
}
/** The same forms out of bricks: every brick whose middle lies inside one. */
export function bricks({ balls, tubes }: ReturnType<typeof limbsOf>, size: number, snap: (v: number, axis: 0 | 1 | 2) => number, put: Put, tris: number[]) {
  const cells = new Map<string, { at: V3; fill: string; hold: Hold; part: number }>();
  const fillIn = (at: V3, r: V3, fill: string, hold: Hold, part: number) => {
    const from = at.map((v, i) => snap(v - r[i], i as 0)) as V3;
    for (let x = from[0]; x <= at[0] + r[0] + size / 2; x += size) for (let y = from[1]; y <= at[1] + r[1] + size / 2; y += size) for (let z = from[2]; z <= at[2] + r[2] + size / 2; z += size) {
      if (Math.hypot((x - at[0]) / r[0], (y - at[1]) / r[1], (z - at[2]) / r[2]) <= 1.05) cells.set([x, y, z].map((v) => Math.round(v / size)).join(), { at: [x, y, z], fill, hold, part });
    }
  };
  for (const t of tubes) t.path.forEach((c, i) => fillIn(c, [t.r[i], t.r[i], t.r[i]], t.fill, t.hold(i / (t.path.length - 1)), t.part));
  for (const b of balls) if (b.what === 'skin') fillIn(b.at, b.r, b.fill, b.hold, b.part);
  const e = size / 2;
  for (const { at, fill, hold, part } of cells.values()) for (const axis of [0, 1, 2]) for (const way of [-1, 1]) {
    const next = at.map((v, i) => Math.round((v + (i === axis ? way * size : 0)) / size)).join();
    if (cells.has(next)) continue;
    const n: V3 = [0, 0, 0];
    n[axis] = way;
    const [p, q] = [0, 1, 2].filter((i) => i !== axis);
    const four = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([a, b]) => {
      const c: V3 = [...at];
      c[axis] += way * e;
      c[p] += a;
      c[q] += b;
      return put(...c, ...n, 'skin', fill, part, hold);
    });
    tris.push(four[0], four[1], four[2], four[0], four[2], four[3]);
  }
}
