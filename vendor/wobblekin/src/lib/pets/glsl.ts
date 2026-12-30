import { NOISE } from '../solid/shaders.ts';
import { CUBE, LONGEST } from './clay.ts';

// The shaders of the furry animals. Fur is the same body drawn again and again, each time a little larger and with
// more holes in it. The face is painted on in the shader, so its lines are sharp at any size and can take any expression.

export const FUR_V = `#version 300 es
precision highp float;
layout(location=0) in vec3 place;
layout(location=1) in vec4 normal;
layout(location=2) in vec4 marks;
layout(location=3) in vec4 way;
layout(location=4) in uvec4 bone;
layout(location=5) in vec4 share;
uniform highp sampler2D bones;
uniform vec4 frame;   // middle of the picture, and half of it upside down: 1/half
uniform vec4 fur;     // layers, length, distance of the eye, and 1 for a bird
uniform vec4 balls[4];
uniform vec4 floorAt; // the ground: a direction and how far
uniform vec2 nap;     // fur for whoever has none, and how much larger all of it is
out vec3 vRest, vN, vP, vWay, vDown, vRestN;
out vec4 vMarks;
out vec4 vMore;       // how high in the fur, how open to the sky, which piece, the extra colour
mat4x3 joint(uint i) {
  int y = int(i);
  vec4 a = texelFetch(bones, ivec2(0, y), 0), b = texelFetch(bones, ivec2(1, y), 0), c = texelFetch(bones, ivec2(2, y), 0);
  return mat4x3(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z, a.w, b.w, c.w);
}
void main() {
  mat4x3 m = joint(bone.x) * share.x;
  if (share.y > 0.) m += joint(bone.y) * share.y;
  if (share.z > 0.) m += joint(bone.z) * share.z;
  // the tips come first: what they hide need not be painted
  int left = int(fur.x) - 1 - gl_InstanceID;
  float h = left > 0 ? float(left) / (fur.x - 1.) : 0.;
  vec3 p = m * vec4(place, 1.);
  vec3 n = normalize(mat3(m) * normal.xyz);
  vec3 w = mat3(m) * way.xyz;
  w = normalize(w - n * dot(w, n) + 1e-4);
  float length_ = marks.w * ${LONGEST} * fur.y;
  if (nap.x > 0.) length_ = min(length_, nap.x) + nap.x * (1. - marks.z) * step(0., normal.w + .1) * .6;
  p += n * nap.y;
  // stiff at the root, laid over towards the tip
  p += (n * h * (1. - .28 * h) + w * h * h * .62 + vec3(0., -.12, 0.) * h * h) * length_;
  float piece = texelFetch(bones, ivec2(3, int(bone.x)), 0).x; // which one it is, see groom.ts
  vRest = place;
  vN = n;
  vRestN = normal.xyz;
  vP = p;
  vWay = w;
  vDown = way.xyz - normal.xyz * dot(way.xyz, normal.xyz) + 1e-4;
  vMarks = vec4(marks.xyz, length_);
  // the big round parts keep the light off each other
  float open = 1.;
  for (int i = 0; i < 4; i++) {
    vec3 d = balls[i].xyz - p;
    float l = length(d), r = balls[i].w;
    open *= 1. - clamp(dot(n, d / l) * .6 + .4, 0., 1.) * min(1., r * r / (l * l)) * .55 * smoothstep(1., 1.3, l / r);
  }
  float ground = max(0., dot(p, floorAt.xyz) - floorAt.w);
  open *= mix(1., .6 + .4 * smoothstep(0., .5, ground), clamp(-dot(n, floorAt.xyz) * .5 + .5, 0., 1.));
  vMore = vec4(h, clamp(way.w * 1.15, 0., 1.) * open, piece, normal.w);
  float far = 1. - p.z / fur.z;
  gl_Position = vec4((p.xy - frame.xy) * frame.zw, -p.z * .12 * far, far);
}`;

/** What all pictures of an animal share: its uniforms, its painted face, and the colour of a spot. */
const SKIN = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec3 vRest, vN, vP, vWay, vDown, vRestN;
in vec4 vMarks;
in vec4 vMore;
uniform sampler3D hair;
uniform vec4 fur;
uniform vec3 coat, stripe, light, bare, extra, nose, line, iris;
uniform vec4 eyes;     // where they are and how big
uniform vec4 mouthAt;  // height, size, the line up to the nose, and the feet: 1 paws, 0 others
uniform vec4 nostrils; // where they are and how big
uniform vec3 browAt, blushAt;
uniform vec2 more;     // 1 two small teeth, 2 a row of them; a light ring round the eyes
uniform vec4 lids;  // open left, open right, arch, dizzy
uniform vec4 look;  // gaze, pupil, time
uniform vec4 lips;  // open, round, smile, tears
uniform vec2 brows; // cross, high
uniform vec3 sun;
uniform vec2 grain; // hairs to a unit, and how much of them is seen from here
uniform float glow; // how much the extra colour shines

vec3 pen;         // the colour of drawn lines: light on a dark face
float drawn = 0.; // how much of this spot is such a line
float wide = 0.; // one pixel, on the face
float ink(float d) { return smoothstep(wide, -wide, d); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - clamp(dot(p - a, d) / dot(d, d), 0., 1.) * d); }
vec4 over(vec4 a, vec3 c, float k) { return vec4(mix(a.rgb, c, k), max(a.a, k)); }

/** One eye. p is from its middle, in halves of it. */
vec4 eye(vec2 p, float side, float open, vec4 face) {
  float round_ = length(p);
  float px = wide / eyes.z;
  // the lids meet a little under the middle
  float gate = smoothstep(.26, .42, open);
  float lid = mix(-.35, 1.25, open) - .38 * p.x * p.x * (1. - open) - brows.x * (.22 + .55 * p.x * -side) * step(.2, open) - max(0., -brows.x) * (.1 + .3 * p.x * side);
  float inside = smoothstep(px, -px, round_ - 1.) * smoothstep(-px, px, lid - p.y) * gate;
  if (inside > 0.) {
    vec2 g = p - vec2(look.x * .13, -look.y * .11);
    float r = length(g * vec2(1.03, .97)), sz = look.z;
    float ring = .86;
    vec3 c = vec3(.055, .03, .032);
    // brown, lit from below, with fine rays
    float ray = texture(hair, vec3(atan(g.y, g.x) * .55, r * .06, .3)).r;
    vec3 brown = mix(iris * vec3(.285, .236, .267), iris, smoothstep(.35, -.85, g.y)) * (.86 + .3 * ray);
    c = mix(c, brown, smoothstep(ring + px, ring - .05 - px, r));
    c = mix(c, vec3(.035, .018, .022), smoothstep(.62 * sz + .05 + px, .62 * sz - .04 - px, length((g - vec2(0., .05)) * vec2(1.06, 1.))));
    // the white shows as a crescent, low on the outside
    float moon = smoothstep(px, -px, round_ - .93) * smoothstep(-px, px + .02, r - .885) * smoothstep(-.1, .35, dot(normalize(p + 1e-4), vec2(side * .75, -.66)));
    c = mix(c, vec3(.97, .93, .90), moon);
    // a dark rim, heavier above
    c = mix(c, vec3(.075, .035, .035), smoothstep(-px, px, round_ - (.94 - .06 * smoothstep(-.2, 1., p.y))));
    c *= mix(1., .72, smoothstep(.35, 1., p.y) * smoothstep(.9, .6, round_));
    if (lids.w > .01) {
      float a = atan(p.y, p.x), t = fract(round_ * 2.4 - a / 6.2832 + look.w * 1.6);
      c = mix(c, mix(vec3(.98), vec3(.12, .06, .06), smoothstep(.0, .12, t) * smoothstep(.55, .43, t)), lids.w * smoothstep(px, -px, round_ - .9));
    }
    // light on it: a bright spot, a soft one, and a sheen underneath
    vec2 q = p - vec2(look.x, -look.y) * .035;
    c += iris * vec3(.514, .556, .8) * smoothstep(.55, .0, length((q - vec2(0., -.62)) * vec2(.8, 1.5))) * .5;
    float shine = 1. - lids.w * .85;
    c = mix(c, vec3(1.), shine * smoothstep(px, -px, length((q - vec2(-.30, .37)) * vec2(1.12, .94)) - .185));
    c = mix(c, vec3(.93, .93, .97), shine * .78 * smoothstep(px + .05, -px, length((q - vec2(.34, .36)) * vec2(1.15, .95)) - .11));
    c = mix(c, vec3(1.), shine * .55 * smoothstep(px + .04, -px, length(q - vec2(.27, -.50)) - .06));
    // tears stand along the lower lid
    c = mix(c, vec3(.62, .84, 1.), lips.w * smoothstep(-.5, -.75, p.y + .05 * sin(p.x * 9. + look.w * 3.)) * .85);
    face = over(face, c, inside);
    face.a = max(face.a, inside);
  }
  // the edge of the upper lid, and shut eyes: a happy arch or a sleeping curve
  float half_ = open < .5 ? 1. : 0.;
  float shape = lids.z > 0. ? .40 * (1. - p.x * p.x) - .16 : -.30 * (1. - p.x * p.x) - .02;
  float slope = lids.z > 0. ? -.8 * p.x : .6 * p.x;
  float d = abs(p.y - mix(shape, lid, smoothstep(.1, .4, open))) / sqrt(1. + slope * slope) - .078 * sqrt(max(0., 1.02 - p.x * p.x));
  float edge = smoothstep(px, -px, d) * step(abs(p.x), 1.02) * mix(1., step(round_, 1.03), gate) * smoothstep(1.1, .8, open);
  face = over(face, pen, edge);
  drawn = max(drawn * (1. - inside), edge);
  return face;
}
/** The pink under a paw: a pad of three lobes and a bean on each toe. p is from the middle of the paw, in halves of it. */
float pads(vec2 p) {
  float a = abs(p.x);
  float d = min(length(vec2(a / .30, (p.y - .02) / .27)), length(vec2(a - .22, p.y + .17) / vec2(.25, .22)));
  d = min(d, length((vec2(a, p.y) - vec2(.64, .40)) / vec2(.155, .165)));
  return min(d, length((vec2(a, p.y) - vec2(.235, .63)) / vec2(.16, .175)));
}
/** Everything painted on the head: colour, and how much there is of it. p is seen from the front. */
vec4 paint(vec2 p) {
  vec4 f = vec4(0.);
  for (float s = -1.; s < 2.; s += 2.) {
    vec2 e = (p - vec2(s * eyes.x, eyes.y)) / eyes.zw;
    if (more.y > 0.) f = over(f, mix(light, vec3(1.), .35), smoothstep(1.24 + wide / eyes.z, 1.24 - wide / eyes.z, length(e)) * step(.3, s < 0. ? lids.x : lids.y));
    if (abs(e.x) < 1.3 && abs(e.y) < 1.5) f = eye(e, s, s < 0. ? lids.x : lids.y, f);
    if (lips.w > .01) {
      // a tear rolls down
      float t = fract(look.w * .45 + s * .2);
      vec2 q = p - vec2(s * (eyes.x + .05), eyes.y - eyes.w - .2 * t);
      f = over(f, vec3(.60, .83, 1.) + .3 * smoothstep(.02, .0, length(q - vec2(-.008, .006))), lips.w * smoothstep(1., .85, t) * ink(length(q * vec2(1., q.y > 0. ? .55 : 1.)) - .026));
    }
  }
  // the holes of a snout
  if (nostrils.z > 0. && vRestN.z > .45) {
    float d = length((vec2(abs(p.x), p.y) - nostrils.xy) / nostrils.zw), e = wide / nostrils.z;
    f = over(f, pen * .8 + vec3(.10, .02, .02), smoothstep(1. + e, 1. - e, d));
  }
  if (mouthAt.y <= 0.) return f; // it has a beak
  // mouth: a line under the nose, two curves, and what is inside
  float reach = mouthAt.z;
  p = vec2(p.x, p.y - mouthAt.x) / mouthAt.y + vec2(0., -.302);
  wide /= mouthAt.y;
  float open = lips.x, o = lips.y, up = lips.z, ax = abs(p.x);
  float top = -.302;
  float w = mix(.158, .10, max(o, step(up, .2) * .4));
  float u = ax / w;
  float curve = top - up * .052 * sin(3.14159 * min(1., pow(u * .84, .9))) + .036 * up * u * u * u + (1. - up) * .5 * .02 * (1. - u);
  if (up < 0.) curve = top - .012 + up * .055 * u * u;
  // a wide mouth is one long smile
  float broad = max(step(1.5, mouthAt.y), step(reach, -.5)) * step(0., up); // below zero: a small plain smile
  if (broad > 0.) curve = top + up * (.042 * u * u + .03 * smoothstep(.8, 1., u) - .02);
  float jaw = open * mix(.185, .17, o);
  float wideOpen = mix(.122, .085, o) * smoothstep(0., .25, open);
  float gapTop = mix(top - .046 * sin(3.14159 * min(1., pow(ax / .158 * .84, .9))), top + .01 - .1 * ax, o);
  if (broad > 0. && o < .5) (gapTop = curve, jaw *= .8);
  if (more.x > 1.5) wideOpen *= mix(1.2, 1., o);
  vec2 q = vec2(p.x / max(wideOpen, .001), (p.y - top + .012 + .008 * broad) / max(jaw, .001));
  float shell = o > .5 ? length(vec2(q.x, q.y * 2. + 1.)) - 1. : max(abs(q.x) - sqrt(max(0., 1. - pow(clamp(-q.y, 0., 1.), 2.2))), -q.y - 1.);
  float into = open > .02 ? smoothstep(wide / .1, -wide / .1, shell) * (o > .5 ? 1. : ink(p.y - gapTop)) : 0.;
  if (into > 0.) {
    vec3 c = mix(vec3(.40, .07, .09), vec3(.62, .13, .14), smoothstep(-.2, -1., q.y));
    vec2 k = vec2(q.x / .74, (q.y + 1.02) / .60);
    float tongue = smoothstep(.06, -.06, length(k) - 1.);
    vec3 pink = mix(vec3(.93, .36, .42), vec3(1., .56, .58), smoothstep(.9, .1, length(k - vec2(-.15, .25))));
    pink *= 1. - .18 * smoothstep(.14, .0, abs(q.x)) * smoothstep(-.35, -.7, q.y);
    c = mix(c, pink, tongue);
    f = over(f, c, into);
    f = over(f, pen, into * smoothstep(-.13, -.04, shell) * .85);
  }
  float d = abs(p.y - curve) / 1.15 - .0082 / mix(1., mouthAt.y * .8, broad) * (1. - .55 * pow(min(u, 1.), 4.));
  float lines = ink(max(d, ax - w)) * (1. - o * smoothstep(.1, .3, open));
  if (more.x > 1.5) {
    float y = p.y - curve, t = 1. - abs(2. * fract(ax / .042) - 1.);
    f = over(f, vec3(1., .99, .96), ink(max(max((-y - .046 * t) * .62, y), ax - w * .9)) * (1. - smoothstep(.2, .6, o)));
  } else if (more.x > 0.) {
    float t = abs(ax - .075), y = p.y - curve;
    f = over(f, vec3(1., .99, .96), ink(max(t - .024 * (1. + y / .055), y)) * step(-.055, y));
  }
  if (reach > 0.) lines = max(lines, ink(seg(p, vec2(0., top + reach / mouthAt.y), vec2(0., top)) - .0075));
  drawn = max(drawn * (1. - into), lines);
  return over(f, pen, lines);
}
`;

/** The same face out of bricks. p is the middle of a brick. */
const BLOCKS = `
vec4 blocks(vec2 p) {
  vec4 f = vec4(0.);
  vec2 k = p / ${CUBE};
  float away = abs(k.x);
  for (float s = -1.; s < 2.; s += 2.) {
    vec2 at = floor(eyes.xy / ${CUBE} + .5), half_ = max(floor(eyes.zw / ${CUBE} + .5), 2.);
    vec2 e = k - vec2(s * at.x, at.y);
    vec2 r = pow(e / (half_ - .1), vec2(4.)), w = pow(e / (half_ + .9), vec2(4.));
    float open = s < 0. ? lids.x : lids.y;
    if (more.y > 0. && open > .3 && w.x + w.y < 1.) f = vec4(mix(light, vec3(1.), .35), 1.);
    if (open < .35) {
      float bend = lids.z > 0. ? step(half_.x - 1., abs(e.x)) : -step(half_.x - 1., abs(e.x));
      if (abs(e.x) < half_.x && abs(e.y + .5 + bend) < .5) (f = vec4(pen, 1.), drawn = 1.);
    } else if (r.x + r.y < 1. && e.y < mix(-half_.y, half_.y, open) - max(brows.x, 0.) * (1. - e.x * s * .4)) {
      vec2 g = e - floor(vec2(look.x, -look.y) * .8 + .5);
      vec3 c = e.y < 1. - half_.y || (e.y < 2. - half_.y && half_.y > 2.5) ? iris * .62 : vec3(.06, .035, .04);
      if (g.x > -half_.x + 1. && g.x < 0. && g.y > 0. && g.y < 2.) c = vec3(1.);
      if (half_.x > 2.5 && g.x > 1. && g.x < 2. && g.y < -1. && g.y > -2.) c = mix(c, vec3(1.), .55);
      if (lids.w > .4) c = mod(floor(max(abs(e.x), abs(e.y)) + look.w * 3.), 2.) < 1. ? vec3(.97) : vec3(.1, .05, .05);
      f = vec4(c, 1.);
    }
    float fall = floor(fract(look.w * .45 + s * .2) * 4.);
    if (lips.w > .3 && abs(e.x) < 1. && abs(e.y + half_.y + .5 + fall) < .5) f = vec4(.55, .8, 1., 1.);
  }
  if (nostrils.z > 0. && all(lessThan(abs(vec2(away, k.y) - floor(nostrils.xy / ${CUBE}) - .5), vec2(.4)))) f = vec4(pen * .8 + vec3(.1, .02, .02), 1.);
  if (mouthAt.y <= 0.) return f;
  float row = k.y - floor(mouthAt.x / ${CUBE}) - .5, wide_ = mouthAt.y > 1.5 ? floor(.15 * mouthAt.y / ${CUBE}) : 2.;
  // the middle and the corners of a smile are up, those of a sad mouth down
  float up = mouthAt.y > 1.5 ? step(wide_, away) : step(abs(away - 1.5), .5) < .5 ? 1. : 0.;
  if (lips.z < 0.) up = 1. - step(1., away);
  if (lips.x > .15) {
    float deep = lips.x > .6 ? 2. : 1.;
    if (away < (lips.y > .5 ? 1. : 2.) && row < .5 && row > -deep) f = vec4(row < 1. - deep ? vec3(1., .5, .54) : vec3(.5, .1, .12), 1.);
  }
  if (away < wide_ + 1. && abs(row - up) < .4 && lips.y < .5) (f = vec4(pen, 1.), drawn = 1.);
  if (more.x > 1.5 && away < wide_ && mod(floor(away), 2.) < .5 && abs(row + 1.) < .4 && lips.y < .5) f = vec4(1., .99, .96, 1.);
  else if (more.x > 0. && more.x < 1.5 && abs(away - 1.5) < .4 && abs(row + 1.) < .4) f = vec4(1., .99, .96, 1.);
  return f;
}
`;

/** The colour of a spot, with its fur. Leaves n, h, c, keep, face, gloss, hairy and the like behind. */
const SPOT = (cubes = false) => `
  vec3 rest = REST;
  float h = vMore.x;
  vec3 n = normalize(vN);
  // each hair belongs to a spot on the skin; stretched along the way it lies, it looks combed
  vec3 lay = normalize(vDown);
  vec3 q = rest - lay * dot(rest, lay) * .84;
  if (vMore.z > .5 && vMore.z < 1.5) {
    // on the head it all lies away from the nose
    vec3 d = rest - vec3(0., -.22, .75);
    float l = length(d);
    q = d / l * 1.75 + l * .17 * vec3(.62, .5, .6);
  }
  float strand = texture(hair, q * grain.x).r;
  float lock_ = texture(hair, q * grain.x * .42 + .37).r;
  float hairy = smoothstep(.0, .012, vMarks.w);
  float tall = clamp((strand * .72 + lock_ * .46 - .17) * 1.45, 0., 1.);
  float keep = h <= 0. ? 1. : smoothstep(-.16, .16, mix(.62, tall, grain.y) - h * .93) * hairy;

  // markings have torn edges, because every hair has one colour
  float tear = (strand - .5) * .62 * grain.y + (lock_ - .5) * .22;
  tear *= mix(1., smoothstep(.007, .016, vMarks.w), fur.w); // but not those of a feather
  float dark = smoothstep(.20, .58, vMarks.x + tear * smoothstep(0., .2, vMarks.x));
  float pale = smoothstep(.28, .66, vMarks.y + tear * smoothstep(0., .15, vMarks.y));
  float skin = smoothstep(.35, .65, vMarks.z), rim = 0., toes = 0.; // toes: three soft lines between them
  if (vMore.z > 1.5 && mouthAt.w > .5 && ${cubes ? 'false' : 'true'}) {
    vec3 r = vMore.z < 2.5 ? (rest - vec3(0., -.46, .01)) / vec3(.13, 1., .15) : (rest - vec3(0., -.40, .055)) / vec3(.122, 1., .165);
    float d = pads(r.xz), e = fwidth(d) + .02;
    skin = smoothstep(1. + e, 1. - e, d) * smoothstep(-.064, -.074, r.y);
    toes = min(abs(r.x), abs(abs(r.x) - .47)) * .13;
    toes = smoothstep(.0075, .001, toes) * smoothstep(.55, .85, r.z) * smoothstep(.04, .0, r.y) * smoothstep(-.08, -.05, r.y);
    rim = smoothstep(1.35, 1., d) * smoothstep(-.058, -.07, r.y);
    if (h > 0.) keep *= 1. - smoothstep(.2, .5, skin);
  }
  vec3 c = mix(coat, stripe, dark);
  c = mix(c, light, pale);
  c *= 1. + ((strand - .5) * .15 * grain.y + (lock_ - .5) * .05) * (1. - .55 * pale) * (1. - .55 * fur.w);
  c = mix(c, c * vec3(.93, .80, .74), rim);
  c = mix(c, c * vec3(.84, .70, .61), toes * pale * .85);
  float gloss = 0.;
  c = mix(c, bare, skin);
  c = mix(c, extra, smoothstep(.35, .65, vMore.w));
  if (vMore.z > 4.5 && vMore.z < 6.5) c = vMore.z > 5.5 ? vec3(.52, .33, .20) * (.8 + .4 * strand) : vec3(1., .79, .22);
  if (vMore.z > 8.5) c = mix(mix(vec3(1., .98, .96), vec3(1., .76, .16), dark), vec3(.36, .68, .29), smoothstep(.35, .65, vMore.w));
  // wings: veins run out from the root and split, with a firm edge
  float veil = 1.;
  if (vMore.z > 6.5 && vMore.z < 8.5) {
    bool clear = vMore.z < 7.5;
    float r = length(rest.xy), a = atan(rest.x, -rest.y), px = max(fwidth(r), .001);
    float w = .0045 + px * .5, step_ = clear ? .24 : .3;
    float k = a / step_ + .22 * sin(r * 5.) + .5;
    float vein = abs(fract(k) - .5) * step_ * r;
    float net = max(abs(fract(r * 6.5 + floor(k) * .37) - .5) / 6.5, step(r, .2));
    float rim_ = smoothstep(.93, .7, abs(vRestN.z));
    float line_ = max(max(smoothstep(w + px, w - px, vein) * smoothstep(.04, .12, r), smoothstep(w * .7 + px, w * .7 - px, net) * (clear ? .4 : 0.)), rim_ * .8);
    c = mix(c, clear ? c * vec3(.46, .60, .80) : c * vec3(.62, .45, .55), line_ * (clear ? .95 : .5));
    if (clear) veil = mix(.42, 1., line_);
  }
  if (h > 0. && keep < .02) discard;
  vec4 face = vec4(0.);
  if (vMore.z > .5 && vMore.z < 1.5) {
    vec3 r = rest;
    float isNose = step(vMore.w, -.5);
    c = mix(c, nose * mix(.72, 1.12, smoothstep(-.4, .7, n.y)), isNose);
    gloss = max(gloss, isNose);
    if (r.z > .12 && r.y < eyes.y + .505 && isNose < .5) {
      wide = max(length(vec2(dFdx(r.x), dFdy(r.x))), length(vec2(dFdx(r.y), dFdy(r.y)))) * .75 + 1e-5;
      pen = mix(line, mix(light, vec3(1.), .2) * .82, smoothstep(.26, .12, dot(c, vec3(.3, .59, .11))));
      face = ${cubes ? 'blocks' : 'paint'}(r.xy);
      // brows: short, soft and brown
      vec2 b = vec2(abs(r.x) - browAt.x, r.y - browAt.y - brows.y * .035 + max(brows.x, 0.) * .035);
      float sl = -.12 + .75 * brows.x;
      b.y -= b.x * sl - .9 * b.x * b.x * (1. - abs(brows.x)) * -1.;
      float brow = ${cubes ? `step(abs(b.y), ${CUBE} * .5) * step(abs(b.x), ${CUBE} * 1.1)` : 'smoothstep(.014, -.010, max(abs(b.y) - .019 * (1. - pow(min(1., abs(b.x) / .07), 2.)), abs(b.x) - .07))'};
      c = mix(c, mix(stripe * .62, pen, step(.5, dot(stripe - coat, vec3(.33)) + .5)), brow * browAt.z);
      // warm cheeks
      c = mix(c, vec3(1., .50, .40), .0 + blushAt.z * smoothstep(.1, .55, dot(c, vec3(.3, .59, .11))) * exp(-pow(length((vec2(abs(r.x), r.y) - blushAt.xy) / vec2(.115, .07)), 2.)));
    }
  } else {
    float horny = step(vMore.w, -.5); // the legs of a bird are of what its beak is
    c = mix(c, nose * mix(.72, 1.08, smoothstep(-.4, .7, n.y)), horny);
    gloss = max(max(skin, vMore.w), horny) * .6;
  }
  if (h > 0.) {
    keep *= 1. - smoothstep(.25, .6, face.a);
    if (keep < .04) discard;
  }

`;

export const FUR_F = SKIN + `out vec4 color;
#define REST vRest
void main() {${SPOT()}
  // an ear lets some light through
  float thin = max(skin, pale) * step(.5, vMore.z) * step(vMore.z, 1.5) * step(vRest.z, .45);
  // light: a big soft one from above, colour in the shade, a bright edge
  float ao = mix(vMore.y, 1., thin * .75);
  vec3 bent = normalize(n + vWay * .25 * h + (strand - .5) * mix(.45 - .25 * fur.w, .16, max(pale, smoothstep(.72, .93, dot(c, vec3(.3, .59, .11))))) * grain.y * normalize(vWay + 1e-4) * hairy);
  float lit = smoothstep(-.80, .85, dot(bent, sun));
  float deep = mix(1., mix(mix(.86, .97, fur.w), 1.02, smoothstep(0., .8, h)), hairy * grain.y * .9) * mix(.66, 1., ao);
  // shadows are warm on a warm coat, and plain on a grey one
  float warm = min(1., (1. - min(coat.r, min(coat.g, coat.b)) / max(.01, max(coat.r, max(coat.g, coat.b)))) * 1.5);
  vec3 shade = pow(c, mix(vec3(1.25), vec3(1.05, 1.42, 1.62), warm)) * mix(vec3(.91), vec3(.97, .89, .88), warm);
  // white fur stays clean in the shade
  float fair = smoothstep(.72, .93, dot(c, vec3(.3, .59, .11)));
  shade = mix(shade, c * mix(vec3(.87, .85, .90), vec3(.92, .84, .79), warm), fair);
  vec3 lightOn = c * 1.01 + vec3(.012, .008, .004);
  vec3 o = mix(shade, lightOn, lit * mix(.7, 1., ao)) * deep;
  float edge = pow(1. - clamp(n.z, 0., 1.), 2.6);
  o += vec3(.13, .075, .04) * edge * hairy * (.35 + .65 * lit) * ao * mix(1., .5, pale);

  // hair shines across its length
  vec3 hv = normalize(sun + vec3(0., 0., 1.));
  float along_ = dot(normalize(vWay + n * .4), hv);
  o += vec3(1., .86, .66) * pow(max(0., 1. - along_ * along_), 14.) * .03 * lit * hairy * (.4 + strand) * (1. - pale);
  // smooth skin has a soft sheen all over
  float sleek = 1. - max(hairy, step(.02, face.a));
  o += (c * .5 + .5) * sleek * (pow(max(0., dot(n, hv)), 22.) * .20 + .10 * smoothstep(.2, 1., n.y) * edge * 3. + .05 * smoothstep(.3, 1., n.y));
  o += vec3(1., .95, .95) * gloss * (pow(max(0., dot(n, hv)), 46.) * .75 + .10 * smoothstep(.4, 1., n.y));
  if (vMore.z > 6.5 && vMore.z < 8.5) o = mix(o, c * 1.05 + .04, .45) + pow(max(0., dot(n, hv)), 30.) * .25; // light goes through a wing
  if (glow > 0.) o = mix(o, c * mix(1., 1.12, n.z) + extra * vec3(.10, .09, .02) * n.z, glow * smoothstep(.35, .65, vMore.w) * step(vMore.z, .9));
  if (face.a > 0. && h <= 0.) o = mix(o, face.rgb * mix(.80, 1.02, lit), face.a);
  // a says how many of the samples in this pixel it takes; each of them is then filled, see SOLID
  color = vec4(clamp(o, 0., 1.), keep > 0. && h > 0. ? keep : veil);
}`;

/** The same animal for the other styles: only colour, slope and depth, which ../solid/shaders.ts then lights in their manner.
 *  Kinds of spots are those of drawings; 6 is what keeps its own colours, such as eyes. */
export const PLAIN_F = (look: { grain?: string; mono?: boolean }, form: 'round' | 'card' | 'cube') => SKIN + `
${form === 'cube' ? BLOCKS + `// the middle of the brick this is a side of
vec3 brick() {
  vec3 side = cross(dFdx(vRest), dFdy(vRest));
  side = normalize(side) * sign(dot(cross(dFdx(vP), dFdy(vP)), vN));
  return (floor((vRest - side * ${CUBE} * .5) / ${CUBE}) + .5) * ${CUBE};
}
#define REST brick()` : '#define REST vRest'}
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 lean;
layout(location = 2) out vec4 about;
${NOISE}
void main() {${SPOT(form === 'cube')}
  if (h > 0. && keep < .5) discard;
  int kind = face.a > .5 ? drawn > .5 ? 4 : 6 : 0;
  if (kind == 6) c = face.rgb;
  if (kind == 4) c = pen;
  rim = smoothstep(.45, .95, 1. - abs(n.z));
  // where one colour ends, a line can be drawn
  float tone = pale > .5 ? 2. : 0.;
  if (skin > .5) tone = 3.;
  if (abs(vMore.w) > .5) tone = 4.;
  if (glow > 0. && vMore.w > .5 && vMore.z < .9) kind = 6;
  float id = vMore.z > 6.5 ? 236. + floor(vMore.z) + tone * .1 : vMore.z > 4.5 ? 246. : 40. + vMore.z * 48. + (vRest.x < 0. ? 0. : 24.) * step(1.5, vMore.z) + tone * 4.;
  if (kind != 6) {
    vec3 vP = ${form === 'cube' ? `vRest / ${CUBE} * 4.5454545 + vec3(-24., 24., 2.2727273) + 2.2727273` : 'vRest * 62.'};
    ${look.grain ?? ''}
  }
  ${form === 'card' ? `// folded out of card: every fold is flat
  vec3 a = normalize(vRestN), b = normalize(vDown), d = cross(a, b), u = normalize(vWay);
  vec3 fold = normalize(floor(a * 2.6 + .5) + 1e-3);
  n = normalize(n * dot(fold, a) + u * dot(fold, b) + cross(n, u) * dot(fold, d));
  if (n.z < 0.) n.z *= .2;
  n = normalize(n);` : 'if (n.z < 0.) n.z *= .2; n = normalize(n);'}
  color = vec4(c, float(kind) / 8.);
  lean = vec4(n * .5 + .5, 1.);
  about = vec4(id / 255., mix(.72, h, hairy), rim, 1.); // bare skin is not the bottom of a fur
}`;

/** Doubles whatever is there, over the whole picture. */
export const SOLID_V = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;
export const SOLID_F = `#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(0., 0., 0., 1.); }`;

export const LINE_V = `#version 300 es
precision highp float;
layout(location=0) in vec4 place; // and which side of the line
layout(location=1) in vec4 next;  // the way it goes, and how far along
uniform highp sampler2D bones;
uniform vec4 frame, size;         // size: width and height in pixels, thickness, distance of the eye
uniform float sway;
out float vAlong, vSide;
vec4 put(vec3 p) { float far = 1. - p.z / size.w; return vec4((p.xy - frame.xy) * frame.zw, -p.z * .12 * far, far); }
void main() {
  vec4 a = texelFetch(bones, ivec2(0, 2), 0), b = texelFetch(bones, ivec2(1, 2), 0), c = texelFetch(bones, ivec2(2, 2), 0);
  mat4x3 m = mat4x3(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z, a.w, b.w, c.w);
  vec3 r = place.xyz + vec3(0., sway * next.w * next.w, 0.);
  vec4 p = put(m * vec4(r, 1.)), q = put(m * vec4(r + next.xyz * .02, 1.));
  vec2 d = (q.xy / q.w - p.xy / p.w) * size.xy;
  d = length(d) > 1e-4 ? normalize(d) : vec2(1., 0.);
  float w = max(size.z * (1. - .75 * next.w), .9);
  p.xy += vec2(-d.y, d.x) * place.w * w / size.xy * 2. * p.w;
  gl_Position = p;
  vAlong = next.w;
  vSide = place.w;
}`;
export const LINE_F = `#version 300 es
precision highp float;
in float vAlong, vSide;
uniform vec3 line;
out vec4 color;
void main() {
  float a = smoothstep(1., .35, abs(vSide)) * mix(.92, .55, vAlong) * smoothstep(0., .04, vAlong);
  color = vec4(line * a, a);
}`;
