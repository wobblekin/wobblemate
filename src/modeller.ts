import { model } from '../vendor/wobblekin/src/lib/pets/body.ts';
import type { Kind } from '../vendor/wobblekin/src/lib/pets/body.ts';

// Models the bodies on another thread, so that nothing stutters meanwhile.
addEventListener('message', ({ data: [kind, fine] }: MessageEvent<[Kind, number]>) => {
  const steps = model(kind, fine);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return postMessage(value, { transfer: [value.corners, value.tris.buffer] });
  }
});
