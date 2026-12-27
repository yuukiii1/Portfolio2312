import * as THREE from 'three';
import gsap from 'gsap';
import { makeFlies } from './flies.js';
import { makeLamp } from './lamp.js';
import { baked } from '../core/bake.js';
import { toTexture } from '../core/assets.js';
import { sfx } from '../ui/ambience.js';
import { HOME_LAMP, LAMP_AT, LAMP_THROW, LIGHT, LITE, REDUCED, dur } from '../config.js';

const DECAY = 0.35;
const POWER = 11;

const DIP = [[0, 0.42], [0.04, 0.95], [0.13, 0.55], [0.18, 1.06], [0.23, 1]];
const CALM = 1;
// dodgy bulb effect
export function makeFlicker(least, spread) {
  let next = least + 1;
  return (t) => {
    if (t < next) return 1;
    const since = t - next;
    if (since > 0.25) {
      next = t + Math.max(CALM, least) + Math.random() * spread;
      return 1;
    }
    return DIP.findLast(([at]) => since >= at)[1];
  };
}

// one lamp to rule them all
export function buildLighting(stage) {
  const { scene } = stage;
  const lamp = { ...HOME_LAMP, level: 0, fill: 0 };
  const mains = { v: 1 };
  const at = new THREE.Vector3(...LAMP_AT);
  const rest = new THREE.Vector3(HOME_LAMP.x, HOME_LAMP.y, 0);
  const axis = rest.clone().sub(at).normalize();

  const spot = new THREE.SpotLight(LIGHT.cool, 0, 0, LAMP_THROW[0], 0.08, DECAY);
  spot.position.copy(at);
  spot.castShadow = true;
  spot.map = toTexture(baked('lampThrow'), false);
  spot.shadow.mapSize.setScalar(LITE ? 1536 : 4096);
  spot.shadow.camera.near = 0.5;
  spot.shadow.camera.far = 34;
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  spot.shadow.radius = 3;
  const fill = new THREE.HemisphereLight(...LIGHT.bounce, 0);
  scene.add(spot, spot.target, fill);

  // the spotlight for projects
  const shine = new THREE.SpotLight('#ffffff', 0, 0, 0.2, 1, DECAY);
  const HUNG = [0, 1.6, 6];
  scene.add(shine, shine.target);
  const pick = { level: 0 };

  const head = makeLamp();
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { power: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform float power; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float e=pow(clamp(abs(dot(normalize(vN),normalize(vV))),1e-4,1.),2.2);
      gl_FragColor=vec4(vec3(1.,.84,.58)*e*pow(clamp(vUv.y,1e-4,1.),2.6)*.045*power,1.); }`
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 3.1, 4.2, 64, 1, true), beamMat);
  beam.position.y = -2.16;
  head.group.add(beam);
  head.group.position.copy(at);
  const flies = REDUCED ? null : makeFlies(2, scene, at);
  scene.add(head.group);

  const flicker = makeFlicker(1.4, 2.8);
  const gloss = [];
  const aim = new THREE.Vector3();
  const swing = new THREE.Quaternion();
  const [cool, plain] = [new THREE.Color(LIGHT.cool), new THREE.Color('#fff3e4').multiplyScalar(0.8)];
  const strength = (x, y) => {
    const d = Math.hypot(x - at.x, y - at.y, at.z);
    return (at.z / d) * d ** -DECAY;
  };

  let dipped = false;
  function tick(t, eye) {
    const dip = REDUCED ? 1 : flicker(t);
    if (dip < 0.7 !== dipped) {
      dipped = !dipped;
      if (dipped && mains.v > 0.5 && api.facing > 0) sfx('flick', { volume: 0.55 * api.facing * Math.min(1, lamp.level), spread: 0.12 });
    }
    const hum = REDUCED ? 1 : dip * (1 + Math.sin(t * 13) * 0.012 + Math.sin(t * 37.7) * 0.008);
    const on = lamp.level * mains.v * hum * (1 - 0.72 * stage.lens.night);
    if (flies) {
      flies.tick(t, eye, on);
      const { x, y, amount } = flies.lens;
      stage.lens.set('fly', x, y, amount * Math.min(1, on) * api.facing);
    }
    spot.target.position.set(rest.x + (lamp.x - rest.x) * 0.22, rest.y + (lamp.y - rest.y) * 0.22, 0);
    aim.copy(spot.target.position).sub(at).normalize();
    head.group.quaternion.copy(swing.setFromUnitVectors(axis, aim));
    spot.intensity = POWER * on;
    shine.intensity = POWER * 0.5 * pick.level * mains.v * (1 - 0.72 * stage.lens.night);
    spot.color.lerpColors(plain, cool, lamp.cool);
    fill.intensity = Math.max(lamp.fill * (0.28 + 0.72 * mains.v), stage.lens.night * (0.6 + 2.6 * (1 - mains.v)));
    head.set(Math.min(1.1, on));
    beamMat.uniforms.power.value = Math.min(1.1, on);
    for (const m of gloss) m.envMapIntensity = m.userData.held ? 0.55 : 0.45 * Math.min(1, on);
  }

  const api = {
    brownout: () => gsap.timeline({ onStart: () => sfx('sag', { volume: 0.8 }) })
      .to(mains, { v: 0.55, duration: 0.06 }).to(mains, { v: 0.95, duration: 0.12 }, 0.36)
      .to(mains, { v: 0.28, duration: 0.05 }, 0.82).to(mains, { v: 0.8, duration: 0.16 }, 1.18),
    lamp, tick, gloss, at,
    shine(item, spread = 0.95) {
      stage.touch(dur(0.5));
      gsap.to(pick, { level: item ? 1 : 0, duration: dur(0.35), overwrite: true });
      if (!item) return;
      const to = item.group.position;
      const sweep = dur(pick.level > 0.05 ? 0.3 : 0);
      gsap.to(shine.target.position, { x: to.x, y: to.y, z: 0, duration: sweep, overwrite: true });
      gsap.to(shine.position, { x: to.x + HUNG[0], y: to.y + HUNG[1], z: HUNG[2], duration: sweep, overwrite: true });
      gsap.to(shine, { angle: Math.atan2(Math.hypot(item.w, item.h) * spread, Math.hypot(...HUNG)), duration: sweep, overwrite: true });
    },
    power(on) {
      gsap.killTweensOf(mains);
      if (on) sfx('strike', { volume: 0.7, after: 40 });
      if (REDUCED) mains.v = on ? 1 : 0;
      else if (!on) gsap.to(mains, { v: 0, duration: 0.22, ease: 'power2.out' });
      else gsap.timeline().to(mains, { v: 0.7, duration: 0.04 }).to(mains, { v: 0.15, duration: 0.09 }).to(mains, { v: 1, duration: 0.28, ease: 'power2.out' }, '+=0.07');
    },
    facing: 1,
    covered: () => flies?.lens.amount || 0,
    get on() { return spot.intensity / POWER; },
    levelAt: (x, y) => THREE.MathUtils.clamp(strength(rest.x, rest.y) / strength(x, y), 0.7, 2),
    to(target, d = 1.5) {
      stage.touch(dur(d));
      return gsap.to(lamp, { ...target, duration: dur(d), ease: 'power2.inOut', overwrite: true });
    }
  };
  return api;
}
