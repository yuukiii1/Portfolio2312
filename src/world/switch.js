import { fuse } from './fuse.js';
import * as THREE from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';
import { REDUCED, dur } from '../config.js';
import { sfx } from '../ui/ambience.js';

const TILT = 0.6;

// The box on the conduit works the lamp. Its neon comes on when the lamp goes
// off, as real ones do, so the switch can be found in the dark.
export function makeSwitch(scene) {
  const g = new THREE.Group();
  g.position.set(10.3, -1.2, 0);
  scene.add(g);
  const item = { prop: 'switch', code: 'WALL', label: 'Lamp switch' };
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    m.userData.item = item;
    parent.add(m);
    return m;
  };
  const [paint, relief] = baked('switchPlate');
  const bump = toTexture(relief, false);
  const body = new THREE.MeshStandardMaterial({ color: '#46594d', roughness: 0.5 });
  const steel = new THREE.MeshStandardMaterial({ color: '#a5a298', roughness: 0.35, metalness: 0.85 });
  add(new RoundedBoxGeometry(0.88, 1.24, 0.32, 3, 0.06), body, 0, 0, -0.13);
  for (const y of [-0.7, 0.7]) add(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 24), steel, 0, y, -0.14);
  add(new THREE.PlaneGeometry(0.78, 1.14), new THREE.MeshStandardMaterial({ map: toTexture(paint), bumpMap: bump, bumpScale: 2, roughness: 0.55 }), 0, 0, 0.032);
  for (const x of [-0.31, 0.31]) {
    for (const y of [-0.49, 0.49]) {
      add(new THREE.SphereGeometry(0.04, 16, 8).scale(1, 1, 0.45), steel, x, y, 0.034);
      add(new THREE.BoxGeometry(0.06, 0.01, 0.01), body, x, y, 0.053).rotation.z = x * 4 + y;
    }
  }
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 6).rotateX(Math.PI / 2), steel, 0, -0.13, 0.05);
  const lever = new THREE.Group();
  lever.position.set(0, -0.13, 0.06);
  g.add(lever);
  add(new THREE.LatheGeometry([[0.035, 0], [0.04, 0.12], [0.062, 0.27], [0.055, 0.32], [0, 0.34]].map((p) => new THREE.Vector2(...p)), 24).rotateX(Math.PI / 2), steel, 0, 0, 0, lever);
  const neon = new THREE.MeshBasicMaterial({ color: '#2a0805' });
  add(new THREE.SphereGeometry(0.05, 20, 12), neon, 0, 0.2, 0.04);
  // Easier to hit than the box itself
  const target = add(new THREE.PlaneGeometry(1.5, 1.9), new THREE.MeshBasicMaterial({ visible: false }), 0, 0, 0.4);
  target.castShadow = false;
  lever.rotation.x = -TILT;
  fuse(lever);
  fuse(g, [lever, target]);

  // A short: molten specks thrown out, a flash on the wall, a burn left behind
  // Seen only by the camcorder: the edges of the box light up, to say this is what tripped
  const edges = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, depthWrite: false });
  const outline = new THREE.Group();
  {
    // The twelve edges of the housing, a finger's width proud of it
    const [w, h, front, back, thick] = [0.48, 0.66, 0.07, -0.3, 0.026];
    // The face is never broken up by the pipe fittings in front of it
    const face = edges.clone();
    face.depthTest = false;
    face.color = edges.color;
    const rod = (len, turn, ...at) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(thick, len + thick, thick), at[2] === front ? face : edges);
      m.position.set(...at);
      m.rotation.set(...turn);
      outline.add(m);
    };
    for (const a of [-1, 1]) {
      for (const z of [front, back]) {
        rod(h * 2, [0, 0, 0], a * w, 0, z);
        rod(w * 2, [0, 0, Math.PI / 2], 0, a * h, z);
      }
      for (const b of [-1, 1]) rod(front - back, [Math.PI / 2, 0, 0], a * w, b * h, (front + back) / 2);
    }
    fuse(outline);
  }
  outline.visible = false;
  g.add(outline);
  const glow = { v: 0 };
  let marked = false;
  const N = 54;
  const spray = new THREE.BufferGeometry();
  spray.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3).setUsage(THREE.DynamicDrawUsage));
  spray.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 12), 3).setUsage(THREE.DynamicDrawUsage));
  spray.setIndex(Array.from({ length: N }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)).flat());
  const glare = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const sparks = new THREE.Mesh(spray, new THREE.MeshBasicMaterial({ ...glare, vertexColors: true, side: THREE.DoubleSide }));
  sparks.frustumCulled = false;
  const soft = toTexture(baked('flyShadow'), false);
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ ...glare, map: soft, color: '#000' }));
  flash.position.z = 0.42;
  const burn = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.15), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, alphaMap: soft, color: '#080604', opacity: 0 }));
  burn.position.set(0.04, -0.12, 0.045);
  g.add(sparks, flash, burn);
  sparks.visible = flash.visible = burn.visible = false;
  const bits = Array.from({ length: N }, () => ({ life: 0, x: 0, y: 0, vx: 0, vy: 0, of: 1 }));
  const heat = { v: 0 };
  function burst(n) {
    sfx('spark', { volume: 0.5 + n / 48, spread: 0.12 });
    for (const b of bits.filter((q) => q.life <= 0).slice(0, n)) {
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 6.5;
      b.of = b.life = 0.3 + Math.random() * 0.55;
      Object.assign(b, { x: 0, y: -0.1, vx: Math.cos(a) * v - 1, vy: Math.abs(Math.sin(a)) * v });
    }
    sparks.visible = flash.visible = burn.visible = true;
    gsap.fromTo(heat, { v: 1 }, { v: 0, duration: 0.3, ease: 'power2.out', overwrite: true });
    gsap.to(burn.material, { opacity: `+=0.28`, duration: 0.2 });
  }
  const shine = () => edges.color.setScalar(5.2 * glow.v);
  return {
    pickables: [target],
    warm(on) { sparks.visible = flash.visible = burn.visible = outline.visible = on; },
    // Rings the box until the lamp is back. A slow swell, never a blink
    mark(on) {
      if (on === marked) return;
      marked = on;
      gsap.killTweensOf(glow);
      if (on) outline.visible = true;
      const tl = gsap.to(glow, { v: on ? 1 : 0, duration: dur(on ? 0.9 : 0.25), onUpdate: shine, onComplete() {
        shine();
        if (!on) outline.visible = false;
        else if (!REDUCED) gsap.fromTo(glow, { v: 1 }, { v: 0.45, duration: 1.1, ease: 'sine.inOut', repeat: -1, yoyo: true, onUpdate: shine });
      } });
      return tl;
    },
    // Three bursts, half a second apart
    short: () => gsap.timeline().add(() => burst(18), 0).add(() => burst(12), 0.78).add(() => burst(24), 1.36),
    tick(_, dt) {
      if (!sparks.visible) return;
      let alive = false;
      const { position: p, color: c } = spray.attributes;
      bits.forEach((b, i) => {
        b.life -= dt;
        const on = b.life > 0;
        alive ||= on;
        if (on) {
          b.vy -= 15 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
        }
        // A streak as long as the speck travels in a frame of film
        const l = Math.hypot(b.vx, b.vy) || 1;
        const [nx, ny] = [(-b.vy / l) * 0.014, (b.vx / l) * 0.014];
        const hot = on ? (b.life / b.of) * 7 : 0;
        for (let k = 0; k < 4; k++) {
          const [tail, s] = [k > 1 ? 0.035 : 0, k % 2 ? 1 : -1];
          p.setXYZ(i * 4 + k, on ? b.x - b.vx * tail + nx * s : 0, on ? b.y - b.vy * tail + ny * s : 0, 0.5);
          c.setXYZ(i * 4 + k, hot, hot * 0.62, hot * 0.24);
        }
      });
      p.needsUpdate = c.needsUpdate = true;
      flash.material.color.setRGB(1.5 * heat.v, 1.7 * heat.v, 2.1 * heat.v);
      if (!alive && heat.v < 0.01) sparks.visible = flash.visible = false;
    },
    set(on) {
      sfx(on ? 'switchOn' : 'switchOff', { volume: 0.9 });
      gsap.to(lever.rotation, { x: on ? -TILT : TILT, duration: dur(0.09), ease: 'power3.in', overwrite: true });
      neon.color.setRGB(...(on ? [0.03, 0.005, 0.003] : [4.5, 0.6, 0.15]));
    }
  };
}
