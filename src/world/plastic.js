import * as THREE from 'three';
import { fuse } from './fuse.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addGlow } from './glow.js';
import * as T from './textures.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';

// A sealed bag holds a little air, so its middle stands off the board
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

// Clear film still dims the light a little on its way to the board
export function makeFilmShade(w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
    map: toTexture(T.plasticBack(w, h)), color: '#000', transparent: true, depthWrite: false
  }));
  m.renderOrder = -1;
  return m;
}

// Front of the bag: see-through film with creases, press-seal and glints.
// open(0..1) peels the mouth forward.
export function makeFilm(w, h, puff, printed) {
  const [face, relief, gloss] = T.plasticFilm(w, h, printed);
  const shine = toTexture(gloss, false);
  const film = new THREE.MeshPhysicalMaterial({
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

// Clear film and glass are invisible until they catch the lamp. Plain
// transparency fades the reflections along with the material, so put them back.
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

const red = new THREE.MeshStandardMaterial({ color: '#8c2925', roughness: 0.35 });
// The little grip that runs along the press seal
export function makeSlider() {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.13, 0.08, 3, 0.02), red);
  g.add(grip);
  for (const x of [-0.04, 0, 0.04]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.012), red);
    rib.position.set(x, 0, 0.043);
    g.add(rib);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

// USB stick. Seen from every side during inspection, so it has every side.
export function makePenDrive(logo) {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const scuffs = toTexture(baked('moulding'), false);
  const shell = new THREE.MeshStandardMaterial({ color: '#2f2f34', roughness: 0.55, bumpMap: scuffs, bumpScale: 0.8, roughnessMap: scuffs });
  const [steel, hairline] = baked('brushed').map((c, i) => toTexture(c, i === 0));
  const metal = new THREE.MeshPhysicalMaterial({
    map: steel, bumpMap: hairline, bumpScale: 0.9, roughnessMap: hairline, roughness: 0.62, metalness: 0.92, anisotropy: 0.7, anisotropyRotation: Math.PI / 2
  });
  const wire = new THREE.MeshStandardMaterial({ color: '#77746c', roughness: 0.55, metalness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#08080a', roughness: 0.6 });
  const gold = new THREE.MeshStandardMaterial({ color: '#c79a45', metalness: 0.8, roughness: 0.3 });

  // Two shell halves with a seam between them
  for (const z of [0.041, -0.041]) add(new RoundedBoxGeometry(0.5, 0.92, 0.078, 6, 0.035), shell, 0, 0, z);
  add(new RoundedBoxGeometry(0.485, 0.905, 0.06, 4, 0.02), dark);
  add(new RoundedBoxGeometry(0.4, 0.07, 0.13, 4, 0.02), dark, 0, 0.47, 0);
  for (let i = 0; i < 5; i++) for (const x of [-0.247, 0.247]) add(new RoundedBoxGeometry(0.016, 0.028, 0.12, 2, 0.006), dark, x, -0.05 - i * 0.055, 0);

  // Folded-steel plug: four walls, tongue and contacts inside
  const len = 0.38;
  const cy = 0.5 + len / 2;
  add(new THREE.BoxGeometry(0.34, len, 0.012), metal, 0, cy, 0.056);
  add(new THREE.BoxGeometry(0.34, len, 0.012), metal, 0, cy, -0.056);
  for (const x of [-0.164, 0.164]) add(new THREE.BoxGeometry(0.012, len, 0.1), metal, x, cy, 0);
  add(new THREE.BoxGeometry(0.29, len - 0.03, 0.04), dark, 0, cy - 0.015, 0.022);
  for (const x of [-0.1, -0.034, 0.034, 0.1]) add(new THREE.BoxGeometry(0.034, 0.2, 0.004), gold, x, cy + 0.05, -0.0);
  for (const z of [0.063, -0.063]) for (const x of [-0.075, 0.075]) add(new THREE.BoxGeometry(0.066, 0.066, 0.002), dark, x, cy + 0.04, z);

  const label = (canvas, z, ry) => {
    const m = add(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ map: toTexture(canvas), roughness: 0.75, alphaTest: 0.5 }), 0, 0.09, z);
    m.rotation.y = ry;
  };
  label(T.driveLabel(logo, 'LAPSE!T V2'), 0.082, 0);
  label(T.driveLabel(null, 'LPT-02'), -0.082, Math.PI);

  // Lanyard loop and split ring
  add(new THREE.TorusGeometry(0.06, 0.022, 12, 32), shell, 0, -0.48, 0);
  const ring = add(new THREE.TorusGeometry(0.13, 0.014, 12, 48), wire, 0, -0.62, 0);
  ring.rotation.y = 1.1;
  const inner = add(new THREE.TorusGeometry(0.13, 0.014, 12, 48), wire, 0.012, -0.625, 0.012);
  inner.rotation.y = 1.16;
  fuse(g);
  return g;
}
