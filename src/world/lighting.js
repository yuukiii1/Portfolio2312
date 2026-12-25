import * as THREE from 'three';
import gsap from 'gsap';
import { makeFlies } from './flies.js';
import { makeLamp } from './lamp.js';
import { baked } from '../core/bake.js';
import { toTexture } from '../core/assets.js';
import { sfx } from '../ui/ambience.js';
import { HOME_LAMP, LAMP_AT, LAMP_THROW, LIGHT, LITE, REDUCED, dur } from '../config.js';

const DECAY = 0.35; // enamel shades even out the falloff; bare bulbs would be 2
const POWER = 11;

// A tired bulb: a quick double stutter, then a second or more of calm, so there
// are never three flashes in any second. Steps are [seconds from start, brightness].
const DIP = [[0, 0.42], [0.04, 0.95], [0.13, 0.55], [0.18, 1.06], [0.23, 1]];
const CALM = 1; // shortest rest between stutters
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

// One lamp. Its light starts at the filament and leaves through the mouth of
// the shade, so nothing above the rim is lit by it.
export function buildLighting(stage) {
  const { scene } = stage;
  const lamp = { ...HOME_LAMP, level: 0, fill: 0 };
  const mains = { v: 1 }; // the wall switch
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
  // Dust in the light, starting exactly at the rim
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
    // A dying bulb ticks as its filament dips
    if (dip < 0.7 !== dipped) {
      dipped = !dipped;
      if (dipped && mains.v > 0.5 && api.facing > 0) sfx('flick', { volume: 0.55 * api.facing * Math.min(1, lamp.level), spread: 0.12 });
    }
    const hum = REDUCED ? 1 : dip * (1 + Math.sin(t * 13) * 0.012 + Math.sin(t * 37.7) * 0.008);
    // The camcorder stops down: the lamp would drown out everything else
    const on = lamp.level * mains.v * hum * (1 - 0.72 * stage.lens.night);
    if (flies) {
      flies.tick(t, eye, on);
      const { x, y, amount } = flies.lens;
      stage.lens.set('fly', x, y, amount * Math.min(1, on) * api.facing);
    }
    // The head tips a little towards what is being looked at, light and all
    spot.target.position.set(rest.x + (lamp.x - rest.x) * 0.22, rest.y + (lamp.y - rest.y) * 0.22, 0);
    aim.copy(spot.target.position).sub(at).normalize();
    head.group.quaternion.copy(swing.setFromUnitVectors(axis, aim));
    spot.intensity = POWER * on;
    spot.color.lerpColors(plain, cool, lamp.cool);
    fill.intensity = Math.max(lamp.fill * (0.28 + 0.72 * mains.v), stage.lens.night * (0.6 + 2.6 * (1 - mains.v))); // the camera sees more than we do
    head.set(Math.min(1.1, on));
    beamMat.uniforms.power.value = Math.min(1.1, on);
    for (const m of gloss) m.envMapIntensity = m.userData.held ? 0.55 : 0.45 * Math.min(1, on);
  }

  const api = {
    // The mains sagging while something shorts. Slow enough never to strobe
    brownout: () => gsap.timeline({ onStart: () => sfx('sag', { volume: 0.8 }) })
      .to(mains, { v: 0.55, duration: 0.06 }).to(mains, { v: 0.95, duration: 0.12 }, 0.36)
      .to(mains, { v: 0.28, duration: 0.05 }, 0.82).to(mains, { v: 0.8, duration: 0.16 }, 1.18),
    lamp, tick, gloss, at,
    // Contacts bounce as it strikes; the filament cools more slowly than it lights
    power(on) {
      gsap.killTweensOf(mains);
      if (on) sfx('strike', { volume: 0.7, after: 40 });
      if (REDUCED) mains.v = on ? 1 : 0;
      else if (!on) gsap.to(mains, { v: 0, duration: 0.22, ease: 'power2.out' });
      else gsap.timeline().to(mains, { v: 0.7, duration: 0.04 }).to(mains, { v: 0.15, duration: 0.09 }).to(mains, { v: 1, duration: 0.28, ease: 'power2.out' }, '+=0.07');
    },
    facing: 1, // 0 once the camera has turned away from the lamp
    covered: () => flies?.lens.amount || 0,
    get on() { return spot.intensity / POWER; },
    // How hard the lamp must work to show this spot as clearly as the centre
    levelAt: (x, y) => THREE.MathUtils.clamp(strength(rest.x, rest.y) / strength(x, y), 0.7, 2),
    to(target, d = 1.5) {
      stage.touch(dur(d));
      return gsap.to(lamp, { ...target, duration: dur(d), ease: 'power2.inOut', overwrite: true });
    }
  };
  return api;
}
