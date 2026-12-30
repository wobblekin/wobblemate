const say = (...a: unknown[]) => (window as any).webkit?.messageHandlers.say.postMessage(a.map((x) => (x instanceof Error ? `${x.message}\n${x.stack}` : typeof x === 'string' ? x : JSON.stringify(x))).join(' '));
const t0 = performance.now(); const at = () => `${((performance.now() - t0) / 1000).toFixed(1)}s`;
for (const k of ['error', 'warn'] as const) { const was = console[k]; console[k] = (...a: unknown[]) => { say(at(), k, ...a); was(...a); }; }
addEventListener('error', (e) => say(at(), 'uncaught', e.message, e.filename ?? ''));
addEventListener('unhandledrejection', (e) => say(at(), 'rejected', e.reason));
const W = Worker; (window as any).Worker = class extends W { constructor(...a: ConstructorParameters<typeof W>) { super(...a); say(at(), 'worker made'); this.addEventListener('error', (e) => say(at(), 'worker error', e.message ?? 'no message', String(e.lineno))); let n = 0; this.addEventListener('message', () => n++ < 3 && say(at(), 'worker answered')); } };
const real = HTMLCanvasElement.prototype.getContext as any;
(HTMLCanvasElement.prototype as any).getContext = function (kind: string, o: unknown) {
  const g = real.call(this, kind, o);
  if (kind === 'webgl2' && !(this as any).seen) {
    (this as any).seen = 1;
    say('webgl2:', g ? 'yes' : 'NO'); if (!g) return g;
    const d = g.getExtension('WEBGL_debug_renderer_info');
    say('renderer:', g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER), 'max texture', g.getParameter(g.MAX_TEXTURE_SIZE), 'vertex textures', g.getParameter(g.MAX_VERTEX_TEXTURE_IMAGE_UNITS), 'float', !!g.getExtension('EXT_color_buffer_float'));
    this.addEventListener('webglcontextlost', () => say(at(), 'CONTEXT LOST'));
    this.addEventListener('webglcontextrestored', () => say(at(), 'context restored'));
    const link = g.linkProgram.bind(g); g.linkProgram = (p: WebGLProgram) => { const b = performance.now(); link(p); say(at(), 'link', g.getProgramParameter(p, g.LINK_STATUS) ? 'ok' : 'FAILED ' + g.getProgramInfoLog(p), `${Math.round(performance.now() - b)} ms`); };
    let bad = 0; for (const f of ['drawElements', 'drawArrays', 'drawArraysInstanced', 'drawElementsInstanced']) { const was = g[f].bind(g); g[f] = (...a: unknown[]) => { was(...a); const e = g.getError(); if (e && bad++ < 6) say(at(), f, 'gl error', String(e), 'frame', String(g.checkFramebufferStatus(g.FRAMEBUFFER))); }; }
  }
  return g;
};
say('agent', navigator.userAgent);
void Promise.all([import('../src/bodies.ts'), import('wobblekin/solid')]).then(([, { mount, solidArt }]) => {
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  mount(canvas, { art: solidArt('cat'), look: 'fluffy', colors: {} } as any);
  say(at(), 'mounted');
  let frames = 0; const count = () => { frames++; requestAnimationFrame(count); }; count();
  const look = () => { const s = document.createElement('canvas'); s.width = s.height = 60; const c = s.getContext('2d')!; c.drawImage(canvas, 0, 0, 60, 60); const d = c.getImageData(0, 0, 60, 60).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; say(at(), `cat covers ${Math.round(n / 36)}% of its box, ${frames} frames`); };
  for (const s of [3, 8, 15, 30, 55]) setTimeout(look, s * 1000);
  setTimeout(() => say('END'), 56000);
}, (e) => say('import failed', e));
