import { kept, play } from './app.ts';
import { RATE, sound, wav } from './voice.ts';
import type { Tone } from './voice.ts';

/** Working one out takes a moment, so the last few are kept. */
const known = new Map<string, Float32Array>();
function get(key: string, tone: Tone) {
  const name = `${key} ${tone}`;
  const it = known.get(name) ?? sound(key, tone);
  known.delete(name);
  known.set(name, it);
  if (known.size > 12) known.delete(known.keys().next().value!);
  return it;
}
let until = 0;
/** Makes the sound of a creature, as loud as you chose. A second call waits for most of the first. */
export function speak(key: string, tone: Tone = 'call') {
  const { loud } = kept();
  const now = performance.now();
  if (!loud || (tone === 'call' && now < until)) return;
  const it = get(key, tone);
  if (tone !== 'bite') until = now + Math.min(700, (it.length / RATE) * 700);
  // never quite the same twice: a little higher or lower
  void play(wav(it, loud, 0.95 + Math.random() * 0.1)).catch(console.error);
}
/** Works out what it will need, one at a time, when nothing else is going on. */
export function rehearse(key: string) {
  const list: Tone[] = ['call', 'bite', 'glad'];
  const next = () => {
    const tone = list.shift();
    if (!tone) return;
    get(key, tone);
    setTimeout(next, 400);
  };
  setTimeout(next, 1500);
}
