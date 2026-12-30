// The lie of the land. The graphics card and the page both ask it how high the ground is, so it is written twice, line for line.

export type Spot = [x: number, z: number];
/** Two places in the same meadow: the hill where everyone sits, and the open field where the day goes by. */
export const FIELD = 100;
export const WATER = -0.3;
/** Middle, reach. */
export const POND = [-4.6, 7.9, 4.6, 2.4] as const;

const gauss = (x: number, z: number, mx: number, mz: number, rx: number, rz: number) => Math.exp(-(((x - mx) / rx) ** 2) - ((z - mz) / rz) ** 2);
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function height(x: number, z: number): number {
  const roll = 0.22 * Math.sin(x * 0.23 + 1.3) * Math.cos(z * 0.19) + 0.08 * Math.sin(x * 0.61 + z * 0.47);
  const hill = 6.4 * gauss(x, z, 8.6, 19, 8.2, 8.4);
  const pond = ((x - POND[0]) / POND[2]) ** 2 + ((z - POND[1]) / POND[3]) ** 2;
  const field = 2.6 * gauss(x, z, FIELD + 15, 34, 13, 11) + 1.8 * gauss(x, z, FIELD - 17, 30, 12, 10);
  const far = smooth(34, 95, z) * (6 + 5 * Math.sin(x * 0.043 + 2.1) + 3 * Math.sin(x * 0.097 + z * 0.04));
  return roll + hill + field + far - 1.15 * Math.exp(-pond * pond);
}
export const LAND = `
const float WATER=${WATER.toFixed(3)};
float gauss(vec2 p,vec2 m,vec2 r){vec2 q=(p-m)/r;return exp(-dot(q,q));}
float height(vec2 p){
  float roll=.22*sin(p.x*.23+1.3)*cos(p.y*.19)+.08*sin(p.x*.61+p.y*.47);
  float hill=6.4*gauss(p,vec2(8.6,19.),vec2(8.2,8.4));
  vec2 q=(p-vec2(${POND[0].toFixed(2)},${POND[1].toFixed(2)}))/vec2(${POND[2].toFixed(2)},${POND[3].toFixed(2)});float pond=dot(q,q);
  float field=2.6*gauss(p,vec2(${FIELD + 15}.,34.),vec2(13.,11.))+1.8*gauss(p,vec2(${FIELD - 17}.,30.),vec2(12.,10.));
  float far=smoothstep(34.,95.,p.y)*(6.+5.*sin(p.x*.043+2.1)+3.*sin(p.x*.097+p.y*.04));
  return roll+hill+field+far-1.15*exp(-pond*pond);
}`;

/** Where you look from: the place, how far to the side and up, and how long the lens is. */
export interface Eye { x: number; y: number; z: number; yaw: number; pitch: number; lens: number }
/** Everything needed to say where a place in the meadow is on the screen. */
export class View {
  right = [1, 0, 0]; up = [0, 1, 0]; ahead = [0, 0, 1];
  eye: Eye; wide: number; high: number;
  constructor(eye: Eye, wide: number, high: number) { [this.eye, this.wide, this.high] = [eye, wide, high]; this.look(eye); }
  look(eye: Eye) {
    this.eye = eye;
    const [cy, sy, cp, sp] = [Math.cos(eye.yaw), Math.sin(eye.yaw), Math.cos(eye.pitch), Math.sin(eye.pitch)];
    this.right = [cy, 0, -sy];
    this.ahead = [sy * cp, sp, cy * cp];
    this.up = [-sy * sp, cp, -cy * sp];
  }
  /** Pixels across, pixels down, and how many pixels one step is there. */
  at(x: number, y: number, z: number): [number, number, number] {
    const q = [x - this.eye.x, y - this.eye.y, z - this.eye.z];
    const dot = (v: number[]) => q[0] * v[0] + q[1] * v[1] + q[2] * v[2];
    const far = Math.max(0.05, dot(this.ahead));
    const k = (this.high / 2) * this.eye.lens / far;
    return [this.wide / 2 + dot(this.right) * k, this.high / 2 - dot(this.up) * k, k];
  }
  /** The place on the ground under a pixel. */
  ground(px: number, py: number): Spot | null {
    const k = (this.high / 2) * this.eye.lens;
    const [a, b] = [(px - this.wide / 2) / k, (this.high / 2 - py) / k];
    const d = [0, 1, 2].map((i) => this.ahead[i] + this.right[i] * a + this.up[i] * b);
    let step = 0.5;
    for (let t = 1; t < 60; t += step) {
      const [x, y, z] = [this.eye.x + d[0] * t, this.eye.y + d[1] * t, this.eye.z + d[2] * t];
      if (y < height(x, z)) return [x, z];
      step = 0.15 + t * 0.05;
    }
    return null;
  }
}
