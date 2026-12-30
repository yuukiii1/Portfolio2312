import RAPIER from '@dimforge/rapier2d-compat';
import gsap from 'gsap';
import { dur } from '../config.js';
import { hung, inside, swingStop } from '../core/bounds.js';

const STEP = 1 / 120;
const LOCAL_Y = (it) => it.h / 2 - 0.1;

export async function createPaper(items, stage, onMove) {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: 0 });
  world.timestep = STEP;
  const sheets = new Map();
  for (const it of items) {
    const { position: p, rotation: r } = it.group;
    const lx = it.pinX;
    const ly = LOCAL_Y(it);
    const x = p.x + Math.cos(r.z) * lx - Math.sin(r.z) * ly;
    const y = p.y + Math.sin(r.z) * lx + Math.cos(r.z) * ly;
    const pin = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y));
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y).setRotation(r.z).setAngularDamping(0.5));
    world.createCollider(RAPIER.ColliderDesc.cuboid(it.w / 2, it.h / 2).setCollisionGroups(0), body);
    const joint = world.createImpulseJoint(RAPIER.JointData.revolute({ x: 0, y: 0 }, { x: lx, y: ly }), pin, body, true);
    joint.configureMotorPosition(r.z, 75, 5);
    sheets.set(it, { it, body, pin, lx, ly, rest: r.z, at: { x, y }, from: { x, y } });
  }

  const moving = new Set();
  let owed = 0;
  function place(s, a) {
    const g = s.it.group;
    g.rotation.z = a;
    [g.position.x, g.position.y] = hung(s.at.x, s.at.y, s.lx, s.ly, a);
    onMove(s.it);
  }
  // the free end knocks off the frame and swings back; the pin stays where it is
  function bounce(s) {
    const a = s.body.rotation();
    const p = s.pin.translation();
    const stop = swingStop(p.x, p.y, s.lx, s.ly, s.it.w, s.it.h, s.rest, a);
    if (stop === a) return a;
    const [x, y] = hung(p.x, p.y, s.lx, s.ly, stop);
    const spin = s.body.angvel();
    s.body.setTranslation({ x, y }, true);
    s.body.setRotation(stop, true);
    s.body.setLinvel({ x: 0, y: 0 }, true);
    if (spin * (a - s.rest) > 0) s.body.setAngvel(-spin * 0.55, true);
    return stop;
  }
  function wake(s) {
    s.body.wakeUp();
    moving.add(s);
  }
  return {
    has: (it) => sheets.has(it),
    pinOf: (it) => sheets.get(it).at,
    carry(it, x, y) {
      const s = sheets.get(it);
      // stop the pin where the hanging sheet meets the frame, so dragging back answers at once
      const ox = Math.cos(s.rest) * s.lx - Math.sin(s.rest) * s.ly;
      const oy = Math.sin(s.rest) * s.lx + Math.cos(s.rest) * s.ly;
      const [cx, cy] = inside(x - ox, y - oy, it.w, it.h, s.rest);
      Object.assign(s.at, { x: cx + ox, y: cy + oy });
      wake(s);
    },
    nudge(it, spin) {
      const s = sheets.get(it);
      if (!s || moving.has(s)) return;
      s.body.setAngvel(spin, true);
      wake(s);
    },
    home() {
      for (const s of sheets.values()) {
        if (Math.hypot(s.at.x - s.from.x, s.at.y - s.from.y) < 1e-3) continue;
        gsap.to(s.at, { ...s.from, duration: dur(0.8), ease: 'power3.inOut', overwrite: true, onUpdate: () => wake(s) });
      }
    },
    tick(_, dt) {
      if (!moving.size) return;
      owed = Math.min(owed + dt, 0.05);
      const steps = Math.floor(owed / STEP);
      owed -= steps * STEP;
      for (let i = 1; i <= steps; i++) {
        for (const s of moving) {
          const p = s.pin.translation();
          const k = 1 / (steps - i + 1);
          s.pin.setNextKinematicTranslation({ x: p.x + (s.at.x - p.x) * k, y: p.y + (s.at.y - p.y) * k });
        }
        world.step();
        moving.forEach(bounce);
      }
      for (const s of moving) {
        const a = bounce(s);
        const p = s.pin.translation();
        const still = Math.abs(s.body.angvel()) < 0.004 && Math.abs(a - s.rest) < 0.002 && Math.hypot(p.x - s.at.x, p.y - s.at.y) < 1e-4;
        place(s, still ? s.rest : a);
        if (still) moving.delete(s);
      }
      stage.touch();
    }
  };
}
