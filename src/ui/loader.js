import { REDUCED } from '../config.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const HOLD = { fill: 'forwards' };

export function createLoader() {
  const dark = document.querySelector('#loader');
  const gate = document.querySelector('#gate');
  const card = gate.querySelector('.gate-card');
  const blank = gate.querySelector('.unrolled');
  const text = gate.querySelector('#load-text');
  let real = 0;
  let shown = 0;
  let at = 0;
  let last = performance.now();
  let laid = -1000;
  let failed = false;
  let finished = false;

  function roll(now, time = 420) {
    if (now - laid < 160) return;
    laid = now;
    const to = shown * 101;
    blank.animate([{ transform: `translateX(${at}%)` }, { transform: `translateX(${to}%)` }], { ...HOLD, duration: REDUCED ? 0 : time, easing: 'linear' });
    at = to;
    if (!failed) text.textContent = `Rolling ${Math.round(shown * 100)}%`;
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const goal = real >= 1 ? 1 : Math.min(0.95, real + 0.08);
    const pace = shown < real ? 4.5 : 0.5;
    shown += (goal - shown) * (1 - Math.exp(-dt * pace));
    roll(now);
    if (!failed && !finished) requestAnimationFrame(tick);
  }
  if (!REDUCED) requestAnimationFrame(tick);

  return {
    set(p) {
      real = Math.max(real, p);
      if (!REDUCED) return;
      shown = real;
      roll(Infinity);
    },
    fail(message) {
      failed = true;
      text.textContent = message;
      const retry = Object.assign(document.createElement('button'), { id: 'retry', type: 'button', className: 'btn btn-main', textContent: 'Try again' });
      retry.addEventListener('click', () => location.reload());
      gate.querySelector('#see-work').replaceWith(retry);
      gate.querySelector('.gate-row').remove();
    },
    async leave(onLift) {
      finished = true;
      real = shown = 1;
      roll(Infinity, 170);
      const from = card.getBoundingClientRect();
      const stamp = () => {
        gate.classList.add('is-ready');
        text.textContent = 'On file';
      };
      const lift = () => {
        document.body.classList.add('is-loaded');
        onLift();
      };
      if (REDUCED) {
        stamp();
        lift();
        return dark.remove();
      }
      stamp();
      const to = card.getBoundingClientRect();
      const [x, y] = [from.left - to.left, from.top - to.top];
      const still = { transform: `translate(${x}px, ${y}px)` };
      card.animate([still, { transform: `translate(${x}px, ${y + 4}px) rotate(-.5deg)`, offset: 0.14 }, { ...still, offset: 0.4, easing: 'cubic-bezier(.5,0,.15,1)' }, { transform: 'none' }], { duration: 1150 });
      gate.querySelector('.thumb b').animate([{ transform: 'rotate(-11deg) scale(2.1)', opacity: 0 }, { transform: 'rotate(-17deg) scale(1)', opacity: 1 }], { duration: 150, easing: 'cubic-bezier(.6,0,1,.6)' });
      wait(380).then(() => {
        lift();
        dark.animate([{ opacity: 1 }, { opacity: 0 }], { ...HOLD, duration: 1000, easing: 'ease-in-out' }).onfinish = () => dark.remove();
      });
    }
  };
}
