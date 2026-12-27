import { REDUCED } from '../config.js';

// Now and then the old switch shorts: it spits, the lamp struggles, and trips.
// No schedule: each wait is drawn fresh, so it may come in seconds or not for
// many minutes. Only ever at the board, and never while something else is going on.
const MEAN = 90; // seconds, on average
const whenever = () => -Math.log(1 - Math.random()) * MEAN * 1000;

export function createShortCircuit(world, isFree, onTrip) {
  const test = import.meta.env.DEV && +new URLSearchParams(location.search).get('short');
  let timer = 0;
  const arm = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (document.hidden || !isFree()) return arm(4000);
      if (!REDUCED) await world.shortCircuit();
      onTrip();
      arm(whenever());
    }, ms);
  };
  arm(test ? test * 1000 : whenever());
}
