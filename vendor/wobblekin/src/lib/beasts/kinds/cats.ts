import { beast } from '../beast.ts';
import type { Mood } from '../beast.ts';
import { any, jitter } from '../dust.ts';
import type { Dust } from '../dust.ts';
import type { Pose } from '../pose.ts';
import { eyes, gazeOf } from '../eyes.ts';
import { Clay, M, add, along, blend, card, clamp, curve, lerp, mottle, offLine, rgb, scatter, smooth, spike, times, tube, unit } from '../sculpt.ts';
import type { Corner, Mesh, Rgb, Skeleton, Steps, Vec, VolumeOptions } from '../sculpt.ts';

type Part = readonly [number, number];

// Big cats, drawn a little larger than life: a broad skull with room for the eyes, a deep soft muzzle,
// heavy forearms on great round paws. Long fur stands off all of it and leans with the wind.

const TAIL = 8;
interface CatTones { coat: Rgb; pale: Rgb; dark: Rgb; nose: Rgb; eye: Rgb; ear: Rgb }
interface CatShape {
  /** How far each paw is from standing square: front left, front right, back left, back right. */
  stride: [number, number, number, number];
  low: number;
  /** Stretches the trunk: tigers are longer than lions. */
  long: number;
  /** Size of the skull, from its middle to the crown. */
  skull: number;
  /** Width of the muzzle, and how heavy the legs are. */
  jowl: number; stout: number;
  /** Slope of the eyes. */
  slant: number;
  /** Paints a corner of the body. */
  coat(c: Corner): void;
  /** Paints a corner of the head: across and up in degrees, seen from the middle of the skull, and its place in skulls. */
  face(c: Corner, across: number, up: number, at: Vec): void;
  tail(t: number, around: number): Vec;
  tuft: boolean;
}
/** The middle of the skull. */
const SKULL: Vec = [0, 1.17, 0.74];
/** Where a point of the head is on a globe round the skull, in degrees across and up. The eyes are at 30, 8. */
const onFace = (p: Vec): [number, number] => [(Math.atan2(Math.abs(p[0]), p[2]) * 180) / Math.PI, (Math.atan2(p[1], Math.hypot(p[0], p[2])) * 180) / Math.PI];
const SEE: Vec = [0.3, 0.0, 1];

/** A big cat on its feet: a furry skin for the body, finer ones for the head and eyelids, and a jaw that opens. */
function* bigCat(mesh: Mesh, s: Skeleton, c: CatTones, o: CatShape): Steps<{ span: Part; skull: Part; e: (x: number, y: number, z: number) => Vec; local: (p: Vec) => Vec }> {
  const h = -o.low;
  const back = (z: number) => (z < 0.3 ? 0.3 + (z - 0.3) * o.long : z);
  const y = (p: Vec): Vec => [p[0], p[1] + h * Math.min(1, p[1] / 0.7), back(p[2])];
  const lift = y([0, SKULL[1], 0])[1] - SKULL[1];
  s.add('root', y([0, 0.8, -0.42]));
  s.add('spine0', y([0, 0.84, -0.15]), 'root');
  s.add('spine1', y([0, 0.85, 0.12]), 'spine0');
  s.add('chest', y([0, 0.84, 0.34]), 'spine1');
  s.add('neck0', y([0, 0.93, 0.47]), 'chest');
  s.add('neck1', y([0, 1.02, 0.59]), 'neck0');
  s.add('head', y([0, 1.09, 0.69]), 'neck1');

  const body = new Clay(s);
  body.base = { color: c.coat, k: 0.075, matter: M.fur, fur: 0.4 };
  // trunk
  body.ball('spine1', y([0, 0.73, 0.2]), [0.158, 0.215, 0.31 * o.long]);
  body.ball('spine0', y([0, 0.735, -0.13]), [0.138, 0.165, 0.31 * o.long], { k: 0.12, fur: 0.55 });
  body.ball('root', y([0, 0.79, -0.42]), [0.128, 0.142, 0.2 * o.long], { k: 0.1 });
  body.limb('spine0', y([0, 0.875, 0.22]), y([0, 0.868, -0.42]), 0.07, 0.066, { k: 0.1 });
  body.ball('chest', y([0, 0.71, 0.44]), [0.115, 0.19, 0.13], { k: 0.09, fur: 0.6 });
  body.limb('chest', y([0, 0.55, 0.4]), y([0, 0.6, 0.05]), 0.075, 0.07, { k: 0.1, fur: 0.6 });
  body.limb('neck0', y([0, 0.86, 0.4]), y([0, 1.03, 0.66]), 0.142, 0.112, { k: 0.1, fur: 0.6 });
  body.limb('neck0', y([0, 0.95, 0.32]), y([0, 1.1, 0.62]), 0.075, 0.07, { k: 0.1, fur: 0.6 });
  const S = o.stout;
  const leg = (bone: string, a: Vec, d: Vec, ra: number, rb: number, v: VolumeOptions = {}) => body.limb(bone, a, d, ra * S, rb * S, v);
  const meat = (bone: string, c0: Vec, r: Vec, v: VolumeOptions = {}) => body.ball(bone, c0, [r[0] * S, r[1], r[2] * S], v);
  body.both((k, n, m) => {
    const [f, b] = k > 0 ? [0, 2] : [1, 3];
    const [zf, zb] = [o.stride[f], o.stride[b]];
    const [sh, el, wr, pw] = [y(m(0.125, 0.69, 0.42)), y(m(0.14, 0.49, 0.265 + zf * 0.35)), y(m(0.125, 0.165, 0.34 + zf * 0.88)), m(0.125, 0.05, 0.375 + zf)];
    s.add(`armF${n}`, sh, 'chest');
    s.add(`foreF${n}`, el, `armF${n}`);
    s.add(`pawF${n}`, wr, `foreF${n}`);
    const mid = (a: Vec, d: Vec, t: number, x = 0, z = 0): Vec => add(blend(a, d, t), [k * x, 0, z]);
    // shoulder blade, its muscles on both sides of the ridge, and the point of the shoulder
    body.limb('chest', y(m(0.062, 0.965, 0.27)), y(m(0.115, 0.76, 0.38)), 0.036, 0.062, { k: 0.06 });
    meat(`armF${n}`, y(m(0.112, 0.8, 0.29)), [0.05, 0.135, 0.075], { rot: [18, 0, k * -10] });
    meat(`armF${n}`, y(m(0.108, 0.81, 0.39)), [0.045, 0.12, 0.06], { rot: [18, 0, k * -10], k: 0.05 });
    meat(`armF${n}`, sh, [0.07, 0.08, 0.075]);
    leg(`armF${n}`, sh, el, 0.068, 0.052);
    meat(`armF${n}`, mid(sh, el, 0.45, 0.012, -0.055), [0.05, 0.115, 0.085], { rot: [28, 0, 0], k: 0.05 });
    // forearm: thick below the elbow, nearly bone at the wrist
    meat(`armF${n}`, add(el, [0, 0.012, -0.03]), [0.034, 0.04, 0.04], { k: 0.05 });
    leg(`foreF${n}`, el, wr, 0.056, 0.037, { k: 0.04, fur: 0.24 });
    meat(`foreF${n}`, mid(el, wr, 0.27, 0.014, 0.012), [0.046, 0.105, 0.056], { k: 0.04, fur: 0.24 });
    meat(`foreF${n}`, mid(el, wr, 0.24, -0.02, -0.018), [0.034, 0.1, 0.044], { k: 0.035, fur: 0.24 });
    leg(`foreF${n}`, mid(el, wr, 0.55, 0, -0.026), add(wr, [0, 0.012, -0.03]), 0.017, 0.015, { k: 0.025, fur: 0.24 });
    leg(`pawF${n}`, wr, pw, 0.041, 0.047, { k: 0.04, fur: 0.2 });
    const [hp, kn, hk, bp] = [y(m(0.105, 0.78, -0.43)), y(m(0.14, 0.505, -0.27 + zb * 0.4)), y(m(0.12, 0.27, -0.585 + zb * 0.85)), m(0.12, 0.05, back(-0.535 + zb))];
    s.add(`armB${n}`, hp, 'root');
    s.add(`foreB${n}`, kn, `armB${n}`);
    s.add(`pawB${n}`, hk, `foreB${n}`);
    // haunch: the big muscle in front, the hamstrings behind, a hollow between
    meat(`armB${n}`, mid(hp, kn, 0.42, -0.004, -0.012), [0.072, 0.185, 0.12], { rot: [-28, 0, 0], k: 0.07 });
    leg(`armB${n}`, y(m(0.085, 0.8, -0.555)), mid(kn, hk, 0.22, 0.002, -0.05), 0.062, 0.036, { k: 0.06 });
    meat(`armB${n}`, y(m(0.09, 0.83, -0.38)), [0.055, 0.06, 0.09], { k: 0.07 });
    meat(`foreB${n}`, add(kn, [0, 0.012, 0.004]), [0.052, 0.058, 0.052], { k: 0.05 });
    leg(`foreB${n}`, kn, hk, 0.052, 0.029, { k: 0.045, fur: 0.28 });
    meat(`foreB${n}`, mid(kn, hk, 0.3, 0.008, -0.026), [0.04, 0.1, 0.055], { rot: [50, 0, 0], k: 0.045, fur: 0.28 });
    leg(`foreB${n}`, mid(kn, hk, 0.5, 0, -0.04), add(hk, [0, 0.03, -0.026]), 0.014, 0.015, { k: 0.025, fur: 0.24 });
    meat(`pawB${n}`, add(hk, [0, 0.008, -0.012]), [0.031, 0.038, 0.036], { k: 0.03, fur: 0.2 });
    leg(`pawB${n}`, hk, bp, 0.034, 0.038, { k: 0.035, fur: 0.2 });
    for (const [paw, at, w] of [[`pawF${n}`, pw, 1.5], [`pawB${n}`, bp, 1.38]] as const) {
      body.ball(paw, add(at, [0, 0.012, 0.04]), [0.056 * w, 0.046 * w, 0.066 * w], { k: 0.04, fur: 0.3 });
      body.ball(paw, add(at, [0, -0.02, -0.01]), [0.045 * w, 0.03, 0.05 * w], { k: 0.03, fur: 0.16 });
      for (const a of [-1.5, -0.5, 0.5, 1.5]) {
        const q = add(at, [a * 0.029 * w, -0.004 - Math.abs(a) * 0.002, 0.04 + (0.08 - a * a * 0.011) * w]);
        body.limb(paw, add(q, [a * -0.004, 0.012, -0.05]), q, 0.02 * w, 0.0215 * w, { k: 0.012, fur: 0.2 });
        body.ball(paw, add(q, [0, -0.014, 0.004]), [0.0185 * w, 0.0155 * w, 0.02 * w], { k: 0.01, fur: 0.14 });
        spike(mesh, s.of(paw), [add(q, [0, -0.002, 0.016 * w]), add(q, [0, -0.004, 0.031 * w]), add(q, [0, -0.02, 0.038 * w])], 0.0066 * w, '#5a4c40', '#1c1612');
      }
    }
  });
  const lie = (p: Vec, n: Vec): Vec => {
    // down the legs, back along the trunk, down the chest
    const leg = smooth(0.62 + h, 0.5 + h, p[1]);
    const front = smooth(0.42, 0.55, p[2]) * (1 - leg);
    return along(blend(blend([0, -0.42, -1], [0, -1, -0.12], leg), [0, -1, -0.25], front), n);
  };
  const span = yield* body.skin(mesh, 0.0125, (q) => {
    q.flow = lie(q.at, q.n);
    // whorls: no coat lies perfectly straight
    q.flow = along(add(q.flow, [mottle(q.at[1] * 9, q.at[2] * 9, 3) - 0.5, 0, mottle(q.at[1] * 9, q.at[2] * 9, 8) - 0.5], 0.5), q.n);
    o.coat(q);
  });

  // The head, measured in skulls from its middle.
  const R = o.skull;
  const mid: Vec = [SKULL[0], SKULL[1] + lift, SKULL[2]];
  const e = (x: number, yy: number, z: number): Vec => [mid[0] + x * R, mid[1] + yy * R, mid[2] + z * R];
  const local = (p: Vec): Vec => times(add(p, mid, -1), 1 / R);
  const v3 = (x: number, yy: number, z: number): Vec => [x * R, yy * R, z * R];
  const j = o.jowl;
  const H = new Clay(s);
  H.base = { color: c.coat, k: 0.24 * R, matter: M.fur, fur: 0.3 };
  H.ball('head', e(0, 0.12, -0.12), v3(0.98, 0.9, 0.94), { fur: 0.5 });
  H.ball('head', e(0, 0.42, 0.3), v3(0.66, 0.44, 0.46), { fur: 0.32 });
  H.limb('head', y([0, 1.03, 0.56]), e(0, -0.12, -0.35), 0.13, 0.74 * R, { k: 0.4 * R, fur: 0.7 });
  // a short broad bridge between the eyes, and the box of the muzzle
  H.limb('head', e(0, 0.12, 0.72), e(0, -0.1, 1.2), 0.24 * R, 0.17 * R * j, { k: 0.2 * R, fur: 0.1 });
  H.ball('head', e(0, -0.32, 0.82), v3(0.5 * j, 0.34, 0.46), { fur: 0.16 });
  s.add('jaw', e(0, -0.34, 0.15), 'head');
  H.both((k, n, m) => {
    const f = (x: number, yy: number, z: number) => { const q = m(x, yy, z); return e(q[0], q[1], q[2]); };
    s.add(`ear${n}`, f(0.66, 0.66, -0.12), 'head');
    // cheeks, soft and full
    H.ball('head', f(0.54, -0.24, 0.22), v3(0.5, 0.48, 0.5), { fur: 0.5 });
    H.ball('head', f(0.62, -0.42, -0.1), v3(0.44, 0.48, 0.46), { fur: 0.8 });
    // brows, then the place the eye sits in
    H.limb('head', f(0.18, 0.47, 0.74), f(0.62, 0.46, 0.54), 0.12 * R, 0.11 * R, { k: 0.2 * R, fur: 0.2 });
    H.ball('head', f(0.44, 0.11, 0.9), v3(0.25, 0.23, 0.26), { cut: true, k: 0.14 * R, color: c.coat, rot: [0, k * 18, 0] });
    // whisker pads hang over the lip, and the lip runs up into a smile
    H.ball('head', f(0.205 * j, -0.37, 1.13), v3(0.255 * j, 0.225, 0.25), { k: 0.1 * R, fur: 0.12 });
    H.limb('head', f(0.34 * j, -0.43, 0.98), f(0.5 * j, -0.36, 0.55), 0.16 * R, 0.17 * R, { k: 0.14 * R, fur: 0.2 });
    // ears: round cups with thick rims
    H.ball(`ear${n}`, f(0.74, 0.86, -0.14), v3(0.37, 0.39, 0.2), { k: 0.16 * R, fur: 0.36, rot: [-12, k * 20, k * -26] });
    H.ball(`ear${n}`, f(0.77, 0.9, 0.04), v3(0.245, 0.27, 0.19), { cut: true, k: 0.07 * R, color: c.ear, rot: [-12, k * 20, k * -26] });
  });
  // the nose: a broad soft triangle with a nostril curling into each side
  const leather = { color: c.nose, matter: M.skin, fur: 0 } as const;
  H.limb('head', e(-0.16 * j, -0.1, 1.29), e(0.16 * j, -0.1, 1.29), 0.092 * R, 0.092 * R, { k: 0.05 * R, ...leather });
  H.ball('head', e(0, -0.15, 1.33), v3(0.15 * j, 0.1, 0.09), { k: 0.06 * R, ...leather });
  H.limb('head', e(0, -0.18, 1.34), e(0, -0.29, 1.32), 0.06 * R, 0.025 * R, { k: 0.05 * R, ...leather });
  for (const k of [1, -1]) H.limb('head', e(k * 0.085 * j, -0.165, 1.425), e(k * 0.19 * j, -0.17, 1.35), 0.031 * R, 0.017 * R, { cut: true, k: 0.03 * R, color: '#120707' });
  H.limb('head', e(0, -0.27, 1.39), e(0, -0.5, 1.37), 0.018 * R, 0.018 * R, { cut: true, k: 0.06 * R, color: '#1d0f0c' });
  H.ball('head', e(0, -0.62, 0.72), v3(0.27, 0.13, 0.56), { cut: true, k: 0.05 * R, color: '#8a3c40' });
  const hs = 0.0068 * Math.max(1, R / 0.135);
  const skull = yield* H.skin(mesh, hs, (q) => {
    const at = local(q.at);
    const [a, u] = onFace(at);
    // the coat parts at the nose, runs back over the skull and fans out over the cheeks
    const back = unit([at[0] * 1.3, at[1] * 0.6 + 0.12, -0.75]);
    q.flow = along(blend(back, [at[0] * 1.6, -0.75, -0.35], smooth(2, -28, u) * smooth(14, 45, a)), q.n);
    if (q.matter === M.fur) {
      o.face(q, a, u, at);
      // the line of the mouth runs from under the nose out along the lip and up into the cheek
      const lip = Math.max(at[2] > 0.3 ? smooth(0.05, 0.02, offLine(Math.abs(at[0]), at[1], [[0.02, -0.5], [0.1 * j, -0.575], [0.24 * j, -0.6], [0.42 * j, -0.55], [0.56 * j, -0.4]])[0]) : 0, at[2] > 1.2 ? smooth(0.026, 0.01, Math.abs(at[0])) * smooth(-0.24, -0.3, at[1]) : 0);
      q.color = blend(q.color, rgb('#1d100d'), lip * 0.92);
      q.extra = (q.extra ?? 0) * (1 - 0.9 * lip);
    } else q.extra = 0.55;
  });
  const J = new Clay(s);
  J.base = { color: c.pale, k: 0.2 * R, matter: M.fur, fur: 0.2 };
  for (const k of [1, -1]) J.limb('jaw', e(k * 0.4, -0.52, 0.2), e(k * 0.12 * j, -0.62, 0.9), 0.2 * R, 0.15 * R, { fur: 0.22 });
  J.ball('jaw', e(0, -0.64, 1.0), v3(0.2 * j, 0.17, 0.17), { fur: 0.14 });
  J.ball('jaw', e(0, -0.66, 0.42), v3(0.36, 0.2, 0.48), { fur: 0.34 });
  J.ball('jaw', e(0, -0.5, 0.7), v3(0.22, 0.115, 0.5), { cut: true, k: 0.05 * R, color: '#96484c' });
  yield* J.skin(mesh, hs, (q) => {
    const at = local(q.at);
    q.flow = along([at[0], -0.6, -0.8], q.n);
    // black lips
    if (at[1] < -0.55 || q.n[1] < 0.35) o.face(q, ...onFace(at), at);
    else [q.color, q.extra] = [blend(rgb('#1a0f0e'), q.color, 0.12), 0.02];
  });
  card(mesh, { at: e(0, -0.53, 0.2), dir: [0, -0.06, 1], face: [0, 1, 0.1], len: 0.98 * R, wide: 0.36 * R, curl: -0.25, color: [rgb('#8d3b42'), rgb('#e58a92')], matter: M.skin, hold: [[s.of('jaw'), 1]], segments: 9, arch: -0.25, extra: 0.85 });
  yield* eyes(mesh, s, {
    at: e(0.44, 0.1, 0.6), r: 0.26 * R, see: SEE, color: c.eye, zoom: 0.66, lid: c.coat, line: '#120a08', open: [0.96, 0.74], slant: o.slant, liner: 0.2, matter: M.fur,
    paint(at, n) {
      const q: Corner = { at, n, color: rgb(c.coat), matter: M.fur, hold: [] };
      const l = local(at);
      o.face(q, ...onFace(l), l);
      return q.color;
    },
  });
  const [ivory, gum] = ['#f4e8cc', '#fffaf0'];
  for (const [k, n] of [[1, 'L'], [-1, 'R']] as const) {
    const t = (x: number, yy: number, z: number) => e(k * x, yy, z);
    const bone = (joint: string, line: Vec[], r: number) => spike(mesh, s.of(joint), line, r * R, ivory, gum);
    bone('head', [t(0.19, -0.48, 1.06), t(0.195, -0.62, 1.08), t(0.185, -0.78, 1.03)], 0.066);
    bone('jaw', [t(0.155, -0.56, 1.09), t(0.165, -0.44, 1.13), t(0.155, -0.32, 1.11)], 0.052);
    for (let i = 0; i < 3; i++) {
      bone('head', [t(0.035 + i * 0.05, -0.5, 1.2 - i * 0.015), t(0.035 + i * 0.05, -0.6, 1.21 - i * 0.015)], 0.026);
      bone('jaw', [t(0.03 + i * 0.042, -0.54, 1.1 - i * 0.015), t(0.03 + i * 0.042, -0.46, 1.11 - i * 0.015)], 0.022);
      bone('head', [t(0.25 + i * 0.022, -0.52, 0.95 - i * 0.16), t(0.25 + i * 0.022, -0.66, 0.945 - i * 0.16)], 0.056);
      bone('jaw', [t(0.215 + i * 0.03, -0.56, 0.9 - i * 0.16), t(0.22 + i * 0.03, -0.45, 0.89 - i * 0.16)], 0.05);
    }
    // whiskers grow from four rows of dots
    for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
      const root = t((0.33 + i * 0.03) * j, -0.27 - row * 0.062, 1.27 - i * 0.075 - Math.abs(row - 1.5) * 0.025);
      const l = lerp(0.75, 1.5, mottle(i * 1.7 + 0.5, row * 2.3 + 0.5, k + 3)) * R;
      const out: Vec = unit([k * 1, 0.1 - row * 0.13, 0.32 - i * 0.16]);
      tube(mesh, { line: curve([root, add(add(root, out, l * 0.5), [0, l * 0.05, 0]), add(add(root, out, l), [0, -l * 0.2, -l * 0.14])], 9), wide: (q) => 0.0013 * (1 - q * 0.85), hold: () => [[s.of('head'), 1]], color: () => [0.98, 0.96, 0.92], matter: M.horn, sides: 4 });
    }
    // long pale hairs across the opening of the ear
    for (let i = 0; i < 46; i++) {
      const q = i / 45;
      const inner = t(0.55 + 0.16 * q, 0.68 + 0.36 * q * mottle(i * 1.7, 2.5), 0.0 - 0.04 * q);
      card(mesh, { at: inner, dir: [k * lerp(0.7, 0.2, q), lerp(0.45, 1, q), 0.75], face: [k * 0.2, 0.2, 1], len: lerp(0.22, 0.42, mottle(i * 3.1, 7.5)) * R, wide: 0.05 * R, curl: 0.35, sweep: k * 0.4, color: [times(rgb(c.ear), 0.75), rgb(c.pale)], matter: M.lock, hold: [[s.of(`ear${n}`), 1]], segments: 5, extra: (i * 0.37) % 1, flex: 0.07 });
    }
  }
  // the tail is furry as well
  const line: Vec[] = [y([0, 0.86, -0.54]), y([0, 0.8, -0.7]), y([0.03, 0.6, -0.84]), [0.09, 0.42 + h * 0.4, -0.98], [0.2, 0.38 + h * 0.4, -1.14], [0.34, 0.52 + h * 0.4, -1.22], [0.42, 0.72 + h * 0.4, -1.16], [0.38, 0.86 + h * 0.4, -1.02]];
  s.chain('tail', curve(line, TAIL), 'root');
  const fine = curve(line, 90);
  tube(mesh, { line: fine, sides: 18, matter: M.fur, wide: (t) => lerp(0.058, 0.036, Math.pow(t, 0.7)) * Math.sqrt(Math.max(0.02, Math.min(1, (1 - t) * 16))), hold: (t) => { const p = Math.min(TAIL - 1.001, t * (TAIL - 1)); const i = Math.floor(p); return [[s.of(`tail${i}`), 1 - (p - i)], [s.of(`tail${i + 1}`), p - i]]; }, color: o.tail, extra: () => 0.5 });
  if (o.tuft) for (let i = 0; i < 170; i++) {
    const a = i * 2.4;
    const t = 0.86 + 0.14 * (((i * 7) % 170) / 170);
    const at = fine[Math.round(t * 89)];
    const d = unit(add(fine[89], fine[80], -1));
    const out = along([Math.cos(a), Math.sin(a), Math.sin(a * 1.7)], d);
    card(mesh, { at, dir: add(d, out, 0.4), face: out, len: 0.17, wide: 0.038, curl: -0.7, color: [times(rgb(c.dark), 0.8), blend(rgb(c.dark), rgb(c.coat), 0.18 * (i % 3))], matter: M.lock, hold: [[s.of(`tail${TAIL - 1}`), 1]], flex: 0.2, segments: 6, extra: (i % 10) / 10 });
  }
  return { span, skull, e, local };
}

/** Weight on the feet, breath in the ribs, eyes on you. */
function stand(p: Pose, m: Mood, roar: number) {
  const w = m.t * 1.5;
  const breath = Math.sin(w);
  p.scale('spine1', 1 + breath * 0.008);
  p.turn('spine1', breath * 0.4 - roar * 2, m.x * 2.5, 0);
  p.turn('chest', -breath * 0.4 - roar * 2, m.x * 4, 0);
  p.turn('neck0', -m.y * 5 + breath * 0.7 - roar * 7, m.x * 11 + 5, 0);
  p.turn('neck1', -m.y * 6 - roar * 5, m.x * 12 + 6, -m.x * 2);
  p.turn('head', -m.y * 13 - breath * 0.5 + roar * 2 + Math.sin(m.t * 27) * roar * 0.7, m.x * 20 + 9, -m.x * 5 + Math.sin(m.t * 0.37) * 3);
  // panting a little, then all the way open
  p.turn('jaw', -4 + Math.max(0, Math.sin(m.t * 0.31) - 0.6) * (12 + 7 * Math.sin(m.t * 9)) + roar * 40, 0, 0);
  gazeOf(p, m, SEE, 0.33 + roar * 0.1, 0.35 + roar * 0.6);
  // each ear listens on its own, and both lie back for a roar
  for (const [n, k, at] of [['L', 1, 0], ['R', -1, 2.3]] as const) {
    const q = (m.t + at) % 5.3;
    const flick = q < 0.5 ? Math.sin((q / 0.5) * Math.PI * 3) * (1 - q / 0.5) : 0;
    p.turn(`ear${n}`, -roar * 26 + Math.sin(m.t * 0.6 + at) * 3, k * (flick * 16 + Math.sin(m.t * 0.5 + at) * 6), k * (-roar * 16 - flick * 8));
  }
  const lash = 1 + m.act * 1.2;
  p.chain('tail', TAIL, (t, i) => [Math.sin(m.t * 0.8 - i * 0.5) * 3 * t, Math.sin(m.t * 1.3 * lash - i * 0.6) * 9 * t * lash, Math.sin(m.t * 0.9 - i * 0.4) * 2]);
}
const roarOf = (m: Mood) => (m.since < 2 ? smooth(0.06, 0.3, m.since) * (1 - smooth(1.35, 1.9, m.since)) : 0);
/** Breath and grit from an open mouth. */
function shout(d: Dust, p: Pose, m: Mood, color: Rgb, breath: Rgb) {
  const roar = roarOf(m);
  if (roar < 0.4) return;
  const mouth = p.where('jaw', add(p.bones.at('jaw'), [0, -0.03, 0.17]));
  const ahead = unit(add(p.way('head', [0, -0.05, 1]), p.way('jaw', [0, 0.4, 1])));
  d.every('breath', 70, m.dt, () => d.add('mist', { at: jitter(mouth, 0.02), v: add(times(ahead, any(1.2, 2.2)), [any(0.25), any(0.2), any(0.25)]), size: any(0.03, 0.06), grow: 6, color: breath, strength: 0.011, life: 1.1, rise: 0.15, drag: 1.7, wild: 0.4 }));
  d.every('grit', 60, m.dt, () => d.add('spark', { at: jitter(mouth, 0.03), v: add(times(ahead, any(1.5, 3.4)), [any(0.6), any(0.6), any(0.6)]), size: any(0.004, 0.009), color, strength: 0.6, life: 1.3, rise: -0.3, drag: 1.3, wild: 1.1, streak: 0.6 }));
}
const feet = [['pawFL', 0.13], ['pawFR', 0.13], ['pawBL', 0.13], ['pawBR', 0.13], ['spine0', 0.4], ['chest', 0.36]] as [string, number][];

/** Locks of hair grown over part of a mesh, each lying the way `lie` says. */
const hair = (mesh: Mesh, part: Part, gap: number, seed: string, want: (q: Corner) => boolean, lock: (q: Corner, rand: () => number) => { lie: Vec; len: number; wide: number; root: Vec; tip: Vec; drop?: Vec; flex: number; up?: number; curl?: number }) => scatter(mesh, part, gap, seed, want, (q, rand) => {
  const [x, yy, z] = q.at;
  // neighbours bend the same way, so the hair falls in waves
  const wave = mottle(x * 8 + 5, yy * 8, z * 8) - 0.5;
  const o = lock(q, rand);
  const dir = add(add(along(o.lie, q.n), q.n, (o.up ?? 0.2) + rand() * 0.1), [wave, 0, wave * 0.5], 0.6);
  card(mesh, { at: add(q.at, q.n, -0.012), dir, face: q.n, len: o.len * lerp(0.75, 1.25, rand()), wide: o.wide * lerp(0.7, 1.25, rand()), curl: (o.curl ?? -0.3) + (rand() - 0.5) * 0.7, sweep: wave * 2 + (rand() - 0.5) * 0.7, drop: o.drop, color: [o.root, times(o.tip, lerp(0.88, 1.14, rand()))], matter: M.lock, hold: q.hold, flex: o.flex, segments: 8, extra: rand(), arch: 0.32 });
});
/** Away from the ears, so that nothing grows over them. */
const clear = (l: Vec) => Math.hypot(Math.abs(l[0]) - 0.76, l[1] - 0.92, l[2] + 0.02) > 0.36;

export const lion = /*#__PURE__*/ beast({
  id: 'lion', name: 'Lion', about: 'More than four thousand locks of mane, gold at the face and nearly black at the edge, and every one of them moves when the wind does.', act: 'Roar', lasts: 2,
  view: { at: [0.02, 0.73, 0.16], far: 3.2, turn: 30, tip: 4 },
  feet, fur: { layers: 14, long: 0.042, fine: 170, stand: 0.3 }, wind: [0.42, 0.05, -0.42],
  coats: [
    { name: 'Savanna', colors: { coat: '#d08f45', pale: '#fbe9cc', dark: '#2a150b', nose: '#5a302a', eye: '#d9780f', ear: '#a8705a', mane: '#eda33e', mane3: '#a9521c', mane2: '#3a180a', dust: '#ffdca0', breath: '#ffe6bf' }, scene: { high: '#c4b28c', low: '#54422c', glow: '#d09a48', key: '#fff0da', rim: '#ffd59a', floor: 0, bright: 1.0, ground: { kind: 'earth', color: '#a5804f' }, lights: 0.4 } },
    { name: 'White', colors: { coat: '#e9dcc4', pale: '#fffaf0', dark: '#8a7460', nose: '#c0807c', eye: '#4aa8e0', ear: '#d8aca0', mane: '#fff6e4', mane3: '#dcc6a2', mane2: '#a08464', dust: '#fff6e0', breath: '#f2f6ff' }, scene: { high: '#a8b8c4', low: '#4a4e4c', glow: '#c0ac84', key: '#fff8ee', rim: '#eef2ff', floor: 0, bright: 0.94, ground: { kind: 'earth', color: '#b0a48c' }, lights: 0.35 } },
    { name: 'Black mane', colors: { coat: '#b9763a', pale: '#f2d6aa', dark: '#140b08', nose: '#2c1a18', eye: '#ffb01e', ear: '#7a584a', mane: '#8a4a1e', mane3: '#3a1c10', mane2: '#120a08', dust: '#ffc98a', breath: '#ffe0c0' }, scene: { high: '#9a6e68', low: '#2f1d1c', glow: '#dc6a30', key: '#ffe6c8', rim: '#ffae6a', floor: 0, bright: 1.14, ground: { kind: 'earth', color: '#8a5f42' }, lights: 0.5 } },
  ],
  *build(mesh, s, c) {
    const [coat, pale, dark, mane, mane3, mane2] = [c.coat, c.pale, c.dark, c.mane, c.mane3, c.mane2].map(rgb);
    const { span, skull, e, local } = yield* bigCat(mesh, s, c as unknown as CatTones, {
      stride: [0.05, -0.05, -0.06, 0.07], low: 0.07, long: 0.92, tuft: true, skull: 0.15, jowl: 1.2, stout: 1.34, slant: 7,
      tail: (t) => blend(coat, dark, smooth(0.84, 0.95, t)),
      coat(q) {
        const [x, yy, z] = q.at;
        const under = smooth(-0.2, -0.85, q.n[1]) * 0.8;
        const inner = yy < 0.55 ? smooth(0.2, 0.9, -q.n[0] * Math.sign(x)) * 0.6 : 0;
        q.color = blend(q.color, pale, Math.max(under, inner));
        // darker along the back, a shadow of spots left from being a cub, pale socks
        const patch = mottle(yy * 14, z * 14, Math.sign(x) * 3);
        q.color = times(q.color, (0.98 + 0.1 * (patch - 0.5)) * (1 - 0.2 * smooth(0.78, 0.92, yy)));
        q.color = blend(q.color, pale, 0.5 * smooth(0.2, 0.05, yy));
        q.extra = (q.extra ?? 0) * (0.8 + 0.3 * patch) * (1 + under);
      },
      face(q, a, u, l) {
        const near = (x: number, yy: number, rx: number, ry: number) => smooth(1.3, 0.55, Math.hypot((a - x) / rx, (u - yy) / ry));
        // light over and under the eye, on the lips, the cheeks and the chin
        const light = Math.max(near(26, 31, 13, 7) * 0.5, near(38, -11, 16, 7) * 0.7, smooth(-9, -15, u) * smooth(36, 24, a), smooth(-24, -32, u) * 0.95, smooth(50, 66, a) * smooth(10, -20, u) * 0.4);
        q.color = blend(q.color, pale, light);
        // a warmer stripe up the forehead and along the bridge
        q.color = times(q.color, 1 - 0.18 * smooth(14, 2, a) * smooth(16, 50, u) + 0.06 * (mottle(l[0] * 6, l[1] * 6, l[2] * 6) - 0.5));
        q.color = blend(q.color, blend(coat, mane3, 0.5), 0.45 * smooth(13, 5, a) * smooth(-7, 0, u) * smooth(28, 14, u));
        const tear = offLine(a, u, [[16, 0], [15, -5], [17, -10]]);
        q.color = blend(q.color, dark, 0.7 * smooth(2.6, 0.8, tear[0]) * (1 - 0.6 * tear[1]));
        // rows of dots where the whiskers grow
        if (a > 11 && a < 28 && u < -9 && u > -22) q.color = blend(q.color, dark, 0.7 * smooth(0.66, 0.82, Math.cos((u + 12) * 1.9) * 0.5 + Math.cos(a * 1.5 + u) * 0.5));
        if (l[1] > 0.7 && Math.abs(l[0]) > 0.5 && q.n[2] < -0.1) q.color = blend(q.color, dark, 0.6);
      },
    });
    // The mane is grown on a form of its own: a wheel behind the face, then down the neck and over the chest.
    const form = new Clay(s);
    form.base = { color: c.mane2, k: 0.1, matter: M.fur, fur: 0.6 };
    form.ball('head', e(0, 0.0, -0.36), [0.19, 0.19, 0.085], { fur: 0.5 });
    form.ball('neck1', [0, 0.98, 0.56], [0.225, 0.245, 0.15]);
    form.ball('neck0', [0, 0.86, 0.47], [0.235, 0.26, 0.18]);
    form.ball('neck0', [0, 0.92, 0.33], [0.16, 0.16, 0.2]);
    form.ball('chest', [0, 0.66, 0.48], [0.19, 0.23, 0.16]);
    /** 0 beside the face, 1 at the far edge. */
    const age = (p: Vec) => { const l = local(p); return clamp(0.3 - l[2] * 0.4 + Math.max(0, -l[1] - 1) * 0.15 + (mottle(p[0] * 9, p[1] * 9, p[2] * 9) - 0.5) * 0.34); };
    const tone = (t: number) => (t < 0.5 ? blend(mane, mane3, smooth(0.05, 0.5, t)) : blend(mane3, mane2, smooth(0.45, 0.95, t)));
    const round = yield* form.skin(mesh, 0.021, (q) => { q.color = times(tone(age(q.at)), 0.55); });
    const grow = (part: Part, gap: number, want: (q: Corner) => boolean, long: number, seed: string, wide = 0.029) => hair(mesh, part, gap, seed, want, (q, rand) => {
      const l = local(q.at);
      const face = smooth(-0.7, 0.1, l[2]) * smooth(-1.9, -0.9, l[1]);
      const crown = smooth(0.5, 1.1, l[1]);
      // a sunburst round the face, swept back over the crown, falling with its own weight below
      const out = unit([l[0], l[1] + 0.12, 0]);
      const lie: Vec = add(add([l[0] * 0.5, -1, -0.5], out, face * 1.9), [0, 0.6, -0.95], crown);
      const t = clamp(age(q.at) + (rand() - 0.5) * 0.28);
      const k = tone(t);
      return { lie, len: long * lerp(0.25, 0.17, Math.max(face * 0.8, crown)) * (1 + 0.25 * smooth(-1.2, -3, l[1])), wide, root: times(k, 0.6), tip: blend(k, tone(Math.max(0, t - 0.3)), 0.6), drop: blend([0, -1.0, -0.15], [0, -0.45, -0.8], Math.max(crown, face * 0.5)), flex: 0.42, up: lerp(0.18, 0.42, face), curl: -0.55 };
    });
    yield* grow(round, 0.0142, (q) => q.n[1] > -0.8, 1, 'mane');
    yield* grow(round, 0.0185, (q) => local(q.at)[2] > -0.75 && local(q.at)[1] > -1.6, 0.86, 'wheel', 0.025);
    // and it creeps on to the head: over the brow, down the cheeks and under the chin
    yield* grow(skull, 0.0135, (q) => {
      const l = local(q.at);
      const [a, u] = onFace(l);
      return (a > 63 - 12 * smooth(-10, -40, u) || u > 53 - 12 * smooth(10, 40, a)) && clear(l) && l[1] > -0.95;
    }, 0.72, 'cheek', 0.024);
    yield* grow(span, 0.021, (q) => q.at[1] > 0.42 && q.at[2] > 0.26 && q.at[1] > 0.8 - (q.at[2] - 0.26) * 2.2 && Math.abs(q.at[0]) < 0.16 && Math.abs(q.n[1]) < 0.7, 0.9, 'bib');
    // elbows and the backs of the legs carry a fringe
    yield* hair(mesh, span, 0.017, 'fringe', (q) => q.n[2] < -0.45 && q.at[1] > 0.2 && q.at[1] < 0.52 && q.at[2] > -0.1, (q, rand) => ({ lie: [0, -1, -0.5], len: 0.07 * (0.6 + rand() * 0.6), wide: 0.018, root: times(q.color, 0.7), tip: blend(q.color, pale, 0.3), flex: 0.12, up: 0.3 }));
  },
  pose(p, m) { stand(p, m, roarOf(m)); },
  effects(d, p, m, c) {
    d.every('gold', 14, m.dt, () => d.add('spark', { at: [any(1.7), any(0.05, 1.6), any(1.3)], v: [any(0.2, 0.6), any(0.06), any(-0.3, 0)], size: any(0.004, 0.011), color: c.dust, strength: 0.5, life: 5, wild: 0.2, drag: 0.15 }));
    d.every('haze', 3, m.dt, () => d.add('mist', { at: [any(1.6), any(0.03, 0.12), any(1.2)], v: [0.2, 0.01, any(0.04)], size: any(0.3, 0.55), grow: 1.5, color: c.dust, strength: 0.03, life: 5, wild: 0.03 }));
    // dry grass on the wind
    d.every('straw', 1.6, m.dt, () => d.add('petal', { at: [-1.7, any(0.1, 1.5), any(0.9)], v: [any(0.7, 1.1), any(0.12), any(-0.3, 0)], size: any(0.012, 0.026), color: c.mane, life: 4, rise: -0.06, drag: 0.05, wild: 0.6, spin: 3 }));
    shout(d, p, m, c.dust, c.breath);
    if (m.since < 0.05 && m.dt) for (let i = 0; i < 30; i++) d.add('mist', { at: [any(0.5), 0.03, any(0.6)], v: [any(0.7), any(0, 0.25), any(0.7)], size: any(0.05, 0.12), grow: 4, color: c.dust, strength: 0.08, life: 1.8, drag: 1.4, wild: 0.2 });
  },
});

/** The black strokes on a tiger's face, in degrees across and up. */
const STROKES: [wide: number, line: [number, number][]][] = [
  [3.4, [[0, 38], [5, 45], [13, 48]]], [3.6, [[0, 51], [9, 56], [22, 55]]], [3.8, [[0, 64], [16, 69], [40, 63]]], [2.6, [[5, 27], [7, 34]]],
  [3.2, [[17, 41], [27, 45], [38, 41]]], [2.6, [[13, 33], [19, 37]]], [3.0, [[44, 39], [53, 34], [60, 24]]], [3.4, [[33, 53], [48, 50], [60, 42]]],
  [3.4, [[51, 12], [60, 6], [65, -6], [62, -18]]], [4.2, [[63, 24], [74, 14], [79, -4], [75, -24]]], [4.6, [[74, 38], [87, 22], [93, 2], [89, -26]]],
  [2.8, [[42, -9], [50, -14], [54, -23]]], [4.8, [[100, 34], [107, 10], [106, -18]]], [4.8, [[115, 32], [121, 8], [119, -20]]], [4.8, [[129, 24], [134, 0], [130, -24]]],
];
export const tiger = /*#__PURE__*/ beast({
  id: 'tiger', name: 'Tiger', about: 'Thick winter fur that parts in the wind, breath showing, and every stripe painted into the coat.', act: 'Roar', lasts: 2,
  view: { at: [0.02, 0.6, 0.12], far: 3.1, turn: 32, tip: 5 },
  feet, fur: { layers: 16, long: 0.066, fine: 150, stand: 0.34 }, wind: [0.4, 0.03, -0.4],
  coats: [
    { name: 'Siberian', colors: { coat: '#e0701a', pale: '#fff3e2', dark: '#160d0a', nose: '#e08f86', eye: '#d87a12', ear: '#c49484', dust: '#f4f8ff', breath: '#eaf2ff' }, scene: { high: '#a4b8ca', low: '#3a4856', glow: '#86a4b8', key: '#fff4e4', rim: '#dcecff', floor: 0, bright: 0.92, ground: { kind: 'snow', color: '#dfe8f2' }, lights: 0.35 } },
    { name: 'White', colors: { coat: '#efe8dc', pale: '#ffffff', dark: '#2c211c', nose: '#d8908c', eye: '#3aa8ec', ear: '#e0bab0', dust: '#ffffff', breath: '#ffffff' }, scene: { high: '#8ea4bc', low: '#2e3a4a', glow: '#6d8aa8', key: '#fff8f0', rim: '#d0e2ff', floor: 0, bright: 0.86, ground: { kind: 'snow', color: '#d4e0f0' }, lights: 0.3 } },
    { name: 'Golden', colors: { coat: '#eaa24a', pale: '#fff6e4', dark: '#8a4a1c', nose: '#d8907e', eye: '#f0b428', ear: '#e0bca0', dust: '#fff0d0', breath: '#fff4e4' }, scene: { high: '#a8a888', low: '#38402c', glow: '#b8a050', key: '#fff2d8', rim: '#ffe8b8', floor: 0, bright: 1, ground: { kind: 'earth', color: '#8a7a50' }, lights: 0.5 } },
  ],
  *build(mesh, s, c) {
    const [pale, coat, dark] = [c.pale, c.coat, c.dark].map(rgb);
    const low = 0.12;
    const far = (t: number, edge: number, soft = 0.16) => smooth(edge, edge + soft, t);
    const face = (q: Corner, a: number, u: number, l: Vec) => {
      const near = (x: number, yy: number, rx: number, ry: number) => smooth(1.2, 0.75, Math.hypot((a - x) / rx, (u - yy) / ry));
      const wob = (mottle(l[0] * 9 + 9, l[1] * 9, l[2] * 9) - 0.5) * 3;
      const light = Math.max(near(28, 32, 15, 8), near(38, -10, 17, 8), smooth(50, 62, a + wob) * smooth(14, 2, u), smooth(-9, -15, u) * smooth(50, 38, a), smooth(-22, -30, u), near(66, 30, 12, 8) * 0.7);
      q.color = blend(q.color, times(coat, 0.86), smooth(15, 5, a) * smooth(60, 20, u) * smooth(-6, 4, u) * 0.5);
      q.color = blend(q.color, pale, light * smooth(125, 100, a));
      let ink = 0;
      for (const [w, line] of STROKES) {
        const [d, t] = offLine(a + wob * (l[0] < 0 ? 1.3 : 0.7), u + wob * 0.6, line);
        // brush strokes: thin at both ends
        const thick = w * (0.4 + 0.75 * Math.sin(Math.PI * clamp(t * 0.86 + 0.1)));
        ink = Math.max(ink, smooth(thick, thick * 0.55, d));
      }
      ink = Math.max(ink, smooth(2.8, 1, offLine(a, u, [[16, 0], [15, -5], [17, -10]])[0]) * 0.85);
      // hoops over the back of the head
      const hoop = Math.abs((((l[2] + (mottle(l[0] * 3, l[1] * 3) - 0.5) * 0.14) * 3.6) % 1 + 1) % 1 - 0.5) * 2;
      ink = Math.max(ink, smooth(0.42, 0.28, hoop) * smooth(-0.3, -0.5, l[2]) * smooth(0.0, 0.35, l[1]) * smooth(0.8, 0.6, Math.abs(l[0])));
      if (a > 11 && a < 28 && u < -9 && u > -22) ink = Math.max(ink, 0.75 * smooth(0.35, 0.75, Math.cos((u + 12) * 1.8)) * smooth(0.2, 0.7, Math.cos(a * 1.3 + u)));
      q.color = blend(q.color, dark, ink * 0.97);
      // black backs to the ears, each with a white spot
      if (l[1] > 0.62 && Math.abs(l[0]) > 0.45 && q.n[2] < 0.1) q.color = blend(pale, dark, smooth(0.1, 0.17, Math.hypot(Math.abs(l[0]) - 0.8, l[1] - 0.9)));
      q.extra = (q.extra ?? 0) * (1 + 0.5 * smooth(50, 75, a) * smooth(20, 0, u));
    };
    const { span, skull, local } = yield* bigCat(mesh, s, c as unknown as CatTones, {
      stride: [0.13, -0.1, -0.1, 0.12], low, long: 0.9, tuft: false, skull: 0.158, jowl: 1.06, stout: 1.36, slant: 9,
      tail: (t, a) => (t > 0.93 ? dark : blend(blend(coat, pale, smooth(0.3, 0.42, Math.min(a, 1 - a)) * 0.9), dark, far(Math.sin(t * 58 + Math.sin(a * 6.28) * 0.5), 0.2, 0.3))),
      face,
      coat(q) {
        const [x, yy, z] = [q.at[0], q.at[1] + low * Math.min(1, q.at[1] / 0.6), q.at[2]];
        const side = x < 0 ? 31.7 : 0;
        // white below, inside the legs, up the chest and on the toes
        const under = Math.max(smooth(-0.15, -0.75, q.n[1]) * smooth(0.35, 0.6, yy), yy < 0.62 ? smooth(0.15, 0.8, -q.n[0] * Math.sign(x)) : 0, smooth(0.25, 0.8, q.n[2]) * smooth(0.46, 0.6, yy) * smooth(0.4, 0.5, z), 0.85 * smooth(0.13, 0.07, yy));
        q.color = blend(q.color, times(coat, 0.8), smooth(0.8, 0.94, yy) * 0.5);
        q.color = blend(q.color, pale, under * 0.95);
        // Stripes hang from the spine and climb from the belly. Each is its own length, some split in two.
        const drift = (mottle(yy * 5 + side, z * 4) - 0.5) * 0.14 + (mottle(yy * 14 + side, z * 9, 5) - 0.5) * 0.035;
        const lean = (yy - 0.75) * 0.16;
        const at = (z + drift + lean) * 8.4 + side * 0.31;
        const one = Math.floor(at);
        const chance = mottle(one * 7.7 + 0.5, side + 0.5, 2.5);
        const f = Math.abs(at - one - 0.5) * 2;
        const down = lerp(0.62, 0.42, chance);
        const thick = 0.46 * smooth(down, down + 0.2, yy) * (0.75 + 0.5 * mottle(yy * 11, one * 3.3, side));
        const rise = 0.36 * smooth(0.78, 0.56, yy) * smooth(0.38, 0.55, yy) * (chance > 0.4 ? 1 : 0.3);
        const split = chance > 0.35 && chance < 0.8 ? 0.17 * smooth(0.56, 0.68, yy) * smooth(0.88, 0.76, yy) : 0;
        const wide = Math.max(thick, rise) * (z > 0.2 ? lerp(1, 0.42, smooth(0.2, 0.36, z) * smooth(0.95, 0.8, yy)) : 1);
        const trunk = smooth(wide + 0.07, wide - 0.05, f) * (1 - smooth(split + 0.02, split - 0.05, f) * Number(split > 0.05));
        // rings on the legs: bold behind, a few broken bars in front
        const ringAt = (yy + (mottle(z * 12, yy * 6, side) - 0.5) * 0.05) * 13.5;
        const g = Math.abs(ringAt - Math.floor(ringAt) - 0.5) * 2;
        const inner = smooth(0, 0.7, -q.n[0] * Math.sign(x));
        const bar = 0.42 * smooth(0.12, 0.2, yy) * (z > 0 ? 0.55 + 0.45 * inner : 0.9) * (0.6 + 0.8 * mottle(ringAt * 2.1, z * 8, side));
        const leg = smooth(bar + 0.08, bar - 0.05, g) * smooth(0.02, 0.2, bar);
        q.color = blend(q.color, dark, lerp(leg, trunk, smooth(0.46, 0.58, yy)) * 0.97);
        if (z > 0.38 && yy > 0.6) q.extra = (q.extra ?? 0) * 1.5;
      },
    });
    // a ruff that runs from the cheeks under the chin, and a deep white bib
    yield* hair(mesh, skull, 0.0125, 'ruff', (q) => {
      const l = local(q.at);
      const [a, u] = onFace(l);
      return a > 68 && a < 122 && u < 26 && l[1] > -0.95 && clear(l);
    }, (q, rand) => {
      const l = local(q.at);
      return { lie: [Math.sign(l[0]) * 0.7, -0.75, -0.75], len: lerp(0.075, 0.13, smooth(0.2, -0.5, l[1])) * (0.8 + rand() * 0.4), wide: 0.026, root: times(q.color, 0.75), tip: q.color, drop: [0, -0.5, 0], flex: 0.3, up: 0.42 };
    });
    yield* hair(mesh, span, 0.0155, 'bib', (q) => q.at[2] > 0.36 && q.at[1] > 0.42 && q.at[1] < 0.95 && q.n[2] > 0.15 && Math.abs(q.at[0]) < 0.15, (q, rand) => ({ lie: [q.at[0] * 1.5, -1, 0.1], len: 0.12 * (0.7 + rand() * 0.6), wide: 0.03, root: times(q.color, 0.78), tip: blend(q.color, pale, 0.25), drop: [0, -0.7, 0], flex: 0.32, up: 0.26 }));
    yield* hair(mesh, span, 0.017, 'fringe', (q) => q.n[2] < -0.45 && q.at[1] > 0.18 && q.at[1] < 0.5 && Math.abs(q.at[0]) > 0.05, (q, rand) => ({ lie: [0, -1, -0.5], len: 0.075 * (0.6 + rand() * 0.6), wide: 0.02, root: times(q.color, 0.75), tip: q.color, flex: 0.14, up: 0.3 }));
  },
  pose(p, m) {
    stand(p, m, roarOf(m));
    // a slow shift of weight, shoulders rolling
    p.move('chest', Math.sin(m.t * 0.75) * 0.008, 0, 0);
    p.turn('neck0', 8, 0, 0);
    p.turn('head', -8, 0, 0);
  },
  effects(d, p, m, c) {
    // the snow drives across on the same wind as the fur
    d.every('snow', 60, m.dt, () => d.add('snow', { at: [any(-2.6, 1.4), any(0.6, 2), any(1.6)], v: [any(0.35, 0.75), any(-0.4, -0.2), any(-0.25, 0.05)], size: any(0.005, 0.015), color: c.dust, strength: 0.85, life: 5.5, wild: 0.24, drag: 0.03 }));
    d.every('drift', 3, m.dt, () => d.add('mist', { at: [any(-1.9, 0.8), any(0.02, 0.1), any(1.2)], v: [any(0.4, 0.7), 0.01, any(0.05)], size: any(0.15, 0.35), grow: 1.8, color: c.dust, strength: 0.05, life: 3, wild: 0.05 }));
    if (Math.sin(m.t * 1.5) < -0.2 && m.act < 0.1) d.every('puff', 9, m.dt, () => d.add('mist', { at: p.where('head', add(p.bones.at('head'), [any(0.02), 0, 0.28])), v: add(times(p.way('head', [0, -0.2, 1]), 0.3), [any(0.04) + 0.1, 0.02, any(0.04)]), size: any(0.02, 0.04), grow: 5, color: c.breath, strength: 0.045, life: 1.5, rise: 0.1, drag: 1.2, wild: 0.15 }));
    shout(d, p, m, c.dust, c.breath);
    if (m.since < 0.05 && m.dt) for (let i = 0; i < 40; i++) d.add('snow', { at: [any(0.5), 0.02, any(0.7)], v: [any(0.9), any(0.1, 0.9), any(0.9)], size: any(0.006, 0.018), color: c.dust, strength: 0.9, life: 1.6, rise: -1, drag: 0.8, wild: 0.3 });
  },
});
