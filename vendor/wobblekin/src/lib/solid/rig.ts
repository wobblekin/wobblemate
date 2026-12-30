import { bounds, flatten } from '../geometry.ts';
import type { Box } from '../geometry.ts';
import type { Mark, Point } from '../types.ts';
import type { Side, Stance } from './stance.ts';

// The skeleton of a drawing. A drawing never says where its neck or its shoulders are, so they are read from
// the forms: the one with the eyes is the head, the big one below it the trunk, and the rest hangs on those.

export const JOINTS = ['root', 'spine', 'head', 'earL', 'earR', 'armL', 'foreL', 'clawL', 'armR', 'foreR', 'clawR', 'legL', 'legR', 'hindL', 'hindR', 'tail1', 'tail2', 'tail3', 'mouth'] as const;
export type JointId = (typeof JOINTS)[number];
const PARENT: Record<JointId, JointId | null> = {
  root: null, spine: 'root', head: 'spine', earL: 'head', earR: 'head', mouth: 'head',
  armL: 'spine', foreL: 'armL', clawL: 'foreL', armR: 'spine', foreR: 'armR', clawR: 'foreR',
  legL: 'root', legR: 'root', hindL: 'root', hindR: 'root', tail1: 'root', tail2: 'tail1', tail3: 'tail2',
};
export const J = Object.fromEntries(JOINTS.map((id, i) => [id, i])) as Record<JointId, number>;
const UP = JOINTS.map((id) => (PARENT[id] ? J[PARENT[id]!] : -1));

/** How one joint is bent, as the figure itself would say it: angles in radians, whichever way it was drawn. */
export interface Bend {
  /** Forward and down. An arm that hangs is lifted by a negative one. */
  p?: number;
  /** Turn to its own side, and tilt. */
  y?: number; r?: number;
  /** Away from the body, for arms, wings and ears: the same number means the same thing left and right. */
  o?: number;
  /** Size, and a step up in units of the drawing. */
  s?: number; up?: number;
}
export type Pose = Partial<Record<JointId, Bend>>;

/** Two joints and how much the second one has to say. */
export type Hold = [a: number, b: number, w: number];
/** Paws with toes and beans, or hooves. */
export type LimbKind = 'paw' | 'hoof';
type V3 = [x: number, y: number, z: number];
export interface Arm { hand: -1 | 1; shoulder: V3; elbow: V3; paw: V3; fill: string }
export interface Foot { hand: -1 | 1; at: V3; fill: string }
export interface Rig {
  side: Side;
  /** Where each joint sits, three numbers a joint. */
  at: Float32Array;
  has: { head: boolean; ears: boolean; arms: 'limb' | 'wing' | 'none'; legs: 0 | 2 | 4; tail: boolean; mouth: boolean };
  /** Length of the legs. */
  leg: number;
  /** Limbs to model, and the marks they stand in for. */
  arms: Arm[];
  feet: Foot[];
  /** Half the width of the trunk: everything modelled is measured in it. */
  unit: number;
  mouth: { x: number; y: number; r: number } | null;
  drop: Set<number>;
  hold(mark: number, x: number, y: number, z: number): Hold;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a || 1e-6)); return t * t * (3 - 2 * t); };
const mid = (b: Box) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
const area = (b: Box) => (b.x1 - b.x0) * (b.y1 - b.y0);
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const holds = (b: Box, x: number, y: number) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
const join = (list: Box[]): Box => ({ x0: Math.min(...list.map((b) => b.x0)), y0: Math.min(...list.map((b) => b.y0)), x1: Math.max(...list.map((b) => b.x1)), y1: Math.max(...list.map((b) => b.y1)) });
/** Is this point inside the outline? */
const within = (poly: Point[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
};

/** A figure that is not a body of its own: a landscape, a scene. */
const stiff = (side: Side): Rig => ({
  side, at: new Float32Array(JOINTS.length * 3), has: { head: false, ears: false, arms: 'none', legs: 0, tail: false, mouth: false }, leg: 0,
  arms: [], feet: [], unit: 1, mouth: null, drop: new Set(), hold: () => [0, 0, 0],
});

export function rigOf(marks: readonly Mark[], stance: Stance, side: Side, limbs?: LimbKind): Rig {
  const rig = stiff(side);
  const shapes = marks.map((_, i) => i).filter((i) => marks[i].kind === 'shape');
  if (!shapes.length || marks.some((k) => k.parts.some((p) => p.who))) return rig;
  const boxes = marks.map((k) => bounds(k.pts));
  const all = join(boxes);
  const H = all.y1 - all.y0 || 1;
  const moves = (i: number, ...ids: string[]) => marks[i].parts.some((p) => ids.includes(p.motion));
  const tails = marks.map((_, i) => i).filter((i) => moves(i, 'wag'));
  const { eye } = stance;

  // the head is the smallest form that has the eyes on it
  const rounds = new Map(shapes.map((i) => [i, flatten(marks[i].pts, true, 4)]));
  const big = shapes.filter((i) => !tails.includes(i));
  const largest = big.reduce((best, i) => (best < 0 || area(boxes[i]) > area(boxes[best]) ? i : best), -1);
  if (largest < 0) return rig;
  const faces = eye ? big.filter((i) => area(boxes[i]) > area(boxes[largest]) * 0.14 && holds(boxes[i], eye.x, eye.y) && within(rounds.get(i)!, eye.x, eye.y)) : [];
  let head = faces.sort((a, b) => area(boxes[a]) - area(boxes[b]))[0] ?? -1;
  let trunk = -1;
  if (head >= 0) {
    const h = boxes[head];
    for (const i of big) {
      if (i === head || area(boxes[i]) < area(h) * 0.22 || (trunk >= 0 && area(boxes[i]) < area(boxes[trunk]))) continue;
      const below = boxes[i].y1 > h.y1 + H * 0.06 && mid(boxes[i])[1] > mid(h)[1] + H * 0.08;
      if (side ? !faces.includes(i) && shared(boxes[i], h) > 0 && mid(boxes[i])[1] > mid(h)[1] - H * 0.1 : below && Math.abs(mid(boxes[i])[0] - mid(h)[0]) < (h.x1 - h.x0) * 0.3) trunk = i;
    }
  }
  const two = trunk >= 0;
  if (!two) trunk = largest;
  if (!two || head === trunk) head = -1;
  const T = boxes[trunk];
  const F = head >= 0 ? boxes[head] : T;
  const [mx, my] = mid(T);
  const hw = (T.x1 - T.x0) / 2;
  const put = (id: JointId, x: number, y: number, z = 0) => rig.at.set([x, -y, z], J[id] * 3);
  rig.unit = hw;

  // the neck: where the two forms meet
  const neck = side && two ? mid({ x0: Math.max(T.x0, F.x0), x1: Math.min(T.x1, F.x1), y0: Math.max(T.y0, F.y0), y1: Math.min(T.y1, F.y1) }) : two ? [mx, F.y1 - (F.y1 - F.y0) * 0.14] : [mx, my];
  const hip = two && !side ? (limbs ? all.y1 - (T.y1 - neck[1]) * 0.24 : Math.min(T.y1, all.y1 - (all.y1 - neck[1]) * 0.2)) : Math.min(stance.hip, all.y1 - H * 0.06);
  put('root', mx, all.y1);
  put('spine', mx, two && !side ? Math.min(hip, T.y1 - (T.y1 - T.y0) * 0.2) : my + (T.y1 - T.y0) * 0.25);
  put('head', neck[0], neck[1]);
  rig.has.head = !!eye;

  // whose is every mark?
  type Role = 'trunk' | 'head' | 'tail' | 'armL' | 'armR' | 'earL' | 'earR';
  const roles = marks.map((_, i): Role => {
    if (tails.includes(i)) return 'tail';
    if (!two || i === trunk) return 'trunk';
    if (i === head) return 'head';
    const [x, y] = mid(boxes[i]);
    if (moves(i, 'wave') || stance.legs.has(i)) return 'trunk';
    if (holds(F, x, y)) return 'head';
    return shared(boxes[i], F) > shared(boxes[i], T) || (!shared(boxes[i], T) && y < neck[1]) ? 'head' : 'trunk';
  });

  // ears: drawn on their own, or two corners of the head
  const [ex, top] = [eye?.x ?? mx, eye?.y ?? my];
  const fw = F.x1 - F.x0;
  const ears: { L: Box[]; R: Box[] } = { L: [], R: [] };
  if (eye && two && !side) for (const i of shapes) {
    const b = boxes[i];
    const [x, y] = mid(b);
    if (roles[i] !== 'head' || i === head || area(b) > area(F) * 0.4 || holds(b, eye.x, eye.y) || Math.abs(x - ex) < fw * 0.2 || y > F.y1) continue;
    if (b.y0 > F.y0 + (F.y1 - F.y0) * 0.2 && b.x0 > F.x0 - 3 && b.x1 < F.x1 + 3) continue;
    ears[x < ex ? 'L' : 'R'].push(b);
    roles[i] = x < ex ? 'earL' : 'earR';
  }
  let corner: ((x: number, y: number) => number) | null = null;
  if (ears.L.length && ears.R.length) {
    for (const [id, list] of [['earL', ears.L], ['earR', ears.R]] as const) {
      const b = join(list);
      const [cx, cy] = mid(F);
      put(id, clamp(cx, b.x0, b.x1), clamp(cy, b.y0, b.y1));
      // what is painted on an ear goes with it
      roles.forEach((r, i) => { if (r === 'head' && i !== head && marks[i].kind !== 'shape' && holds(b, ...(mid(boxes[i]) as [number, number])) && !holds(b, eye!.x, eye!.y) && mid(boxes[i])[1] < top) roles[i] = id; });
    }
    rig.has.ears = true;
  } else if (head >= 0 && !side && eye) {
    const poly = rounds.get(head)!;
    const high = (from: number, to: number) => poly.reduce((best, p) => (p[0] >= from && p[0] <= to && p[1] < best[1] ? p : best), [0, 1e9] as Point);
    const [l, c, r] = [high(F.x0, ex - fw * 0.2), high(ex - fw * 0.09, ex + fw * 0.09), high(ex + fw * 0.2, F.x1)];
    const fall = c[1] - Math.max(l[1], r[1]);
    if (fall > (F.y1 - F.y0) * 0.08 && c[1] < 1e8) {
      const root = c[1] + fall * 0.25;
      put('earL', l[0] + fw * 0.05, root);
      put('earR', r[0] - fw * 0.05, root);
      corner = (x, y) => smooth(root, root - fall * 0.8, y) * smooth(fw * 0.08, fw * 0.2, Math.abs(x - ex));
      rig.has.ears = true;
    }
  }

  // arms and wings
  const reachOf: Record<'armL' | 'armR', number> = { armL: hw, armR: hw };
  const drawn: Record<'armL' | 'armR', number[]> = { armL: [], armR: [] };
  if (!side) for (let i = 0; i < marks.length; i++) {
    const b = boxes[i];
    const [x, y] = mid(b);
    if (roles[i] !== 'trunk' || i === trunk || (marks[i].kind !== 'shape' && !moves(i, 'swing', 'beat', 'flap', 'wave'))) continue;
    const wing = moves(i, 'swing', 'beat', 'flap', 'wave');
    if (b.y1 > all.y1 - H * 0.04 || area(b) > area(T) * 0.42 || Math.abs(x - mx) < hw * (two ? 0.34 : wing ? 0.62 : 0.8) || (!two && (!wing || y < top + H * 0.04))) continue;
    if (!two && marks[i].kind !== 'shape') continue;
    drawn[x < mx ? 'armL' : 'armR'].push(i);
  }
  const fan = drawn.armL.length + drawn.armR.length > 9; // a peacock's tail
  const neckY = two ? Math.max(T.y0, neck[1]) : T.y0;
  const deep = T.y1 - neckY;
  if (!fan) for (const id of ['armL', 'armR'] as const) {
    const hand = id === 'armL' ? -1 : 1;
    const list = drawn[id];
    const b = list.length ? join(list.map((i) => boxes[i])) : null;
    if (limbs && two && !side) {
      // the hand it was drawn with says where the paw goes
      const own = list.find((i) => marks[i].parts.length === 0) ?? list.find((i) => moves(i, 'wave')) ?? list.find((i) => marks[i].fill === marks[trunk].fill);
      const lifted = own !== undefined && moves(own, 'wave');
      const small = own !== undefined && !lifted ? boxes[own] : null;
      const [px, py] = small ? [mid(small)[0], small.y1 - Math.min(9, (small.y1 - small.y0) / 2)] : [mx + hand * hw * 0.54, neckY + deep * 0.52];
      const [sx, sy] = [mx + hand * hw * 0.72, neckY + deep * 0.16];
      rig.arms.push({ hand, shoulder: [sx, sy, 0], elbow: [Math.max(Math.abs(sx - mx), Math.abs(px - mx)) * hand + mx + hand * hw * 0.24, (sy + py) / 2 + hw * 0.08, hw * 0.3], paw: [px, py, hw * 0.4], fill: own !== undefined ? marks[own].fill : marks[trunk].fill });
      put(id, sx, sy);
      if (own !== undefined) rig.drop.add(own);
      for (const i of list) if (i !== own) roles[i] = id;
      reachOf[id] = Math.hypot(px - sx, py - sy) + 1;
    } else if (b) {
      const pin = list.flatMap((i) => marks[i].parts.filter((p) => p.motion !== 'blink'))[0];
      const [sx, sy] = pin ? [pin.x, pin.y] : [clamp(mx + hand * hw * 0.55, b.x0, b.x1), clamp(neckY + deep * 0.12, b.y0, b.y1)];
      put(id, sx, sy);
      for (const i of list) roles[i] = id;
      for (let i = 0; i < marks.length; i++) if (roles[i] === 'trunk' && marks[i].kind !== 'shape' && holds(b, ...(mid(boxes[i]) as [number, number])) && Math.abs(mid(boxes[i])[0] - mx) > hw * 0.5) roles[i] = id;
      reachOf[id] = Math.max(1, Math.hypot((hand < 0 ? b.x0 : b.x1) - sx, b.y1 - sy) * 0.6);
    }
  }
  rig.has.arms = rig.arms.length ? 'limb' : !fan && (drawn.armL.length || drawn.armR.length) ? 'wing' : 'none';
  if (rig.arms.length) {
    // the little hooks that stood for paws
    marks.forEach((k, i) => {
      const b = boxes[i];
      const [x, y] = mid(b);
      if (k.kind === 'line' && roles[i] === 'trunk' && !k.parts.length && b.x1 - b.x0 < hw * 0.6 && b.y1 - b.y0 < hw * 0.75 && Math.abs(x - mx) > hw * 0.3 && y > neckY && y < neckY + deep * 0.72) rig.drop.add(i);
    });
  }

  // legs
  const walks = stance.feet.length > 0 || two;
  rig.leg = Math.max(H * 0.06, all.y1 - hip);
  rig.has.legs = !walks ? 0 : stance.four ? 4 : 2;
  const thigh = hip - H * 0.02;
  for (const id of ['legL', 'legR', 'hindL', 'hindR'] as const) {
    const hand = id.endsWith('L') ? -1 : 1;
    if (side) put(id, mx + (stance.four ? (id.startsWith('leg') ? 1 : -1) * side * hw * 0.62 : 0), thigh, -hand * side * hw * 0.2);
    else put(id, mx + hand * hw * 0.48, thigh);
  }
  if (rig.arms.length) {
    const own = stance.feet.filter((i) => marks[i].kind === 'shape' && roles[i] === 'trunk');
    for (const i of own) rig.drop.add(i);
    // the outline says how far apart the feet are
    const low = rounds.get(trunk)!.filter((p) => p[1] > T.y1 - deep * 0.12);
    const [from, to] = [Math.min(...low.map((p) => p[0])), Math.max(...low.map((p) => p[0]))];
    const apart = clamp((to - from) / 2 - hw * 0.3, hw * 0.4, hw * 0.62);
    for (const hand of [-1, 1] as const) rig.feet.push({ hand, at: [(from + to) / 2 + hand * apart, all.y1 - hw * 0.23, hw * 0.28], fill: own.length ? marks[own[0]].fill : marks[trunk].fill });
  }

  // a tail bends in three places
  let long = 1;
  const base = tails.length ? marks[tails[0]].parts.find((p) => p.motion === 'wag')! : null;
  if (base) {
    const far = tails.flatMap((i) => marks[i].pts).reduce((best, p) => (Math.hypot(p[0] - base.x, p[1] - base.y) > Math.hypot(best[0] - base.x, best[1] - base.y) ? p : best));
    long = Math.hypot(far[0] - base.x, far[1] - base.y) || 1;
    // seen from the front it also runs backwards: see model.ts
    for (const [id, t] of [['tail1', 0.02], ['tail2', 0.36], ['tail3', 0.68]] as const) put(id, base.x + (far[0] - base.x) * t, base.y + (far[1] - base.y) * t, side ? 0 : -long * t * 0.95);
    rig.has.tail = true;
  }

  // a mouth that can open, over the one that is drawn
  if (limbs && eye && two && !side) {
    const lips = marks.map((_, i) => i).filter((i) => roles[i] === 'head' && i !== head && marks[i].kind !== 'blush' && marks[i].kind !== 'patch' && Math.abs(mid(boxes[i])[0] - eye.x) < fw * 0.07 && mid(boxes[i])[1] > eye.y + 3 && boxes[i].x1 - boxes[i].x0 < fw * 0.4);
    const low = lips.sort((a, b) => boxes[b].y1 - boxes[a].y1)[0];
    if (low !== undefined) {
      const b = boxes[low];
      rig.mouth = { x: eye.x, y: b.y1, r: fw * 0.075 };
      put('mouth', eye.x, b.y1 - fw * 0.03);
      rig.has.mouth = true;
    }
  }

  // one form for everything: the part near the eyes is the head, and it bends softly
  const [lx, ly] = [ex - mx, top - my];
  const away = Math.hypot(lx, ly);
  const soft = (x: number, y: number) => {
    if (!eye) return smooth(T.y1, T.y0, y) * 0.5;
    if (away < H * 0.1) return smooth(my + H * 0.12, my - H * 0.12, y) * 0.8;
    return smooth(-0.1, 0.8, ((x - mx) * lx + (y - my) * ly) / (away * away));
  };
  rig.hold = (i, x, up, z) => {
    const y = -up;
    const role = roles[i];
    if (role === 'tail') {
      const d = (Math.hypot(x - base!.x, y - base!.y) / long) * 3;
      return d < 1 ? [J.root, J.tail1, smooth(0, 0.5, d)] : d < 2 ? [J.tail1, J.tail2, smooth(0, 1, d - 1)] : [J.tail2, J.tail3, smooth(0, 1, d - 2)];
    }
    if (role === 'earL' || role === 'earR') {
      const k = J[role];
      return [J.head, k, smooth(0, fw * 0.12, Math.hypot(x - rig.at[k * 3], up - rig.at[k * 3 + 1]))];
    }
    if (role === 'armL' || role === 'armR') {
      const k = J[role];
      // what a paw holds goes where the paw goes
      if (rig.arms.length) return [J[role === 'armL' ? 'foreL' : 'foreR'], 0, 0];
      return [J.spine, k, smooth(0, reachOf[role] * 0.45, Math.hypot(x - rig.at[k * 3], up - rig.at[k * 3 + 1]))];
    }
    if (role === 'head') return corner ? [J.head, x < ex ? J.earL : J.earR, corner(x, y)] : [J.head, J.head, 0];
    if (y > thigh && rig.has.legs) {
      const over = smooth(thigh, thigh + rig.leg * 0.45, y);
      if (!side) return [J.root, x < mx ? J.legL : J.legR, over * clamp(Math.abs(x - mx) / (hw * 0.16))];
      const front = (x - mx) * side > 0;
      const left = z * side > 0;
      return [J.root, stance.four && !front ? (left ? J.hindL : J.hindR) : left ? J.legL : J.legR, over * clamp(Math.abs(z) / 5)];
    }
    if (two) return [J.root, J.spine, side ? 1 : smooth(hip, T.y0 + deep * 0.35, y)];
    const w = soft(x, y);
    return w > 0.001 ? [J.spine, J.head, w] : [J.root, J.spine, smooth(hip, my, y)];
  };
  return rig;
}

/** Work out where a pose puts every joint: three rows of four for each, ready for the shader. */
export function skeleton(rig: Rig, pose: Pose, out = new Float32Array(JOINTS.length * 12)): Float32Array {
  // a figure drawn from the side goes along x; its own left and right are far and near
  const turn = rig.side;
  for (let j = 0; j < JOINTS.length; j++) {
    const id = JOINTS[j];
    const b = pose[id];
    const [x, y, z] = [rig.at[j * 3], rig.at[j * 3 + 1], rig.at[j * 3 + 2]];
    const hand = id.endsWith('R') ? 1 : -1;
    const s = b?.s ?? (id === 'mouth' || id.startsWith('claw') ? 0 : 1);
    const [p, q, r] = [b?.p ?? 0, b?.y ?? 0, (b?.r ?? 0) + (b?.o ?? 0) * hand * (id.startsWith('ear') ? -1 : 1)];
    const [cp, sp, cq, sq, cr, sr] = [Math.cos(p), Math.sin(p), Math.cos(q), Math.sin(q), Math.cos(r), Math.sin(r)];
    // nod, then tilt, then turn, for one that faces us
    let m = [
      cq * cr, -cq * sr * cp + sq * sp, cq * sr * sp + sq * cp,
      sr, cr * cp, -cr * sp,
      -sq * cr, sq * sr * cp + cq * sp, -sq * sr * sp + cq * cp,
    ];
    if (turn) {
      // the same, seen by one that faces along x: x is forward, z is minus its own right
      const t = turn;
      m = [m[8], t * m[7], -m[6], t * m[5], m[4], -t * m[3], -m[2], -t * m[1], m[0]];
    }
    const own = [m[0] * s, m[1] * s, m[2] * s, 0, m[3] * s, m[4] * s, m[5] * s, 0, m[6] * s, m[7] * s, m[8] * s, 0];
    const at = [x, y, z];
    for (let i = 0; i < 3; i++) own[i * 4 + 3] = at[i] + (i === 1 ? b?.up ?? 0 : 0) - own[i * 4] * x - own[i * 4 + 1] * y - own[i * 4 + 2] * z;
    const k = UP[j];
    for (let i = 0; i < 3; i++) for (let c = 0; c < 4; c++) {
      out[j * 12 + i * 4 + c] = k < 0 ? own[i * 4 + c] : out[k * 12 + i * 4] * own[c] + out[k * 12 + i * 4 + 1] * own[4 + c] + out[k * 12 + i * 4 + 2] * own[8 + c] + (c === 3 ? out[k * 12 + i * 4 + 3] : 0);
    }
  }
  return out;
}
