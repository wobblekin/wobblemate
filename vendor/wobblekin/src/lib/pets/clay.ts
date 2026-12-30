// Bodies made of soft clay: simple shapes that melt into each other, given as a distance to their surface.
// The browser finds that surface once and turns it into a mesh, so an animal is a page of numbers and no model file.

export type V3 = readonly [number, number, number];
export type Field = (x: number, y: number, z: number) => number;

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The length of (a, b, c). Math.hypot does the same with more care, and many times slower. */
export const span = (a: number, b: number, c = 0) => Math.sqrt(a * a + b * b + c * c);
/** Two shapes as one, with a fillet as wide as `k`. */
export const melt = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** What two shapes have in common, with a rounded edge. */
export const both = (a: number, b: number, k: number) => -melt(-a, -b, k);
export const egg = (x: number, y: number, z: number, c: V3, r: V3) => {
  const [a, b, d] = [(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]];
  const far = span(a, b, d);
  const steep = span(a / r[0], b / r[1], d / r[2]);
  return steep < 1e-6 ? -Math.min(r[0], r[1], r[2]) : (far * (far - 1)) / steep;
};
/** A stick from a to b, thick as ra and rb at its ends: two balls and the smooth cone that touches both. */
export const stick = (x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number) => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [px, py, pz, ll] = [x - a[0], y - a[1], z - a[2], dx * dx + dy * dy + dz * dz];
  let t = (px * dx + py * dy + pz * dz) / ll;
  const thin = ((ra - rb) * (ra - rb)) / ll;
  if (thin > 1e-4) t -= ((ra - rb) / ll) * Math.sqrt(Math.max(0, px * px + py * py + pz * pz - t * t * ll) / Math.max(0.1, 1 - thin));
  t = clamp(t);
  return Math.sqrt((x - a[0] - t * dx) ** 2 + (y - a[1] - t * dy) ** 2 + (z - a[2] - t * dz) ** 2) - (ra + (rb - ra) * t);
};
/** A brush stroke on a flat map, from a to b, thick as wa and wb: 1 inside, 0 outside. */
export const stroke = (u: number, v: number, a: readonly [number, number], b: readonly [number, number], wa: number, wb: number, soft = 0.02) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = clamp(((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy));
  return 1 - smooth(-soft, soft, span(u - a[0] - t * dx, v - a[1] - t * dy) - (wa + (wb - wa) * t));
};

/** What the skin is like in one spot. */
export interface Skin {
  /** How much of each marking it wears here, from 0 to 1: stripes, light fur, bare skin. The rest is coat. */
  marks: [stripe: number, light: number, bare: number];
  /** Horns, hooves, a scarf: 1. A wet nose: -1. */
  extra?: number;
  /** Length of the fur, and the way it lies. */
  fur: number;
  way: V3;
}
export interface Part {
  at: Field;
  /** How softly it melts into what came before it. */
  k: number;
  skin(x: number, y: number, z: number): Skin;
  /** The bones that move it here, and how much each. */
  bones(x: number, y: number, z: number): [bone: number, share: number][];
}
export interface Body {
  /** 32 bytes a corner: see STRIDE. */
  corners: ArrayBuffer;
  tris: Uint32Array;
  count: number;
}
/** place 3×f32, normal and extra colour 4×i8, markings and fur 4×u8, way of the fur and open sky 4×i8, bones 4×u8, shares 4×u8 */
export const STRIDE = 32;
/** The longest fur, in units of the body. */
export const LONGEST = 0.12;

const BLOCK = 4;
/** Find the skin of a body, a little at a time. `step` is how far its corners are apart. */
export function* sculpt(parts: readonly Part[], low: V3, high: V3, step: number): Generator<void, Body> {
  const size = [0, 1, 2].map((i) => Math.ceil((high[i] - low[i]) / step / BLOCK) * BLOCK + 1);
  const [nx, ny, nz] = size;
  const grid = new Float32Array(nx * ny * nz).fill(1e3);
  const spot = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const join = (use: readonly Part[], x: number, y: number, z: number) => {
    let d = use[0].at(x, y, z);
    for (let i = 1; i < use.length; i++) d = melt(d, use[i].at(x, y, z), use[i].k);
    return d;
  };
  // blocks that the skin does not pass through are left out, and so are parts too far from a block to matter
  const reach = (BLOCK * step * Math.sqrt(3)) / 2;
  const blocks: [number, number, number, Part[], Part[]][] = [];
  for (let k = 0; k < nz - 1; k += BLOCK) for (let j = 0; j < ny - 1; j += BLOCK) for (let i = 0; i < nx - 1; i += BLOCK) {
    const [x, y, z] = [low[0] + (i + BLOCK / 2) * step, low[1] + (j + BLOCK / 2) * step, low[2] + (k + BLOCK / 2) * step];
    const far = parts.map((p) => p.at(x, y, z));
    const least = Math.min(...far);
    if (least > reach * 1.4 || join(parts, x, y, z) < -reach * 1.8) continue;
    const use = parts.filter((p, n) => far[n] < Math.max(least, 0) + reach * 2 + p.k);
    // whatever may stand between the skin and the sky reaches further
    blocks.push([i, j, k, use, parts.filter((_, n) => far[n] < reach + 0.27)]);
    if (blocks.length % 24 === 0) yield;
    for (let c = k; c <= k + BLOCK; c++) for (let b = j; b <= j + BLOCK; b++) for (let a = i; a <= i + BLOCK; a++) {
      const s = spot(a, b, c);
      if (grid[s] === 1e3) grid[s] = join(use, low[0] + a * step, low[1] + b * step, low[2] + c * step);
    }
  }
  // one corner in every cell the skin passes through, drawn on to it
  const ids = new Map<number, number>();
  const places: number[] = [];
  const owners: [Part[], Part[]][] = [];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  let turns = 0;
  for (const [i0, j0, k0, use, shade] of blocks) for (let k = k0; k < k0 + BLOCK; k++) for (let j = j0; j < j0 + BLOCK; j++) for (let i = i0; i < i0 + BLOCK; i++) {
    if (++turns % 8000 === 0) yield;
    let inside = 0;
    for (let c = 0; c < 8; c++) if ((v[c] = grid[spot(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]) < 0) inside++;
    if (!inside || inside === 8) continue;
    let [x, y, z, n] = [0, 0, 0, 0];
    for (const [a, b] of EDGES) if (v[a] < 0 !== v[b] < 0) {
      const t = v[a] / (v[a] - v[b]);
      x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t);
      n++;
    }
    ids.set(spot(i, j, k), owners.length);
    places.push(low[0] + (i + x / n) * step, low[1] + (j + y / n) * step, low[2] + (k + z / n) * step);
    owners.push([use, shade]);
  }
  const tris: number[] = [];
  const quad = (a: number | undefined, b: number | undefined, c: number | undefined, d: number | undefined, flip: boolean) => {
    if (a === undefined || b === undefined || c === undefined || d === undefined) return;
    if (flip) tris.push(a, b, c, a, c, d);
    else tris.push(a, c, b, a, d, c);
  };
  for (const key of ids.keys()) {
    if (++turns % 4000 === 0) yield;
    const [i, j, k] = [key % nx, Math.floor(key / nx) % ny, Math.floor(key / nx / ny)];
    const here = grid[key] < 0;
    const id = (a: number, b: number, c: number) => ids.get(spot(i - a, j - b, k - c));
    if (here !== grid[spot(i + 1, j, k)] < 0) quad(id(0, 0, 0), id(0, 1, 0), id(0, 1, 1), id(0, 0, 1), here);
    if (here !== grid[spot(i, j + 1, k)] < 0) quad(id(0, 0, 0), id(0, 0, 1), id(1, 0, 1), id(1, 0, 0), here);
    if (here !== grid[spot(i, j, k + 1)] < 0) quad(id(0, 0, 0), id(1, 0, 0), id(1, 1, 0), id(0, 1, 0), here);
  }

  const count = owners.length;
  const corners = new ArrayBuffer(count * STRIDE);
  const [f32, i8, u8] = [new Float32Array(corners), new Int8Array(corners), new Uint8Array(corners)];
  const e = step * 0.35;
  for (let n = 0; n < count; n++) {
    if (n % 96 === 95) yield;
    const [use, shade] = owners[n];
    let [x, y, z] = [places[n * 3], places[n * 3 + 1], places[n * 3 + 2]];
    let [gx, gy, gz] = [0, 0, 0];
    for (let turn = 0; turn < 2; turn++) {
      // the slope, from the four corners of a tetrahedron
      const [p, q, r, t] = [join(use, x + e, y - e, z - e), join(use, x - e, y - e, z + e), join(use, x - e, y + e, z - e), join(use, x + e, y + e, z + e)];
      [gx, gy, gz] = [p - q - r + t, r - p - q + t, q - p - r + t];
      const steep = span(gx, gy, gz) || 1;
      [gx, gy, gz] = [gx / steep, gy / steep, gz / steep];
      if (turn) break;
      const d = clamp((p + q + r + t) / 4 / Math.max(steep / (4 * e), 0.4), -step * 0.5, step * 0.5);
      [x, y, z] = [x - gx * d, y - gy * d, z - gz * d];
    }
    // markings and bones come from whatever part is nearest, and blend where two meet
    const far = use.map((p) => p.at(x, y, z));
    const least = Math.min(...far);
    const skin = [0, 0, 0, 0, 0, 0, 0, 0];
    const pull = new Map<number, number>();
    let [paint, hold] = [0, 0];
    use.forEach((p, i) => {
      const [tint, tie] = [Math.exp((least - far[i]) / 0.012), Math.exp((least - far[i]) / (0.02 + p.k * 0.35))];
      if (tint > 0.004) {
        const s = p.skin(x, y, z);
        const way = span(...s.way) || 1;
        [...s.marks, s.fur, ...s.way.map((w) => w / way), s.extra ?? 0].forEach((c, m) => (skin[m] += c * tint));
        paint += tint;
      }
      if (tie > 0.01) for (const [b, w] of p.bones(x, y, z)) (pull.set(b, (pull.get(b) ?? 0) + w * tie), (hold += w * tie));
    });
    // how much sky it sees: the skin is darker in folds
    let open = 0;
    for (const r of [0.06, 0.14, 0.26]) open += clamp(join(shade.length ? shade : use, x + gx * r, y + gy * r, z + gz * r) / r);
    const at = n * STRIDE;
    f32.set([x, y, z], at / 4);
    i8.set([gx * 127, gy * 127, gz * 127, clamp(skin[7] / paint, -1, 1) * 127], at + 12);
    for (let m = 0; m < 3; m++) u8[at + 16 + m] = Math.round(clamp(skin[m] / paint) * 255);
    u8[at + 19] = Math.round(clamp(skin[3] / paint / LONGEST) * 255);
    const way = span(skin[4], skin[5], skin[6]) || 1;
    for (let m = 0; m < 3; m++) i8[at + 20 + m] = Math.round((skin[4 + m] / way) * 127);
    i8[at + 23] = Math.round((open / 3) * 127);
    const top = [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, [, w]) => s + w, 0) || hold || 1;
    top.forEach(([b, w], m) => ((u8[at + 24 + m] = b), (u8[at + 28 + m] = Math.round((w / sum) * 255))));
  }
  return { corners, tris: Uint32Array.from(tris), count };
}

/** The same piece for the other side of the body. `shift` is how much further on its bones are. */
export function mirror({ corners, tris, count }: Body, shift: number): Body {
  const out = corners.slice(0);
  const [f32, i8, u8] = [new Float32Array(out), new Int8Array(out), new Uint8Array(out)];
  for (let n = 0; n < count; n++) {
    const at = n * STRIDE;
    f32[at / 4] *= -1;
    i8[at + 12] *= -1;
    i8[at + 20] *= -1;
    for (let m = 0; m < 4; m++) if (u8[at + 28 + m]) u8[at + 24 + m] += shift;
  }
  return { corners: out, tris: tris.map((_, i) => tris[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]), count };
}
/** How big the bricks are, in units. */
export const CUBE = 0.058;
/** The same body out of bricks. Each one keeps its shape and hangs on one bone. */
export function* stack(parts: readonly Part[], low: V3, high: V3): Generator<void, Body> {
  const from = low.map((v) => Math.floor(v / CUBE) - 1);
  const size = high.map((v, i) => Math.ceil(v / CUBE) + 1 - from[i]);
  const [nx, ny, nz] = size;
  const full = new Uint8Array(nx * ny * nz);
  const spot = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const mid = (i: number, axis: number) => (from[axis] + i + 0.5) * CUBE;
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const [x, y, z] = [mid(i, 0), mid(j, 1), mid(k, 2)];
      let d = parts[0].at(x, y, z);
      for (let n = 1; n < parts.length; n++) d = Math.min(d, parts[n].at(x, y, z));
      // thin things get at least one brick
      if (d < CUBE * 0.12) full[spot(i, j, k)] = 1;
    }
    yield;
  }
  const [f32, bytes, tris]: [number[], number[][], number[]] = [[], [], []];
  const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if (!full[spot(i, j, k)]) continue;
    const bare = SIDES.filter(([a, b, c]) => !full[spot(i + a, j + b, k + c)]);
    if (!bare.length) continue;
    const [x, y, z] = [mid(i, 0), mid(j, 1), mid(k, 2)];
    let near = parts[0];
    for (const p of parts) if (p.at(x, y, z) < near.at(x, y, z)) near = p;
    const s = near.skin(x, y, z);
    const [bone] = near.bones(x, y, z).reduce((a, b) => (b[1] > a[1] ? b : a));
    for (const [a, b, c] of bare) {
      const n = f32.length / 3;
      const u = a ? [0, 1, 0] : [1, 0, 0];
      const v = c ? [0, 1, 0] : [0, 0, 1];
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        f32.push(...[x, y, z].map((m, e) => m + ([a, b, c][e] + u[e] * p + v[e] * q) * CUBE * 0.5));
        bytes.push([a * 127, b * 127, c * 127, clamp(s.extra ?? 0, -1, 1) * 127, ...s.marks.map((m) => Math.round(clamp(m) * 255)), 0, 0, -127, 0, 127, bone, 0, 0, 0, 255, 0, 0, 0]);
      }
      // u × v points outwards, or the other way
      const out = (u[1] * v[2] - u[2] * v[1]) * a + (u[2] * v[0] - u[0] * v[2]) * b + (u[0] * v[1] - u[1] * v[0]) * c > 0;
      tris.push(...(out ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n, n + 2, n + 1, n, n + 3, n + 2]));
    }
  }
  const count = bytes.length;
  const corners = new ArrayBuffer(count * STRIDE);
  const [places, u8] = [new Float32Array(corners), new Uint8Array(corners)];
  for (let n = 0; n < count; n++) (places.set(f32.slice(n * 3, n * 3 + 3), (n * STRIDE) / 4), u8.set(bytes[n].map((v) => v & 255), n * STRIDE + 12));
  return { corners, tris: Uint32Array.from(tris), count };
}
/** Several pieces as one mesh. */
export function gather(all: readonly Body[]): Body {
  const count = all.reduce((n, b) => n + b.count, 0);
  const corners = new Uint8Array(count * STRIDE);
  const tris = new Uint32Array(all.reduce((n, b) => n + b.tris.length, 0));
  let [n, t] = [0, 0];
  for (const b of all) {
    corners.set(new Uint8Array(b.corners), n * STRIDE);
    for (const i of b.tris) tris[t++] = i + n;
    n += b.count;
  }
  return { corners: corners.buffer, tris, count };
}
