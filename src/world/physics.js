import RAPIER from '@dimforge/rapier2d-compat';
import gsap from 'gsap';
import { dur } from '../config.js';

const STEP = 1 / 120;
const LOCAL_Y = (it) => it.h / 2 - 0.1;

// Paper hanging from one pin. The pin goes where the hand takes it; the sheet
// swings behind and settles back at the angle it was pinned.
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
    // Sheets pass over each other, so nothing collides
    world.createCollider(RAPIER.ColliderDesc.cuboid(it.w / 2, it.h / 2).setCollisionGroups(0), body);
    const joint = world.createImpulseJoint(RAPIER.JointData.revolute({ x: 0, y: 0 }, { x: lx, y: ly }), pin, body, true);
    // Stands in for gravity: pulls back to the angle it hangs at
    joint.configureMotorPosition(r.z, 75, 5);
    sheets.set(it, { it, body, pin, lx, ly, rest: r.z, at: { x, y }, from: { x, y } });
  }

  const moving = new Set();
  let owed = 0;
  function place(s, a) {
    const g = s.it.group;
    g.rotation.z = a;
    g.position.x = s.at.x - (Math.cos(a) * s.lx - Math.sin(a) * s.ly);
    g.position.y = s.at.y - (Math.sin(a) * s.lx + Math.cos(a) * s.ly);
    onMove(s.it);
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
      Object.assign(s.at, { x, y });
      wake(s);
    },
    // A brush of the hand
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
      }
      for (const s of moving) {
        const a = s.body.rotation();
        const p = s.pin.translation();
        const still = Math.abs(s.body.angvel()) < 0.004 && Math.abs(a - s.rest) < 0.002 && Math.hypot(p.x - s.at.x, p.y - s.at.y) < 1e-4;
        place(s, still ? s.rest : a);
        if (still) moving.delete(s);
      }
      stage.touch();
    }
  };
}
