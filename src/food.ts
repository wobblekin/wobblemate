import { mount, solidArt } from 'wobblekin/solid';
import type { Solid } from 'wobblekin/solid';
import { dish, onDish, served } from './app.ts';
import type { Dish } from './app.ts';

// What there is to eat, on the desktop. It has a window of its own, and gets smaller with every bite.

/** Round bites from the upper right, as [across, down, size] in percent. */
const BITES = [[[84, 22, 17], [98, 40, 17], [68, 8, 14]], [[66, 40, 20], [48, 22, 18], [84, 62, 20], [30, 6, 16], [96, 80, 16]]];
let it: Solid | undefined;
let shown = '';
function show(d: Dish | null) {
  if (!d) return;
  const next = `${d.food} ${d.look} ${d.turn}`;
  if (next !== shown) {
    shown = next;
    it?.stop();
    const canvas = document.createElement('canvas');
    document.body.replaceChildren(canvas);
    // it gets its size with the first drawing
    new MutationObserver((_, watch) => { watch.disconnect(); void served(); }).observe(canvas, { attributeFilter: ['width'] });
    it = mount(canvas, { art: solidArt(d.food), look: d.look, drag: false, poke: false, follow: 0, shadow: true });
  }
  const gone = BITES.slice(0, d.bites).flat();
  document.body.style.maskImage = gone.map(([x, y, r]) => `radial-gradient(circle at ${x}% ${y}%, transparent ${r}vw, #000 calc(${r}vw + 1px))`).join(', ');
  document.body.style.maskComposite = 'intersect';
}
void onDish(show);
show(dish());
