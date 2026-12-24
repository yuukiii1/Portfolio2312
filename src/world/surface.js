import * as THREE from 'three';
import * as T from './textures.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';

// Relief shared by every sheet. Clones reuse one upload; only the crop differs.
let base = null;
export function paperRelief(w, h) {
  base ||= toTexture(baked('paperHeight'), false);
  const t = base.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w / 2.2, h / 2.2);
  t.offset.set(T.rnd(), T.rnd());
  return t;
}

// Lets a material fade between a black-and-white print and full colour
export function printMaterial(material, colour = 0) {
  const sat = { value: colour };
  material.userData.sat = sat;
  material.onBeforeCompile = (s) => {
    s.uniforms.uSat = sat;
    s.fragmentShader = `uniform float uSat;\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.2126, .7152, .0722))), diffuseColor.rgb, uSat);`);
  };
  material.customProgramCacheKey = () => 'print';
  return material;
}
