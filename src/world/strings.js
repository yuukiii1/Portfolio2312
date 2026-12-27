import * as THREE from 'three';
import { makePin } from './paper.js';
import { HUB, REDUCED, THREADS } from '../config.js';
import { matte } from './material.js';

const N = 26; // segments along a thread
const RING = 6;
const R = 0.017;
const STEP = 1 / 480;
const TENSION = 52000;
const DRAG = 2.4;
const SOFT = 90; // how fast sharp kinks smooth out
const GIVE = 0.55; // how far a thread stretches before it slips off the cursor

// Red thread between pins. Each one is a taut string: catch it with the cursor,
// pull, and it snaps back and rings until it is still.
export function buildStrings(scene, { cases, card, contact, store }, stage) {
  const hub = makePin(0);
  hub.scale.setScalar(0.95);
  hub.position.set(HUB[0], HUB[1], 0.02);
  scene.add(hub);

  const mat = matte({ color: '#a3201a', roughness: 0.8 });
  const end = (item) => item
    ? new THREE.Vector3(item.pinX, item.h / 2 - 0.1 * item.group.scale.y, 0.12).applyEuler(item.group.rotation).add(item.group.position)
    : new THREE.Vector3(...HUB);

  const named = { hub: null, card, contact, store };
  const find = (key) => (typeof key === 'number' ? cases[key] : named[key]);
  const pairs = THREADS.map((t) => t.map(find)).filter(([a, b]) => a !== undefined && b);

  const index = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < RING; j++) {
      const [a, b] = [i * RING + j, i * RING + ((j + 1) % RING)];
      index.push(a, b, a + RING, b, b + RING, a + RING);
    }
  }
  const strings = pairs.map(([a, b], i) => {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array((N + 1) * RING * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const F = () => new Float32Array(N + 1);
    // rest shape, then how far each point is from it, and how fast it moves
    return { a, b, mesh, sag: 0.05 + (i % 3) * 0.05, rx: F(), ry: F(), rz: F(), dx: F(), dy: F(), vx: F(), vy: F(), held: 0, awake: false };
  });

  function skin(s) {
    const { position: p, normal: n } = s.mesh.geometry.attributes;
    for (let i = 0; i <= N; i++) {
      const [q, w] = [Math.max(0, i - 1), Math.min(N, i + 1)];
      const tx = s.rx[w] + s.dx[w] - s.rx[q] - s.dx[q];
      const ty = s.ry[w] + s.dy[w] - s.ry[q] - s.dy[q];
      const l = Math.hypot(tx, ty) || 1;
      for (let j = 0; j < RING; j++) {
        const a = (j / RING) * Math.PI * 2;
        const [nx, ny, nz] = [(-ty / l) * Math.cos(a), (tx / l) * Math.cos(a), Math.sin(a)];
        p.setXYZ(i * RING + j, s.rx[i] + s.dx[i] + nx * R, s.ry[i] + s.dy[i] + ny * R, s.rz[i] + nz * R);
        n.setXYZ(i * RING + j, nx, ny, nz);
      }
    }
    p.needsUpdate = n.needsUpdate = true;
  }
  function lay(s, first) {
    const a = end(s.a);
    const b = end(s.b);
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= s.sag * a.distanceTo(b) * 0.5;
    mid.z = Math.max(a.z, b.z) + 0.01;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const [k0, k1, k2] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      const x = k0 * a.x + k1 * mid.x + k2 * b.x;
      const y = k0 * a.y + k1 * mid.y + k2 * b.y;
      // Moving a pin drags the ends; the middle is a moment behind
      if (!first && !REDUCED && i > 0 && i < N) {
        s.dx[i] = THREE.MathUtils.clamp(s.dx[i] + (s.rx[i] - x) * 0.5, -1, 1);
        s.dy[i] = THREE.MathUtils.clamp(s.dy[i] + (s.ry[i] - y) * 0.5, -1, 1);
        s.awake = true;
      }
      s.rx[i] = x;
      s.ry[i] = y;
      s.rz[i] = k0 * a.z + k1 * mid.z + k2 * b.z;
    }
    skin(s);
  }
  strings.forEach((s) => lay(s, true));

  const hand = { x: 0, y: 0, seen: false };
  // Which point on the thread the cursor's path crossed, if any
  function crossed(s, x0, y0, x1, y1) {
    for (let i = 0; i < N; i++) {
      const ax = s.rx[i] + s.dx[i];
      const ay = s.ry[i] + s.dy[i];
      const bx = s.rx[i + 1] + s.dx[i + 1] - ax;
      const by = s.ry[i + 1] + s.dy[i + 1] - ay;
      const cross = (x1 - x0) * by - (y1 - y0) * bx;
      if (Math.abs(cross) < 1e-9) continue;
      const t = ((ax - x0) * by - (ay - y0) * bx) / cross;
      const u = ((ax - x0) * (y1 - y0) - (ay - y0) * (x1 - x0)) / cross;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return THREE.MathUtils.clamp(Math.round(i + u), 2, N - 2);
    }
    return 0;
  }

  let odd = false;
  return {
    relay: (item) => strings.forEach((s) => (s.a === item || s.b === item) && lay(s)),
    // The cursor, in board units
    brush(x, y) {
      if (REDUCED) return;
      if (hand.seen) {
        for (const s of strings) {
          if (!s.held) s.held = crossed(s, hand.x, hand.y, x, y);
          if (s.held) s.awake = true;
        }
      }
      Object.assign(hand, { x, y, seen: true });
    },
    letGo() {
      hand.seen = false;
      for (const s of strings) s.held = 0;
    },
    tick(_, dt) {
      let moved = false;
      for (const s of strings) {
        if (!s.awake) continue;
        moved = true;
        const { dx, dy, vx, vy } = s;
        if (s.held) {
          const px = hand.x - s.rx[s.held];
          const py = hand.y - s.ry[s.held];
          if (Math.hypot(px, py) > GIVE) s.held = 0;
        }
        const steps = Math.min(24, Math.max(1, Math.round(dt / STEP)));
        const h = Math.min(dt / steps, STEP);
        const keep = Math.exp(-DRAG * h);
        for (let n = 0; n < steps; n++) {
          if (s.held) {
            // Follow the cursor quickly, not instantly, so catching it is soft
            const k = s.held;
            dx[k] += (hand.x - s.rx[k] - dx[k]) * 0.12;
            dy[k] += (hand.y - s.ry[k] - dy[k]) * 0.12;
            vx[k] = vy[k] = 0;
          }
          for (let i = 1; i < N; i++) {
            if (i === s.held) continue;
            vx[i] = (vx[i] + ((dx[i - 1] - 2 * dx[i] + dx[i + 1]) * TENSION + (vx[i - 1] - 2 * vx[i] + vx[i + 1]) * SOFT) * h) * keep;
            vy[i] = (vy[i] + ((dy[i - 1] - 2 * dy[i] + dy[i + 1]) * TENSION + (vy[i - 1] - 2 * vy[i] + vy[i + 1]) * SOFT) * h) * keep;
          }
          for (let i = 1; i < N; i++) {
            if (i === s.held) continue;
            dx[i] += vx[i] * h;
            dy[i] += vy[i] * h;
          }
        }
        let most = 0;
        for (let i = 1; i < N; i++) most = Math.max(most, Math.abs(dx[i]) + Math.abs(dy[i]), (Math.abs(vx[i]) + Math.abs(vy[i])) * 0.02);
        if (!s.held && most < 0.0015) {
          for (const f of [dx, dy, vx, vy]) f.fill(0);
          s.awake = false;
        }
        skin(s);
      }
      odd = !odd;
      if (moved && odd) stage.pulse();
    },
    // 0..1, used by the intro to run the thread out from the hub
    draw(t) {
      for (const { mesh: { geometry: g } } of strings) {
        g.setDrawRange(0, t >= 1 ? Infinity : Math.floor((g.index.count * t) / 3) * 3);
      }
    }
  };
}
