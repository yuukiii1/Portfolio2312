import gsap from 'gsap';
import { REDUCED } from '../config.js';

const WAIT = 45;
const EVENTS = ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'scroll', 'keydown', 'touchstart', 'touchmove', 'padinput'];

// The only idle timer on the site. Three states: at the board, looking into the
// next room, and turning back.
export function createIdleManager(world, isFree, onLook) {
  if (REDUCED) return { dispose() {} };
  const wait = (import.meta.env.DEV && +new URLSearchParams(location.search).get('idle')) || WAIT;
  const { rig, light, nextRoom, stage } = world;
  const { look } = rig;
  let state = 'board';
  let timer = 0;
  let timeline = null;
  let seen = 0;
  const ctx = gsap.context(() => {});
  const run = (build) => ctx.add(() => {
    timeline?.kill();
    timeline = build();
  });

  // The lamp swings round to the doorway by itself.
  // Breath slows, the head turns, the door gives a little, then hold.
  const idleLook = () => gsap.timeline({ onUpdate: () => stage.pulse() })
    .to(look, { breath: 0.15, duration: 1.4, ease: 'sine.out' }, 0)
    .to(look, { turn: 1, duration: 6.4, ease: 'sine.inOut' }, 0.5)
    .to(light.lamp, { x: -15, y: 3, level: 0.42, fill: 0.2, duration: 5, ease: 'sine.inOut', overwrite: true }, 0.8)
    .to(nextRoom, { power: 1, duration: 2.6, ease: 'sine.in' }, 2.2)
    .to(nextRoom, { door: 0.92, duration: 5, ease: 'sine.inOut' }, 6.4)
    // Every third look, once there is a clear view: the rope gives
    .call(() => { if (seen === 2) nextRoom.slip(); }, null, 11.2)
    .call(() => { if (seen === 2) nextRoom.drop(); }, null, 12.6)
    // Eyes follow it to the floor, a beat late
    .to(look, { dip: () => (seen === 2 ? 0.15 : 0), duration: 0.9, ease: 'power2.out' }, 12.85);

  // Caught looking: a beat of stillness, then quickly back to work.
  const returnToBoard = () => {
    const d = 0.7 + look.turn * 1.5;
    return gsap.timeline({ onUpdate: () => stage.pulse(), onComplete: () => { state = 'board'; } })
      .to(look, { turn: 0, dip: 0, duration: d, ease: 'power2.inOut' }, 0.2)
      .add(() => world.relight(d * 0.8), 0.25)
      .to(nextRoom, { power: 0, door: 0.07, duration: d * 0.7 }, 0.2)
      .to(look, { breath: 1, duration: 1.6, ease: 'sine.inOut' }, d);
  };

  function arm() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (state !== 'board' || document.hidden || !nextRoom.ready || !isFree()) return arm();
      state = 'away';
      seen = nextRoom.arrive();
      document.body.classList.add('is-away');
      run(idleLook);
      onLook(seen);
    }, wait * 1000);
  }

  function onInput(e) {
    // Browsers send a still pointermove when things shift under the cursor
    if (e.type === 'pointermove' && !e.movementX && !e.movementY) return;
    if (state === 'away') {
      state = 'returning';
      document.body.classList.remove('is-away');
      run(returnToBoard);
      onLook(null);
      if (seen === 2) world.stainHand();
      // The tap or key that wakes the board does nothing else
      if (e.type !== 'pointermove') e.stopPropagation();
    } else if (state === 'returning' && look.turn > 0.08 && e.type === 'pointerdown' && e.target.id === 'scene') {
      e.stopPropagation();
    }
    arm();
  }
  for (const type of EVENTS) addEventListener(type, onInput, { capture: true, passive: true });
  arm();

  return {
    dispose() {
      clearTimeout(timer);
      for (const type of EVENTS) removeEventListener(type, onInput, { capture: true });
      ctx.revert();
    }
  };
}
