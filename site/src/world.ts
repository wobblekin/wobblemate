import { LAND, View, WATER, height } from './land.ts';
import type { Eye, Spot } from './land.ts';
import { lightAt } from './hours.ts';

// The meadow. Two canvases: one behind the creatures with all of it, and one before them with the grass round their feet.

const COMMON = `#version 300 es
precision highp float;precision highp int;
uniform vec3 uEye,uRight,uUp,uAhead,uTop,uFoot,uSun,uShade,uCloud,uUnder,uWay;uniform vec2 uLens,uSize;uniform float uTime,uNight,uStars,uGrow;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec4 project(vec3 p){vec3 q=p-uEye;float d=dot(q,uAhead);return vec4(dot(q,uRight)*uLens.x,dot(q,uUp)*uLens.y,d*1.0015-.3,d);}
vec3 film(vec3 c){c=max(c,0.);return pow(min(c,1.),vec3(1./2.2));}
vec3 haze(vec3 c,float d){return mix(c,mix(uFoot,uTop,.16),1.-exp(-max(0.,d-14.)*.0085));}
${LAND}
const vec3 ROOT=vec3(.018,.085,.012),TIP=vec3(.27,.56,.045),DRY=vec3(.52,.6,.075);
vec3 lawn(vec2 p){float a=noise(p*.16),b=noise(p*.9+7.);return mix(TIP,DRY,smoothstep(.45,.95,a)*.75)*(.72+.5*b);}
float gust(vec2 p){return noise(p*.11-vec2(uTime*.62,uTime*.2))*.75+noise(p*.42-vec2(uTime*1.3,uTime*.3))*.3;}
`;
const SKY_V = `${COMMON}out vec2 vP;void main(){vP=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(vP,.99999,1);}`;
const SKY_F = `${COMMON}in vec2 vP;out vec4 o;
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
float peak(vec2 p){return 1.-abs(noise(p)*2.-1.);}
float ridge(float a,float k){return .52*peak(vec2(a*2.6*k,k))+.30*peak(vec2(a*6.3*k,k+3.))+.13*peak(vec2(a*15.*k,k+9.))+.05*peak(vec2(a*37.*k,k+5.));}
void main(){
  vec3 d=normalize(uAhead+uRight*vP.x/uLens.x+uUp*vP.y/uLens.y);
  float h=max(d.y,0.),s=max(dot(d,uWay),0.);
  vec3 c=mix(uFoot,uTop,1.-pow(1.-min(h*1.55,1.),2.6));
  c+=uSun*(pow(s,8.)*.05+pow(s,60.)*.2)*(1.-uNight*.75);
  // stars, each with its own beat
  if(uStars>0.){vec2 g=vec2(atan(d.x,d.z)*70.,d.y*95.),i=floor(g),f=fract(g)-.5;float r=hash(i);vec2 q=f-(vec2(hash(i+3.),hash(i+8.))-.5)*.7;
    c+=uStars*step(.80,r)*smoothstep(.13*(r-.62)*2.,0.,length(q))*(.55+.45*sin(uTime*(1.+r*3.)+r*40.))*vec3(.8,.9,1.2);}
  // the sun, or the moon with its seas
  vec3 way=uWay;float disc=dot(d,way);
  float sun=smoothstep(.99895,.99925,disc)*(1.-step(.5,uNight));
  c=mix(c,vec3(1.,.97,.86)*mix(1.,.0,uNight),sun);
  if(uNight>=.5){float m=smoothstep(.99915,.9993,disc);vec3 a=normalize(cross(vec3(0,1,0),way)),b=cross(way,a);vec2 q=vec2(dot(d,a),dot(d,b))*62.;
    c=mix(c,mix(vec3(.93,.95,1.),vec3(.62,.68,.84),smoothstep(.45,.7,fbm(q*1.1+4.))),m);c+=vec3(.16,.2,.36)*pow(s,240.)*(1.-m);}
  // clouds, lit from the side of the sun
  if(d.y>.03){vec2 p=d.xz/(d.y+.34)*2.35+vec2(uTime*.010+1.7,uTime*.002+.4)+uEye.x*.031;float bent=.35*fbm(p*1.7);float n=fbm(p+bent);float l=n>.5?fbm(p+vec2(uWay.x*.12,-.14)+bent):n;
    float a=smoothstep(.555,.665,n)*smoothstep(.03,.16,d.y)*(1.-uNight*.45);
    c=mix(c,mix(uUnder,uCloud,clamp(.72+(n-l)*2.6+(1.-smoothstep(.55,.8,n))*.35,0.,1.)),a*.94);}
  // two rows of mountains far off
  float az=atan(d.x,d.z);
  for(int i=0;i<2;i++){float k=float(i),t=(.075-.022*k)*(.35+ridge(az+k*2.,1.6+k))*1.55;float m=smoothstep(.0012,-.0012,d.y-t);
    float snow=smoothstep(.74,.82,d.y/t+.22*(noise(vec2(az*70.,d.y*60.))-.4));vec3 r=mix(uFoot,uTop,.42+.2*k);r=mix(r*.86,mix(r,uCloud,.62),snow*(1.-k));c=mix(c,mix(uFoot,r,.35+.55*clamp(d.y/t,0.,1.)),m);}
  o=vec4(film(c)+(hash(gl_FragCoord.xy)-.5)/255.,1);
}`;
const LAND_V = `${COMMON}in vec2 aP;out vec3 vP;out float vD;
void main(){float d=.4*pow(700.,aP.y);vec3 f=normalize(vec3(uAhead.x,0,uAhead.z)),r=uRight;vec2 p=uEye.xz+(f*d+r*aP.x*(d*1.25/uLens.x*1.1+2.)).xz-f.xz*.3;
  vP=vec3(p.x,height(p),p.y);gl_Position=project(vP);vD=gl_Position.w;}`;
const LAND_F = `${COMMON}in vec3 vP;in float vD;out vec4 o;
void main(){vec2 p=vP.xz;float e=.3+vD*.01;vec3 n=normalize(vec3(height(p-vec2(e,0))-height(p+vec2(e,0)),2.*e,height(p-vec2(0,e))-height(p+vec2(0,e))));
  float near=1.-smoothstep(16.,46.,vD);
  vec3 c=mix(lawn(p)*.62,mix(ROOT,TIP,.28),near);
  // woods on the hills far away
  float w=smoothstep(.52,.6,noise(p*.055+3.))*smoothstep(40.,70.,p.y);c=mix(c,vec3(.02,.12,.03)*(.7+.7*noise(p*.9)),w*.85);
  float l=max(dot(n,uWay),0.);c*=uShade*.62+uSun*(.35+1.05*l);
  c*=.86+.3*gust(p);
  c=mix(c,vec3(.3,.24,.12)*(uShade*.5+uSun*.6),smoothstep(WATER+.12,WATER+.02,vP.y));
  o=vec4(film(haze(c,vD)),1);}`;
const WATER_V = `${COMMON}in vec2 aP;out vec3 vP;out float vD;void main(){vP=vec3(-4.6+(aP.x)*7.5,WATER,7.9+(aP.y*2.-1.)*4.6);gl_Position=project(vP);vD=gl_Position.w;}`;
const WATER_F = `${COMMON}in vec3 vP;in float vD;out vec4 o;uniform vec3 uSwim[18];
void main(){vec2 p=vP.xz;float deep=WATER-height(p);if(deep<.0)discard;
  vec2 w=vec2(noise(p*3.+uTime*.7)-noise(p*3.3-uTime*.6),noise(p*3.1+9.-uTime*.6)-noise(p*2.9+uTime*.8))*.09;float ring=0.;
  for(int i=0;i<18;i++){vec2 q=(p-uSwim[i].xy)*vec2(1,1.15);float r=length(q);float k=sin(r*15.-uTime*3.2+float(i)*1.7)*smoothstep(1.15,.3,r)*step(.01,uSwim[i].z);ring+=k*.5;w+=normalize(q+.001)*k*.05;}
  vec3 v=normalize(vP-uEye),n=normalize(vec3(w.x,1.,w.y));vec3 r=reflect(v,n);
  float f=.10+.9*pow(1.-max(dot(-v,n),0.),3.);
  vec3 sky=mix(uFoot,uTop,1.-pow(1.-min(max(r.y,0.)*1.5,1.),2.2));
  vec3 c=mix(vec3(.02,.30,.34)*(uShade*.5+uSun*.75),sky,clamp(f+.12,0.,1.));
  c+=uSun*pow(max(dot(r,uWay),0.),140.)*1.3+uSun*smoothstep(.55,1.2,ring)*.22;
  c=mix(uCloud*.9,c,smoothstep(0.,.1,deep+w.x*.4));
  o=vec4(film(haze(c,vD)),1);}`;
const GRASS_V = `${COMMON}in vec2 aV;in vec4 aSeed;out vec3 vC;out float vT;
uniform vec3 uTile;uniform vec2 uMid;uniform int uKind;uniform vec4 uPush[8];uniform vec4 uFeet[6];uniform int uWalk;
void main(){
  vec2 p;float k=1.;
  if(uKind==0){float L=uTile.x;vec2 q=fract(aSeed.xy-uMid/L)-.5;p=uMid+q*L;k=smoothstep(.5,.40,max(abs(q.x),abs(q.y)));}
  else p=aSeed.xy;
  // before the feet of whoever walks here
if(uWalk>0){float m=0.;vec2 f=normalize(uAhead.xz);for(int i=0;i<uWalk;i++){vec2 q=p-uFeet[i].xy;float r=uFeet[i].z,a=dot(q,f),b=dot(q,vec2(f.y,-f.x));m=max(m,step(a,-.03)*smoothstep(-1.15*r,-.8*r,a)*smoothstep(r*1.5,r*.9,abs(b)));}k*=m;}
  float y=height(p),h=uTile.y*(.55+.75*aSeed.z)*(.75+.5*noise(p*.35+4.))*k;
  h*=smoothstep(WATER+.04,WATER+.3,y);
  h*=smoothstep(0.,1.,uGrow*2.2-length(p-uEye.xz)*.035-aSeed.w*.25);
  if(h<.012){gl_Position=vec4(2,2,2,1);return;}
  float g=gust(p),t=aV.y;vec2 lean=vec2(.75,.12)*(g*1.05-.18)+(vec2(aSeed.w,fract(aSeed.w*7.3))-.5)*.75;
  lean.x+=.07*sin(uTime*3.4+aSeed.z*40.+p.x);
  float push=0.;for(int i=0;i<8;i++){vec2 d=p-uPush[i].xy;float w=uPush[i].w*exp(-dot(d,d)/(uPush[i].z*uPush[i].z));push=max(push,w);lean+=d/(length(d)+.05)*w*1.9;}
  h*=1.-.5*push;
  float bend=length(lean);vec3 b=vec3(p.x,y,p.y);
  vec3 q=b+vec3(lean.x,0,lean.y)*h*t*t*.8+vec3(0,h*t*(1.-.22*min(bend,1.4)*t),0);
  float far=dot(b-uEye,uAhead);
  float w=max(uTile.z*(.6+.8*aSeed.w),far*1.15/(uLens.y*uSize.y*.5));
  q+=uRight*aV.x*w*(1.-t*.86);
  gl_Position=project(q);
  vec3 c=mix(ROOT,lawn(p)*(1.+.35*(aSeed.w-.5)),pow(t,1.15)*.96+.04);
  float back=pow(max(dot(normalize(b-uEye),uWay),0.),3.);
  c*=uShade*.55+uSun*(.72+.55*t*back);
  c+=uSun*TIP*t*t*smoothstep(.55,1.,g)*.35;
  vC=haze(c,far);vT=t;}`;
const GRASS_F = `${COMMON}in vec3 vC;in float vT;out vec4 o;void main(){o=vec4(film(vC),1);}`;
const FLOWER_V = `${COMMON}in vec2 aV;in vec4 aSeed;out vec2 vQ;out vec3 vC;out float vD;flat out float vK;uniform vec2 uMid;uniform vec4 uPush[8];
void main(){float L=34.;vec2 q=fract(aSeed.xy-uMid/L)-.5,p=uMid+q*L;float k=smoothstep(.5,.42,max(abs(q.x),abs(q.y)))*step(.46,noise(p*.33+11.));float y=height(p);k*=step(WATER+.25,y)*smoothstep(.3,1.,uGrow);
  if(k<.05){gl_Position=vec4(2,2,2,1);return;}
  float g=gust(p),h=.2+.26*aSeed.z;vec2 lean=vec2(.75,.12)*(g-.15)*.32;for(int i=0;i<8;i++){vec2 d=p-uPush[i].xy;float w=uPush[i].w*exp(-dot(d,d)/(uPush[i].z*uPush[i].z));lean+=d/(length(d)+.05)*w*.34;h*=1.-.35*w;}
  vec3 b=vec3(p.x+lean.x,y+h,p.y+lean.y);float s=(.05+.045*aSeed.w)*k;b+=(uRight*aV.x+(uUp*.8-uAhead*.2)*aV.y)*s;gl_Position=project(b);vQ=aV;vD=gl_Position.w;
  float t=fract(aSeed.w*9.7);vK=t;vC=t<.5?vec3(1.):t<.72?vec3(1.,.13,.05):t<.88?vec3(1.,.62,.02):vec3(.35,.3,1.);}`;
const FLOWER_F = `${COMMON}in vec2 vQ;in vec3 vC;in float vD;flat in float vK;out vec4 o;void main(){float r=length(vQ),a=atan(vQ.y,vQ.x);float p=.72+.26*abs(cos(a*(vK<.5?4.:2.5)));if(r>p)discard;
  vec3 c=r<.3?(vK<.5?vec3(1.,.62,.03):vec3(.12,.03,.05)):vC*(.72+.35*r);o=vec4(film(haze(c*(uShade*.6+uSun*.72),vD)),1);}`;
const MOTE_V = `${COMMON}in vec4 aSeed;out float vA;void main(){float L=15.;vec3 c=uEye+vec3(uAhead.x,0,uAhead.z)*7.5;vec2 m=c.xz;vec2 q=fract(aSeed.xy-m/L+vec2(uTime*.006*(aSeed.z+.4),0))-.5;vec2 p=m+q*L;
  p+=vec2(sin(uTime*.5+aSeed.z*60.),cos(uTime*.4+aSeed.w*60.))*.5;float y=max(height(p),WATER)+.25+aSeed.w*(1.5+1.2*uNight)+.25*sin(uTime*.7+aSeed.z*30.);
  gl_Position=project(vec3(p.x,y,p.y));float d=gl_Position.w;gl_PointSize=min(90.,uSize.y*mix(.03,.17,uNight)/max(d,.6));
  float beat=pow(max(0.,sin(uTime*(.8+aSeed.z)+aSeed.w*50.)),2.);vA=mix(.5,beat,uNight)*smoothstep(1.,2.4,d)*uGrow;}`;
const MOTE_F = `${COMMON}in float vA;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=mix(smoothstep(1.,.2,r)*.75,pow(1.-r,3.)*.75+smoothstep(.2,.1,r),uNight)*vA;o=vec4(mix(vec3(1.,.99,.9),vec3(1.,.93,.42),uNight)*a,a*(1.-uNight*.8));}`;
/** Nobody sees these: they keep the grass of whoever sits further back from showing over those in front. */
const BODY_V = `${COMMON}in vec2 aV;in vec4 aSeed;out vec2 vQ;void main(){vQ=aV;vec3 b=vec3(aSeed.x,height(aSeed.xy)+aSeed.z*.44,aSeed.y);gl_Position=project(b+(uRight*aV.x*.40+vec3(0,1,0)*aV.y*.46)*aSeed.z);}`;
const BODY_F = `${COMMON}in vec2 vQ;out vec4 o;void main(){if(dot(vQ,vQ)>1.)discard;o=vec4(0);}`;

type Gl = WebGL2RenderingContext;
type Prog = { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null };
function random(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

class Pane {
  gl: Gl;
  #progs = new Map<string, Prog>();
  constructor(canvas: HTMLCanvasElement, alpha: boolean) {
    this.gl = canvas.getContext('webgl2', { alpha, antialias: true, powerPreference: 'high-performance', premultipliedAlpha: true })!;
  }
  prog(v: string, f: string): Prog {
    const known = this.#progs.get(v);
    if (known) return known;
    const { gl } = this;
    const p = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, v.includes('in vec2 aP') ? 'aP' : 'aV');
    gl.bindAttribLocation(p, 1, 'aSeed');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s))].join('\n'));
    const spots = new Map<string, WebGLUniformLocation | null>();
    const made = { p, u: (name: string) => { if (!spots.has(name)) spots.set(name, gl.getUniformLocation(p, name)); return spots.get(name)!; } };
    this.#progs.set(v, made);
    return made;
  }
  /** One shape, many times over: its corners, and four numbers for each copy. */
  shape(corners: number[], seeds?: Float32Array): { vao: WebGLVertexArrayObject; many: number; count: number; seeds?: WebGLBuffer } {
    const { gl } = this;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    if (corners.length) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    }
    const held = seeds && gl.createBuffer()!;
    if (seeds && held) {
      gl.bindBuffer(gl.ARRAY_BUFFER, held);
      gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
      if (corners.length) gl.vertexAttribDivisor(1, 1);
    }
    gl.bindVertexArray(null);
    return { vao, many: (seeds?.length ?? 0) / 4, count: corners.length / 2, seeds: held };
  }
}
const seeds = (n: number, seed: number) => { const r = random(seed); return Float32Array.from({ length: n * 4 }, r); };
/** A blade from its root to its tip. */
const blade = (joints: number) => [...Array.from({ length: joints }, (_, i) => [-1, i / joints, 1, i / joints]).flat(), 0, 1];
const QUAD = [-1, -1, 1, -1, -1, 1, 1, 1];

export interface Sitter { x: number; z: number; size: number; swims?: boolean }
interface Push { x: number; z: number; r: number; w: number }

export class World {
  view: View;
  hour = 9.4;
  /** 0 is bare ground, 1 is grown. */
  grow = 1;
  /** Whoever walks about in the grass: where, and how wide. */
  walkers: { x: number; z: number; size: number }[] = [];
  #back: Pane; #front: Pane;
  #sky; #ground; #groundIndex: number; #water; #tiles; #flowers; #motes; #tufts?: ReturnType<Pane['shape']>; #bodies?: ReturnType<Pane['shape']>; #walk;
  #moving: WebGLBuffer; #passers;
  #far;
  #swim = new Float32Array(54);
  #push: Push[] = Array.from({ length: 8 }, () => ({ x: 0, z: 0, r: 1, w: 0 }));
  #next = 0;
  #clock = 40;
  back: HTMLCanvasElement; front: HTMLCanvasElement;
  constructor(back: HTMLCanvasElement, front: HTMLCanvasElement, light: boolean) {
    [this.back, this.front] = [back, front];
    this.view = new View({ x: 0, y: 2, z: -1, yaw: 0, pitch: 0, lens: 2.5 }, 1, 1);
    this.#back = new Pane(back, false);
    this.#front = new Pane(front, true);
    const k = light ? 0.45 : 1;
    const b = this.#back;
    this.#sky = b.shape([]);
    // a carpet that is finer the nearer it is
    const [cols, rows] = [120, 150];
    const pts: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pts.push((i / cols) * 2 - 1, j / rows);
    this.#ground = b.shape(pts);
    const index: number[] = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i; index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    b.gl.bindVertexArray(this.#ground.vao);
    b.gl.bindBuffer(b.gl.ELEMENT_ARRAY_BUFFER, b.gl.createBuffer());
    b.gl.bufferData(b.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), b.gl.STATIC_DRAW);
    b.gl.bindVertexArray(null);
    this.#groundIndex = index.length;
    this.#water = b.shape([-1, 0, 1, 0, -1, 1, 1, 1]);
    // three lawns: fine and thick close by, coarse further off
    this.#tiles = [
      { size: [13, 0.36, 0.0125], ahead: 0.44, it: b.shape(blade(4), seeds(Math.round(26000 * k), 11)) },
      { size: [30, 0.36, 0.021], ahead: 0.46, it: b.shape(blade(2), seeds(Math.round(38000 * k), 23)) },
      { size: [76, 0.42, 0.04], ahead: 0.47, it: b.shape(blade(1), seeds(Math.round(42000 * k), 37)) },
    ] as const;
    this.#flowers = b.shape(QUAD, seeds(Math.round(3800 * k), 51));
    this.#motes = b.shape([], seeds(130, 67));
    this.#walk = this.#front.shape(blade(4), seeds(Math.round(26000 * k), 11));
    this.#far = this.#front.shape(blade(2), seeds(Math.round(38000 * k), 23));
    this.#passers = this.#front.shape(QUAD, new Float32Array(24));
    this.#moving = this.#passers.seeds!;
  }
  /** Everyone who sits in the grass. */
  seat(all: Sitter[]) {
    const r = random(5);
    const tufts: number[] = [];
    for (const s of all) if (!s.swims) for (let i = 0; i < 64; i++) tufts.push(s.x + (r() - 0.5) * 1.15 * s.size, s.z - (0.08 + r() * 0.5) * s.size, r(), r());
    this.#tufts = this.#front.shape(blade(3), new Float32Array(tufts));
    this.#bodies = this.#front.shape(QUAD, new Float32Array(all.flatMap((s) => [s.x, s.z, s.size, 0])));
    all.filter((s) => s.swims).slice(0, 18).forEach((s, i) => this.#swim.set([s.x, s.z, 1], i * 3));
  }
  /** Something goes through the grass here. */
  touch([x, z]: Spot, r: number, w: number) {
    const last = this.#push[(this.#next + 7) % 8];
    if (Math.hypot(last.x - x, last.z - z) < r * 0.4 && last.w > 0.05) return void Object.assign(last, { x, z, r, w: Math.max(last.w, w) });
    this.#push[this.#next] = { x, z, r, w };
    this.#next = (this.#next + 1) % 8;
  }
  size(wide: number, high: number, ratio: number) {
    [this.view.wide, this.view.high] = [wide, high];
    for (const c of [this.back, this.front]) [c.width, c.height] = [Math.round(wide * ratio), Math.round(high * ratio)];
  }
  look(eye: Eye) { this.view.look(eye); }
  ground(x: number, z: number, swims = false): [number, number, number] { return this.view.at(x, swims ? WATER - 0.05 : height(x, z), z); }

  draw(dt: number, crowd: boolean) {
    this.#clock += dt;
    for (const p of this.#push) p.w *= Math.exp(-dt * 1.5);
    const light = lightAt(this.hour);
    const { eye, right, up, ahead } = this.view;
    const wind = new Float32Array(this.#push.flatMap((p) => [p.x, p.z, p.r, p.w]));
    const use = (pane: Pane, v: string, f: string) => {
      const { gl } = pane;
      const { p, u } = pane.prog(v, f);
      gl.useProgram(p);
      gl.uniform3f(u('uEye'), eye.x, eye.y, eye.z);
      for (const [name, val] of [['uRight', right], ['uUp', up], ['uAhead', ahead], ['uTop', light.top], ['uFoot', light.foot], ['uSun', light.sun], ['uShade', light.shade], ['uCloud', light.cloud], ['uUnder', light.under], ['uWay', light.way]] as const) gl.uniform3fv(u(name), val);
      gl.uniform2f(u('uLens'), (eye.lens * this.view.high) / this.view.wide, eye.lens);
      gl.uniform2f(u('uSize'), pane.gl.canvas.width, pane.gl.canvas.height);
      for (const [name, val] of [['uTime', this.#clock], ['uNight', light.night], ['uStars', light.stars], ['uGrow', this.grow]] as const) gl.uniform1f(u(name), val);
      gl.uniform4fv(u('uPush'), wind);
      return u;
    };
    const many = (gl: Gl, s: { vao: WebGLVertexArrayObject; count: number; many: number }) => { gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, s.count, s.many); };
    const flat = Math.hypot(ahead[0], ahead[2]);
    const mid = (far: number): Spot => [eye.x + (ahead[0] / flat) * far, eye.z + (ahead[2] / flat) * far];
    {
      const { gl } = this.#back;
      gl.viewport(0, 0, this.back.width, this.back.height);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      let u = use(this.#back, GRASS_V, GRASS_F);
      gl.uniform1i(u('uKind'), 0);
      gl.uniform1i(u('uWalk'), 0);
      for (const { size, ahead: a, it } of this.#tiles) {
        gl.uniform3f(u('uTile'), size[0], size[1], size[2]);
        gl.uniform2fv(u('uMid'), mid(size[0] * a));
        many(gl, it);
      }
      u = use(this.#back, FLOWER_V, FLOWER_F);
      gl.uniform2fv(u('uMid'), mid(15));
      many(gl, this.#flowers);
      use(this.#back, LAND_V, LAND_F);
      gl.bindVertexArray(this.#ground.vao);
      gl.drawElements(gl.TRIANGLES, this.#groundIndex, gl.UNSIGNED_SHORT, 0);
      if (eye.x < 50) {
        u = use(this.#back, WATER_V, WATER_F);
        gl.uniform3fv(u('uSwim'), this.#swim);
        gl.bindVertexArray(this.#water.vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      // last, because most of it is hidden behind the hills by now
      use(this.#back, SKY_V, SKY_F);
      gl.bindVertexArray(this.#sky.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      use(this.#back, MOTE_V, MOTE_F);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(this.#motes.vao);
      gl.drawArrays(gl.POINTS, 0, this.#motes.many);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    {
      const { gl } = this.#front;
      gl.viewport(0, 0, this.front.width, this.front.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      if (crowd && this.#bodies && this.#tufts) {
        use(this.#front, BODY_V, BODY_F);
        gl.colorMask(false, false, false, false);
        many(gl, this.#bodies);
        gl.colorMask(true, true, true, true);
        const u = use(this.#front, GRASS_V, GRASS_F);
        gl.uniform1i(u('uKind'), 1);
        gl.uniform1i(u('uWalk'), 0);
        gl.uniform3f(u('uTile'), 1, 0.25, 0.012);
        many(gl, this.#tufts);
      }
      const some = this.walkers.slice(0, 6);
      if (some.length) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.#moving);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(some.flatMap((w) => [w.x, w.z, w.size, 0])));
        use(this.#front, BODY_V, BODY_F);
        gl.colorMask(false, false, false, false);
        many(gl, { ...this.#passers, many: some.length });
        gl.colorMask(true, true, true, true);
        const u = use(this.#front, GRASS_V, GRASS_F);
        gl.uniform1i(u('uKind'), 0);
        // the same grass as behind them, close by and further off
        for (const [size, ahead, it, who] of [[[13, 0.36, 0.0125], 0.44, this.#walk, some.filter((w) => w.z < 9)], [[30, 0.36, 0.021], 0.46, this.#far, some.filter((w) => w.z >= 9)]] as const) {
          if (!who.length) continue;
          gl.uniform1i(u('uWalk'), who.length);
          gl.uniform4fv(u('uFeet'), new Float32Array(who.flatMap((w) => [w.x, w.z, w.size * 0.35, 1])));
          gl.uniform3f(u('uTile'), size[0], size[1], size[2]);
          gl.uniform2fv(u('uMid'), mid(size[0] * ahead));
          many(gl, it);
        }
      }
    }
  }
}
