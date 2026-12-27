import { REDUCED } from '../config.js';

const MEAN = 90;
const whenever = () => -Math.log(1 - Math.random()) * MEAN * 1000;

// bzzt. only once tho
export function createShortCircuit(world, isFree, onTrip) {
  const test = import.meta.env.DEV && +new URLSearchParams(location.search).get('short');
  if (!test && sessionStorage.getItem('shorted')) return;
  let timer = 0;
  const arm = (ms) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (document.hidden || !isFree()) return arm(4000);
      if (!REDUCED) await world.shortCircuit();
      sessionStorage.setItem('shorted', '1');
      onTrip();
    }, ms);
  };
  arm(test ? test * 1000 : whenever());
}
