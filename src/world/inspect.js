import * as THREE from 'three';
import gsap from 'gsap';
import { LITE, REDUCED, dur } from '../config.js';
import { sfx } from '../ui/ambience.js';

// In the scene from the start: adding a light later rebuilds every shader
export function heldLights(scene) {
  const key = new THREE.PointLight('#fff0d8', 0, 4, 1.3);
  const rim = new THREE.PointLight('#c4ccd0', 0, 2.5, 1.2);
  scene.add(key);
  if (!LITE) scene.add(rim);
  return { key, rim };
}

// Close inspection, the way survival games do it: the bag unzips, what was
// inside comes out to the camera, the room goes dark, and you can turn it over.
export function createInspector({ scene, touch }, rig, light, kits, { key, rim }) {

  // A sheet of darkness between the object and the board
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ color: '#030302', transparent: true, opacity: 0, depthWrite: false }));
  veil.renderOrder = 5;
  veil.visible = false;
  scene.add(veil);
  const shiny = (kit, held) => kit.contents.traverse(({ material: m }) => { if (m) m.userData.held = held; });

  const hand = { yaw: 0, pitch: 0, vy: 0, vp: 0, dy: 0, dp: 0, zoom: 1 };
  let active = null;
  let ready = false;
  let grabbed = false;

  // Where the object should float, in the bag's own space
  function pose(kit, frame, inset) {
    const spot = rig.hold(frame, inset, frame.z * 0.42);
    const scale = Math.min((spot.h * kit.fill) / kit.size[1], (spot.w * kit.fill) / kit.size[0]);
    kit.item.group.updateWorldMatrix(true, false);
    const at = kit.item.group.worldToLocal(new THREE.Vector3(spot.x, spot.y, spot.z));
    return { spot, scale, at };
  }

  function lights(spot, on, tl, when) {
    if (on) {
      veil.visible = true;
      veil.position.set(spot.x, spot.y, Math.max(0.75, spot.z - 0.85));
      key.position.set(spot.x - 1.1, spot.y + 1.3, spot.z + 1.7);
      rim.position.set(spot.x + 1.6, spot.y + 0.5, spot.z - 0.9);
    }
    tl.to(key, { intensity: on ? active.key : 0, duration: dur(0.7) }, when)
      .to(veil.material, { opacity: on ? 0.76 : 0, duration: dur(on ? 0.9 : 0.45), onComplete: () => { veil.visible = on; } }, when)
      .to(rim, { intensity: on ? 5 : 0, duration: dur(0.7) }, when);
  }

  function open(id, frame, inset) {
    const kit = kits[id];
    const p = pose(kit, frame, inset);
    const c = kit.contents;
    if (active === kit) {
      // Window resized, or asked again: just re-centre
      if (ready) {
        gsap.to(c.position, { x: p.at.x, y: p.at.y, z: p.at.z, duration: dur(0.4) });
        gsap.to(c.scale, { x: p.scale, y: p.scale, z: p.scale, duration: dur(0.4) });
        key.position.set(p.spot.x - 1.1, p.spot.y + 1.3, p.spot.z + 1.7);
      }
      return;
    }
    close();
    active = kit;
    ready = false;
    Object.assign(hand, { yaw: 0, pitch: 0, vy: 0, vp: 0, dy: 0, dp: 0, zoom: 1 });
    kit.tl?.kill();
    touch(4);
    const tilt = -kit.item.group.rotation.z;
    const tl = kit.tl = gsap.timeline({ onComplete: () => { ready = true; } });
    shiny(kit, true);
    tl.to(kit.slider.position, { x: kit.slide, duration: 0.5, ease: 'power1.inOut' }, 0.75)
      .to(kit.mouth, { k: 1, duration: 0.5, ease: 'power2.out', onUpdate: () => kit.film.open(kit.mouth.k) }, 1.1)
      .to(c.position, { x: 0, y: kit.item.h * 0.5 + kit.size[1] * 0.3, duration: 0.6, ease: 'power2.inOut' }, 1.4)
      .to(c.rotation, { z: tilt, duration: 0.6 }, 1.4)
      .to(c.position, { x: p.at.x, y: p.at.y, z: p.at.z, duration: 0.95, ease: 'power3.inOut' }, 1.95)
      .to(c.scale, { x: p.scale, y: p.scale, z: p.scale, duration: 0.95, ease: 'power3.inOut' }, 1.95)
      .call(() => active === kit && light.to({ level: 0.8, fill: 0.24 }, 0.9), null, 2.0)
      .call(() => sfx('zip', { volume: 0.7 }), null, 0.75)
      .call(() => sfx('crinkle', { volume: 0.7 }), null, 1.15)
      .call(() => sfx('rustle', { volume: 0.6 }), null, 1.95);
    kit.onOpen(tl, 1.95);
    if (kit.spin) tl.fromTo(hand, { yaw: 0 }, { yaw: Math.PI * 2 + 0.45, pitch: 0.16, duration: 1.7, ease: 'power2.out', onUpdate: () => turnTo(kit) }, 2.0);
    lights(p.spot, true, tl, 2.0);
    if (REDUCED) tl.progress(1);
  }

  function close() {
    const kit = active;
    if (!kit) return;
    active = null;
    ready = false;
    kit.tl?.kill();
    shiny(kit, false);
    touch(2);
    const c = kit.contents;
    const { x, y, z, rz } = kit.home;
    const tl = kit.tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    // Wind the turn back to the nearest full circle before it goes away
    c.rotation.y = Math.atan2(Math.sin(c.rotation.y), Math.cos(c.rotation.y));
    kit.film.open(kit.mouth.k);
    tl.to(c.position, { x: 0, y: kit.item.h * 0.5 + kit.size[1] * 0.3, z, duration: 0.45 }, 0)
      .to(c.rotation, { x: 0, y: 0, z: rz, duration: 0.45 }, 0)
      .to(c.scale, { x: 1, y: 1, z: 1, duration: 0.45 }, 0)
      .to(c.position, { x, y, duration: 0.4 }, 0.45)
      .to(kit.mouth, { k: 0, duration: 0.35, onUpdate: () => kit.film.open(kit.mouth.k) }, 0.8)
      .to(kit.slider.position, { x: -kit.slide, duration: 0.35 }, 0.95)
      .call(() => sfx('crinkle', { volume: 0.5 }), null, 0.35)
      .call(() => sfx('zipShut', { volume: 0.55, rate: 1.4 }), null, 0.95);
    kit.onClose(tl, 0.1);
    lights(null, false, tl, 0);
    if (REDUCED) tl.progress(1);
  }

  function turnTo(kit) {
    kit.contents.rotation.y = hand.yaw;
    kit.contents.rotation.x = hand.pitch;
  }

  return {
    open, close,
    holding: () => active,
    isReady: () => ready,
    grab: (on) => { grabbed = on; },
    turn(dx, dy) {
      if (!ready) return;
      hand.dy += dx * 0.011;
      hand.dp += dy * 0.011;
    },
    zoom(k) {
      if (!ready) return;
      const s = active.contents.scale.x;
      const next = THREE.MathUtils.clamp(hand.zoom * k, 0.7, 1.7);
      active.contents.scale.setScalar((s / hand.zoom) * next);
      hand.zoom = next;
      touch();
    },
    next() {
      if (!ready || !active.next) return;
      sfx('page', { volume: 0.6, rate: 1.15 });
      active.next();
    },
    warm: (on) => { veil.visible = on; },
    tick(_, dt) {
      if (!ready || !active) return;
      // Speeds are per second, so it feels the same on any display
      const pushed = hand.dy !== 0 || hand.dp !== 0;
      if (pushed) {
        const k = 1 - Math.exp(-dt * 18);
        hand.vy += (hand.dy / dt - hand.vy) * k;
        hand.vp += (hand.dp / dt - hand.vp) * k;
      }
      const moving = pushed || Math.abs(hand.vy) + Math.abs(hand.vp) > 0.02;
      hand.yaw += pushed ? hand.dy : hand.vy * dt;
      hand.pitch = THREE.MathUtils.clamp(hand.pitch + (pushed ? hand.dp : hand.vp * dt), -1.2, 1.2);
      hand.dy = hand.dp = 0;
      // Weighty: coasts to a stop after the hand lets go
      const drag = Math.exp(-dt * (grabbed ? 22 : 3.6));
      hand.vy *= drag;
      hand.vp *= drag;
      let settling = false;
      if (active.limit) {
        // Loose photos only tip; they fall back square when released
        hand.yaw = THREE.MathUtils.clamp(hand.yaw, -active.limit, active.limit);
        hand.pitch = THREE.MathUtils.clamp(hand.pitch, -active.limit, active.limit);
        if (!grabbed) {
          const back = Math.exp(-dt * 5);
          hand.yaw *= back;
          hand.pitch *= back;
          settling = Math.abs(hand.yaw) + Math.abs(hand.pitch) > 0.002;
        }
      }
      if (moving || settling || grabbed) {
        turnTo(active);
        touch();
      }
    }
  };
}
