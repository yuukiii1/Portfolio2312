import * as THREE from 'three';
import gsap from 'gsap';
import { sfx } from '../ui/ambience.js';
import { dur } from '../config.js';
import { matte } from './material.js';

// Red grease pencil: somebody rings the case being looked at. One ring per
// print, drawn the first time it is wanted, and never two the same.
const wax = matte({ color: '#c0150d', roughness: 0.55, side: THREE.DoubleSide });
const N = 150;

function ring(w, h) {
  const r = Math.random;
  const [tilt, start, lean, squash] = [(r() - 0.5) * 0.12, 1.9 + r() * 0.7, r() * 6, 0.9 + r() * 0.08];
  const at = (k) => {
    // Once round and a bit more, drifting outwards, so the ends miss each other
    const a = start - k * Math.PI * 2 * 1.13;
    const out = 0.94 + k * 0.1 + 0.018 * Math.sin(a * 2 + lean) + 0.012 * Math.sin(a * 5 + lean * 2);
    const [x, y] = [Math.cos(a) * w * 0.47 * out, Math.sin(a) * h * 0.45 * out * squash];
    return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)];
  };
  const pos = [];
  const index = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const [x, y] = at(k);
    const [x2, y2] = at(k + 0.002);
    const l = Math.hypot(x2 - x, y2 - y);
    // Pressed hard in the middle of the stroke, crumbling at its edges
    const thick = 0.02 * Math.min(1, k * 14 + 0.35, (1 - k) * 9 + 0.2) * (0.85 + 0.3 * r());
    const [nx, ny] = [-(y2 - y) / l, (x2 - x) / l];
    const z = 0.034 + k * 0.002;
    pos.push(x + nx * thick, y + ny * thick, z, x - nx * thick, y - ny * thick, z);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(index);
  return g;
}

export function createPencil(scene) {
  // Its shader is built with everything else, not at the first hover
  const sample = new THREE.Mesh(new THREE.PlaneGeometry(), wax);
  sample.receiveShadow = true;
  sample.visible = false;
  scene.add(sample);
  return {
    mark(item, on) {
      if (Boolean(item.ringed) === on) return;
      item.ringed = on;
      if (!item.ring) {
        item.ring = new THREE.Mesh(ring(item.w, item.h), wax);
        item.ring.receiveShadow = true;
        item.ring.drawn = 0;
        item.group.add(item.ring);
      }
      const m = item.ring;
      m.visible = true;
      if (on) sfx('scratch', { volume: 0.9, rate: 0.8, gap: 200 });
      gsap.to(m, {
        drawn: on ? 1 : 0, duration: dur(on ? 0.42 : 0.16), ease: on ? 'power1.inOut' : 'power1.in', overwrite: true,
        onUpdate: () => m.geometry.setDrawRange(0, Math.round(m.drawn * N) * 6),
        onComplete: () => { m.visible = on; }
      });
    }
  };
}
