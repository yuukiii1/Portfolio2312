import './shaders.js';
import * as THREE from 'three';
import { DepthOfFieldEffect,
  EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect,
  NoiseEffect, ToneMappingEffect, ToneMappingMode, BlendFunction
} from 'postprocessing';
import { LensEffect } from './lens.js';
import { MotionBlurEffect } from './motionblur.js';
import { LITE, PHONE, REDUCED, WEAK, gl } from '../config.js';
import { setAnisotropy } from './assets.js';

const MAPS = ['map', 'bumpMap', 'roughnessMap', 'emissiveMap', 'alphaMap', 'clearcoatMap'];

// Renderer, post chain, frame loop, and the quality governor.
export function createStage(canvas, camera) {
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl || undefined, alpha: false, antialias: false, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV && location.search.includes('shaders'); // checking stalls the page
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  setAnisotropy(renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050504');

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: LITE && !PHONE ? 2 : 4 });
  composer.addPass(new RenderPass(scene, camera));
  // Focus pull. Off, and free, whenever everything in shot is at one distance.
  const focus = { at: 10, range: 4, blur: 0 };
  const dof = LITE ? null : new DepthOfFieldEffect(camera, { focusDistance: 10, focusRange: 4, bokehScale: 0, resolutionScale: 0.5 });
  const dofPass = dof && new EffectPass(camera, dof);
  if (dofPass) composer.addPass(dofPass);
  if (!REDUCED && !LITE) composer.addPass(new EffectPass(camera, new MotionBlurEffect(camera, 13)));
  const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY });
  noise.blendMode.opacity.value = 0.03; // enough to keep dark ramps from banding, too little to see
  const lens = new LensEffect();
  // One merged pass: bloom only catches the bulb, the rest is grading
  composer.addPass(new EffectPass(
    camera,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.35, intensity: 0.8, radius: 0.72 }),
    lens,
    new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    new VignetteEffect({ darkness: 0.6, offset: 0.25 }),
    noise
  ));

  // Weak graphics start at a size they can keep up with, whatever the screen
  let ratio = Math.min(2, Math.max(1.25, devicePixelRatio * 1.25));
  if (LITE) ratio = Math.min(devicePixelRatio, PHONE ? 1.5 : 1);
  if (WEAK) ratio = Math.min(ratio, Math.max(0.7, Math.sqrt(1.3e6 / (innerWidth * innerHeight))));
  const view = { w: 1, h: 1 };
  function resize() {
    view.w = innerWidth;
    view.h = innerHeight;
    renderer.setPixelRatio(ratio);
    composer.setSize(view.w, view.h);
    camera.aspect = view.w / view.h;
    camera.updateProjectionMatrix();
  }

  // Shadows only re-render while something is moving
  let shadowsUntil = 0;
  const touch = (seconds = 0.1) => {
    shadowsUntil = Math.max(shadowsUntil, performance.now() + seconds * 1000 + 120);
  };

  let once = false;
  let spare = false; // focus blur given up for speed
  const ticks = [];
  let last = 0;
  let slow = 0;
  let samples = 0;
  let settled = 0;
  let time = 0;
  let stirred = 0; // when somebody last did something
  let drawn = 0;
  for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchmove', 'padinput', 'hashchange']) {
    addEventListener(type, () => { stirred = performance.now(); }, { capture: true, passive: true });
  }
  // When the picture is to change size. Done before drawing, because it wipes the
  // screen, and between movements if one ends soon, because it can be seen
  let stale = 0;
  function frame(now) {
    if (stale && (now > shadowsUntil || now - stale > 2500)) {
      resize();
      stale = 0;
      settled = now + 700;
    }
    // Fast screens need not draw a still room 144 times a second
    if (now - stirred > 5000 && now > shadowsUntil && now - drawn < 12) return;
    drawn = now;
    const raw = (now - last) / 1000;
    last = now;
    const dt = Math.min(raw, 0.05);
    time += dt;
    for (const fn of ticks) fn(time, dt);
    if (dof) {
      dofPass.enabled = !spare && focus.blur > 0.03;
      dof.cocMaterial.focusDistance = focus.at;
      dof.cocMaterial.focusRange = focus.range;
      dof.bokehScale = focus.blur;
    }
    renderer.shadowMap.needsUpdate = once || now < shadowsUntil;
    once = false;
    composer.render(dt);

    // Govern resolution: if a stretch of frames runs under ~45fps, render fewer pixels
    if (raw < 0.2 && now > settled) {
      samples++;
      if (raw > 0.022) slow++;
      if (samples === 50) {
        if (slow > 25) {
          // Give up the least visible thing first
          if (ratio > 1) ratio = Math.max(1, ratio - 0.25);
          else if (composer.multisampling > 0) composer.multisampling = 0;
          else if (dof && !spare) spare = true;
          else ratio = Math.max(0.7, ratio - 0.15);
          stale = now;
          settled = Infinity;
        }
        samples = slow = 0;
      }
    }
  }

  // The passes hide their materials inside each other. Find them all and start
  // them now, so they build while the room is being put together.
  function prepareLens() {
    const found = new Set();
    const seen = new Set();
    const dig = (o, depth) => {
      if (!o || typeof o !== 'object' || seen.has(o) || depth > 5) return;
      seen.add(o);
      dig(o.fullscreenMaterial, depth);
      if (o.isMaterial) return o !== shown && found.add(o);
      if (o.isObject3D || o.isTexture || o.isWebGLRenderTarget || o === renderer) return;
      for (const v of Array.isArray(o) ? o : o instanceof Map ? o.values() : Object.values(o)) dig(v, depth + 1);
    };
    const shown = composer.passes.at(-1).fullscreenMaterial;
    dig(composer.passes.slice(1), 0);
    const bench = new THREE.Scene();
    const quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    quad.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    for (const m of found) bench.add(new THREE.Mesh(quad, m));
    // The last pass writes to the screen, which needs a different shader
    const last = new THREE.Scene();
    last.add(new THREE.Mesh(quad, shown));
    const screen = renderer.compileAsync(last, camera);
    renderer.setRenderTarget(composer.inputBuffer);
    const inside = renderer.compileAsync(bench, camera);
    renderer.setRenderTarget(null);
    return Promise.all([screen, inside]);
  }
  const lensReady = prepareLens();

  return {
    renderer, scene, view, resize, touch,
    lens, focus,
    // Build every shader at once, off the main thread where the browser can,
    // against the buffer it will really be drawn to
    async compile(bench = scene) {
      // Shadows are drawn with materials of their own; stand-ins get those built too
      const casts = new THREE.Group();
      const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      for (const Kind of [THREE.MeshDepthMaterial]) {
        const cut = { map: blank, alphaTest: 0.5 };
        for (const look of [
          { side: THREE.BackSide }, { side: THREE.DoubleSide }, { side: THREE.DoubleSide, map: blank },
          { side: THREE.DoubleSide, ...cut }, { side: THREE.FrontSide, ...cut }
        ]) casts.add(new THREE.Mesh(new THREE.PlaneGeometry(), new Kind(look)));
      }
      bench.add(casts);
      renderer.setRenderTarget(composer.inputBuffer);
      const ready = renderer.compileAsync(bench, camera);
      renderer.setRenderTarget(null);
      bench.remove(casts);
      await Promise.all([ready, lensReady]);
    },
    // Send the pictures over a few at a time, so the loader keeps moving
    async upload() {
      const maps = new Set();
      scene.traverse(({ material }) => {
        for (const m of [material].flat()) for (const k of MAPS) if (m?.[k]) maps.add(m[k]);
      });
      let began = performance.now();
      for (const map of maps) {
        renderer.initTexture(map);
        if (performance.now() - began < 10) continue;
        await new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });
        began = performance.now();
      }
    },
    // Exchanges thumbnails for the real pictures, a few milliseconds at a time.
    // `next` hands over [old, new]; carries on until `full` and nothing is left
    async sharpen(next, full) {
      const users = new Map();
      const note = (t) => t?.image && users.set(t.image, (users.get(t.image) || new Set()).add(t));
      scene.traverse((o) => {
        note(o.isLight && o.map);
        for (const m of [o.material].flat()) for (const k of MAPS) note(m?.[k]);
      });
      let over = false;
      full.then(() => { over = true; });
      const breath = () => new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });
      for (;;) {
        const last = over;
        const began = performance.now();
        for (let pair; performance.now() - began < 7 && (pair = next());) {
          const [was, now] = pair;
          const list = users.get(was);
          if (!list) continue;
          // A different size needs new room on the card, so let go of the old first
          for (const t of list) t.dispose();
          const flip = !(window.ImageBitmap && now instanceof ImageBitmap);
          for (const t of list) {
            t.image = now;
            t.flipY = flip;
            t.needsUpdate = true;
            renderer.initTexture(t);
          }
          users.delete(was);
          users.set(now, list);
          was.close?.();
        }
        touch();
        if (last && performance.now() - began < 7) return;
        await breath();
      }
    },
    // Gets part of the scene ready for a different set of lamps without holding
    // up the board: a little at a time, and never waiting on the graphics card
    async prepare(parts, lights, pause) {
      const share = new THREE.MeshDistanceMaterial();
      const casts = new THREE.Mesh(new THREE.PlaneGeometry(), share);
      const waiting = [];
      const start = (batch) => {
        lights.forEach((l) => { l.visible = true; });
        renderer.setRenderTarget(composer.inputBuffer);
        for (const o of batch) waiting.push(renderer.compileAsync(o, camera, scene));
        renderer.setRenderTarget(null);
        lights.forEach((l) => { l.visible = false; });
      };
      // One of each material, in handfuls: a whole group at once froze the board
      // for a moment, and each switch of lamps makes the next frame check every surface
      const known = new Set();
      const all = [casts];
      for (const o of parts) {
        o.traverse((m) => {
          const key = m.isMesh && !Array.isArray(m.material) && `${m.material.uuid}${m.receiveShadow}`;
          if (!m.isMesh || known.has(key)) return;
          if (key) known.add(key);
          all.push(m);
        });
      }
      while (all.length) {
        await pause();
        start(all.splice(0, 5));
      }
      await Promise.all(waiting);
      const maps = new Set();
      for (const o of parts) o.traverse(({ material: m }) => { for (const k of MAPS) if (m?.[k]) maps.add(m[k]); });
      for (const map of maps) {
        await pause();
        renderer.initTexture(map);
      }
    },
    pulse: () => { once = true; },
    onTick: (fn) => ticks.push(fn),
    start() {
      touch(1);
      last = performance.now();
      renderer.setAnimationLoop(frame);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat().filter(Boolean)) {
          m.map?.dispose();
          m.bumpMap?.dispose();
          m.dispose();
        }
      });
      composer.dispose();
      renderer.dispose();
    }
  };
}
