import * as THREE from 'three';
import { fuse } from './fuse.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';
import { LITE } from '../config.js';

const ROUND = LITE ? 80 : 160;

// The enamel pendant over the board, built to hold up close.
export function makeLamp() {
  const group = new THREE.Group();
  const add = (geo, mat, y = 0, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    parent.add(m);
    return m;
  };
  const curve = (pts, n = 48) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(n);

  const [paint, height] = baked('enamel');
  const outer = new THREE.MeshPhysicalMaterial({
    map: toTexture(paint), bumpMap: toTexture(height, false), bumpScale: 1.4,
    roughness: 0.3, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.18, side: THREE.DoubleSide
  });
  const profile = [[0.27, 0.5], [0.33, 0.47], [0.5, 0.35], [0.74, 0.21], [0.96, 0.07], [1.08, -0.02], [1.12, -0.06]];
  add(new THREE.LatheGeometry(curve(profile), ROUND), outer);
  // White enamel lining, lit by its own bulb
  const lining = new THREE.MeshStandardMaterial({
    color: '#8f8873', roughness: 0.4, side: THREE.DoubleSide,
    emissive: '#ffd08a', emissiveMap: toTexture(baked('lampGlow')), emissiveIntensity: 0
  });
  add(new THREE.LatheGeometry(curve(profile.map(([r, y]) => [r - 0.018, y - 0.014])), ROUND), lining);
  const rolled = new THREE.MeshStandardMaterial({ color: '#17211c', roughness: 0.35, metalness: 0.5 });
  add(new THREE.TorusGeometry(1.118, 0.022, 16, ROUND).rotateX(Math.PI / 2), rolled, -0.062);

  // Cast neck: stepped collar, vent ribs, screws, cable gland
  const iron = new THREE.MeshStandardMaterial({ color: '#2b2c2a', roughness: 0.42, metalness: 0.75 });
  const brass = new THREE.MeshStandardMaterial({ color: '#8d6b32', roughness: 0.35, metalness: 0.85 });
  add(new THREE.LatheGeometry([[0.29, 0.48], [0.3, 0.52], [0.24, 0.55], [0.24, 0.78], [0.2, 0.82], [0.12, 0.85], [0.1, 0.92], [0.055, 0.94], [0.05, 1.02], [0, 1.02]].map((p) => new THREE.Vector2(...p)), 64), iron);
  for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.243, 0.012, 10, 64).rotateX(Math.PI / 2), iron, 0.59 + i * 0.05);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const s = add(new THREE.SphereGeometry(0.02, 12, 8), brass, 0.53);
    s.position.x = Math.cos(a) * 0.29;
    s.position.z = Math.sin(a) * 0.29;
  }
  const cable = toTexture(baked('braid'));
  cable.wrapS = cable.wrapT = THREE.RepeatWrapping;
  cable.repeat.set(1, 60);
  add(new THREE.CylinderGeometry(0.028, 0.028, 8, 16), new THREE.MeshStandardMaterial({ map: cable, roughness: 0.95 }), 5);

  // Porcelain holder, glass, and the wire that does the work
  add(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 40), new THREE.MeshStandardMaterial({ color: '#c9c2b0', roughness: 0.25 }), 0.36);
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 32), brass, 0.24);
  const bulb = new THREE.Group();
  group.add(bulb);
  const glassMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { on: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform float on; varying vec3 vN; varying vec3 vV;
      void main(){ float f=clamp(abs(dot(normalize(vN),normalize(vV))),0.,1.);
      vec3 lit=mix(vec3(1.5,.62,.16),vec3(3.5,2.5,1.05),pow(f,1.6))*on;
      gl_FragColor=vec4(lit+vec3(.05,.055,.05)*pow(1.-f,2.),1.); }`
  });
  add(new THREE.LatheGeometry(curve([[0.068, 0.22], [0.075, 0.16], [0.13, 0.07], [0.19, -0.04], [0.2, -0.13], [0.16, -0.24], [0.08, -0.305], [0, -0.32]], 40), 64), glassMat, 0, bulb);
  const wire = new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * Math.PI * 1.7 - 0.3;
    return new THREE.Vector3(Math.cos(a) * 0.085, -0.1 + (i % 2 ? 0.02 : -0.02), Math.sin(a) * 0.085);
  }));
  const filament = new THREE.MeshBasicMaterial({ color: '#000' });
  add(new THREE.TubeGeometry(wire, 160, 0.006, 6), filament, 0, bulb);
  const stem = new THREE.MeshStandardMaterial({ color: '#77736a', metalness: 0.6, roughness: 0.4 });
  for (const x of [-0.05, 0.05]) add(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6), stem, 0.05, bulb).position.x = x;

  // Wire guard
  const guard = new THREE.MeshStandardMaterial({ color: '#4a4b46', roughness: 0.4, metalness: 0.8 });
  for (const [r, y] of [[0.36, -0.1], [0.3, -0.3]]) add(new THREE.TorusGeometry(r, 0.009, 8, 80).rotateX(Math.PI / 2), guard, y);
  for (let i = 0; i < 8; i++) {
    const rib = new THREE.CatmullRomCurve3([[0.3, 0.42], [0.37, 0.12], [0.36, -0.1], [0.3, -0.3], [0.14, -0.41], [0, -0.43]].map(([r, y]) => new THREE.Vector3(r, y, 0)));
    add(new THREE.TubeGeometry(rib, 40, 0.008, 6), guard).rotation.y = (i / 8) * Math.PI * 2 + 0.2;
  }

  fuse(group);

  return {
    group,
    set(on) {
      glassMat.uniforms.on.value = on;
      filament.color.setRGB(16 * on, 9 * on, 3.4 * on);
      lining.emissiveIntensity = 1.15 * on;
    }
  };
}
