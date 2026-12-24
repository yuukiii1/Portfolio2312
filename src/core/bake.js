import * as T from '../world/textures.js';
import { LAMP_THROW, LITE } from '../config.js';

// The slow textures, longest first. None of them carry lettering, because the
// house fonts are not available off the page. `plain` ones get drawn on again.
const JOBS = [
  ['cork'], ['paperHeight'], ['blood', 1400, 1100], ['handBase'], ['shroud'],
  ['blood', 1100, 1000, { hands: 4, runs: 34 }], ['tiles'], ['brick'], ['lampThrow', ...LAMP_THROW],
  ['blood', 900, 900, { smear: false, hands: 0, runs: 0, spatter: 260, pool: true }],
  ['paperShade'], ['doorFace'], ['handBase', [112, 10, 6]], ['planks'], ['moulding'], ['brushed'], ['wiredGlass'],
  ['metal', '#85857f', '#5b3a22'], ['metal', '#8f6d31', '#3d4a35'], ['enamel'], ['hemp'], ['fur']
];
const PLAIN = ['handBase', 'paperShade'];
const made = new Map();
const key = (job) => JSON.stringify(job);

// Resolves when everything is ready. If workers are not available, or one
// fails, whatever is missing is simply drawn on the page when it is asked for.
export function bakeAll() {
  if (!window.Worker || !window.OffscreenCanvas) return Promise.resolve();
  const queue = [...JOBS.keys()];
  const hands = Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
  return Promise.all(Array.from({ length: hands }, () => new Promise((done) => {
    const worker = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' });
    const stop = () => {
      worker.terminate();
      done();
    };
    const next = () => {
      const id = queue.shift();
      if (id === undefined) return stop();
      const [name, ...args] = JOBS[id];
      worker.postMessage({ id, name, args, plain: PLAIN.includes(name), scale: LITE ? 0.6 : 1 });
    };
    worker.onmessage = ({ data }) => {
      if (data.out) made.set(key(JOBS[data.id]), data.out);
      next();
    };
    worker.onerror = (e) => {
      console.warn('Texture worker stopped', e.message);
      stop();
    };
    next();
  })));
}

export const baked = (...job) => made.get(key(job)) ?? T[job[0]](...job.slice(1));
