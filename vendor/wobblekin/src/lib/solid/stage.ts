import { gaitOf, playsOf } from '../pets/can.ts';
import { GROWS, Groomer, knead, prepare } from '../pets/groom.ts';
import type { Plain } from '../pets/groom.ts';
import type { Coat } from '../pets/body.ts';
import { Mood, able, momentsOf, posture } from './acts.ts';
import type { Play } from './acts.ts';
import { SOLIDS } from './looks.ts';
import type { Look, SolidId } from './looks.ts';
import { STRIDE, model } from './model.ts';
import type { Art, Model } from './model.ts';
import { bend } from './moves.ts';
import { JOINTS, skeleton } from './rig.ts';
import type { Rig } from './rig.ts';
import { BODY, FLAT, bodyPaint, light } from './shaders.ts';

// One WebGL canvas, out of sight, draws every figure on the page and hands each one its picture.
// Browsers allow only a few WebGL canvases at a time, and a page may show hundreds of figures.

export interface SolidOptions {
  art: Art;
  look: SolidId;
  ink?: string;
  /** Swap fills: { '#ff9a45': '#22aa66' }. */
  colors?: Record<string, string>;
  /** Weight of drawn lines, 1 is normal. */
  weight?: number;
  /** How round the forms are, 1 is normal. */
  depth?: number;
  /** How far it turns towards the pointer: 1 is normal, 0 is not at all. */
  follow?: number;
  /** Move on its own: breathe, wag, blink. */
  motion?: boolean;
  /** Turn it by dragging. */
  drag?: boolean;
  /** Jump when clicked. */
  poke?: boolean;
  /** The part of the artboard to show: x, y, width, height. Left out, all of it. */
  view?: readonly [number, number, number, number];
  /** A soft shadow on the ground. Left out, whatever stands on the ground has one. */
  shadow?: boolean;
  /** Leave this much room around it, as a share of its size, so it can turn without being cut off. */
  room?: number;
}
export interface Solid {
  set(options: Partial<SolidOptions>): void;
  /** Make it jump. */
  poke(): void;
  /** Ask it to do something: strike, cuddle, wave, yawn. See PLAYS. */
  play(what: Play): void;
  /** A picture of it as it stands, `size` pixels wide. */
  still(size: number): HTMLCanvasElement | null;
  stop(): void;
}

/** A pose given from outside, for a figure that something else moves. Angles are radians, lengths shares of its height. */
export interface Act {
  yaw: number; pitch: number; twist: number; dip: number; lean: number;
  lift: number; tall: number; wide: number; shut: number;
  /** What its joints are at. */
  mood: Mood;
  /** Where a blow landed, from the middle of the body in shares of its height, and how long ago, 0 to 1. */
  hit?: { x: number; y: number; t: number; paw: boolean } | null;
  /** Seconds asleep. */
  asleep: number;
  /** It was shaken and sees stars. */
  dizzy?: boolean;
  /** Hardly moves, so it can be drawn less often. */
  slow: boolean;
}
export type Driver = (dt: number, still: boolean) => Act | null;

interface Program { use: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }
interface Loaded { corners: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number; bones: Model['bones']; rig: Rig }
interface Figure extends Required<Pick<SolidOptions, 'art' | 'look' | 'weight' | 'depth' | 'follow' | 'motion' | 'drag' | 'poke' | 'room'>> {
  canvas: HTMLCanvasElement;
  view: readonly [number, number, number, number];
  colors: Record<string, string>;
  ink?: string;
  shadow: boolean;
  /** Where it shines, see Groomer.draw. */
  halo?: ReturnType<Groomer['draw']>;
  driver?: Driver;
  act: Act | null;
  loaded: Loaded | null;
  /** How much room its body takes. */
  box: Model['box'] | null;
  stale: boolean;
  seen: boolean;
  over: boolean;
  dirty: boolean;
  used: number;
  phase: number;
  mood: Mood;
  /** When it next does something of its own accord, and what a click asks for next. */
  next: number; turn: number;
  /** Turn, nod, and their speeds. */
  yaw: number; pitch: number; vy: number; vp: number;
  /** Turned by hand, on top of that. */
  spin: number; spinning: number; tip: number;
  held: { x: number; y: number; id: number; moved: number } | null;
  jump: number;
  gaze: [number, number];
  width: number; height: number;
  drawn: number;
}

const figures = new Set<Figure>();
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** The page can stop everything: see hold(). */
let held = false;
const quiet = () => held || calm?.matches;
const pointer = { x: 0, y: 0, on: false, at: -1e9, doc: null as Document | null };

/* ── The hidden canvas ── */

let gl: WebGL2RenderingContext | null = null;
let failed = false;
let board: HTMLCanvasElement;
let programs = new Map<string, Program>();
let target: { frame: WebGLFramebuffer; textures: WebGLTexture[]; w: number; h: number } | null = null;
let boneMap: WebGLTexture | null = null;
let blank: WebGLVertexArrayObject | null = null;
let groomer: Groomer | null = null;

function start(): WebGL2RenderingContext | null {
  if (gl || failed) return gl;
  board = document.createElement('canvas');
  gl = board.getContext('webgl2', { antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return (failed = true), null;
  const reset = () => {
    programs = new Map();
    target = boneMap = blank = groomer = null;
    for (const f of figures) Object.assign(f, { loaded: null, stale: true });
  };
  board.addEventListener('webglcontextlost', (e) => (e.preventDefault(), reset()));
  board.addEventListener('webglcontextrestored', wake);
  return gl;
}

function program(key: string, vertex: string, fragment: string): Program {
  const known = programs.get(key);
  if (known) return known;
  const g = gl!;
  const use = g.createProgram();
  for (const [type, text] of [[g.VERTEX_SHADER, vertex], [g.FRAGMENT_SHADER, fragment]] as const) {
    const s = g.createShader(type)!;
    g.shaderSource(s, text);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) console.error(`${key}: ${g.getShaderInfoLog(s)}`);
    g.attachShader(use, s);
  }
  g.linkProgram(use);
  const places = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!places.has(name)) places.set(name, g.getUniformLocation(use, name));
    return places.get(name)!;
  };
  const made = { use, at };
  programs.set(key, made);
  return made;
}

function texture(format: number, w: number, h: number) {
  const g = gl!;
  const t = g.createTexture()!;
  g.bindTexture(g.TEXTURE_2D, t);
  g.texStorage2D(g.TEXTURE_2D, 1, format, w, h);
  for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.NEAREST);
  for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
  return t;
}
function room(w: number, h: number) {
  const g = gl!;
  if (target && target.w >= w && target.h >= h) return target;
  // grow in steps, so a window being resized does not start over for every pixel
  const [W, H] = [Math.max(target?.w ?? 0, Math.ceil(w / 256) * 256), Math.max(target?.h ?? 0, Math.ceil(h / 256) * 256)];
  if (target) {
    for (const t of target.textures) g.deleteTexture(t);
    g.deleteFramebuffer(target.frame);
  }
  board.width = W;
  board.height = H;
  const textures = [texture(g.RGBA8, W, H), texture(g.RGB10_A2, W, H), texture(g.RGBA8, W, H), texture(g.DEPTH_COMPONENT24, W, H)];
  const frame = g.createFramebuffer()!;
  g.bindFramebuffer(g.FRAMEBUFFER, frame);
  [g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1, g.COLOR_ATTACHMENT2, g.DEPTH_ATTACHMENT].forEach((a, i) => g.framebufferTexture2D(g.FRAMEBUFFER, a, g.TEXTURE_2D, textures[i], 0));
  g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1, g.COLOR_ATTACHMENT2]);
  return (target = { frame, textures, w: W, h: H });
}

const lookOf = (f: Figure): Look => SOLIDS[f.look];
/** It has a detailed body of its own, and is not shown as a drawing with depth. */
const furry = (f: Figure) => GROWS && !!f.art.pet;
function load(f: Figure) {
  const g = gl!;
  unload(f);
  f.stale = false;
  const look = lookOf(f);
  const ink = f.ink ?? look.ink;
  const art = { ...f.art, marks: f.art.marks.map((k) => ({ ...k, fill: f.colors[k.fill] ?? (ink && (k.kind === 'line' || k.kind === 'dot') && k.fill === INK ? ink : k.fill) })) };
  const m = model(art, { build: look.build, fat: look.fat * f.depth, weight: f.weight });
  const corners = g.createVertexArray()!;
  g.bindVertexArray(corners);
  const [points, order] = [g.createBuffer()!, g.createBuffer()!];
  g.bindBuffer(g.ARRAY_BUFFER, points);
  g.bufferData(g.ARRAY_BUFFER, m.corners, g.STATIC_DRAW);
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, order);
  g.bufferData(g.ELEMENT_ARRAY_BUFFER, m.tris, g.STATIC_DRAW);
  ([[3, g.FLOAT, false, 0], [4, g.BYTE, true, 12], [4, g.UNSIGNED_BYTE, true, 16], [2, g.UNSIGNED_SHORT, false, 20]] as const).forEach(([n, type, norm, offset], i) => {
    g.enableVertexAttribArray(i);
    g.vertexAttribPointer(i, n, type, norm, STRIDE, offset);
  });
  g.enableVertexAttribArray(4);
  g.vertexAttribPointer(4, 4, g.UNSIGNED_BYTE, false, STRIDE, 24);
  g.bindVertexArray(null);
  f.loaded = { corners, buffers: [points, order], count: m.tris.length, bones: m.bones, rig: m.rig };
  f.box = m.box;
}
function unload(f: Figure) {
  if (!f.loaded || !gl) return;
  gl.deleteVertexArray(f.loaded.corners);
  for (const b of f.loaded.buffers) gl.deleteBuffer(b);
  f.loaded = null;
}
const INK = '#231c35';

/* ── Drawing one figure ── */

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** The angle a figure rests at when nothing moves: enough to see that it is round. */
const REST = { yaw: -0.36, pitch: 0.1 };

function paint(f: Figure, now: number, w: number, h: number, sharp: number): boolean {
  const g = start();
  if (!g || g.isContextLost()) return false;
  if (furry(f)) return groom(g, f, w, h, sharp);
  if (f.stale || !f.loaded) load(f);
  const { loaded, box } = f;
  if (!loaded || !box) return false;
  const look = lookOf(f);
  const [W, H] = [Math.round(w * sharp), Math.round(h * sharp)];
  const { frame, textures } = room(W, H);
  const time = f.motion && !quiet() ? now / 1000 + f.phase : 0;

  // where every moving part is right now
  const { bones, rig } = loaded;
  const { act } = f;
  const mood = act?.mood ?? f.mood;
  const still = !act && quiet();
  const { pose, whole } = posture(still ? new Mood() : mood, rig, box.y1 - box.y0);
  const shut = Math.max(act?.shut ?? 0, whole.shut) || whole.shut;
  const rows = bones.length + JOINTS.length;
  const data = new Float32Array(rows * 12);
  skeleton(rig, pose, data.subarray(bones.length * 12));
  bones.forEach((chain, i) => {
    const m = data.subarray(i * 12, i * 12 + 12);
    m[0] = m[5] = m[10] = 1;
    if (time || shut || f.gaze[0] || f.gaze[1]) for (const { part, side, far } of chain) {
      if (act && part === f.art.body) continue; // it has a gait of its own
      bend(m, part, side, time || part.delay, f.gaze, far, shut);
    }
  });
  if (!boneMap) boneMap = g.createTexture();
  g.activeTexture(g.TEXTURE0);
  g.bindTexture(g.TEXTURE_2D, boneMap);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, 3, rows, 0, g.RGBA, g.FLOAT, data);

  // the picture: the same frame as the flat drawing, with a little room to turn in
  const [vx, vy, vw, vh] = f.view;
  const grow = 1 + f.room * 2;
  const tall = Math.max(vh * grow, (vw * grow * H) / W);
  const half = [((tall / 2) * W) / H, tall / 2];
  const reach = Math.max(box.x1 - box.x0, box.y1 - box.y0, box.z1 - box.z0) * 0.75 + 20;
  const lens = [reach * 3.4, reach * 2.2, reach * 4.8, 1];
  const middle = [(box.x0 + box.x1) / 2, -(box.y0 + box.y1) / 2, ((box.z0 + box.z1) / 2) * 0.6, (box.y1 - box.y0) / 2 || 1];
  const unit = H / tall;
  // squash, leap, land
  const j = f.jump;
  const leap = j > 0 ? Math.sin(Math.min(1, Math.max(0, (1 - j - 0.18) / 0.55)) * Math.PI) : 0;
  const press = j > 0 ? Math.sin((1 - j) * Math.PI * 4) * j * 0.13 : 0;

  g.bindFramebuffer(g.FRAMEBUFFER, frame);
  g.viewport(0, 0, W, H);
  g.enable(g.SCISSOR_TEST);
  g.scissor(0, 0, W, H);
  g.enable(g.DEPTH_TEST);
  g.depthFunc(g.LEQUAL);
  g.depthMask(true);
  g.disable(g.BLEND);
  for (let i = 0; i < 3; i++) g.clearBufferfv(g.COLOR, i, [0, 0, 0, 0]);
  g.clearBufferfv(g.DEPTH, 0, [1]);
  const body = program(`${f.look} body`, BODY, bodyPaint(look));
  g.useProgram(body.use);
  g.uniform1i(body.at('bones'), 0);
  const wide = !!f.art.tall;
  if (act) g.uniform4f(body.at('pose'), act.yaw + whole.turn, act.pitch, act.lean + whole.lean, act.twist);
  else g.uniform4f(body.at('pose'), f.yaw + f.spin + whole.turn, f.pitch + f.tip, wide ? 0 : -f.yaw * 0.05 + whole.lean, wide ? 0 : f.yaw * 0.16);
  g.uniform2f(body.at('lids'), Math.max(0, shut), f.art.size * (mood.sleep > 0.4 ? -0.022 : 0.032));
  g.uniform3f(body.at('stance'), f.art.side ?? 0, (act?.dip ?? 0) + whole.dip, bones.length);
  g.uniform4f(body.at('frame'), vx + vw / 2, -(vy + vh / 2), half[0], half[1]);
  g.uniform4f(body.at('heart'), middle[0], middle[1], middle[2], middle[3]);
  g.uniform4f(body.at('lens'), lens[0], lens[1], lens[2], lens[3]);
  g.uniform4f(body.at('jump'), (1 + press * 0.7) * (act?.wide ?? 1), (1 - press) * ((act?.tall ?? 1) + whole.tall), (leap * 0.16 + (act?.lift ?? 0) + whole.lift) * (box.y1 - box.y0) - whole.drop, 0);
  const layers = look.fur ? (W > 500 ? look.fur + 8 : look.fur) : 1;
  g.uniform1f(body.at('layers'), layers);
  g.bindVertexArray(loaded.corners);
  if (layers > 1) g.drawElementsInstanced(g.TRIANGLES, loaded.count, g.UNSIGNED_INT, 0, layers);
  else g.drawElements(g.TRIANGLES, loaded.count, g.UNSIGNED_INT, 0);

  shine(g, f, look, textures, lens, W, H, unit, Math.max(0.9 * sharp, 1.9 * f.weight * unit));
  return true;
}
/** Light what was drawn, in the manner of its style. */
function shine(g: WebGL2RenderingContext, f: Figure, look: Look, textures: WebGLTexture[], lens: readonly number[], W: number, H: number, unit: number, line: number) {
  g.bindFramebuffer(g.FRAMEBUFFER, null);
  g.disable(g.DEPTH_TEST);
  const lamp = program(`${f.look} light`, FLAT, light(look));
  g.useProgram(lamp.use);
  ['colors', 'leans', 'abouts', 'depths'].forEach((name, i) => {
    g.activeTexture(g.TEXTURE0 + i);
    g.bindTexture(g.TEXTURE_2D, textures[i]);
    g.uniform1i(lamp.at(name), i);
  });
  g.uniform4f(lamp.at('lens'), lens[0], lens[1], lens[2], lens[3]);
  g.uniform4f(lamp.at('view'), W, H, unit, line);
  // the lamp leans a little towards the pointer too
  g.uniform3f(lamp.at('toLight'), -0.5 + f.yaw * 0.55, 0.72 - f.pitch * 0.5, 0.66);
  const [r, gr, b] = rgb(f.ink ?? look.ink ?? INK);
  g.uniform3f(lamp.at('ink'), r, gr, b);
  if (!blank) blank = g.createVertexArray();
  g.bindVertexArray(blank);
  g.drawArrays(g.TRIANGLES, 0, 3);
}
/** What a style makes of a body that is modelled in full. */
const FORMS: Partial<Record<SolidId, Omit<Plain, 'name' | 'frame' | 'grain'>>> = {
  plush: { form: 'round', nap: 0.05, puff: 0.006 }, balloon: { form: 'round', puff: 0.03 }, paper: { form: 'card' }, brick: { form: 'cube' },
};
/** The same for one with a body of its own. False while it is still being modelled. */
function groom(g: WebGL2RenderingContext, f: Figure, w: number, h: number, sharp: number, spot?: readonly [number, number]): boolean {
  const kind = f.art.pet!;
  // a small picture needs fewer corners; a large one shows the small body until its own is ready
  const best = f.look === 'brick' ? 0 : h * sharp > 330 ? 1 : 0.6;
  let fine = best;
  if (!knead(kind, best, 0)) {
    prepare(kind, best, wake);
    if (best !== 1 || !knead(kind, 0.6, 0)) {
      if (best === 1) prepare(kind, 0.6, wake);
      return !(f.dirty = true);
    }
    fine = 0.6;
  }
  if (f.loaded) unload(f);
  f.stale = false;
  groomer ??= new Groomer(g);
  const [W, H] = [Math.round(w * sharp), Math.round(h * sharp)];
  const { frame, textures } = room(W, H);
  // it stands on the floor of the drawing and fills it
  const { size } = f.art;
  const unit = (size * (0.87 + 0.05 * Math.min(1, Math.max(0, kind.tall - 2)))) / Math.max(kind.tall, kind.wide ?? 1.9);
  const [x0, x1, y1] = [size / 2 - unit * 0.72, size / 2 + unit * 0.72, size * 0.945];
  const y0 = y1 - unit * kind.tall;
  f.box = { x0, x1, y0, y1, z0: -unit * 0.6, z1: unit * 0.6 };
  const [vx, vy, vw, vh] = f.view;
  const grow = 1 + f.room * 2;
  const { act, jump: j } = f;
  // on its hind legs it is taller, so the picture takes a step back
  const { play, t } = f.mood;
  const up = !act && (play === 'dance' || play === 'twirl') ? Math.sin(Math.min(1, 4 * t, 4 - 4 * t) * (Math.PI / 2)) ** 2 : 0;
  const air = act ? 0 : f.mood.air;
  const spread = !act && (kind.bird || kind.critter) && play && !['tilt', 'sad', 'cuddle', 'star', 'wink'].includes(play) ? Math.min(1, 5 * t, 5 - 5 * t) : 0;
  const back = 1 + Math.max(0.14 * up, 0.42 * air, 0.22 * spread);
  const half = (back * Math.max(vh * grow, (vw * grow * H) / W)) / 2 / unit;
  const leap = j > 0 ? Math.sin(Math.min(1, Math.max(0, (1 - j - 0.18) / 0.55)) * Math.PI) : 0;
  const press = j > 0 ? Math.sin((1 - j) * Math.PI * 4) * j * 0.12 : 0;
  // from the side you would not see its face: up to there it stays half turned to you
  const shown = (a: number, most: number) => { const b = Math.abs(a); return Math.sign(a) * (b < most ? b : b < 2 ? most + (b - most) * 0.3 : most + (2 - most) * 0.3 + ((b - 2) / (Math.PI - 2)) * (Math.PI - most - (2 - most) * 0.3)); };
  const yaw = act ? shown(act.yaw, 0.72) : f.yaw * 0.5 + f.spin - (kind.turn ?? 0);
  // the head goes first, and never further than its neck
  const twist = act ? shown(act.yaw + act.twist + act.mood.look[0], 0.62) - yaw - act.mood.look[0] : f.yaw * 0.55 + (kind.turn ?? 0) * (kind.critter && !kind.critter.head ? 0.12 : 0.62); // one that is all head shows its side
  const look = lookOf(f);
  const form = FORMS[f.look] ?? { form: 'round' as const };
  f.halo = groomer.draw({
    kind, fine,
    plain: f.look === 'fluffy' ? undefined : { ...form, name: f.look, frame, grain: look.grain },
    // one that stands still has its eyes open
    mood: act?.mood ?? (quiet() || !f.motion ? Object.assign(new Mood(), { clock: 2.2 }) : f.mood),
    extra: { shut: act?.shut ?? 0, dizzy: !!act?.dizzy },
    // in its place it turns its head more than its body
    yaw, twist,
    pitch: act ? act.pitch : 0.07 + f.pitch * 0.5 + f.tip, lean: act?.lean ?? 0, dip: act ? act.dip - 0.7 * Math.sin(act.dip) : 0,
    lift: act ? act.lift * 2 : leap * 0.42, tall: (act?.tall ?? 1) * (1 - press), wide: (act?.wide ?? 1) * (1 + press * 0.7),
    middle: [(vx + vw / 2 - (x0 + x1) / 2) / unit, ((y1 - vy - vh / 2) * back) / unit], half: [(half * W) / H, half], width: W, height: H, spot,
    sun: [-0.45 + f.yaw * 0.5, 0.85, 0.6],
    coat: dye(f, kind.coat),
    fluff: f.depth,
  });
  // its depth in the terms of the drawings: what is a twelfth deep there is one unit here
  const deep = (unit * 0.5) / 0.06;
  if (f.look !== 'fluffy') shine(g, f, look, textures, [0, -deep, deep, 1], W, H, H / (half * 2 * unit), Math.max(0.9 * sharp, (1.9 * f.weight * H) / (half * 2 * unit)));
  return true;
}
/** The colour that covers most of a drawing: its body, unless that is under a mane or quills. */
const mains = new WeakMap<object, string>();
function mainOf(art: Art): string {
  let main = mains.get(art);
  if (main !== undefined) return main;
  const sizes = new Map<string, number>();
  for (const { kind, fill, pts } of art.marks) if (kind !== 'line' && fill.startsWith('#')) {
    const area = pts.reduce((sum, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return sum + x * v - u * y; }, 0);
    sizes.set(fill, (sizes.get(fill) ?? 0) + Math.abs(area));
  }
  main = [...sizes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  mains.set(art, main);
  return main;
}
/** Its coat with the colours that were asked for. Each one belongs to whatever part of the coat is most like it. */
function dye(f: Figure, own: Coat): Coat {
  const out = { ...own };
  const asked = Object.entries(f.colors);
  const parts = (['coat', 'stripe', 'light', 'bare', 'extra', 'nose'] as const).map((k) => [k, rgb(own[k])] as const);
  const taken = new Map<string, number>();
  for (const [from, to] of asked) {
    const c = rgb(from);
    const far = (v: readonly number[]) => Math.hypot(...v.map((n, i) => n - c[i]));
    let [part, v] = parts.reduce((a, b) => (far(b[1]) < far(a[1]) ? b : a));
    // the wings of a bug may well be larger than the bug
    if (!f.art.pet?.critter && from === mainOf(f.art) && part !== 'stripe') [part, v] = ['coat', c];
    if (far(v) > 0.45 || far(v) >= (taken.get(part) ?? 9)) continue;
    taken.set(part, far(v));
    out[part] = to;
    // a shell is of the same colour as the head
    if (f.art.pet?.critter) for (const [k, c2] of parts) if (Math.hypot(...c2.map((n, i) => n - v[i])) < 0.08) out[k] = to;
  }
  // stripes are a deeper tone of the coat, unless they are a colour of their own
  if (taken.has('coat') && !taken.has('stripe') && Math.min(...rgb(own.coat).map((v, i) => v - rgb(own.stripe)[i])) > -0.02 && Math.max(...rgb(own.stripe)) > 0.4) out.stripe = shade(out.coat, 0.66);
  if (f.ink) out.line = f.ink;
  return out;
}
/** A deeper tone of a colour. */
const shade = (hex: string, k: number) => {
  // darker is also warmer, as far as there is any colour: grey stays grey
  const c = rgb(hex);
  const warm = Math.min(1, (1 - Math.min(...c) / Math.max(0.01, ...c)) * 1.5) * 0.35;
  return `#${c.map((v, i) => Math.round(255 * v * k ** (1 + i * warm)).toString(16).padStart(2, '0')).join('')}`;
};
/** Copy the hidden canvas onto a visible one. */
function hand(canvas: HTMLCanvasElement, w: number, h: number, sharp: number, f: Figure, from = board, [x, y]: readonly [number, number] = [0, 0]) {
  const c = canvas.getContext('2d');
  if (!c) return;
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  else c.clearRect(0, 0, w, h);
  if (f.shadow) ground(c, f, w, h);
  if (f.halo && furry(f)) glow(c, f, f.halo, w, h);
  c.imageSmoothingQuality = 'high';
  const [W, H] = [Math.round(w * sharp), Math.round(h * sharp)];
  c.drawImage(from, x, from.height - y - H, W, H, 0, 0, w, h);
  if (f.act && f.act.asleep > 0.6) snore(c, f, w, h);
  const mood = f.act?.mood ?? f.mood;
  if (mood.love > 0.02) hearts(c, f, mood, w, h);
  if (furry(f)) remark(c, f, mood, w, h);
  const wet = furry(f) && gaitOf(f.art.pet) === 'swim';
  if (wet && mood.clock) bubbles(c, f, mood, w, h);
  if (mood.dust < 0.7 && !wet) dust(c, f, mood.dust / 0.7, w, h);
  if (f.act?.hit) impact(c, f, f.act.hit, w, h);
}
/** Pixels to a unit of the drawing, on the visible canvas. */
const unitOf = (f: Figure, w: number, h: number) => Math.min(w / f.view[2], h / f.view[3]) / (1 + f.room * 2);
/** The soft shadow under its feet: as wide as it looks from here, paler as it leaves the ground. */
function ground(c: CanvasRenderingContext2D, f: Figure, w: number, h: number) {
  const { box } = f;
  if (!box) return;
  const k = unitOf(f, w, h);
  const yaw = f.act ? f.act.yaw : f.yaw + f.spin;
  const [wide, deep, tall] = [box.x1 - box.x0, box.z1 - box.z0, box.y1 - box.y0];
  const up = f.act ? Math.max(0, f.act.lift) : f.mood.air ? f.mood.air * 0.22 : f.jump > 0 ? 0.16 * Math.sin(Math.min(1, Math.max(0, (0.82 - f.jump) / 0.55)) * Math.PI) : 0;
  const r = Math.max(1, Math.hypot(wide * Math.cos(yaw), deep * Math.sin(yaw)) * 0.44 * k * (1 - up * 0.6));
  const squash = 0.2 + 0.25 * Math.abs(f.act?.pitch ?? f.pitch);
  c.save();
  c.translate(w / 2 + ((box.x0 + box.x1) / 2 - f.view[0] - f.view[2] / 2) * k, h / 2 + ((box.y0 + box.y1) / 2 + tall * 0.485 - f.view[1] - f.view[3] / 2) * k);
  c.scale(1, squash);
  const fade = c.createRadialGradient(0, 0, 0, 0, 0, r);
  const dark = 0.34 * Math.max(0.25, 1 - up * 2.4);
  for (const [at, a] of [[0, 1], [0.45, 0.72], [0.75, 0.25], [1, 0]]) fade.addColorStop(at, `rgba(35,28,53,${(dark * a).toFixed(3)})`);
  c.fillStyle = fade;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
}
/** Three letters that drift up from a sleeper. */
function snore(c: CanvasRenderingContext2D, f: Figure, w: number, h: number) {
  const k = unitOf(f, w, h);
  c.save();
  c.lineJoin = 'round';
  c.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const t = ((f.act!.asleep - 0.6 - i * 0.9) / 2.7) % 1;
    if (t < 0) continue;
    c.globalAlpha = Math.min(1, t * 6, (1 - t) * 3);
    c.font = `800 ${(15 + 17 * t) * k}px ui-rounded, system-ui, sans-serif`;
    const [x, y] = [w / 2 + (24 + 44 * t + Math.sin(t * 9 + i) * 4) * k, h / 2 - (28 + 72 * t) * k];
    c.lineWidth = 5 * k;
    c.strokeStyle = '#fff';
    c.fillStyle = f.ink ?? INK;
    c.strokeText('z', x, y);
    c.fillText('z', x, y);
  }
  c.restore();
}
/** What you would read in a comic: a question, or a fright. */
function remark(c: CanvasRenderingContext2D, f: Figure, { play, t }: Mood, w: number, h: number) {
  const text = play === 'tilt' ? '?' : play === 'surprise' ? '!' : play === 'fury' || play === 'wink' ? play : '';
  if (!text || !f.box) return;
  const k = unitOf(f, w, h);
  const wide = f.box.x1 - f.box.x0;
  const grow = Math.min(1, t * 9) * Math.min(1, (1 - t) * 8);
  c.save();
  c.translate(w / 2 + ((f.box.x0 + f.box.x1) / 2 - f.view[0] - f.view[2] / 2 + wide * 0.5) * k, h / 2 + (f.box.y0 - f.view[1] - f.view[3] / 2 + 14) * k);
  c.rotate(0.2 + 0.08 * Math.sin(t * 14));
  c.scale(grow, grow);
  if (text === 'fury' || text === 'wink') {
    sign(c, text, 1 + 0.08 * Math.sin(t * 40), k);
    return c.restore();
  }
  c.font = `900 ${46 * k}px ui-rounded, system-ui, sans-serif`;
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 7 * k;
  c.strokeStyle = '#fff';
  c.fillStyle = text === '?' ? '#5b45c9' : '#ff5f93';
  c.strokeText(text, 0, 0);
  c.fillText(text, 0, 0);
  c.restore();
}
/** The four corners of a vein that swells when someone is cross, or a heart. */
function sign(c: CanvasRenderingContext2D, what: 'fury' | 'wink', beat: number, k: number) {
  const r = 13 * k * beat;
  c.translate(0, -12 * k);
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  if (what === 'wink') {
    c.moveTo(0, r);
    c.bezierCurveTo(-r * 1.7, -r * 0.1, -r * 0.85, -r * 1.35, 0, -r * 0.4);
    c.bezierCurveTo(r * 0.85, -r * 1.35, r * 1.7, -r * 0.1, 0, r);
  } else for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    c.moveTo(x * r * 0.32, y * r * 1.15);
    c.quadraticCurveTo(x * r * 0.32, y * r * 0.32, x * r * 1.15, y * r * 0.32);
  }
  for (const [color, wide] of [['#fff', what === 'wink' ? 5 : 11], ['#ef3b45', what === 'wink' ? 0 : 5.5]] as const) if (wide) {
    c.strokeStyle = color;
    c.lineWidth = wide * k;
    c.stroke();
  }
  if (what === 'wink') (c.fillStyle = '#f2587e', c.fill());
}
/** The light round whatever shines. */
function glow(c: CanvasRenderingContext2D, f: Figure, [x, y, wide, high]: readonly number[], w: number, h: number) {
  const [px, py, r] = [(0.5 + x / 2) * w, (0.5 - y / 2) * h, Math.max(1, ((wide * w + high * h) / 4) * (1 + 0.05 * Math.sin(f.mood.clock * 2.2)))];
  const color = rgb(dye(f, f.art.pet!.coat).extra).map((v) => Math.round(v * 255)).join();
  const light = c.createRadialGradient(px, py, 0, px, py, r);
  for (const [at, a] of [[0, 0.85], [0.45, 0.42], [0.75, 0.12], [1, 0]]) light.addColorStop(at, `rgba(${color},${a})`);
  c.fillStyle = light;
  c.fillRect(px - r, py - r, r * 2, r * 2);
}
/** Where it leaves the ground, and where it comes down. */
function dust(c: CanvasRenderingContext2D, f: Figure, t: number, w: number, h: number) {
  if (!f.box) return;
  const k = unitOf(f, w, h);
  const { x0, x1, y1 } = f.box;
  c.save();
  c.translate(w / 2 + ((x0 + x1) / 2 - f.view[0] - f.view[2] / 2) * k, h / 2 + (y1 - f.view[1] - f.view[3] / 2) * k);
  c.fillStyle = '#e9d3b4';
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const out = 1 - (1 - t) ** 3;
    const far = (x1 - x0) * (0.12 + 0.055 * i + 0.24 * out);
    c.globalAlpha = 0.75 * (1 - t) * (1 - i * 0.07);
    c.beginPath();
    c.arc(side * far * k, -(4 + ((i * 5) % 7) * 2 * out) * k, (4 + ((i * 3) % 5) + 7 * out) * k, 0, 7);
    c.fill();
  }
  c.restore();
}
/** Whoever lives in the sea brings a little of it along: a bubble now and then, more when it swims, and many when it blows them. */
function bubbles(c: CanvasRenderingContext2D, f: Figure, mood: Mood, w: number, h: number) {
  const { box } = f;
  if (!box) return;
  const k = unitOf(f, w, h);
  const blow = mood.play === 'bubbles' ? Math.min(1, Math.max(0, (mood.t - 0.2) * 9)) * Math.min(1, (1 - mood.t) * 5) : 0;
  const [mx, my] = [w / 2 + ((box.x0 + box.x1) / 2 - f.view[0] - f.view[2] / 2) * k, h / 2 + ((box.y0 + box.y1) / 2 - f.view[1] - f.view[3] / 2) * k];
  const [wide, high] = [(box.x1 - box.x0) * k, (box.y1 - box.y0) * k];
  const many = blow ? 11 : 4;
  c.save();
  for (let i = 0; i < many; i++) {
    const beat = mood.clock / (blow ? 1.7 : 3.4) + i / many;
    const [t, nth] = [beat % 1, Math.floor(beat) * many + i];
    const some = (n: number) => (nth * n) % 1;
    const show = Math.max(blow, (i < 2 ? 0.7 : 0) * (1 - mood.sleep), mood.air) * Math.min(1, t * 6, (1 - t) * 4);
    if (show < 0.02) continue;
    const side = nth % 2 ? 1 : -1;
    const x = mx + (blow ? (some(0.618) - 0.5) * wide * (0.2 + 0.9 * t) : side * wide * (0.5 + 0.12 * some(0.618))) + Math.sin(t * 9 + nth) * 4 * k;
    const y = my + high * (blow ? 0.02 - 0.62 * t : 0.3 - 0.75 * t);
    const r = (3.2 + 5 * some(0.377)) * k * (0.5 + 0.5 * Math.min(1, t * 4)) * (blow ? 1.35 : 1);
    c.globalAlpha = show;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = 'rgba(190,228,255,.45)';
    c.fill();
    c.lineWidth = 1.3 * k;
    c.strokeStyle = 'rgba(110,180,235,.95)';
    c.stroke();
    c.beginPath();
    c.arc(x - r * 0.35, y - r * 0.35, r * 0.26, 0, 7);
    c.fillStyle = '#fff';
    c.fill();
  }
  c.restore();
}
/** Hearts for whoever is kind to it. */
function hearts(c: CanvasRenderingContext2D, f: Figure, mood: Mood, w: number, h: number) {
  const { box } = f;
  if (!box) return;
  const k = unitOf(f, w, h);
  const [mx, top] = [w / 2 + ((box.x0 + box.x1) / 2 - f.view[0] - f.view[2] / 2) * k, h / 2 + (box.y0 - f.view[1] - f.view[3] / 2) * k];
  const wide = (box.x1 - box.x0) * k;
  c.save();
  c.lineJoin = 'round';
  for (let i = 0; i < 4; i++) {
    const t = (mood.clock / 1.9 + i * 0.25) % 1;
    const nth = Math.floor(mood.clock / 1.9 + i * 0.25) + i * 3;
    const x = mx + (((nth * 0.618) % 1) - 0.5) * wide * 0.95 + Math.sin(t * 7 + nth) * 5 * k;
    const y = Math.max(16 * k, top + 34 * k) - t * 54 * k;
    const r = (9 + ((nth * 5) % 6)) * k * Math.min(1, t * 5) * (0.8 + 0.2 * mood.love);
    c.globalAlpha = mood.love * Math.min(1, t * 6, (1 - t) * 2.6);
    c.beginPath();
    c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.85, y - r * 1.35, x, y - r * 0.4);
    c.bezierCurveTo(x + r * 0.85, y - r * 1.35, x + r * 1.7, y - r * 0.1, x, y + r);
    c.strokeStyle = '#fff';
    c.lineWidth = 4.5 * k;
    c.stroke();
    c.fillStyle = nth % 3 ? '#f2587e' : '#ff8fab';
    c.fill();
  }
  c.restore();
}
/** Where a blow lands: three scratches from a paw, a burst from anyone else. */
function impact(c: CanvasRenderingContext2D, f: Figure, { x, y, t, paw }: NonNullable<Act['hit']>, w: number, h: number) {
  const size = unitOf(f, w, h) * f.art.size;
  c.save();
  c.translate(w / 2 + x * size, h / 2 + y * size);
  c.globalAlpha = 1 - t * t;
  c.lineCap = 'round';
  const out = 1 - (1 - t) ** 3;
  const line = (ax: number, ay: number, bx: number, by: number, wide: number, color: string) => {
    c.beginPath();
    c.moveTo(ax * size, ay * size);
    c.lineTo(bx * size, by * size);
    c.lineWidth = wide * size;
    c.strokeStyle = color;
    c.stroke();
  };
  if (paw) for (const color of ['#fff', '#ff4d5e']) for (const k of [-1, 0, 1]) {
    const [ax, ay] = [k * 0.075 + 0.07, -0.13 + Math.abs(k) * 0.03];
    line(ax, ay, ax - 0.14 * out, ay + 0.26 * out, (color === '#fff' ? 0.05 : 0.024) * (1 - t * 0.6), color);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const [r0, r1] = [0.1 + 0.12 * out, 0.13 + 0.16 * out - 0.05 * t];
    line(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, 0.026, '#ffb020');
  }
  c.restore();
}
/** Without WebGL the figure is shown flat. */
function flat(f: Figure, w: number, h: number) {
  const c = f.canvas.getContext('2d');
  if (!c) return;
  [f.canvas.width, f.canvas.height] = [w, h];
  const [vx, vy, vw, vh] = f.view;
  const k = Math.min(w / vw, h / vh);
  c.setTransform(k, 0, 0, k, (w - vw * k) / 2 - vx * k, (h - vh * k) / 2 - vy * k);
  c.lineCap = c.lineJoin = 'round';
  for (const m of f.art.marks) {
    c.beginPath();
    for (const [x, y] of m.pts) c.lineTo(x, y);
    c.fillStyle = c.strokeStyle = f.colors[m.fill] ?? m.fill;
    c.lineWidth = 3.6 * m.w;
    if (m.closed) (c.closePath(), c.fill());
    else c.stroke();
  }
}

/* ── The clock ── */

let running = 0;
let before = 0;
/** How many figures to redraw in one frame. It shrinks when the device cannot keep up. */
let quota = 24;
let pace = 16;
const LOADED = 60;

function wake() {
  if (!running) running = requestAnimationFrame(tick);
}
function aim(f: Figure, now: number): [yaw: number, pitch: number, live: boolean] {
  if (quiet()) return [f.art.tall ? 0 : REST.yaw * Math.min(1, f.follow), f.art.tall ? 0 : REST.pitch, false];
  const wide = !!f.art.tall;
  const far = (wide ? 0.16 : 0.66) * f.follow;
  const mine = pointer.on && now - pointer.at < 6000 && pointer.doc === f.canvas.ownerDocument;
  if (mine && far) {
    const b = f.canvas.getBoundingClientRect();
    const [dx, dy] = [pointer.x - b.left - b.width / 2, pointer.y - b.top - b.height / 2];
    const near = Math.max(130, Math.min(420, b.width * 0.8));
    return [Math.tanh(dx / near) * far, Math.tanh(dy / near) * far * (wide ? 0.4 : 0.5), true];
  }
  // nobody is pointing: look around a little
  const t = now / 1000 + f.phase;
  return [Math.sin(t * 0.55) * far * 0.55, (Math.sin(t * 0.37) * 0.12 + 0.1) * Math.min(1, far), true];
}
function step(f: Figure, now: number, dt: number) {
  const [yaw, pitch] = aim(f, now);
  const soft = f.held ? 0 : 1;
  // a spring with a little give, so it overshoots like something with weight
  for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) {
    const s = Math.min(left, 0.016);
    f.vy += ((yaw * soft - f.yaw) * 95 - f.vy * 13) * s;
    f.vp += ((pitch * soft - f.pitch) * 95 - f.vp * 13) * s;
    f.yaw += f.vy * s;
    f.pitch += f.vp * s;
  }
  if (!f.held) {
    f.spin += f.spinning * dt;
    f.spinning *= Math.exp(-dt * 2.2);
    if (Math.abs(f.spinning) < 1.2) {
      // come round to the front again, the short way
      const home = Math.round(f.spin / (Math.PI * 2)) * Math.PI * 2;
      f.spin += (home - f.spin) * Math.min(1, dt * 3);
      if (Math.abs(f.spin - home) < 0.002) f.spin = 0;
    }
    f.tip *= Math.exp(-dt * 3);
    if (Math.abs(f.tip) < 0.002) f.tip = 0;
  }
  if (f.jump > 0) f.jump = Math.max(0, f.jump - dt / 0.75);
  // it has a mind of its own: now and then it does something nobody asked for
  const { mood } = f;
  if (f.motion && !f.art.tall && !quiet()) {
    mood.step(dt);
    const near = Math.min(1, dt * 7);
    // the head goes further than the body
    mood.look[0] += (yaw * 0.5 * Math.min(1, f.follow) - mood.look[0]) * near;
    mood.look[1] += (pitch * 0.45 * Math.min(1, f.follow) - mood.look[1]) * near;
    if (now > f.next) {
      if (f.next && !mood.play && !mood.petted && !f.held) {
        const moments = momentsOf(playsOf(f.art.pet));
        mood.start(moments[Math.floor(Math.random() * moments.length)]);
      }
      f.next = now + 7000 + Math.random() * 16000;
    }
  }
  // eyes go first
  const eye = (f.art.tall ? 1.4 : 2.2) * (f.art.size > 300 && !f.art.tall ? 1.3 : 1);
  const [gx, gy] = quiet() || !f.follow ? [0, 0] : [Math.tanh(yaw * 2.4) * eye, -Math.tanh(pitch * 3) * eye * 0.8];
  const k = Math.min(1, dt * 12);
  f.gaze[0] += (gx - f.gaze[0]) * k;
  f.gaze[1] += (gy - f.gaze[1]) * k;
}
const resting = (f: Figure) => quiet() && !f.held && !f.spin && !f.tip && !f.jump && Math.abs(f.vy) + Math.abs(f.vp) < 0.002;

function tick(now: number) {
  running = 0;
  const gap = now - before;
  before = now;
  if (gap < 200) pace += (gap - pace) * 0.1;
  if (pace > 24) quota = Math.max(2, quota * 0.94);
  else if (pace < 19) quota = Math.min(60, quota + 0.5);

  const live = [...figures].filter((f) => (f.seen || f.driver) && f.canvas.isConnected);
  // whoever has waited longest goes first, big ones before small; the one under the pointer never waits
  live.sort((a, b) => Number(!!b.driver) - Number(!!a.driver) || Number(b.over || !!b.held) - Number(a.over || !!a.held) || a.drawn - b.drawn || b.width - a.width);
  // while one runs about, the others take turns, so that it never stumbles
  const chased = live.some((f) => f.driver && f.act);
  if (chased && pace > 18) quota = Math.max(2, quota * 0.9);
  let left = chased ? Math.min(quota, 12) : quota;
  let fresh = performance.now() + 9;
  let more = false;
  const small = failed ? [] : live.filter((f) => !f.driver && f.look === 'fluffy' && furry(f) && Math.max(f.width, f.height) < 300 && (!resting(f) || f.dirty || f.stale));
  const batch = small.length > 2;
  const together = new Set(batch && performance.now() > rested ? small.slice(0, most) : []);
  for (const f of live) {
    if (f.driver) {
      if (f.act?.slow && now - f.drawn < 48) continue;
      f.act = f.driver(f.drawn ? Math.min(0.1, (now - f.drawn) / 1000) : 0.016, !!quiet());
      if (f.act) show(f, now);
      else f.drawn = 0;
      continue;
    }
    if (resting(f) && !f.dirty && !f.stale) continue;
    more = true;
    if (batch && small.includes(f)) continue;
    if (left < 1) break;
    // building a body takes longer than drawing one, so only a few in a frame; a furry one is modelled elsewhere, and must not wait behind a slow drawing
    if (f.stale && !furry(f) && performance.now() > fresh) continue;
    left--;
    move(f, now);
    show(f, now);
  }
  if (together.size) crowd([...together], now);
  prune(now);
  if (more || live.some((f) => (f.driver ? !!f.act : !resting(f)))) wake();
}
function move(f: Figure, now: number) {
  const dt = f.drawn ? Math.min(0.25, (now - f.drawn) / 1000) : 0.016;
  if (quiet() && !f.held) {
    // go straight to the resting pose
    if (!f.spin && !f.jump) {
      const [yaw, pitch] = aim(f, now);
      Object.assign(f, { yaw, pitch, vy: 0, vp: 0, gaze: [0, 0] });
    } else step(f, now, dt);
  } else step(f, now, dt);
}
/* To copy one figure from the hidden canvas can take as long as to copy a hundred. So the small ones are drawn side by side, and copied at once. */
const SHEET = 2048;
let sheet: CanvasRenderingContext2D | null = null;
let rested = 0;
function crowd(all: Figure[], now: number) {
  const g = start();
  if (!g || g.isContextLost()) return;
  const began = performance.now();
  const wide = Math.min(SHEET, g.getParameter(g.MAX_RENDERBUFFER_SIZE));
  const cells = all.map((f) => { const [w, h] = extent(f); const sharp = Math.max(w, h) < 260 ? 1 : 1.5; return { f, w, h, sharp, W: Math.round(w * sharp), H: Math.round(h * sharp), at: [0, 0] as [number, number] }; }).sort((a, b) => b.H - a.H);
  // about square
  const row = Math.min(wide, Math.max(cells[0].W, ...cells.map((c) => c.W), Math.ceil(Math.sqrt(cells.reduce((sum, c) => sum + c.W * c.H, 0)) / 256) * 256));
  while (cells.length) {
    let [x, y, high] = [0, 0, 0];
    const page: typeof cells = [];
    while (cells.length) {
      const c = cells[0];
      if (x + c.W > row) [x, y, high] = [0, y + high, 0];
      if (page.length && y + c.H > wide) break;
      c.at = [x, y];
      [x, high] = [x + c.W, Math.max(high, c.H)];
      page.push(cells.shift()!);
    }
    room(row, y + high);
    const done = page.filter(({ f, w, h, sharp, at }) => {
      move(f, now);
      f.drawn = f.used = now;
      f.dirty = false;
      return groom(g, f, w, h, sharp, at);
    });
    if (!done.length) continue;
    sheet ??= document.createElement('canvas').getContext('2d')!;
    const to = sheet.canvas;
    if (to.width !== board.width || to.height !== board.height) [to.width, to.height] = [board.width, board.height];
    else sheet.clearRect(0, 0, to.width, to.height);
    sheet.drawImage(board, 0, 0);
    for (const { f, w, h, sharp, at } of done) hand(f.canvas, w, h, sharp, f, to, at);
  }
  // no more than half of the time goes into it
  rested = performance.now() + Math.min(150, Math.max(12, performance.now() - began));
}
/** Pixels across and down, and how much larger it is drawn. */
function extent(f: Figure): [w: number, h: number, sharp: number] {
  const ratio = Math.min(2, f.canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1);
  const [w, h] = [Math.max(1, Math.round(f.width * ratio)), Math.max(1, Math.round(f.height * ratio))];
  // drawn larger and scaled down, which smooths the edges
  // (fur has smooth edges already)
  const sharp = Math.min(f.look === 'fluffy' && furry(f) ? 1.5 : 2, Math.max(1, Math.sqrt((f.look === 'fluffy' && furry(f) ? 9e5 : 3.4e6) / (w * h))));
  return [w, h, sharp];
}
function show(f: Figure, now: number) {
  f.drawn = f.used = now;
  f.dirty = false;
  const [w, h, sharp] = extent(f);
  if (failed || !start()) return flat(f, w, h);
  if (paint(f, now, w, h, sharp)) hand(f.canvas, w, h, sharp, f);
}
/** Keep only the bodies used lately. */
function prune(now: number) {
  const kept = [...figures].filter((f) => f.loaded);
  if (kept.length <= LOADED) return;
  kept.sort((a, b) => a.used - b.used);
  for (const f of kept.slice(0, kept.length - LOADED)) if (!f.seen && now - f.used > 500) (unload(f), (f.stale = true));
}

/* ── Everything that reacts ── */

const docs = new WeakSet<Document>();
/** Follow the pointer over a whole page. A figure inside a frame follows the pointer in that frame. */
function listen(doc: Document) {
  if (docs.has(doc)) return;
  docs.add(doc);
  const win = doc.defaultView!;
  win.addEventListener('pointermove', (e) => {
    Object.assign(pointer, { x: e.clientX, y: e.clientY, on: true, at: performance.now(), doc });
    wake();
  }, { passive: true });
  doc.addEventListener('pointerleave', () => (pointer.on = false));
  win.addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && (pointer.on = false));
  doc.addEventListener('visibilitychange', wake);
}
calm?.addEventListener('change', wake);

/** How many of the small ones are drawn at once. A page full of them with more to draw lets them take turns. */
export function turns(n = Infinity) { most = n; }
let most = Infinity;

/** Stop or start every figure on the page. */
export function hold(still: boolean) {
  held = still;
  for (const f of figures) f.dirty = true;
  wake();
}
/** Point somewhere on behalf of a page that lies under something else, such as a preview. */
export function pointAt(doc: Document, x: number, y: number) {
  Object.assign(pointer, { x, y, on: true, at: performance.now(), doc });
  wake();
}

const byCanvas = new WeakMap<Element, Figure>();
const onScreen = new Map<Window, [IntersectionObserver, ResizeObserver]>();
function observers(win: Window & typeof globalThis) {
  let pair = onScreen.get(win);
  if (!pair) {
    onScreen.set(win, (pair = [
      new win.IntersectionObserver((list) => {
        for (const { target, isIntersecting } of list) {
          const f = byCanvas.get(target);
          if (f) f.seen = isIntersecting;
        }
        wake();
      }, { rootMargin: '120px' }),
      new win.ResizeObserver((list) => {
        for (const { target, contentRect } of list) {
          const f = byCanvas.get(target);
          if (f) Object.assign(f, { width: contentRect.width, height: contentRect.height, dirty: true });
        }
        wake();
      }),
    ]));
  }
  return pair;
}

/** Whatever stands on its feet has a shadow. What floats, hangs or lies on the page has none. */
const stands = ({ size, tall, body }: Art) => !tall && !!body && body.y > size / 2 && ['breathe', 'hop', 'waddle', 'sway', 'squish', 'rumble'].includes(body.motion);

/** Bring a canvas to life, and move it from outside: `driver` is asked for a pose each time it is drawn. */
export const drive = (canvas: HTMLCanvasElement, options: SolidOptions, driver: Driver) => ({ ...mount(canvas, options, driver), quiet: () => !!quiet() });
/** Bring a canvas to life. */
export function mount(canvas: HTMLCanvasElement, options: SolidOptions, driver?: Driver): Solid {
  const full = (art: Art) => [0, 0, art.size, art.tall ?? art.size] as const;
  const f: Figure = {
    weight: 1, depth: 1, follow: 1, motion: true, drag: true, poke: true, colors: {}, ...options,
    room: options.room ?? (options.art.tall ? 0 : 0.06), view: options.view ?? full(options.art),
    shadow: options.shadow ?? stands(options.art), driver, act: null,
    canvas, loaded: null, box: null, stale: true, seen: false, over: false, dirty: true, used: 0, phase: Math.random() * 20, mood: Object.assign(new Mood(), { clock: Math.random() * 60 }), next: 0, turn: 0,
    yaw: 0, pitch: 0, vy: 0, vp: 0, spin: 0, spinning: 0, tip: 0, held: null, jump: 0, gaze: [0, 0], width: canvas.clientWidth, height: canvas.clientHeight, drawn: 0,
  };
  const win = canvas.ownerDocument.defaultView as Window & typeof globalThis;
  const [seen, sized] = observers(win);
  figures.add(f);
  if (furry(f)) prepare(f.art.pet!, f.look === 'brick' ? 0 : 0.6, wake);
  byCanvas.set(canvas, f);
  seen.observe(canvas);
  sized.observe(canvas);
  listen(canvas.ownerDocument);
  const off = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) => canvas.addEventListener(type, fn, { signal: off.signal });
  const cursor = () => {
    canvas.style.touchAction = f.drag ? 'pan-y' : '';
    canvas.style.cursor = f.drag ? (f.held ? 'grabbing' : 'grab') : '';
  };
  cursor();
  on('pointerenter', () => (f.over = true));
  on('pointerleave', () => (f.over = false));
  on('pointerdown', (e) => {
    if (!f.drag || e.button) return;
    f.held = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 };
    f.spinning = 0;
    canvas.setPointerCapture(e.pointerId);
    cursor();
    wake();
  });
  on('pointermove', (e) => {
    // stroking it, without a button
    if (f.poke && !e.buttons) f.mood.stroke(Math.hypot(e.movementX, e.movementY) / Math.max(60, f.height));
    if (!f.held || f.held.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - f.held.x, e.clientY - f.held.y];
    const k = 3.4 / Math.max(120, f.width);
    f.spin += dx * k * (f.art.tall ? 0.3 : 1);
    f.tip = Math.max(-0.9, Math.min(0.9, f.tip + dy * k * 0.6 * (f.art.tall ? 0.3 : 1)));
    f.spinning = f.spinning * 0.6 + dx * k * 60 * 0.4;
    Object.assign(f.held, { x: e.clientX, y: e.clientY, moved: f.held.moved + Math.abs(dx) + Math.abs(dy) });
  });
  const let_go = (e: PointerEvent) => {
    if (!f.held || f.held.id !== e.pointerId) return;
    if (f.held.moved > 5) {
      // a drag is not a click
      canvas.addEventListener('click', (c) => c.stopPropagation(), { once: true, capture: true });
      setTimeout(() => canvas.dispatchEvent(new Event('settled')), 0);
    }
    if (f.art.tall) f.spinning = 0;
    f.held = null;
    cursor();
  };
  on('pointerup', let_go);
  on('pointercancel', let_go);
  const jump = () => {
    if (quiet()) return;
    f.jump = 1;
    wake();
  };
  const play = (what: Play) => {
    if (quiet() || f.art.tall) return;
    f.mood.start(able(what, playsOf(f.art.pet)));
    wake();
  };
  let last = -1e9;
  on('click', (e) => {
    if (!f.poke) return;
    if (f.art.tall) return jump();
    // clicked again and again, it strikes back
    const quick = e.timeStamp - last < 420;
    last = e.timeStamp;
    if (quick) return play('fury');
    const what = (['jump', 'swat', 'kiss', 'twirl', 'swat', 'dance'] as const)[f.turn++ % 6];
    if (what === 'jump') jump();
    else play(what);
  });
  return {
    set(next) {
      const old = { ...f };
      Object.assign(f, next);
      if (next.art) Object.assign(f, { view: next.view ?? full(next.art), room: next.room ?? (next.art.tall ? 0 : 0.06) });
      if (next.art || next.colors || ('ink' in next && next.ink !== old.ink) || ['look', 'weight', 'depth'].some((k) => old[k as 'look'] !== f[k as 'look'])) f.stale = true;
      f.dirty = true;
      cursor();
      wake();
    },
    poke: jump,
    play,
    still(size) {
      const out = document.createElement('canvas');
      const [w, h] = [size, Math.round((size * f.view[3]) / f.view[2])];
      if (furry(f)) knead(f.art.pet!, f.look === 'brick' ? 0 : 1, Infinity);
      if (failed || !paint(f, performance.now(), w, h, 1.5)) return null;
      hand(out, w, h, 1.5, f);
      return out;
    },
    stop() {
      off.abort();
      seen.unobserve(canvas);
      sized.unobserve(canvas);
      unload(f);
      figures.delete(f);
    },
  };
}
