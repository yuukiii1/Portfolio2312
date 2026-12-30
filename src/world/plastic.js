import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addGlow } from './glow.js';
import { toTexture } from '../core/assets.js';
import { matte, shiny } from './material.js';

function puffGeo(w, h, puff) {
  const g = new THREE.PlaneGeometry(w, h, 32, 40);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) / w) * 2;
    const v = (p.getY(i) / h) * 2;
    const dome = Math.max(0, 1 - u ** 10) * Math.max(0, 1 - v ** 10);
    p.setZ(i, puff * dome * (0.84 + 0.16 * Math.sin(u * 7 + v * 4) * Math.cos(v * 9)));
  }
  g.computeVertexNormals();
  return g;
}

// the bag's shadow on the board: one soft-edged sheet the size of the whole bag, clear parts too
export function makeFilmShade(w, h) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = Math.round((256 * h) / w);
  const soft = 20;
  const x = c.getContext('2d');
  // drawn off the canvas so that only its blurred shadow lands on it
  x.shadowBlur = soft;
  x.shadowColor = '#000';
  x.shadowOffsetX = c.width;
  x.fillRect(soft - c.width, soft, c.width - soft * 2, c.height - soft * 2);
  const size = [(w * c.width) / (c.width - soft * 2), (h * c.height) / (c.height - soft * 2)];
  const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({
    map: toTexture(c), color: '#000', opacity: 0.75, transparent: true, depthWrite: false
  }));
  m.renderOrder = -1;
  return m;
}

export function makeFilm(w, h, puff, [face, relief, gloss]) {
  const shine = toTexture(gloss, false);
  const film = shiny({
    map: toTexture(face), bumpMap: toTexture(relief, false), bumpScale: 5, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, roughness: 1, roughnessMap: shine, clearcoat: 1, clearcoatMap: shine, clearcoatRoughness: 0.2
  });
  clearFilm(film);
  const mesh = new THREE.Mesh(puffGeo(w, h, puff), film);
  mesh.renderOrder = 2;
  addGlow(mesh, face);
  const p = mesh.geometry.attributes.position;
  const rest = p.array.slice();
  function open(k) {
    for (let i = 0; i < p.count; i++) {
      const y = rest[i * 3 + 1];
      const s = Math.max(0, (y / h + 0.5 - 0.68) / 0.32) ** 2 * k;
      const side = 1 - Math.abs((rest[i * 3] / w) * 2) ** 5;
      p.setY(i, y - s * 0.2 * side);
      p.setZ(i, rest[i * 3 + 2] + s * 0.62 * side);
    }
    p.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }
  return { mesh, open };
}

export function clearFilm(material) {
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 glint = max(outgoingLight - totalDiffuse, 0.);
      float seen = clamp(diffuseColor.a + dot(glint, vec3(.333)), 0., 1.);
      outgoingLight = (totalDiffuse * diffuseColor.a + glint) / max(seen, 1e-3);
      diffuseColor.a = seen;
      #include <opaque_fragment>`);
  };
  return material;
}

// see-through list only so it is drawn after the film, never under it
const red = matte({ color: '#8c2925', roughness: 0.35, transparent: true });
export function makeSlider() {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.13, 0.08, 3, 0.02), red);
  g.add(grip);
  for (const x of [-0.04, 0, 0.04]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.012), red);
    rib.position.set(x, 0, 0.043);
    g.add(rib);
  }
  g.traverse((o) => {
    o.castShadow = true;
    o.renderOrder = 3;
  });
  return g;
}
