import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addGlow } from './glow.js';
import { rnd } from './textures.js';
import { baked } from '../core/bake.js';
import { toTexture } from '../core/assets.js';
import { paperRelief, printMaterial } from './surface.js';
import { matte, shiny } from './material.js';
import { layout } from '../core/layout.js';

// A sheet pinned at the top: the free corners lift off the board
export function paperGeo(w, h, curl) {
  const g = new THREE.PlaneGeometry(w, h, 14, 14);
  const p = g.attributes.position;
  const lean = rnd(-0.5, 0.5);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w;
    const v = 0.5 - p.getY(i) / h;
    p.setZ(i, curl * (v * v * 0.8 + u * u * 1.4 * (0.4 + v) + lean * u * v));
  }
  g.computeVertexNormals();
  return g;
}

const v2 = (list) => list.map((p) => new THREE.Vector2(...p));
const pinGeo = mergeGeometries([
  new THREE.CylinderGeometry(0.018, 0.012, 0.16, 8).translate(0, 0.02, 0),
  new THREE.LatheGeometry(v2([[0, 0.1], [0.075, 0.1], [0.08, 0.125], [0.045, 0.15], [0.04, 0.25], [0.07, 0.275], [0.07, 0.3], [0, 0.31]]), 20)
]).rotateX(Math.PI / 2 - 0.25);
const pinMats = ['#a3201a', '#cfc7b4', '#191916', '#a8781f'].map(
  (color) => matte({ color, roughness: 0.28 })
);
export function makePin(color = 0) {
  const m = new THREE.Mesh(pinGeo, pinMats[color]);
  m.scale.setScalar(0.7); // pushed well in
  m.castShadow = true;
  return m;
}

const clipPath = new THREE.CatmullRomCurve3(
  [[-0.05, -0.12], [-0.05, 0.14], [0, 0.19], [0.05, 0.14], [0.05, -0.18], [0, -0.24], [-0.075, -0.18], [-0.075, 0.2], [0, 0.29], [0.08, 0.2], [0.08, -0.08]]
    .map(([x, y], i) => new THREE.Vector3(x, y, i < 5 ? 0.03 : 0.045)),
  false, 'catmullrom', 0.35
);
const clipGeo = new THREE.TubeGeometry(clipPath, 80, 0.011, 6);
const steel = shiny({ color: '#b9b6ad', metalness: 0.75, roughness: 0.3 });
export function makeClip() {
  const m = new THREE.Mesh(clipGeo, steel);
  m.castShadow = true;
  return m;
}

// `mono` sheets can fade between black and white and colour
export function sheetMaterial(source, { relief, mono, ...more } = {}) {
  const m = matte({
    map: toTexture(source), roughness: 0.82, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true,
    ...(relief && { bumpMap: paperRelief(...relief), bumpScale: 3 }), ...more
  });
  return mono ? printMaterial(m) : m;
}

// Hangs sheets on the board and remembers where they belong
export function createHanger(scene) {
  const items = [];
  const pickables = [];
  let top = 0.034; // flat on the cork; order only decides who overlaps
  const nextZ = () => (top += 0.0016);

  function hang(source, { key, x, y, w, h, rot = 0, z, curl = 0.026, pin = 0, clip = false, id = null, label = '', code = '', plain = false, mono = false, taped = false, pinX = 0, material = {} }) {
    const base = { x, y, rot, scale: 1 };
    ({ x, y, rot } = { x, y, rot, ...layout[key] });
    const size = layout[key]?.scale ?? 1;
    const group = new THREE.Group();
    const surface = sheetMaterial(source, { relief: !plain && [w, h], mono, ...material });
    const mesh = new THREE.Mesh(paperGeo(w, h, curl), surface);
    mesh.castShadow = !plain && !taped;
    mesh.receiveShadow = true;
    group.add(mesh);
    addGlow(mesh, source);
    if (pin !== null) {
      const p = makePin(pin);
      p.position.y = h / 2 - 0.1;
      group.add(p);
    }
    if (taped) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.52, w * 0.19), matte({ map: toTexture(baked('tape')), transparent: true, depthWrite: false, roughness: 0.35 }));
      t.position.set(0.02, h / 2 - 0.01, 0.006);
      t.rotation.z = rnd(-0.09, 0.09);
      t.receiveShadow = true;
      group.add(t);
    }
    if (clip) {
      const c = makeClip();
      c.position.set(-w * 0.28, h / 2 - 0.06, 0);
      group.add(c);
    }
    group.position.set(x, y, z ?? nextZ());
    group.rotation.z = rot;
    group.scale.setScalar(size);
    scene.add(group);
    const item = { key, base, id, label, code, group, mesh, w: w * size, h: h * size, pinX: pinX * size, swings: pin !== null, sat: surface.userData.sat, home: { x, y, z: group.position.z } };
    items.push(item);
    mesh.userData.item = item;
    if (id) pickables.push(mesh);
    return item;
  }
  return { hang, items, pickables };
}
