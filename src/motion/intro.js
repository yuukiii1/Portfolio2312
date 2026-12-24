import gsap from 'gsap';
import shot from './intro-shot.json';
import { FILE, HOME_LAMP, REDUCED } from '../config.js';

// Open the site with ?studio while developing to edit this shot by eye, then
// export it over intro-shot.json. Studio never ships.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('studio')) {
  (await import('@theatre/studio')).default.initialize();
}

// Two beats: the lamp warms up on the file behind the gate, then the camera
// pulls back and the thread runs out across the board.
export function createIntro({ rig, light, strings, stage }) {
  const { pos } = rig;
  const { lamp } = light;
  let warm = null;
  let from = null;
  const board = {};
  // Fetched while the room is being built. Links that go straight to a section
  // never play the shot, so they never ask for it.
  let playing = null;
  const reel = REDUCED || location.hash.length > 1 ? null : import('@theatre/core').then(({ getProject }) => {
    const sheet = getProject('Evidence Room', { state: shot }).sheet('Opening');
    sheet.object('Shot', { pull: 0, lamp: 0, thread: 0 }).onValuesChange((v) => {
      if (!from || !playing) return;
      for (const k in board) pos[k] = from.pos[k] + (board[k] - from.pos[k]) * v.pull;
      for (const k in HOME_LAMP) lamp[k] = from.lamp[k] + (HOME_LAMP[k] - from.lamp[k]) * v.lamp;
      strings.draw(v.thread);
    });
    return sheet;
  }).catch(() => null);

  return {
    isRunning: () => from !== null,
    warmUp() {
      Object.assign(rig.look, { turn: 0 });
      const near = rig.frame(FILE.x, FILE.y, FILE.w, FILE.h, undefined, 2.5);
      Object.assign(pos, near);
      strings.draw(0);
      stage.touch(4);
      if (REDUCED) return Object.assign(lamp, { level: 0.045 });
      Object.assign(lamp, { x: 0, y: HOME_LAMP.y, level: 0, fill: 0 });
      warm = gsap.timeline({ delay: 0.3 })
        .to(lamp, { level: 0.05, duration: 0.05 })
        .to(lamp, { level: 0.02, duration: 0.1 })
        .to(lamp, { level: 0.07, duration: 0.05, delay: 0.25 })
        .to(lamp, { level: 0.012, duration: 0.14 })
        .to(lamp, { level: 0.045, fill: 0.008, duration: 1.8, ease: 'power2.out' });
    },
    reveal() {
      warm?.kill();
      stage.touch(4);
      Object.assign(board, rig.home());
      from = { pos: { ...pos }, lamp: { ...lamp } };
      const mine = from;
      Promise.resolve(reel).then((sheet) => {
        if (from !== mine) return; // cut short while it was loading
        if (!sheet) return this.cut();
        playing = sheet;
        sheet.sequence.position = 0;
        sheet.sequence.play().then((finished) => {
          if (!finished) return;
          from = playing = null;
          strings.draw(1);
        });
      });
    },
    // Straight to the board: skip button, returning visitors, deep links
    cut() {
      warm?.kill();
      from = null;
      playing?.sequence.pause();
      playing = null;
      gsap.killTweensOf([pos, lamp]);
      Object.assign(pos, rig.home());
      Object.assign(lamp, HOME_LAMP);
      strings.draw(1);
      stage.touch(1);
    }
  };
}
