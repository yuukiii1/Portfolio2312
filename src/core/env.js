import * as THREE from 'three';
import { baked } from './bake.js';

// Reflections, worked out in advance by three's PMREMGenerator and stored as a
// picture: six faces across, one row for each step of blur. Brightness runs far
// past white, so it is squeezed into 8 bits on the way in and let out here.
const SIZE = 128;
const TOP = 44;
const BEND = 4;
const STEPS = 7; // three blurs in six; it counts one fewer for a cube that was loaded
const rowOf = (k) => SIZE * 2 - (SIZE * 2) / 2 ** k;

// Development only: used by /?bake
export function bakeEnv(renderer, room) {
  const cube = new THREE.PMREMGenerator(renderer).fromScene(room, 0.04, 0.1, 100, { size: SIZE }).texture;
  const levels = cube.mipmaps.length || STEPS;
  const [w, h] = [SIZE * 6, SIZE * 2];
  const flat = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  // Loaded cubes are read mirrored in x, so it is written that way round
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: cube } }, depthTest: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform samplerCube t;
      void main(){
        vec2 p = floor(gl_FragCoord.xy);
        float size = ${SIZE}., row = 0., lod = 0.;
        for (int i = 0; i < ${STEPS - 1}; i++) { if (p.y < row + size) break; row += size; size *= .5; lod += 1.; }
        float face = floor(p.x / size);
        if (face > 5.) { gl_FragColor = vec4(0.); return; }
        vec2 s = (vec2(p.x - face * size, p.y - row) + .5) / size * 2. - 1.;
        vec3 d = face < .5 ? vec3(1., -s.y, -s.x) : face < 1.5 ? vec3(-1., -s.y, s.x) : face < 2.5 ? vec3(s.x, 1., s.y)
          : face < 3.5 ? vec3(s.x, -1., -s.y) : face < 4.5 ? vec3(s.x, -s.y, 1.) : vec3(-s.x, -s.y, -1.);
        gl_FragColor = textureLod(t, d * vec3(-1., 1., 1.), min(lod, ${levels - 1}.));
      }`
  }));
  quad.frustumCulled = false;
  renderer.setRenderTarget(flat);
  renderer.render(quad, new THREE.Camera());
  const half = new Uint16Array(w * h * 4);
  renderer.readRenderTargetPixels(flat, 0, 0, w, h, half);
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const x = c.getContext('2d');
  const out = x.createImageData(w, h);
  let brightest = 0;
  half.forEach((v, i) => {
    const light = THREE.DataUtils.fromHalfFloat(v);
    if (i % 4 < 3) brightest = Math.max(brightest, light);
    out.data[i] = i % 4 === 3 ? 255 : Math.round(255 * Math.min(1, Math.max(0, light / TOP)) ** (1 / BEND));
  });
  x.putImageData(out, 0, 0);
  return { canvas: c, note: `reflections: ${levels} steps, brightest ${brightest.toFixed(1)}` };
}

// Something of the same shape, so shaders that reflect can be built before the
// real one has arrived
export function blankEnv(face) {
  const t = new THREE.CubeTexture(Array(6).fill(face));
  t.mipmaps = Array.from({ length: STEPS - 1 }, () => ({ width: SIZE, image: Array(6).fill(face) }));
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.isPMREMTexture = true;
  return t;
}

export function makeEnv() {
  const img = baked('env');
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
  const x = c.getContext('2d', { willReadFrequently: true });
  // Files are opened upside down for the graphics card; turn this one back
  x.scale(1, -1);
  x.drawImage(img, 0, -c.height);
  const { data } = x.getImageData(0, 0, c.width, c.height);
  const table = Uint16Array.from({ length: 256 }, (_, b) => THREE.DataUtils.toHalfFloat((b / 255) ** BEND * TOP));
  const one = THREE.DataUtils.toHalfFloat(1);
  const faces = (k) => Array.from({ length: 6 }, (_, f) => {
    const n = SIZE / 2 ** k;
    const out = new Uint16Array(n * n * 4);
    for (let j = 0; j < n; j++) {
      const from = ((rowOf(k) + j) * c.width + f * n) * 4;
      for (let i = 0; i < n * 4; i++) out[j * n * 4 + i] = i % 4 === 3 ? one : table[data[from + i]];
    }
    return new THREE.DataTexture(out, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  });
  const t = new THREE.CubeTexture(faces(0), THREE.CubeReflectionMapping, undefined, undefined, THREE.LinearFilter, THREE.LinearMipmapLinearFilter, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mipmaps = Array.from({ length: STEPS - 1 }, (_, k) => ({ width: SIZE, image: faces(k + 1) }));
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.generateMipmaps = false;
  t.isPMREMTexture = true;
  t.needsUpdate = true;
  return t;
}
