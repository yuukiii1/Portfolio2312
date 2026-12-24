import { REDUCED } from '../config.js';

// Now and then the old switch shorts: it spits, the lamp struggles, and trips.
// First time within a minute or so, then rarely. Only ever at the board, and
// never while something else is going on.
const between = (a, b) => (a + Math.random() * (b - a)) * 1000;

export function createShortCircuit(world, isFree, onTrip) {
  const test = import.meta.env.DEV && +new URLSearchParams(location.search).get('short');
  let timer = 0;
  const arm = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (document.hidden || !isFree()) return arm(4000);
      if (!REDUCED) await world.shortCircuit();
      onTrip();
      arm(between(200, 420));
    }, ms);
  };
  arm(test ? test * 1000 : between(35, 75));
}
