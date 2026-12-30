import { helpers } from 'wobblekin/solid';

/** Bodies are modelled on a few threads, the one that matters most first. Half of the processor is left alone. */
type Help = NonNullable<Parameters<typeof helpers>[0]>;
type Job = { ask: [Parameters<Help>[0], number]; rank: () => number; done: (b: Awaited<ReturnType<Help>>) => void; fail: (e: unknown) => void };
const MOST = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
const jobs: Job[] = [];
const idle: Worker[] = [];
let threads = 0;
function next() {
  while (jobs.length && (idle.length || threads < MOST)) {
    const job = jobs.splice(jobs.reduce((a, j, i) => (j.rank() < jobs[a].rank() ? i : a), 0), 1)[0];
    const worker = idle.pop() ?? (threads++, new Worker(new URL('./modeller.ts', import.meta.url), { type: 'module' }));
    const free = () => { idle.push(worker); next(); };
    worker.onmessage = ({ data }) => { job.done(data); free(); };
    worker.onerror = (e) => { e.preventDefault(); job.fail(e); free(); };
    worker.postMessage(job.ask);
  }
}
helpers((kind, fine, rank) => new Promise((done, fail) => { jobs.push({ ask: [kind, fine], rank, done, fail }); next(); }));
