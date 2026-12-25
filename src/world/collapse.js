import * as THREE from 'three';

// The skeleton coming down. Its joints are points held a fixed distance apart
// (Verlet), and each part follows the points it hangs between. Same units and
// same upside-down pose as skeleton.js: 0 is the ankles, the crown is at -3.3.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const STEP = 1 / 240;
const PULL = -21; // gravity at this scale
const SIDES = [['L', -1], ['R', 1]];

const REST = { neck: V(0, -2.86, -0.04), crown: V(0, -3.27, 0.02), face: V(0, -3.06, 0.2), ear: V(0.16, -3.08, 0), chest: V(0, -2.42, 0.2), back: V(0, -2.3, -0.22) };
for (const [n, s] of SIDES) Object.assign(REST, {
  [`hip${n}`]: V(s * 0.2, -1.76, 0.01), [`knee${n}`]: V(s * 0.1, -0.93, 0.03), [`ankle${n}`]: V(s * 0.055, -0.1, 0), [`toe${n}`]: V(s * 0.06, 0.24, 0.14),
  [`shoulder${n}`]: V(s * 0.37, -2.7, -0.02), [`elbow${n}`]: V(s * 0.398, -3.33, 0.025), [`hand${n}`]: V(s * 0.43, -4.03, 0.09), [`rib${n}`]: V(s * 0.32, -2.3, 0)
});
const THICK = { crown: 0.03, face: 0.02, ear: 0.02, chest: 0.03, back: 0.03, hipL: 0.1, hipR: 0.1, neck: 0.06 };
const TRUNK = ['hipL', 'hipR', 'shoulderL', 'shoulderR', 'neck', 'chest', 'back', 'ribL', 'ribR'];
const SKULL = ['neck', 'crown', 'face', 'ear'];

export function makeCollapse(parts, floor) {
  const names = Object.keys(REST);
  const now = Object.fromEntries(names.map((n) => [n, REST[n].clone()]));
  const was = Object.fromEntries(names.map((n) => [n, REST[n].clone()]));
  // [a, b, length, keep apart only]
  const ties = [];
  const tie = (a, b) => ties.push([a, b, REST[a].distanceTo(REST[b]), false]);
  const apart = (a, b, least) => ties.push([a, b, least, true]);
  for (const set of [TRUNK, SKULL]) set.forEach((a, i) => set.slice(i + 1).forEach((b) => tie(a, b)));
  for (const [n] of SIDES) {
    for (const [a, b] of [['hip', 'knee'], ['knee', 'ankle'], ['ankle', 'toe'], ['knee', 'toe'], ['shoulder', 'elbow'], ['elbow', 'hand']]) tie(a + n, b + n);
    apart(`hip${n}`, `ankle${n}`, 0.75);
    apart(`shoulder${n}`, `hand${n}`, 0.6);
    apart(`elbow${n}`, 'back', 0.35);
    apart(`knee${n}`, 'chest', 0.55);
  }
  tie('ankleL', 'ankleR'); // still bound together
  apart('kneeL', 'kneeR', 0.14);
  // The neck bends, but not back on itself
  apart('crown', 'chest', 0.68);
  apart('crown', 'back', 0.72);
  for (const [n] of SIDES) apart('crown', `shoulder${n}`, 0.42);

  const limbs = SIDES.flatMap(([n]) => [['thigh', 'hip', 'knee'], ['shin', 'ankle', 'knee'], ['upper', 'shoulder', 'elbow'], ['fore', 'elbow', 'hand']].map(([part, a, b]) => {
    const dir = REST[b + n].clone().sub(REST[a + n]).normalize();
    return { part: parts[part + n], a: a + n, b: b + n, dir, last: dir.clone() };
  }));
  const [x, y, z, d, turn, basis] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), new THREE.Quaternion(), new THREE.Matrix4()];
  // Which way three points of a solid part are facing
  const facing = (p, o, up, side, out) => {
    y.subVectors(p[up], p[o]).normalize();
    x.subVectors(p[side], p[o]);
    x.addScaledVector(y, -x.dot(y)).normalize();
    return out.setFromRotationMatrix(basis.makeBasis(x, y, z.crossVectors(x, y)));
  };
  const solids = [[parts.torso, 'hipL', 'shoulderL', 'hipR'], [parts.head, 'neck', 'crown', 'ear']].map(([part, ...of]) => ({ part, of, home: facing(REST, ...of, new THREE.Quaternion()).invert() }));
  const seat = (part, o) => part.position.copy(REST[o]).applyQuaternion(part.quaternion).negate().add(now[o]);

  let left = 0; // seconds of falling still to work out
  let spare = 0;
  let hit = 0;
  function step() {
    for (const n of names) {
      const [p, q] = [now[n], was[n]];
      d.subVectors(p, q).multiplyScalar(0.9992);
      q.copy(p);
      p.add(d);
      p.y += PULL * STEP * STEP;
    }
    for (let k = 0; k < 10; k++) {
      for (const [a, b, length, loose] of ties) {
        d.subVectors(now[b], now[a]);
        const l = d.length() || 1e-4;
        if (loose && l > length) continue;
        d.multiplyScalar(((l - length) / l) * 0.5);
        now[a].add(d);
        now[b].sub(d);
      }
      for (const n of names) now[n].y = Math.max(now[n].y, floor + (THICK[n] ?? 0.045));
    }
    for (const n of names) {
      const [p, q] = [now[n], was[n]];
      if (p.y > floor + (THICK[n] ?? 0.045) + 0.002) continue;
      hit = Math.max(hit, (q.y - p.y) / STEP);
      // Bone on concrete: a small bounce, and it soon stops sliding
      q.y = p.y + (p.y - q.y) * -0.12;
      q.x += (p.x - q.x) * 0.05;
      q.z += (p.z - q.z) * 0.05;
    }
  }
  function pose() {
    for (const { part, of, home } of solids) {
      facing(now, ...of, part.quaternion).multiply(home);
      seat(part, of[0]);
    }
    for (const l of limbs) {
      d.subVectors(now[l.b], now[l.a]).normalize();
      l.part.quaternion.premultiply(turn.setFromUnitVectors(l.last, d));
      l.last.copy(d);
      seat(l.part, l.a);
    }
  }
  return {
    reset() {
      left = spare = 0;
      for (const n of names) {
        now[n].copy(REST[n]);
        was[n].copy(REST[n]);
      }
      for (const l of limbs) l.last.copy(l.dir);
      for (const part of Object.values(parts)) {
        part.position.set(0, 0, 0);
        part.quaternion.identity();
      }
    },
    // Let go, already leaning a little so it topples instead of standing on its head
    drop() {
      left = 5;
      for (const n of names) {
        const high = REST[n].y + 3.3;
        was[n].x -= (0.1 + high * 0.12) * STEP;
        was[n].z -= (0.16 + high * 0.3) * STEP;
      }
    },
    // Returns how hard anything struck the floor, or null when it is at rest
    tick(dt) {
      if (left <= 0) return null;
      hit = 0;
      left -= dt;
      for (spare = Math.min(spare + dt, 0.05); spare >= STEP; spare -= STEP) step();
      pose();
      return hit;
    }
  };
}
