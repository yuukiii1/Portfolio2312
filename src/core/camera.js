import * as THREE from 'three';
import gsap from 'gsap';
import { BOARD, LOOK_LEFT, REDUCED, STAND, TOUCH, dur } from '../config.js';

const FOV = 40;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const UP = new THREE.Vector3(0, 1, 0);
const EDGE = 0.5; // the timber round the board
const GIVE = 0.55;
const BOARD_VIEW = 12.5; // visible height: the board, the lamp and some wall

export function createRig() {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 80);
  const pos = { x: 0, y: 0, z: 22, drift: 0 };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const look = { turn: 0, breath: 1, dip: 0 }; // turn: 0 faces the board, 1 looks through the door; dip: eyes down
  // Where the phone is pointing, away from straight ahead
  const glance = { yaw: 0, pitch: 0, sy: 0, sp: 0, gain: 1, sg: 1 };
  let view = { w: 1, h: 1 };

  // inset: pixels hidden behind a paper panel, on the right (wide) or bottom (tall)
  function frame(x, y, w, h, inset = {}, pad = 1.25) {
    const right = inset.right || 0;
    const bottom = inset.bottom || 0;
    const visH = Math.max((h * pad * view.h) / (view.h - bottom), (w * pad * view.h) / (view.w - right));
    const perPx = visH / view.h;
    return { x: x + (right / 2) * perPx, y: y - (bottom / 2) * perPx, z: visH / (2 * TAN), drift: 0 };
  }
  // The middle of the uncovered part of the screen, a given distance off the board
  function hold(f, inset = {}, depth) {
    const right = inset.right || 0;
    const bottom = inset.bottom || 0;
    const perPx = ((2 * f.z * TAN) / view.h) * ((f.z - depth) / f.z);
    return {
      x: f.x - (right / 2) * perPx, y: f.y + (bottom / 2) * perPx, z: depth,
      w: (view.w - right) * perPx, h: (view.h - bottom) * perPx
    };
  }
  const isWide = () => view.w / view.h > 1.15;
  function home() {
    // Wide screens see the whole board; tall ones close in on the file and pan
    if (isWide()) return frame(0, STAND.y, 17.3, BOARD_VIEW, undefined, 1);
    const f = frame(0, 0.2, 6.6, 9.2, undefined, 1);
    f.z = Math.min(f.z, 10.9 / (2 * TAN));
    return f;
  }

  const unitsPerPx = () => (2 * pos.z * TAN) / view.h;
  // The view never leaves the board: a side can be pushed as far as the frame
  // and no further. Pushing on gives a little, then glides back.
  let anchor = { x: 0, y: 0 }; // where the last planned move stopped is always allowed
  let pushed = false;
  const held = (axis, z, v) => {
    const half = z * TAN * (axis === 'x' ? view.w / view.h : 1);
    const edge = Math.max(0, (axis === 'x' ? BOARD.w : BOARD.h) / 2 + EDGE - half);
    return THREE.MathUtils.clamp(v, Math.min(-edge, anchor[axis]), Math.max(edge, anchor[axis]));
  };
  const clamp = (p) => {
    for (const axis of ['x', 'y']) p[axis] = held(axis, p.z, p[axis]);
  };

  // Two ways to travel. `trip` is a planned move; `goal` is where the wheel or
  // pinch has asked to be, and the camera glides after it.
  let trip = null;
  let goal = null;
  const halt = () => {
    trip?.kill();
    gsap.killTweensOf(pos);
  };

  return {
    camera, pos, look, frame, hold, home, isWide, unitsPerPx,
    glance: (yaw, pitch) => Object.assign(glance, { yaw, pitch }),
    // How much of that counts: all of it at the board, a little over a document
    steady: (gain) => { glance.gain = gain; },
    setView: (v) => { view = v; },
    to(target, d = 1.7) {
      halt();
      goal = null;
      pushed = false;
      anchor = { x: target.x, y: target.y };
      const from = { ...pos };
      const run = { t: 0 };
      const ratio = target.z / from.z;
      const deep = Math.abs(ratio - 1) > 0.02;
      // Closing in by equal proportions looks even; equal distances look like a
      // lunge. Sideways travel is tied to depth, so the move heads for one point.
      trip = gsap.to(run, {
        t: 1, duration: dur(d), ease: 'sine.inOut',
        onUpdate() {
          const e = run.t * run.t * (3 - 2 * run.t) * 0.5 + run.t * 0.5;
          const z = deep ? from.z * ratio ** e : from.z + (target.z - from.z) * e;
          const s = deep ? (z - from.z) / (target.z - from.z) : e;
          pos.x = from.x + (target.x - from.x) * s;
          pos.y = from.y + (target.y - from.y) * s;
          pos.z = z;
          pos.drift = from.drift * (1 - e);
        }
      });
    },
    pointer(px, py) {
      mouse.x = (px / view.w) * 2 - 1;
      mouse.y = 1 - (py / view.h) * 2;
    },
    pan(dx, dy) {
      halt();
      pushed = true;
      const k = unitsPerPx();
      for (const p of goal ? [pos, goal] : [pos]) {
        for (const [axis, by] of [['x', -dx * k], ['y', dy * k]]) {
          const over = p[axis] - held(axis, p.z, p[axis]);
          // The further past the edge, the less it moves; back is always free
          const k2 = over * by > 0 || !over ? Math.max(0, 1 - Math.abs(over) / GIVE) : 1;
          const next = p[axis] + by * k2;
          const edge = held(axis, p.z, next);
          p[axis] = Math.abs(over) > GIVE ? next : THREE.MathUtils.clamp(next, edge - GIVE, edge + GIVE);
        }
      }
    },
    zoom(k, px, py) {
      halt();
      goal ||= { x: pos.x, y: pos.y, z: pos.z };
      const h = home();
      const z = THREE.MathUtils.clamp(goal.z * k, 5, Math.max(h.z, BOARD_VIEW / (2 * TAN)));
      // Keep whatever is under the cursor under the cursor
      const d = ((goal.z - z) * 2 * TAN) / view.h;
      goal.x += (px - view.w / 2) * d;
      goal.y -= (py - view.h / 2) * d;
      goal.z = z;
      if (isWide() && z >= h.z - 0.01) Object.assign(goal, { x: h.x, y: h.y, z: h.z });
      clamp(goal);
      if (REDUCED) Object.assign(pos, goal);
    },
    tick(t, dt) {
      if (goal) {
        const k = 1 - Math.exp(-dt * 7);
        for (const key in goal) pos[key] += (goal[key] - pos[key]) * k;
        if (Math.abs(goal.z - pos.z) + Math.abs(goal.x - pos.x) + Math.abs(goal.y - pos.y) < 0.002) goal = null;
      }
      if (pushed && !goal) {
        const k = 1 - Math.exp(-dt * 5);
        for (const axis of ['x', 'y']) pos[axis] += (held(axis, pos.z, pos[axis]) - pos[axis]) * k;
      }
      if (!REDUCED && !TOUCH) {
        const k = Math.min(1, dt * 4);
        mouse.sx += (mouse.x - mouse.sx) * k;
        mouse.sy += (mouse.y - mouse.sy) * k;
      }
      const free = 1 - look.turn;
      const reach = pos.z * 0.022 * free;
      // Slow breathing: about 13 a minute, a couple of pixels at most
      const air = REDUCED ? 0 : look.breath * pos.z * 0.0017;
      const y = pos.y + pos.drift;
      camera.position.set(
        pos.x + mouse.sx * reach + Math.sin(t * 0.68 + 1) * air * 0.5,
        y + mouse.sy * reach * 0.6 + Math.sin(t * 1.36) * air,
        pos.z
      );
      camera.lookAt(pos.x, y, 0);
      if (look.turn > 0) {
        // Straighten up to standing height while the head turns
        camera.position.lerp(STAND, look.turn);
        camera.rotateOnWorldAxis(UP, look.turn * LOOK_LEFT);
        camera.rotateX(-look.dip * look.turn);
      }
      const ease = 1 - Math.exp(-dt * 9);
      glance.sg += (glance.gain - glance.sg) * (1 - Math.exp(-dt * 4));
      glance.sy += (glance.yaw - glance.sy) * ease;
      glance.sp += (glance.pitch - glance.sp) * ease;
      if (Math.abs(glance.sy) + Math.abs(glance.sp) > 1e-4) {
        camera.rotateOnWorldAxis(UP, glance.sy * glance.sg * free);
        camera.rotateX(glance.sp * glance.sg * free);
      }
    }
  };
}
