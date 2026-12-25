import * as THREE from 'three';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';

// Flies that won't leave the bulb alone. Close to a filament even a fly throws a
// big soft shadow, so each has one on the board, and one on the lens when it
// crosses between the bulb and us.
export function makeFlies(count, scene, at) {
  const group = new THREE.Group();
  group.position.copy(at);
  scene.add(group);
  const bodyGeo = new THREE.SphereGeometry(0.036, 16, 12).scale(1, 1.7, 1);
  const wingGeo = new THREE.CircleGeometry(0.05, 8).scale(0.55, 1.25, 1).translate(0.045, 0.01, 0.02);
  const body = new THREE.MeshBasicMaterial({ color: '#0d0a06' });
  const wing = new THREE.MeshBasicMaterial({ color: '#6b5a3c', transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const soft = toTexture(baked('flyShadow'), false);
  const flies = Array.from({ length: count }, (_, i) => {
    const g = new THREE.Group();
    const left = new THREE.Mesh(wingGeo, wing);
    const right = new THREE.Mesh(wingGeo, wing);
    g.add(new THREE.Mesh(bodyGeo, body), left, right);
    group.add(g);
    const shade = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: soft, color: '#000', transparent: true, depthWrite: false, depthTest: false })
    );
    shade.renderOrder = 3;
    scene.add(shade);
    return { g, left, right, shade, speed: 1.5 + ((i * 0.37) % 1) * 1.3, reach: 0.5 + ((i * 0.61) % 1) * 0.65, phase: i * 2.4, way: i % 2 ? 1 : -1 };
  });
  const last = new THREE.Vector3();
  const toEye = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const lens = { x: 0, y: 0, amount: 0 };
  return {
    lens,
    tick(t, eye, on) {
      toEye.copy(eye).sub(at).normalize();
      lens.amount = 0;
      for (const f of flies) {
        const a = f.way * t * f.speed + f.phase;
        const r = f.reach * (1 + 0.28 * Math.sin(t * 2.3 + f.phase) + 0.12 * Math.sin(t * 7.1 + f.phase * 3));
        const p = f.g.position;
        last.copy(p);
        p.set(
          Math.cos(a) * r + Math.sin(t * 9 + f.phase) * 0.03,
          -0.26 + Math.sin(a * 1.3 + f.phase) * 0.3 + Math.sin(t * 11 + f.phase) * 0.03,
          Math.sin(a) * r * 0.7
        );
        f.g.rotation.z = Math.atan2(p.y - last.y, p.x - last.x) - Math.PI / 2;
        const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 60 + f.phase));
        f.left.scale.x = flap;
        f.right.scale.x = -flap;

        const near = p.length();
        dir.copy(p).divideScalar(near);
        // Shadow on the board: carry the line from filament through fly to the cork
        const reachBoard = dir.z < -0.12 && dir.y < -0.12 ? (0.35 - at.z) / dir.z : 0;
        f.shade.visible = reachBoard > 0;
        if (reachBoard) {
          const s = (reachBoard / near) * 0.15;
          f.shade.position.set(at.x + dir.x * reachBoard, at.y + dir.y * reachBoard, 0.62);
          f.shade.scale.set(s, s * 1.35, 1);
          f.shade.rotation.z = f.g.rotation.z;
          const inside = Math.abs(f.shade.position.x) < 8.4 && f.shade.position.y > -4.9;
          f.shade.material.opacity = inside ? 0.55 * Math.min(1, on) * THREE.MathUtils.smoothstep(-dir.z, 0.12, 0.4) : 0;
        }
        // Shadow on the lens: how squarely it sits between the bulb and us
        const off = dir.angleTo(toEye);
        const amount = 1 - THREE.MathUtils.smoothstep(off, 0.05, 0.42);
        if (amount > lens.amount) {
          lens.amount = amount;
          lens.x = (dir.x - toEye.x) * 2.2;
          lens.y = (dir.y - toEye.y) * 2.2;
        }
      }
    }
  };
}
