import { REDUCED } from '../config.js';

// The photograph is taped down while it develops. Each strip is a chain of
// short pieces, so it curls as it is pulled. The strips and the print only
// transform, which browsers run off the main thread, so they stay smooth while
// the room builds.
const AT = [0.24, 0.5, 0.76]; // the last strip holds until the room is ready
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const HOLD = { fill: 'forwards' };

export function createLoader() {
  const el = document.querySelector('#loader');
  const print = el.querySelector('.print');
  const dark = el.querySelector('.undeveloped');
  const text = el.querySelector('#load-text');
  const tapes = [...el.querySelectorAll('.tape')];
  let off = 0;
  let real = 0; // work done
  let shown = 0; // what the picture says, which follows without jumping
  let last = performance.now();
  let failed = false;
  let arrived = () => {};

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

  function draw() {
    if (!failed) text.textContent = `Developing ${Math.round(shown * 100)}%`;
    dark.style.opacity = (1 - shown * shown).toFixed(3);
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Creeps a little past the work done, so it never looks stuck, and never
    // reaches the end until the room really is there
    const goal = real >= 1 ? 1 : Math.min(0.95, real + 0.08);
    const pace = real >= 1 ? 8 : shown < real ? 4.5 : 0.5;
    shown += (goal - shown) * (1 - Math.exp(-dt * pace));
    if (goal === 1 && shown > 0.985) shown = 1;
    draw();
    while (off < AT.length && shown >= AT[off]) peel(off++);
    if (shown === 1) return arrived();
    if (!failed) requestAnimationFrame(tick);
  }
  if (!REDUCED) requestAnimationFrame(tick);

  return {
    set(p) {
      real = Math.max(real, p);
      if (!REDUCED) return;
      shown = real;
      draw();
    },
    fail(message) {
      failed = true;
      text.textContent = message;
    },
    // The last strip gives, the print drops, and the dark lifts off the room.
    // `onLift` runs as it starts to lift; resolves once the way is clear.
    async leave(onLift) {
      const gone = new Promise((r) => { arrived = r; });
      this.set(1);
      if (!REDUCED) await gone;
      if (REDUCED) {
        document.body.classList.add('is-loaded');
        onLift();
        return el.remove();
      }
      peel(3);
      await wait(430);
      const from = getComputedStyle(print).transform;
      print.animate([{ transform: from }, { transform: `translateY(115vh) ${from} rotate(-24deg)` }], { ...HOLD, duration: 780, easing: 'cubic-bezier(.5,0,.9,.5)' });
      for (const words of el.querySelectorAll('b, p')) words.animate([{ opacity: 1 }, { opacity: 0 }], { ...HOLD, duration: 320 });
      await wait(260);
      document.body.classList.add('is-loaded');
      onLift();
      el.animate([{ opacity: 1 }, { opacity: 0 }], { ...HOLD, duration: 900, easing: 'ease-in-out' }).onfinish = () => el.remove();
    }
  };
}
