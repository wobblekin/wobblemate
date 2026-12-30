import type { Mood } from './beast.ts';
import type { Pose } from './pose.ts';
import { Clay, M, add, blend, cross, dot, eyeball, rgb, smooth, times, unit } from './sculpt.ts';
import type { Matter, Mesh, Rgb, Skeleton, Steps, Vec } from './sculpt.ts';

// Large eyes with lids that close over them. A face lives by these more than by anything else on it.

export interface EyeShape {
  /** The left one: its middle, its size and where it looks. The right one is its mirror. */
  at: Vec; r: number; see: Vec;
  color: Rgb;
  /** 1 for the slit of a snake. */
  slit?: number;
  /** Smaller numbers make the iris fill more of the eye. */
  zoom: number;
  /** The lid, and the dark line round the opening. */
  lid: Rgb; line: Rgb;
  /** Width and height of the opening, as a share of the eye. */
  open?: [wide: number, high: number];
  /** Degrees by which the outer corner stands higher. */
  slant?: number;
  /** Thickness of the line, as a share of the eye. */
  liner?: number;
  matter?: Matter;
  joint?: string;
  /** Paints the skin round the opening. */
  paint?(at: Vec, n: Vec): Vec;
}
/** What each kind of creature needs to move its lids: the line they turn about. */
const hinge = (see: Vec, k: number): Vec => unit(cross([0, 1, 0], [see[0] * k, see[1], see[2]]));

export function* eyes(mesh: Mesh, s: Skeleton, o: EyeShape): Steps {
  const { r, matter = M.skin, joint = 'head', liner = 0.16 } = o;
  const [ow, oh] = o.open ?? [0.9, 0.84];
  const see0 = unit(o.see);
  for (const [k, n] of [[1, 'L'], [-1, 'R']] as const) {
    const c: Vec = [o.at[0] * k, o.at[1], o.at[2]];
    const see: Vec = [see0[0] * k, see0[1], see0[2]];
    const bone = s.of(joint);
    s.add(`eye${n}`, c, joint);
    eyeball(mesh, s.of(`eye${n}`), c, r, see, o.color, o.slit ?? 0, o.zoom);
    // the opening is an oval in a cap of skin, leaning up at the outer corner
    const side = hinge(see0, k);
    const up = cross(see, side);
    const lean = ((o.slant ?? 0) * Math.PI) / 180 * k;
    const [a, b] = [add(times(side, Math.cos(lean)), up, Math.sin(lean)), add(times(up, Math.cos(lean)), side, -Math.sin(lean))];
    const hole = (p: Vec) => { const v = add(p, c, -1); return Math.hypot(dot(v, a) / (r * ow), dot(v, b) / (r * oh)); };
    const L = new Clay(s);
    L.base = { color: o.lid, k: r * 0.2, matter, fur: 0 };
    L.ball(joint, c, r * 1.17);
    L.form(joint, add(c, see, r), r * 1.3, (x, y, z) => { const p: Vec = [x, y, z]; return dot(add(p, c, -1), see) < 0 ? r : (hole(p) - 1) * r * Math.min(ow, oh) * 0.9; }, { cut: true, k: r * 0.08, color: o.line });
    const [lid, line] = [rgb(o.lid), rgb(o.line)];
    yield* L.skin(mesh, r * 0.1, (q) => {
      const near = dot(add(q.at, c, -1), see) > 0 ? smooth(1 + liner * 1.7, 1 + liner, hole(q.at) + (dot(add(q.at, c, -1), b) > 0 ? -liner * 0.35 : 0)) : 0;
      q.color = blend(o.paint?.(q.at, q.n) ?? lid, line, near);
      q.matter = near > 0.4 ? M.skin : matter;
      q.extra = near > 0.4 ? 0.12 : matter === M.fur ? 0.06 : 0.35;
      q.flow = unit(add(q.n, [0, 0.3, -1]));
    });
    // Half a hollow ball that waits behind the brow, and turns down over the eye.
    s.add(`lid${n}`, c, joint);
    const [rows, sides] = [9, 22];
    let prev: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const e = (i / rows) * (Math.PI / 2);
      const row = Array.from({ length: sides + 1 }, (_, j) => {
        const t = (j / sides) * Math.PI * 2;
        const d = add(add(times(up, Math.cos(e)), side, Math.sin(e) * Math.cos(t)), see, Math.sin(e) * Math.sin(t));
        const edge = i / rows;
        return mesh.put({ at: add(c, d, r * 1.075), n: d, color: blend(times(o.paint?.(add(c, d, r * 1.17), d) ?? lid, 0.86), line, smooth(0.9, 0.96, edge)), matter: M.skin, hold: [[s.of(`lid${n}`), 1]], extra: 0.3, flow: see });
      });
      if (i) for (let j = 0; j < sides; j++) mesh.quad(prev[j], prev[j + 1], row[j + 1], row[j]);
      prev = row;
    }
    void bone;
  }
}
/** Blinks now and then, sometimes twice. 1 is shut. */
const wink = (t: number) => {
  const one = (at: number) => { const q = (((t - at) % 9.7) + 9.7) % 9.7; return q < 0.2 ? Math.sin((q / 0.2) * Math.PI) : 0; };
  return Math.max(one(2.6), one(6.1), one(6.42));
};
/** Lids and eyeballs for this moment. `shut` is how far they are closed anyway, 0 to 1; `angry` pulls the inner corners down. */
export function gazeOf(p: Pose, m: Mood, see: Vec, shut = 0.3, angry = 0) {
  const v = unit(see);
  const close = Math.min(1, Math.max(shut, wink(m.t)));
  for (const [n, k] of [['L', 1], ['R', -1]] as const) {
    // the eyes arrive before the head does
    p.turn(`eye${n}`, -m.y * 7 - m.vy * 3, m.x * 8 + m.vx * 4, 0);
    const line = hinge(v, k);
    p.about(`lid${n}`, unit(add(line, [v[0] * k, v[1], v[2]], angry * k * -0.4)), -62 + close * 118);
  }
}
