import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Joins the parts under `root` that never move against each other into one mesh
// per material, so a door with fifty fittings costs a handful of draws.
// `keep` lists objects to leave alone, with everything inside them.
export function fuse(root, keep = []) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const sets = new Map();
  const visit = (o) => {
    if (keep.includes(o) || !o.visible) return;
    if (o.isMesh && !Array.isArray(o.material) && !o.children.length) {
      const k = `${o.material.uuid}${o.castShadow}${o.receiveShadow}${o.renderOrder}`;
      sets.set(k, [...(sets.get(k) || []), o]);
    }
    o.children.forEach(visit);
  };
  root.children.forEach(visit);
  for (const parts of sets.values()) {
    if (parts.length < 2) continue;
    const geometry = mergeGeometries(parts.map((m) => {
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, m.geometry.attributes[name].clone());
      // Whole numbers of one size, so parts with few points can join parts with many
      const { index, attributes } = m.geometry;
      g.setIndex(new THREE.BufferAttribute(index ? new Uint32Array(index.array) : Uint32Array.from({ length: attributes.position.count }, (_, i) => i), 1));
      return g.applyMatrix4(inverse.clone().multiply(m.matrixWorld));
    }));
    const [first] = parts;
    const whole = new THREE.Mesh(geometry, first.material);
    for (const p of ['castShadow', 'receiveShadow', 'renderOrder']) whole[p] = first[p];
    whole.userData = { ...first.userData };
    for (const m of parts) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    root.add(whole);
  }
}
