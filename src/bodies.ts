import { helpers } from 'wobblekin/solid';

/** Bodies are modelled one after the other on a thread, the one that matters most first. */
type Help = NonNullable<Parameters<typeof helpers>[0]>;
type Job = { ask: [Parameters<Help>[0], number]; rank: () => number; done: (b: Awaited<ReturnType<Help>>) => void; fail: (e: unknown) => void };
const jobs: Job[] = [];
let worker: Worker | undefined;
let now: Job | undefined;
function next() {
  if (now || !jobs.length) return;
  now = jobs.splice(jobs.reduce((a, j, i) => (j.rank() < jobs[a].rank() ? i : a), 0), 1)[0];
  if (!worker) {
    worker = new Worker(new URL('./modeller.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const it = now!; now = undefined; it.done(data); next(); };
    worker.onerror = (e) => { e.preventDefault(); const it = now; now = undefined; it?.fail(e); next(); };
  }
  worker.postMessage(now.ask);
}
helpers((kind, fine, rank) => new Promise((done, fail) => { jobs.push({ ask: [kind, fine], rank, done, fail }); next(); }));
