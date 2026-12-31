import { RATE, sound } from '../../src/voice.ts';
import { creature } from '../../src/creatures.ts';

// Voices to listen to. They are worked out here, by the same code as in the app, and the bars are drawn from the sound itself.

const WHO = ['cat', 'dog', 'cow', 'lion', 'rooster', 'owl'];
const BARS = 60;
let speaker: AudioContext | undefined;
let last: { it: AudioBufferSourceNode; row: HTMLElement } | undefined;

/** The loudest moment of every stretch, from 0 to 1. */
function bars(samples: Float32Array) {
  const step = samples.length / BARS;
  const tops = Array.from({ length: BARS }, (_, i) => samples.subarray(Math.floor(i * step), Math.floor((i + 1) * step)).reduce((m, x) => Math.max(m, Math.abs(x)), 0));
  const most = Math.max(...tops, 1e-6);
  return tops.map((v, i) => { const h = Math.max(2, (v / most) * 30); return `<rect x="${i * 5}" y="${16 - h / 2}" width="3" height="${h}" rx="1.5"/>`; }).join('');
}
async function say(row: HTMLElement, samples: Float32Array<ArrayBuffer>) {
  speaker ??= new AudioContext();
  await speaker.resume();
  last?.it.stop();
  last?.row.classList.remove('is-on');
  const buffer = speaker.createBuffer(1, samples.length, RATE);
  buffer.copyToChannel(samples, 0);
  const it = speaker.createBufferSource();
  const loud = speaker.createGain();
  loud.gain.value = 0.7;
  it.buffer = buffer;
  it.connect(loud).connect(speaker.destination);
  it.start();
  void row.offsetWidth;
  row.style.setProperty('--long', `${buffer.duration}s`);
  row.classList.add('is-on');
  last = { it, row };
  it.onended = () => { if (last?.it === it) row.classList.remove('is-on'); };
}
export function voices(host: HTMLElement, face: (id: string) => HTMLElement) {
  const rows = WHO.map((id) => {
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    const { name } = creature(id);
    b.setAttribute('aria-label', `Play the sound of the ${name.toLowerCase()}`);
    b.append(face(id), Object.assign(document.createElement('span'), { textContent: name }));
    host.append(b);
    return { id, b };
  });
  // one at a time, so that the page never stops for it
  const next = () => {
    const row = rows.shift();
    if (!row) return;
    const samples = new Float32Array(sound(row.id));
    const wave = document.createElement('div');
    wave.className = 'wave';
    wave.innerHTML = `<svg viewBox="0 0 ${BARS * 5 - 2} 32" preserveAspectRatio="xMaxYMid" aria-hidden="true">${bars(samples)}</svg>`.repeat(2);
    row.b.append(wave);
    row.b.addEventListener('click', () => void say(row.b, samples));
    setTimeout(next, 60);
  };
  next();
}
