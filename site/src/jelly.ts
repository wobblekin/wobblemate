// Big words are soft: a letter gives way when the mouse goes over it, and swings back.

interface Letter { el: HTMLElement; x: number; y: number; r: number; v: [number, number, number]; p: [number, number, number] }
export function jelly(el: HTMLElement) {
  const words = el.textContent!.trim().split(/\s+/);
  const said = Object.assign(document.createElement('span'), { className: 'hidden', textContent: words.join(' ') });
  const letters: Letter[] = [];
  el.replaceChildren(said, ...words.flatMap((w) => {
    const word = Object.assign(document.createElement('span'), { className: 'w' });
    word.setAttribute('aria-hidden', 'true');
    for (const c of w) {
      const l = Object.assign(document.createElement('span'), { className: 'l', textContent: c });
      word.append(l);
      letters.push({ el: l, x: 0, y: 0, r: 1, v: [0, 0, 0], p: [0, 0, 0] });
    }
    return [word, ' '];
  }));
  let [mx, my, running, before] = [NaN, NaN, false, 0];
  const measure = () => {
    const from = el.getBoundingClientRect();
    for (const l of letters) Object.assign(l, { x: l.el.offsetLeft + l.el.offsetWidth / 2, y: l.el.offsetTop + l.el.offsetHeight / 2, r: from.height ? l.el.offsetHeight * 0.75 : 1 });
  };
  const tick = (now: number) => {
    const dt = Math.min(0.032, (now - before) / 1000 || 0.016);
    before = now;
    let most = 0;
    for (const l of letters) {
      for (const i of [0, 1, 2] as const) {
        l.v[i] += (-l.p[i] * 260 - l.v[i] * 9) * dt;
        l.p[i] += l.v[i] * dt;
        most = Math.max(most, Math.abs(l.p[i]), Math.abs(l.v[i]) * 0.05);
      }
      const [turn, push, squash] = l.p;
      l.el.style.transform = `translate(${push.toFixed(2)}px,0) rotate(${turn.toFixed(2)}deg) scale(${(1 + squash * 0.6).toFixed(3)},${(1 - squash).toFixed(3)})`;
    }
    if (most > 0.02) requestAnimationFrame(tick);
    else { running = false; for (const l of letters) l.el.style.transform = ''; }
  };
  addEventListener('pointermove', (e) => {
    const box = el.getBoundingClientRect();
    const [x, y] = [e.clientX - box.left, e.clientY - box.top];
    if (e.clientY < box.top - 60 || e.clientY > box.bottom + 60) return void (mx = NaN);
    if (!letters[0].x) measure();
    const [dx, dy] = [x - mx || 0, y - my || 0];
    [mx, my] = [x, y];
    const fast = Math.min(60, Math.hypot(dx, dy));
    if (!fast) return;
    for (const l of letters) {
      const near = Math.max(0, 1 - Math.hypot(x - l.x, y - l.y) / l.r);
      if (!near) continue;
      l.v[0] += Math.max(-40, Math.min(40, dx)) * near * 7;
      l.v[1] += Math.max(-40, Math.min(40, dx)) * near * 6;
      l.v[2] += fast * near * 0.09;
    }
    if (!running) { running = true; before = performance.now(); requestAnimationFrame(tick); }
  }, { passive: true });
  addEventListener('resize', () => (letters[0].x = 0));
  void document.fonts.ready.then(() => (letters[0].x = 0));
}
