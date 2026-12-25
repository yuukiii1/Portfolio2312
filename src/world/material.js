import * as THREE from 'three';
import { blankEnv } from '../core/env.js';
import { printMaterial } from './surface.js';
import { LITE } from '../config.js';

// Every surface comes from here. Strong graphics get three's physical models.
// Weak ones get two shaders that all surfaces share, because there it is
// building shaders, not downloading, that keeps people waiting.
const dot = (v) => {
  const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
const [white, flat] = LITE ? [dot(255), dot(128)] : [];
const GLOSSY = ['roughness', 'metalness', 'roughnessMap'];
const COATED = ['clearcoat', 'clearcoatMap', 'clearcoatRoughness', 'anisotropy', 'anisotropyRotation'];
const without = (o, names) => Object.fromEntries(Object.entries(o).filter(([k]) => !names.includes(k)));
// Same shader whichever way a face looks; shadows still fall as they would have
const oneShader = ({ side = THREE.FrontSide, ...o }) => ({
  map: white, bumpMap: flat, side: THREE.DoubleSide, forceSinglePass: true,
  shadowSide: side === THREE.FrontSide ? THREE.BackSide : null, ...o
});

// Paper, cork, brick, cloth, bone, painted things
export const matte = (o) => (LITE ? new THREE.MeshLambertMaterial(oneShader(without(o, [...GLOSSY, ...COATED]))) : new THREE.MeshStandardMaterial(o));

// Metal, enamel, clear film: whatever has to reflect
export function shiny(o) {
  const coated = COATED.some((k) => k in o);
  const m = !LITE ? new THREE[coated ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial'](o)
    : new THREE.MeshStandardMaterial({ ...oneShader(without(o, COATED)), roughnessMap: o.roughnessMap || white });
  m.userData.shiny = true;
  return m;
}

// One of each kind there will be, under stand-in lamps, so weak machines can
// start building shaders before a single picture has arrived
export function samples(film) {
  if (!LITE) return null;
  const bench = new THREE.Scene();
  const spot = new THREE.SpotLight();
  spot.castShadow = true;
  spot.map = white;
  bench.add(spot, spot.target, new THREE.HemisphereLight(), new THREE.PointLight()); // the last is the light on whatever is in hand
  const cut = { alphaTest: 0.5, alphaToCoverage: true };
  const metals = [shiny({}), film(shiny({ transparent: true }))];
  for (const m of metals) m.envMap = blankEnv(white);
  for (const m of [matte({}), matte(cut), printMaterial(matte(cut)), matte({ transparent: true }), matte({ emissiveMap: white }), matte({ emissiveMap: white, ...cut }), ...metals]) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), m);
    mesh.receiveShadow = true;
    bench.add(mesh);
  }
  return bench;
}
