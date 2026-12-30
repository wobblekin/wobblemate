import { BONE, MOST, model, starts, whiskers } from './body.ts';
import type { Coat, Kind } from './body.ts';
import { STRIDE, mix } from './clay.ts';
import type { Body, V3 } from './clay.ts';
import { FUR_F, FUR_V, LINE_F, LINE_V, PLAIN_F, SOLID_F, SOLID_V } from './glsl.ts';
import { layout, piecesOf } from './critter.ts';
import { ROW } from './frames.ts';
import { bones, hold, reach, rows, times, turned } from './pose.ts';
import type { Extra, Frame } from './pose.ts';
import type { Mood } from '../solid/acts.ts';

// Draws a furry animal with a WebGL context it is lent. The body is modelled once, in small steps between frames.

/** Whether the furry animals are here at all: copied code for other looks leaves them out, see scripts/engine.ts. */
export const GROWS: boolean = true;
/** One of the other styles: colour, slope and depth go into a frame that is ready, and the style lights them. */
export interface Plain { name: string; frame: WebGLFramebuffer; grain?: string; form: 'round' | 'card' | 'cube'; /** Length of its nap, and how much it is blown up. */ nap?: number; puff?: number }
/** How the whole animal is held in front of the camera. */
export interface Shot {
  kind: Kind;
  /** How finely it is modelled: see knead(). */
  fine: number;
  plain?: Plain;
  mood: Mood;
  extra?: Extra;
  /** Turn, nod and roll of the whole, how much further the head goes, somersaults, steps off the ground in units, and squash. */
  yaw: number; pitch: number; lean: number; twist: number; dip: number; lift: number; tall: number; wide: number;
  /** The middle of the picture in units of the body, measured from the ground between its feet, and half of its size. */
  middle: readonly [number, number];
  half: readonly [number, number];
  /** Pixels. */
  width: number; height: number;
  /** Where on the canvas, in pixels from the lower left corner. Left out, in that corner, and the rest is wiped. */
  spot?: readonly [number, number];
  sun: readonly [number, number, number];
  coat: Coat;
  /** Length of the fur, 1 is normal. */
  fluff: number;
}
interface Program { use: WebGLProgram; at(name: string): WebGLUniformLocation | null }

/** What each bone moves: 1 the head, 2 an arm, 3 a leg, 5 a star, 6 a branch, 7 and up are in critter.ts, 0 the rest. Fractions tell neighbours apart. */
function pieceOf(kind: Kind): Float32Array {
  const out = new Float32Array(MOST);
  if (kind.critter) return piecesOf(kind.critter, out), out;
  for (let i = 0; i < MOST; i++) out[i] = i >= 27 ? (i % 3) * 0.13 : kind.bird && (i === 24 || i === 25) ? i - 19 : i >= 2 && i <= 4 ? 1 : i >= 5 && i <= 10 ? 2 : i >= 11 && i <= 16 ? 3 : 0;
  return out;
}

const HAIR = 64;
const FAR = 9;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Bodies are the same for everyone, and so is the work to model them. `fine`: 1 large, 0.6 small, 0 of bricks. */
interface Work { kind: Kind; fine: number; body: Body | null; steps: ReturnType<typeof model> | null; tell: Set<() => void>; wanted: number }
const works = new Map<Kind, Map<number, Work>>();
const queue: Work[] = [];
const workOf = (kind: Kind, fine: number) => {
  let own = works.get(kind);
  if (!own) works.set(kind, (own = new Map()));
  let w = own.get(fine);
  if (!w) own.set(fine, (w = { kind, fine, body: null, steps: null, tell: new Set(), wanted: 0 }));
  return w;
};
/** Do a little of the modelling. True once it is done. */
export function knead(kind: Kind, fine: number, ms = 8): boolean {
  const w = workOf(kind, fine);
  if (w.body) return true;
  const until = performance.now() + ms;
  while (performance.now() < until) {
    w.steps ??= model(kind, fine);
    const { done, value } = w.steps.next();
    if (done) return (w.body = value), (w.steps = null), true;
  }
  return false;
}
type Rank = () => number;
let help: ((kind: Kind, fine: number, rank: Rank) => Promise<Body>) | null = null;
/** What goes first: whatever someone still waits for, asking again with every frame, and of that the small ones, which fill a page quickly. */
const rank = (w: Work) => (performance.now() - w.wanted < 400 ? 0 : 10) + (w.fine || 0.6);
/** Let someone else do the modelling, such as another thread. Without help it is done here, between frames. */
export const helpers = (who: typeof help) => void (help = who);
const finish = (w: Work) => {
  for (const tell of w.tell) tell();
  w.tell.clear();
};
let busy = false;
/** Model it in the gaps between frames, and say when it is done. The one asked for last goes first: it is what someone looks at. */
export function prepare(kind: Kind, fine: number, done: () => void) {
  const w = workOf(kind, fine);
  if (w.body) return done();
  const asked = w.tell.size > 0;
  w.wanted = performance.now();
  w.tell.add(done);
  if (help) {
    if (!asked) help(kind, fine, () => rank(w)).then((body) => ((w.body ??= body), finish(w)), () => ((help = null), prepare(kind, fine, done)));
    return;
  }
  if (!queue.includes(w)) queue.push(w);
  if (busy) return;
  busy = true;
  const more = () => {
    const next = queue.reduce((a, b) => (rank(b) < rank(a) ? b : a));
    if (knead(next.kind, next.fine, 14)) {
      queue.splice(queue.indexOf(next), 1);
      finish(next);
    }
    if (queue.length) setTimeout(more);
    else busy = false;
  };
  more();
}

interface Loaded { body: WebGLVertexArrayObject; count: number; lines: WebGLVertexArrayObject | null; hairs: number }
export class Groomer {
  #g: WebGL2RenderingContext;
  #fur: Program;
  #line: Program;
  #solid: Program;
  #blank: WebGLVertexArrayObject;
  #plain = new Map<string, Program>();
  #loaded = new Map<Body, Loaded>();
  #starts = new Map<Kind, V3[]>();
  #joints: WebGLTexture;
  #hair: WebGLTexture;
  #frame: { frame: WebGLFramebuffer; parts: WebGLRenderbuffer[]; w: number; h: number } | null = null;
  #rows = new Float32Array(MOST * ROW);
  #pieces = new Map<Kind, Float32Array>();

  constructor(g: WebGL2RenderingContext) {
    this.#g = g;
    this.#fur = this.#program(FUR_V, FUR_F);
    this.#line = this.#program(LINE_V, LINE_F);
    this.#solid = this.#program(SOLID_V, SOLID_F);
    this.#blank = g.createVertexArray()!;
    this.#joints = g.createTexture()!;
    this.#hair = this.#noise();
  }
  /** Its body on the graphics card. */
  #load(kind: Kind, body: Body): Loaded {
    const old = this.#loaded.get(body);
    if (old) return old;
    const g = this.#g;
    const vao = g.createVertexArray()!;
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, body.corners, g.STATIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, body.tris, g.STATIC_DRAW);
    ([[3, g.FLOAT, false, 0], [4, g.BYTE, true, 12], [4, g.UNSIGNED_BYTE, true, 16], [4, g.BYTE, true, 20], [4, g.UNSIGNED_BYTE, false, 24], [4, g.UNSIGNED_BYTE, true, 28]] as const).forEach(([n, type, norm, at], i) => {
      g.enableVertexAttribArray(i);
      if (i === 4) g.vertexAttribIPointer(i, n, type, STRIDE, at);
      else g.vertexAttribPointer(i, n, type, norm, STRIDE, at);
    });
    const [lines, hairs] = this.#threads(kind);
    g.bindVertexArray(null);
    const made = { body: vao, count: body.tris.length, lines, hairs };
    this.#loaded.set(body, made);
    return made;
  }
  #program(vertex: string, fragment: string): Program {
    const g = this.#g;
    const use = g.createProgram();
    for (const [type, text] of [[g.VERTEX_SHADER, vertex], [g.FRAGMENT_SHADER, fragment]] as const) {
      const s = g.createShader(type)!;
      g.shaderSource(s, text);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) console.error(g.getShaderInfoLog(s));
      g.attachShader(use, s);
    }
    g.linkProgram(use);
    const known = new Map<string, WebGLUniformLocation | null>();
    return { use, at: (name) => (known.has(name) ? known.get(name)! : (known.set(name, g.getUniformLocation(use, name)), known.get(name)!)) };
  }
  /** Where hair grows and how long it is: random spots that repeat every so often. */
  #noise() {
    const g = this.#g;
    const data = new Uint8Array(HAIR ** 3);
    let seed = 7;
    for (let i = 0; i < data.length; i++) data[i] = ((seed = (seed * 16807) % 2147483647) >> 8) & 255;
    const t = g.createTexture()!;
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_3D, t);
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.texImage3D(g.TEXTURE_3D, 0, g.R8, HAIR, HAIR, HAIR, 0, g.RED, g.UNSIGNED_BYTE, data);
    g.pixelStorei(g.UNPACK_ALIGNMENT, 4);
    g.generateMipmap(g.TEXTURE_3D);
    g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    return t;
  }
  #threads(kind: Kind): [WebGLVertexArrayObject | null, number] {
    const g = this.#g;
    const STEPS = 14;
    const data: number[] = [];
    for (const [a, b, sag] of whiskers(kind)) {
      const spot = (t: number) => [mix(a[0], b[0], t), mix(a[1], b[1], t) + sag * Math.sin(t * Math.PI) * 0.9, mix(a[2], b[2], t) + 0.05 * Math.sin(t * Math.PI)];
      const put = (i: number, side: number) => {
        const [p, q] = [spot(i / STEPS), spot((i + 1) / STEPS)];
        data.push(...p, side, ...q.map((v, k) => (v - p[k]) * STEPS), i / STEPS);
      };
      for (let i = 0; i < STEPS; i++) for (const [k, side] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) put(i + k, side);
    }
    if (!data.length) return [null, 0];
    const vao = g.createVertexArray()!;
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW);
    for (const i of [0, 1]) (g.enableVertexAttribArray(i), g.vertexAttribPointer(i, 4, g.FLOAT, false, 32, i * 16));
    return [vao, data.length / 8];
  }
  /** Where it is drawn, with four samples to a pixel. */
  #room(w: number, h: number) {
    const g = this.#g;
    const old = this.#frame;
    if (old && old.w >= w && old.h >= h) return old.frame;
    if (old) (g.deleteFramebuffer(old.frame), old.parts.forEach((p) => g.deleteRenderbuffer(p)));
    const [W, H] = [Math.max(old?.w ?? 0, Math.ceil(w / 128) * 128), Math.max(old?.h ?? 0, Math.ceil(h / 128) * 128)];
    const frame = g.createFramebuffer()!;
    g.bindFramebuffer(g.FRAMEBUFFER, frame);
    const parts = ([[g.RGBA8, g.COLOR_ATTACHMENT0], [g.DEPTH_COMPONENT24, g.DEPTH_ATTACHMENT]] as const).map(([format, at]) => {
      const r = g.createRenderbuffer()!;
      g.bindRenderbuffer(g.RENDERBUFFER, r);
      g.renderbufferStorageMultisample(g.RENDERBUFFER, 4, format, W, H);
      g.framebufferRenderbuffer(g.FRAMEBUFFER, at, g.RENDERBUFFER, r);
      return r;
    });
    this.#frame = { frame, parts, w: W, h: H };
    return frame;
  }

  /** Draw it on the canvas. Gives where it shines, from -1 to 1 on the picture, and how far, if it does. */
  draw(o: Shot): [x: number, y: number, wide: number, high: number] | null {
    const g = this.#g;
    const { kind, plain } = o;
    const [sx, sy] = o.spot ?? [0, 0];
    const { stance, face, whole } = hold(o.mood, o.extra ?? { shut: 0, dizzy: false }, kind);
    stance.head[4] += o.twist;
    let start = this.#starts.get(kind);
    if (!start) this.#starts.set(kind, (start = starts(kind)));
    const { clock } = o.mood;
    const all = bones(stance, kind, start, clock, Math.max(o.mood.stride, face.mouth > 0.5 ? 0.8 : 0));
    // the whole of it, round the middle of the body, and then the camera, a little above
    const mid = 0.75;
    const tall = o.tall + whole.tall;
    const body = turned([0, o.lift + whole.lift + mid * tall, 0, o.dip + whole.dip, o.yaw + whole.turn, 0]);
    for (const c of [0, 1, 2]) (body[c] *= o.wide, body[3 + c] *= tall, body[6 + c] *= o.wide);
    const lean = turned([0, 0, 0, o.pitch, 0, o.lean + whole.lean]);
    const root = times(lean, times(body, Float32Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -mid, 0)));
    const seen = all.map((b): Frame => times(root, b));
    rows(seen, start, this.#rows);
    let pieces = this.#pieces.get(kind);
    if (!pieces) this.#pieces.set(kind, (pieces = pieceOf(kind)));
    pieces.forEach((v, i) => (this.#rows[i * ROW + 12] = v));
    const shines = kind.critter?.glow;
    const spot = shines && reach(seen[shines.limb === undefined ? 0 : layout(kind.critter!)[shines.limb].left + kind.critter!.limbs[shines.limb].joints - 1], ...shines.at);
    const halo: ReturnType<Groomer['draw']> = spot ? [(spot[0] - o.middle[0]) / o.half[0], (spot[1] - o.middle[1]) / o.half[1], shines!.size / o.half[0], shines!.size / o.half[1]] : null;
    const { body: skin, count, lines, hairs } = this.#load(kind, workOf(kind, o.fine).body!);

    g.bindFramebuffer(g.FRAMEBUFFER, plain ? plain.frame : this.#room(sx + o.width, sy + o.height));
    g.viewport(sx, sy, o.width, o.height);
    g.enable(g.SCISSOR_TEST);
    g.scissor(sx, sy, o.width, o.height);
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LEQUAL);
    g.depthMask(true);
    for (let i = 0; i < (plain ? 3 : 1); i++) g.clearBufferfv(g.COLOR, i, [0, 0, 0, 0]);
    g.clearBufferfv(g.DEPTH, 0, [1]);
    g.disable(g.BLEND);
    if (!plain) g.enable(g.SAMPLE_ALPHA_TO_COVERAGE);
    g.enable(g.CULL_FACE);

    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, this.#joints);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.NEAREST);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, ROW / 4, MOST, 0, g.RGBA, g.FLOAT, this.#rows);
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_3D, this.#hair);

    let paint = this.#fur;
    if (plain && !this.#plain.has(plain.name)) this.#plain.set(plain.name, this.#program(FUR_V, PLAIN_F(plain, plain.form)));
    if (plain) paint = this.#plain.get(plain.name)!;
    const { at } = paint;
    g.useProgram(paint.use);
    g.uniform1i(at('bones'), 0);
    g.uniform1i(at('hair'), 1);
    const dots = o.height / (2 * o.half[1]); // pixels to a unit
    const long = plain ? !!plain.nap : kind.fur.some((v) => v > 0);
    const layers = long ? Math.round(Math.min(18, Math.max(6, (o.fine < 1 ? 3 : 6) + dots / 20))) : 1;
    const frame = [o.middle[0], o.middle[1], 1 / o.half[0], 1 / o.half[1]] as const;
    g.uniform4f(at('frame'), ...frame);
    g.uniform4f(at('fur'), layers, plain && !plain.nap ? 0 : o.fluff, FAR, kind.bird || kind.critter ? 1 : 0);
    g.uniform1f(at('glow'), kind.critter?.glow ? 0.8 + 0.2 * Math.sin(clock * 2.2) : 0);
    g.uniform2f(at('nap'), plain?.nap ?? 0, plain?.puff ?? 0);
    // hairs as fine as the picture can show
    const fine = Math.min(2.4, Math.max(0.8, dots / 130));
    g.uniform2f(at('grain'), fine, Math.min(1, dots / 130));
    const ballOf = (b: number, x: number, y: number, z: number, r: number) => [...reach(seen[b], x, y, z), r];
    const [ball, trunk] = kind.bird?.ball ?? kind.critter?.ball ?? [0.62, 0.33];
    g.uniform4fv(at('balls'), [...ballOf(BONE.head, 0, kind.bird || kind.critter ? 0 : -0.05, 0, ball), ...ballOf(0, 0, 0, 0, trunk), ...ballOf(1, 0, 0.1, 0, trunk * 0.79), ...ballOf(0, 0, 0.1, 0, trunk * 0.91)]);
    // straight up, as the camera sees it
    const upwards = [lean[3], lean[4], lean[5]];
    g.uniform4f(at('floorAt'), upwards[0], upwards[1], upwards[2], 0);
    for (const k of Object.keys(o.coat) as (keyof Coat)[]) g.uniform3fv(at(k), rgb(o.coat[k]));
    const { eye, mouth, nostrils = [0, 0, 0, 0], brow, blush } = kind.face;
    g.uniform4f(at('eyes'), ...eye);
    g.uniform4f(at('mouthAt'), ...mouth, !kind.bird && !kind.critter && (kind.feet ?? 'paw') === 'paw' ? 1 : 0);
    g.uniform4f(at('nostrils'), ...nostrils);
    g.uniform3f(at('browAt'), ...brow);
    g.uniform3f(at('blushAt'), ...blush);
    g.uniform2f(at('more'), kind.face.fangs ?? 0, kind.face.ring ?? 0);
    g.uniform4f(at('lids'), face.open[0], face.open[1], face.arch, face.dizzy);
    g.uniform4f(at('look'), face.gaze[0], face.gaze[1], face.pupil, clock % 100);
    g.uniform4f(at('lips'), Math.min(1.2, face.mouth), face.round, face.smile, face.tears);
    g.uniform2f(at('brows'), face.cross, face.brow);
    const l = Math.hypot(...o.sun);
    g.uniform3f(at('sun'), o.sun[0] / l, o.sun[1] / l, o.sun[2] / l);
    g.bindVertexArray(skin);
    g.drawElementsInstanced(g.TRIANGLES, count, g.UNSIGNED_INT, 0, layers);

    g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);
    g.disable(g.CULL_FACE);
    if (plain) {
      g.bindVertexArray(null);
      g.activeTexture(g.TEXTURE0);
      return halo;
    }
    g.depthMask(false);
    // The strength of a hair chose its samples, and is still written in them. Doubled four times, it is full.
    g.enable(g.BLEND);
    g.blendFuncSeparate(g.ZERO, g.ONE, g.DST_ALPHA, g.ONE);
    g.disable(g.DEPTH_TEST);
    g.useProgram(this.#solid.use);
    g.bindVertexArray(this.#blank);
    for (let i = 0; i < 4; i++) g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.DEPTH_TEST);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    if (lines) {
      g.useProgram(this.#line.use);
      const { at: on } = this.#line;
      g.uniform1i(on('bones'), 0);
      g.uniform4f(on('frame'), ...frame);
      g.uniform4f(on('size'), o.width, o.height, 0.0115 * dots, FAR);
      g.uniform1f(on('sway'), 0.02 * Math.sin(clock * 2.3) + 0.03 * face.mouth);
      g.uniform3fv(on('line'), rgb(o.coat.line));
      g.bindVertexArray(lines);
      g.drawArrays(g.TRIANGLES, 0, hairs);
    }
    g.depthMask(true);
    g.disable(g.BLEND);
    g.bindVertexArray(null);

    // on to the canvas
    g.bindFramebuffer(g.READ_FRAMEBUFFER, this.#frame!.frame);
    g.bindFramebuffer(g.DRAW_FRAMEBUFFER, null);
    if (!o.spot) g.clearBufferfv(g.COLOR, 0, [0, 0, 0, 0]);
    g.blitFramebuffer(sx, sy, sx + o.width, sy + o.height, sx, sy, sx + o.width, sy + o.height, g.COLOR_BUFFER_BIT, g.NEAREST);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.activeTexture(g.TEXTURE0);
    return halo;
  }
}
