import * as THREE from 'three';
import { LITE } from '../config.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1);
const ROUND = LITE ? 10 : 18;

// A clean old skeleton, the anatomy-room kind, hung by the ankles: 0 is the
// ankles and it runs down to the crown at -3.3. The arms hang past the skull.
// `add` puts a mesh in the group it is given; `pause` lets the room draw a frame.
const PARTS = ['torso', 'head', ...['L', 'R'].flatMap((s) => [`thigh${s}`, `shin${s}`, `upper${s}`, `fore${s}`])];

export async function buildSkeleton(add, root, pause) {
  // Bones are gathered into the parts that move together when it falls
  const parts = Object.fromEntries(PARTS.map((name) => {
    const g = new THREE.Group();
    root.add(g);
    return [name, g];
  }));
  const { torso, head } = parts;
  const ivory = new THREE.MeshStandardMaterial({ color: '#b3a88c', roughness: 0.78 });
  const aged = new THREE.MeshStandardMaterial({ color: '#8d8066', roughness: 0.9 });
  const hollow = new THREE.MeshBasicMaterial({ color: '#040302' });

  // Narrow in the middle, knuckled at both ends
  const shank = new THREE.LatheGeometry(new THREE.SplineCurve([[0, 0], [1.5, 0.004], [2, 0.03], [1.65, 0.075], [1.05, 0.17], [0.86, 0.45], [0.95, 0.75], [1.5, 0.91], [1.95, 0.965], [1.4, 0.997], [0, 1]].map((p) => new THREE.Vector2(...p))).getPoints(LITE ? 22 : 36), ROUND);
  const bone = (a, b, r, parent = torso, mat = ivory) => {
    const m = add(shank.clone(), mat, a.x, a.y, a.z, parent);
    const along = b.clone().sub(a);
    m.scale.set(r, along.length(), r);
    m.quaternion.setFromUnitVectors(UP, along.normalize());
    return m;
  };
  const knob = (at, x, y, z, parent = torso, mat = ivory) => {
    const m = add(new THREE.SphereGeometry(1, ROUND, ROUND - 4), mat, at.x, at.y, at.z, parent);
    m.scale.set(x, y, z);
    return m;
  };
  const strip = (pts, r, parent = torso, mat = ivory, steps = LITE ? 16 : 28) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, r, LITE ? 6 : 9), mat, 0, 0, 0, parent);

  for (const s of [-1, 1]) {
    const [thigh, shin, upper, fore] = ['thigh', 'shin', 'upper', 'fore'].map((n) => parts[n + (s < 0 ? 'L' : 'R')]);
    /* leg: tied at the ankles, so the knees sit close */
    const ankle = V(s * 0.055, -0.1);
    const knee = V(s * 0.1, -0.93, 0.03);
    const hip = V(s * 0.2, -1.76, 0.01);
    bone(knee, ankle, 0.03, shin);
    bone(knee.clone().add(V(s * 0.055, 0.05, -0.02)), ankle.clone().add(V(s * 0.03, 0, -0.01)), 0.014, shin);
    bone(hip.clone().add(V(s * 0.05, 0.05)), knee, 0.036, thigh);
    bone(hip.clone().add(V(s * 0.05, 0.06)), hip.clone().add(V(-s * 0.03, -0.02)), 0.022, thigh);
    knob(hip.clone().add(V(-s * 0.03, -0.02)), 0.055, 0.055, 0.055, thigh);
    for (const side of [-1, 1]) knob(knee.clone().add(V(side * 0.034, 0.02, -0.008)), 0.038, 0.045, 0.05, thigh);
    knob(knee.clone().add(V(0, 0.01, 0.055)), 0.036, 0.042, 0.02, thigh);
    /* foot, pointing up */
    knob(ankle.clone().add(V(0, 0.05, -0.05)), 0.042, 0.06, 0.05, shin);
    for (let t = 0; t < 5; t++) {
      const x = s * (0.028 + t * 0.022);
      const root1 = V(x, 0.0, 0.03);
      const ball = V(x + s * t * 0.006, 0.2 - t * 0.014, 0.13 - t * 0.008);
      bone(root1, ball, 0.009, shin);
      bone(ball, ball.clone().add(V(s * 0.003, 0.085 - t * 0.008, 0.012)), 0.0085, shin);
    }

    /* pelvis: a flared wing, and the ring beneath it */
    const wing = add(new THREE.SphereGeometry(1, ROUND + 6, ROUND, 0, Math.PI * 2, 0, Math.PI * 0.62), ivory, s * 0.155, -1.86, -0.03, torso);
    wing.scale.set(0.155, 0.2, 0.045);
    wing.rotation.set(0.35, s * 0.75, Math.PI + s * 0.35);
    strip([V(s * 0.17, -1.8, 0.02), V(s * 0.13, -1.7, 0.09), V(s * 0.03, -1.71, 0.13), V(0, -1.735, 0.135)], 0.024);
    strip([V(s * 0.17, -1.79, 0), V(s * 0.15, -1.66, 0.0), V(s * 0.1, -1.63, 0.05), V(s * 0.05, -1.71, 0.12)], 0.022);

    await pause();

    /* shoulder: collar bone, blade, and the arm hanging down past the head */
    const joint = V(s * 0.37, -2.7, -0.02);
    strip([V(s * 0.03, -2.67, 0.17), V(s * 0.16, -2.7, 0.17), V(s * 0.28, -2.74, 0.07), joint.clone().add(V(-s * 0.02, -0.03, 0.01))], 0.018);
    const blade = add(new THREE.CylinderGeometry(1, 1, 1, 3), aged, s * 0.22, -2.5, -0.215, torso);
    blade.scale.set(0.15, 0.016, 0.2);
    blade.rotation.set(Math.PI / 2, 0.12 * s, s * 0.35);
    strip([V(s * 0.12, -2.56, -0.23), V(s * 0.25, -2.63, -0.2), joint], 0.017, torso, aged);
    const [arm, hand] = [upper, fore].map((part) => {
      const g = new THREE.Group();
      g.position.copy(joint);
      g.rotation.set(-0.07, 0, s * 0.045);
      part.add(g);
      return g;
    });
    knob(V(0, 0), 0.056, 0.056, 0.056, arm);
    bone(V(0, 0.01), V(0, -0.63), 0.026, arm);
    bone(V(s * 0.018, -0.64), V(s * 0.026, -1.14, 0.02), 0.0155, hand);
    bone(V(-s * 0.02, -0.62), V(-s * 0.018, -1.14, 0.01), 0.0145, hand);
    for (const [x, y] of [[-0.03, -1.165], [0, -1.17], [0.03, -1.165], [-0.018, -1.195], [0.014, -1.197]]) knob(V(x, y, 0.015), 0.019, 0.018, 0.017, hand, aged);
    for (let f = 0; f < 4; f++) {
      const x = -0.042 + f * 0.028;
      const lengths = [[0.145, 0.085, 0.05, 0.035], [0.15, 0.1, 0.062, 0.038], [0.14, 0.093, 0.056, 0.038], [0.128, 0.07, 0.042, 0.033]][s < 0 ? f : 3 - f];
      let at = V(x, -1.215, 0.015);
      lengths.forEach((l, i) => {
        const next = at.clone().add(V((x * 0.22) * l * 8, -l, 0.012 * i));
        bone(at, next, 0.0092 - i * 0.001, hand);
        at = next;
      });
    }
    bone(V(-s * 0.04, -1.18, 0.02), V(-s * 0.09, -1.28, 0.05), 0.01, hand);
    bone(V(-s * 0.09, -1.28, 0.05), V(-s * 0.112, -1.36, 0.06), 0.0085, hand);
  }

  await pause();

  /* spine: a gentle S, a bead for each vertebra and a spur behind */
  const spine = new THREE.CatmullRomCurve3([V(0, -1.72, -0.12), V(0, -1.9, -0.06), V(0, -2.1, -0.045), V(0, -2.4, -0.145), V(0, -2.66, -0.12), V(0, -2.86, -0.045)]);
  const BEADS = 24;
  for (let i = 0; i <= BEADS; i++) {
    const at = spine.getPoint(i / BEADS);
    const r = 0.062 - 0.026 * (i / BEADS);
    const bead = add(new THREE.CylinderGeometry(r, r * 1.08, 0.036, ROUND), i % 2 ? ivory : aged, at.x, at.y, at.z, torso);
    bead.rotation.x = 0.1 * Math.sin(i * 0.5);
    if (i > 3) {
      bone(at.clone().add(V(0, 0, -r)), at.clone().add(V(0, 0.03, -r - 0.055)), 0.0085, torso, aged);
      for (const s of [-1, 1]) bone(at.clone().add(V(s * r * 0.7, 0, -0.03)), at.clone().add(V(s * (r + 0.034), 0.004, -0.055)), 0.008, torso, aged);
    }
  }

  /* ribs and breastbone */
  for (let i = 0; i < 11; i++) {
    const k = i / 10;
    const back = spine.getPoint(0.82 - k * 0.43);
    const w = 0.15 + 0.185 * Math.sin(Math.min(1, k * 1.35 + 0.12) * Math.PI * 0.55) - 0.035 * Math.max(0, k - 0.7) * 3;
    const joins = i < 7;
    const drop = 0.05 + 0.12 * k; // the front of each rib sits nearer the hips
    for (const s of [-1, 1]) {
      const pts = [
        back.clone().add(V(s * 0.03, 0, -0.02)), V(s * w * 0.55, back.y + 0.012, -0.21), V(s * w * 0.95, back.y + drop * 0.35, -0.1), V(s * w, back.y + drop * 0.7, 0.03),
        V(s * w * 0.82, back.y + drop, 0.15)
      ];
      if (joins) pts.push(V(s * w * 0.42, back.y + drop * 0.95, 0.205), V(s * 0.03, -2.63 + i * 0.054, 0.2));
      else if (i < 9) pts.push(V(s * w * 0.5, back.y + drop * 1.15, 0.185));
      strip(pts, 0.0145);
    }
  }
  const plate = strip([V(0, -2.68, 0.175), V(0, -2.5, 0.205), V(0, -2.27, 0.215)], 0.032);
  plate.scale.z = 0.98;
  knob(V(0, -2.655, 0.18), 0.055, 0.045, 0.022);
  knob(V(0, -2.235, 0.21), 0.018, 0.04, 0.012, torso, aged);

  await pause();

  /* skull, upside down: +y is towards the chin */
  const skull = new THREE.Group();
  skull.position.set(0, -3.085, 0.02);
  skull.rotation.set(0.1, 0.12, 0.05);
  head.add(skull);
  const dome = new THREE.SphereGeometry(1, LITE ? 30 : 48, LITE ? 24 : 40);
  const p = dome.attributes.position;
  const v = V(0, 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const [x, y, z] = [v.x, v.y, v.z];
    let [rx, ry, rz] = [0.158, 0.2, 0.205];
    const face = Math.max(0, z) * Math.max(0, y + 0.25);
    rx *= 1 - 0.3 * face - 0.1 * Math.max(0, z) * (Math.abs(x) > 0.7 ? 1 : 0); // pinched at the temples, narrow to the jaw
    rz *= 1 - 0.1 * face;
    v.set(x * rx, y * ry, z * rz);
    for (const s of [-1, 1]) {
      const d = Math.hypot((v.x - s * 0.064) / 0.05, (v.y - 0.035) / 0.046);
      if (z > 0) v.z -= 0.075 * Math.exp(-(d ** 4));
      if (z > 0) v.z += 0.012 * Math.exp(-(((d - 1.35) / 0.3) ** 2)); // brow and cheek round it
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  dome.computeVertexNormals();
  add(dome, ivory, 0, 0, 0, skull);
  for (const s of [-1, 1]) {
    const socket = knob(V(s * 0.063, 0.035, 0.128), 0.041, 0.037, 0.03, skull, hollow);
    socket.rotation.z = s * 0.25;
    strip([V(s * 0.115, 0.055, 0.12), V(s * 0.148, 0.062, 0.06), V(s * 0.152, 0.055, -0.01)], 0.014, skull); // cheek bone
    const nostril = knob(V(s * 0.012, 0.1, 0.176), 0.013, 0.027, 0.018, skull, hollow);
    nostril.rotation.z = -s * 0.22;
    strip([V(s * 0.128, 0.05, 0.0), V(s * 0.124, 0.165, 0.02), V(s * 0.098, 0.215, 0.075), V(s * 0.04, 0.248, 0.142), V(0, 0.25, 0.15)], 0.021, skull); // jaw
  }
  knob(V(0, 0.142, 0.115), 0.068, 0.046, 0.066, skull);
  knob(V(0, 0.19, 0.095), 0.06, 0.03, 0.055, skull, hollow);
  for (const [row, y] of [[0, 0.176], [1, 0.206]]) {
    for (let t = 0; t < 12; t++) {
      const a = (t - 5.5) * 0.235;
      const tooth = add(new THREE.CapsuleGeometry(0.0088, 0.017, 2, 7), ivory, Math.sin(a) * 0.067, y, 0.1 + Math.cos(a) * 0.069, skull);
      tooth.scale.z = 0.7;
      tooth.rotation.y = a;
      tooth.rotation.x = row ? 0.08 : -0.08;
    }
  }
  return parts;
}
