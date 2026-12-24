import { REDUCED } from '../config.js';

// The photograph is taped down while it develops. Each strip is a chain of
// short pieces, so it curls as it is pulled. Everything here only transforms,
// which browsers run off the main thread: it stays smooth while the room builds.
const AT = [0.2, 0.45, 0.74, 0.92]; // progress at which each strip lets go
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const HOLD = { fill: 'forwards' };

export function createLoader() {
  const el = document.querySelector('#loader');
  const print = el.querySelector('.print');
  const img = el.querySelector('img');
  const text = el.querySelector('#load-text');
  const tapes = [...el.querySelectorAll('.tape')];
  let off = 0;
  let chain = Promise.resolve();

  function peel(n) {
    const joints = [...tapes[n].querySelectorAll('i')];
    joints.forEach((j, i) => {
      if (!i) return;
      j.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${-34 + i}deg)` }], { ...HOLD, duration: 340, delay: (joints.length - 1 - i) * 42, easing: 'cubic-bezier(.3,0,.4,1)' });
    });
    const turn = tapes[n].dataset.turn;
    const away = n % 2 ? 1 : -1;
    tapes[n].animate([
      { transform: `rotate(${turn}deg)`, opacity: 1 },
      { transform: `rotate(${+turn + away * 6}deg) translateZ(60px)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${away * 150}px, 210px) rotate(${+turn + away * 70}deg) translateZ(190px)`, opacity: 0 }
    ], { ...HOLD, duration: 720, delay: 330, easing: 'cubic-bezier(.45,0,.85,.6)' });
    // What is left holding it decides how it hangs
    const lean = [[-2, -0.6], [-0.6, -3], null, null][n];
    if (lean) print.animate(lean.map((d) => ({ transform: `rotate(${d}deg)` })), { ...HOLD, duration: 420, delay: 380, easing: 'ease-out' });
    if (n === 2) {
      print.style.transformOrigin = '94% 4%';
      print.animate([-3, -25, -11, -20, -15.5, -17].map((d) => ({ transform: `rotate(${d}deg)`, easing: 'ease-in-out' })), { ...HOLD, duration: 1500, delay: 380 });
    }
  }

  return {
    set(p) {
      text.textContent = `Developing ${Math.round(p * 100)}%`;
      img.style.setProperty('--dev', (p * p).toFixed(3));
      while (!REDUCED && off < AT.length && p >= AT[off]) {
        const n = off++;
        chain = chain.then(() => {
          peel(n);
          return wait(n === 3 ? 480 : 260);
        });
      }
    },
    fail(message) { text.textContent = message; },
    // Last strip gone: the print drops out of the way and the room is there
    async leave() {
      await chain;
      document.body.classList.add('is-loaded');
      if (REDUCED) return el.remove();
      const from = getComputedStyle(print).transform;
      print.animate([{ transform: from }, { transform: `translateY(115vh) ${from} rotate(-24deg)` }], { ...HOLD, duration: 620, easing: 'cubic-bezier(.5,0,.9,.5)' });
      el.animate([{ opacity: 1 }, { opacity: 0 }], { ...HOLD, duration: 420, delay: 260 }).onfinish = () => el.remove();
    }
  };
}
