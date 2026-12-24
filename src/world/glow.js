import * as THREE from 'three';
import { toTexture } from '../core/assets.js';

// Lettering that matters lights up through the camcorder. A texture that has
// such lettering carries a second canvas, `glow`, with only those words on it.
const layers = [];
export function addGlow(mesh, source, geometry = mesh.geometry, z = 0) {
  if (!source.glow) return;
  const m = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: toTexture(source.glow), color: new THREE.Color(9, 9, 9), transparent: true, opacity: 0,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  }));
  m.position.z = z;
  m.renderOrder = 3;
  m.visible = false;
  mesh.add(m);
  layers.push(m);
}
export function setGlow(v, visible = v > 0.001) {
  for (const m of layers) {
    m.visible = visible;
    m.material.opacity = v;
  }
}
