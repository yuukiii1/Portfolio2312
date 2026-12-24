import * as THREE from 'three';

// Look around by moving the phone. Reads how far it has turned since it was
// last centred and hands that to the camera, which does the easing.
const SIDE = THREE.MathUtils.degToRad(58); // far enough to find the door
const TALL = THREE.MathUtils.degToRad(26);
const FLAT = THREE.MathUtils.degToRad(62); // steeper than this, compass heading means little
const NOTICE = THREE.MathUtils.degToRad(5);
const UPRIGHT = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2); // out of the back of the phone, not the top
const Z = new THREE.Vector3(0, 0, 1);

export function createGyro(rig, onState) {
  const Sensor = window.DeviceOrientationEvent;
  // Browsers only share motion with secure pages
  const supported = Boolean(Sensor) && isSecureContext && navigator.maxTouchPoints > 0;
  const euler = new THREE.Euler();
  const now = new THREE.Quaternion();
  const turned = new THREE.Quaternion();
  const base = new THREE.Quaternion();
  const ahead = new THREE.Vector3();
  const zero = { yaw: 0, pitch: 0, flat: false };
  const mark = { yaw: 0, pitch: 0 };
  let on = false;
  let centred = false;
  let used = false;

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const heading = (q) => {
    ahead.set(0, 0, -1).applyQuaternion(q);
    return { yaw: Math.atan2(-ahead.x, -ahead.z), pitch: Math.asin(THREE.MathUtils.clamp(ahead.y, -1, 1)) };
  };

  function read(e) {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    const rad = THREE.MathUtils.degToRad;
    const screenTurn = rad(screen.orientation?.angle ?? window.orientation ?? 0);
    euler.set(rad(e.beta), rad(e.alpha), -rad(e.gamma), 'YXZ');
    now.setFromEuler(euler).multiply(UPRIGHT).multiply(turned.setFromAxisAngle(Z, -screenTurn));
    if (!centred) {
      centred = true;
      const h = heading(now);
      // Lying down or held flat: measure against the starting pose instead
      zero.flat = Math.abs(h.pitch) > FLAT;
      base.copy(now).invert();
      Object.assign(zero, zero.flat ? { yaw: 0, pitch: 0 } : h);
      Object.assign(mark, { yaw: 0, pitch: 0 });
    }
    const h = heading(zero.flat ? now.premultiply(base) : now);
    if (Math.abs(h.pitch) > 1.45) return; // straight up or down has no heading
    let yaw = wrap(h.yaw - zero.yaw);
    let pitch = h.pitch - zero.pitch;
    // Turning past the limit moves the centre along, so turning back responds at once
    if (Math.abs(yaw) > SIDE) {
      zero.yaw = wrap(zero.yaw + yaw - Math.sign(yaw) * SIDE);
      yaw = Math.sign(yaw) * SIDE;
    }
    if (Math.abs(pitch) > TALL) {
      zero.pitch += pitch - Math.sign(pitch) * TALL;
      pitch = Math.sign(pitch) * TALL;
    }
    rig.glance(yaw, pitch);
    // A real movement counts as being here; a trembling hand does not
    if (Math.hypot(yaw - mark.yaw, pitch - mark.pitch) > NOTICE) {
      Object.assign(mark, { yaw, pitch });
      dispatchEvent(new Event('padinput'));
      if (!used && Math.abs(yaw) > NOTICE * 2) {
        used = true;
        onState();
      }
    }
  }
  const centre = () => { centred = false; };

  function stop() {
    on = false;
    removeEventListener('deviceorientation', read);
    rig.glance(0, 0);
    onState();
  }
  // iPhones ask the visitor first, and only allow the question during a tap
  async function start() {
    if (!supported || on) return on;
    try {
      if (Sensor.requestPermission && await Sensor.requestPermission() !== 'granted') return false;
    } catch {
      return false;
    }
    on = true;
    centre();
    addEventListener('deviceorientation', read);
    onState();
    return true;
  }
  (screen.orientation || window).addEventListener?.(screen.orientation ? 'change' : 'orientationchange', centre);
  document.addEventListener('visibilitychange', centre);

  return { supported, start, stop, centre, isOn: () => on, isNew: () => on && !used };
}
