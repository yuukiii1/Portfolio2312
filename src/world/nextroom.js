import * as THREE from 'three';
import { fuse } from './fuse.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';
import { makeFlicker } from './lighting.js';
import { DOOR, LITE, REDUCED, ROOM } from '../config.js';

// Through the doorway on the left. Part of the same room and the same scene;
// hidden until the camera turns, lit red by something out of sight. Put together
// while the visitor looks at the board, so `pause` runs between the heavy parts.
// Fills in `api`: { door, power } are there from the start for others to animate.
export async function buildNextRoom(scene, api, pause) {
  const { left, floor, ceiling } = ROOM;
  const room = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = room) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const [tile, tileRelief] = baked('tiles');
  const tiled = (u, v, color) => {
    const [map, bumpMap] = [tile, tileRelief].map((c, i) => {
      const t = toTexture(c, i === 0);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(u, v);
      return t;
    });
    return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 3, roughness: 0.42, color });
  };
  const high = ceiling - floor;
  const mid = (ceiling + floor) / 2;
  const far = left - 21;
  add(new THREE.PlaneGeometry(26, high), tiled(3, 2, '#8f8579'), far, mid, 5).rotation.y = Math.PI / 2;
  add(new THREE.PlaneGeometry(21, high), tiled(2.4, 2, '#7f766b'), left - 10.5, mid, -8);
  add(new THREE.PlaneGeometry(21, high), tiled(2.4, 2, '#7f766b'), left - 10.5, mid, 18).rotation.y = Math.PI;
  add(new THREE.PlaneGeometry(21, 26), tiled(3, 3.7, '#4f4d45'), left - 10.5, floor, 5).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(21, 26), new THREE.MeshStandardMaterial({ color: '#2b2a25', roughness: 1 }), left - 10.5, ceiling, 5).rotation.x = Math.PI / 2;

  /* what happened here */
  const stain = (canvas, w, h, x, y, z, ry, rx = 0) => {
    const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({
      map: toTexture(canvas), transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2
    }), x, y, z);
    m.rotation.set(rx, ry, 0);
  };
  stain(baked('bloodWall'), 17, 13.4, far + 0.03, -2.6, -0.5, Math.PI / 2);
  stain(baked('bloodSide'), 13, 12, -26.6, -2.2, -7.97, 0);
  stain(baked('bloodFloor'), 10, 10, -25, floor + 0.03, 1, 0.6, -Math.PI / 2);

  await pause();

  /* door, hung on the near side and opening away from us */
  const w = DOOR.z1 - DOOR.z0;
  const h = DOOR.top - floor;
  const hinge = new THREE.Group();
  hinge.position.set(left - 0.8, floor + h / 2, DOOR.z1);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const gloss = std({ color: '#5b6455', roughness: 0.45 });
  // Fittings on the office side: `along` runs from the hinge to the lock
  const fit = (geo, mat, along, y, out = 0.16) => {
    const m = add(geo, mat, out, y, -along * w, hinge);
    m.castShadow = true;
    return m;
  };
  const flat = (a, b) => new THREE.PlaneGeometry(a, b).rotateY(Math.PI / 2);
  const box = (deep, tall, wide) => new RoundedBoxGeometry(deep, tall, wide, 2, 0.03);
  fit(new THREE.BoxGeometry(0.3, h - 0.1, w - 0.08), gloss, 0.5, 0, 0);
  const [skinMap, dents] = baked('doorFace');
  const skinTex = toTexture(skinMap);
  fit(flat(w - 0.08, h - 0.1), std({ map: skinTex, bumpMap: toTexture(dents, false), bumpScale: 4, roughness: 0.5 }), 0.5, 0, 0.152);

  const [worn, wear] = baked('steel').map((c, n) => toTexture(c, n === 0));
  const [old, rub] = baked('brass').map((c, n) => toTexture(c, n === 0));
  const steel = std({ map: worn, roughnessMap: wear, roughness: 0.8, metalness: 0.55 });
  const brass = std({ map: old, roughnessMap: rub, roughness: 0.7, metalness: 0.65 });
  // Wired glass at eye height, lit from the far side
  const pattern = toTexture(baked('wiredGlass'));
  const pane = std({ map: pattern, roughness: 0.3, emissiveMap: pattern, emissive: '#ff3d26', emissiveIntensity: 0 });
  fit(flat(2.3, 3.3), pane, 0.5, 3.9, 0.16);
  for (const s of [-1, 1]) {
    fit(box(0.14, 3.75, 0.24), gloss, 0.5 + (s * 1.25) / w, 3.9, 0.2);
    fit(box(0.14, 0.24, 2.5), gloss, 0.5, 3.9 + s * 1.76, 0.2);
    for (const y of [-1.76, -0.6, 0.6, 1.76]) fit(new THREE.SphereGeometry(0.05, 12, 8), steel, 0.5 + (s * 1.25) / w, 3.9 + y, 0.27);
  }
  // Raised panel, kick plate, three knuckled hinges
  for (const s of [-1, 1]) {
    fit(box(0.1, 3.3, 0.16), gloss, 0.5 + (s * 1.9) / w, -3, 0.18);
    fit(box(0.1, 0.16, 3.9), gloss, 0.5, -3 + s * 1.6, 0.18);
  }
  fit(box(0.05, 1.4, w - 0.5), steel, 0.5, -5.95, 0.17);
  for (const y of [5.2, 0.2, -4.8]) {
    fit(box(0.05, 1, 0.55), steel, 0.055, y, 0.17);
    for (let k = -2; k < 3; k++) fit(new THREE.CylinderGeometry(0.1, 0.1, 0.19, 16), steel, 0.004, y + k * 0.2, 0.22);
  }
  // Lock plate, knob, keyhole; above it a hasp with its padlock hanging open
  fit(box(0.06, 1.5, 0.5), brass, 0.91, -0.5, 0.17);
  fit(new THREE.CylinderGeometry(0.07, 0.1, 0.24, 16).rotateZ(Math.PI / 2), brass, 0.91, -0.25, 0.28);
  fit(new THREE.SphereGeometry(0.2, 28, 18).scale(0.75, 1, 1), brass, 0.91, -0.25, 0.45);
  const dark = new THREE.MeshBasicMaterial({ color: '#050403' });
  fit(new THREE.CircleGeometry(0.06, 16).rotateY(Math.PI / 2), dark, 0.91, -0.78, 0.204);
  fit(flat(0.055, 0.2), dark, 0.91, -0.89, 0.204);
  fit(box(0.05, 0.34, 0.9), steel, 0.9, 1.0, 0.17);
  fit(new THREE.TorusGeometry(0.12, 0.03, 10, 24), steel, 0.93, 1.0, 0.26);
  const shackle = fit(new THREE.TorusGeometry(0.15, 0.032, 10, 28, Math.PI * 1.25), steel, 0.93, 0.83, 0.3);
  shackle.rotation.set(0.25, Math.PI / 2, 0);
  fit(box(0.18, 0.4, 0.46), brass, 0.94, 0.47, 0.31).rotation.x = 0.25;

  await pause();

  /* the rope and what hangs from it, turned to face the door */
  const pivot = new THREE.Group();
  pivot.position.set(-25, ceiling, 0.9);
  pivot.rotation.y = 0.75;
  pivot.scale.setScalar(2.75);
  room.add(pivot);
  const [strand, twist] = baked('hemp');
  const [map, bumpMap] = [strand, twist].map((c, n) => {
    const t = toTexture(c, n === 0);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
  const hempen = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 3, roughness: 1 });
  const cord = (pts, r, parent, closed = false) => {
    const path = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), closed);
    const tube = new THREE.TubeGeometry(path, Math.max(24, pts.length * 10), r, 12, closed);
    const { uv } = tube.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * path.getLength() / 0.13);
    return add(tube, hempen, 0, 0, 0, parent);
  };
  cord([[0, 0.1, 0], [0.004, -0.4, 0], [-0.004, -0.8, 0], [0, -1.18, 0]], 0.034, pivot);
  // Seven turns above the loop, and the loop drawn tight round the ankles
  const knot = new THREE.Group();
  pivot.add(knot);
  const wound = [];
  for (let n = 0; n <= 7 * 10; n++) {
    const a = (n / 10) * Math.PI * 2;
    wound.push([Math.cos(a) * 0.056, -1.14 - (n / 70) * 0.4, Math.sin(a) * 0.056]);
  }
  cord(wound, 0.03, knot);
  cord([[0, -1.1, 0], [0, -1.55, 0]], 0.036, knot);
  cord([[0, -1.53, 0.03], [0.08, -1.62, 0.07], [0.12, -1.72, 0], [0.075, -1.755, -0.095], [0, -1.765, -0.12], [-0.075, -1.755, -0.095], [-0.12, -1.72, 0], [-0.08, -1.62, 0.07]], 0.03, knot, true);
  // What is left when it has given way
  const frayed = new THREE.Group();
  pivot.add(frayed);
  for (let n = 0; n < 11; n++) {
    const a = n * 2.4;
    const out = 0.03 + (n % 4) * 0.018;
    cord([[Math.cos(a) * 0.012, -1.15, Math.sin(a) * 0.012], [Math.cos(a) * out * 0.6, -1.25, Math.sin(a) * out * 0.6], [Math.cos(a) * out * 1.5, -1.3 - (n % 5) * 0.03, Math.sin(a) * out * 1.5]], 0.007, frayed);
  }
  const figure = new THREE.Group();
  figure.position.y = -1.62;
  pivot.add(figure);

  await pause();

  // Wrapped in a sheet, feet up. [distance down, half width, half depth]
  const LEN = 3.35;
  const ribs = [
    [0, 0.12, 0.11], [0.035, 0.065, 0.065], [0.08, 0.17, 0.21], [0.14, 0.14, 0.15], [0.24, 0.2, 0.19], [0.33, 0.21, 0.19],
    [0.45, 0.31, 0.25], [0.55, 0.37, 0.29], [0.64, 0.31, 0.25], [0.76, 0.41, 0.3], [0.83, 0.45, 0.27], [0.885, 0.2, 0.19],
    [0.93, 0.225, 0.25], [0.975, 0.18, 0.2], [1, 0.02, 0.02]
  ];
  const at = (t) => {
    const i = Math.max(1, ribs.findIndex(([d]) => d >= t));
    const [a, b] = [ribs[i - 1], ribs[i]];
    const k = THREE.MathUtils.smoothstep(t, a[0], b[0]);
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  };
  const body = new THREE.PlaneGeometry(1, 1, ...(LITE ? [48, 120] : [90, 240]));
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) * Math.PI * 2; // seam at the back
    const t = 0.5 - p.getY(i);
    const [rx, rz] = at(t);
    // The sheet is wound round and round, so each turn overlaps the last
    const turn = t * 11 + a / (Math.PI * 2) + 0.12 * Math.sin(a * 3 + t * 14);
    const wound = 0.055 * (turn - Math.floor(turn)) ** 3;
    const fold = 1 + wound + 0.05 * Math.sin(a * 7 + Math.sin(t * 9) * 2.4) + 0.035 * Math.sin(a * 13 - t * 24) + 0.03 * Math.sin(t * 58 + Math.sin(a * 2) * 3);
    p.setXYZ(i, Math.sin(a) * rx * fold, -t * LEN, Math.cos(a) * rz * fold);
  }
  body.computeVertexNormals();
  const [linen, weave] = baked('shroud');
  add(body, new THREE.MeshStandardMaterial({ map: toTexture(linen), color: '#8e9599', bumpMap: toTexture(weave, false), bumpScale: 2, roughness: 0.95, side: THREE.DoubleSide }), 0, 0, 0, figure);

  const rope = new THREE.MeshStandardMaterial({ color: '#6d5a3c', roughness: 1 });
  for (const t of [0.035, 0.05, 0.3, 0.315, 0.62, 0.635, 0.885]) {
    const [rx, rz] = at(t);
    const r = add(new THREE.TorusGeometry(1, 0.05, 8, 60).rotateX(Math.PI / 2), rope, 0, -t * LEN, 0, figure);
    r.scale.set(rx * 1.1, 0.45, rz * 1.1);
    r.rotation.z = 0.05 * Math.sin(t * 90);
  }

  await pause();

  // Arms have slipped out and hang past the head
  const skin = new THREE.MeshStandardMaterial({ color: '#6c6b60', roughness: 0.7 });
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.36, -0.82 * LEN, 0.05);
    arm.rotation.z = s * 0.05;
    figure.add(arm);
    add(new THREE.LatheGeometry(new THREE.SplineCurve([[0.02, 0.1], [0.095, 0], [0.085, -0.3], [0.066, -0.55], [0.075, -0.68], [0.05, -0.98], [0.046, -1.08], [0, -1.14]].reverse().map((q) => new THREE.Vector2(...q))).getPoints(40), 24), skin, 0, 0, 0, arm);
    const palm = add(new THREE.SphereGeometry(0.082, 20, 14), skin, 0, -1.11, 0, arm);
    palm.scale.set(0.95, 1.25, 0.42);
    for (let f = 0; f < 4; f++) {
      const len = [0.12, 0.15, 0.14, 0.1][f];
      const finger = add(new THREE.CapsuleGeometry(0.014, len, 5, 10), skin, -0.05 + f * 0.033, -1.175 - len / 2, 0.012, arm);
      finger.rotation.set(-0.16 - f * 0.05, 0, (f - 1.5) * 0.06);
    }
    const thumb = add(new THREE.CapsuleGeometry(0.016, 0.09, 5, 10), skin, -s * 0.072, -1.15, 0.03, arm);
    thumb.rotation.z = -s * 0.5;
  }

  await pause();

  /* Santa hat, pulled on; upside down it hangs straight */
  const felt = new THREE.MeshStandardMaterial({ color: '#b3170f', roughness: 0.95 });
  const [fur, tufts] = baked('fur');
  const wool = new THREE.MeshStandardMaterial({ map: toTexture(fur), bumpMap: toTexture(tufts, false), bumpScale: 6, roughness: 1 });
  const hat = new THREE.Group();
  hat.position.set(0, -0.945 * LEN, 0.02);
  hat.rotation.z = 0.07;
  figure.add(hat);
  const cone = new THREE.LatheGeometry(new THREE.SplineCurve([[0.012, -0.82], [0.05, -0.7], [0.1, -0.48], [0.17, -0.26], [0.225, -0.1], [0.235, 0.03]].map((q) => new THREE.Vector2(...q))).getPoints(40), 48);
  const c = cone.attributes.position;
  for (let i = 0; i < c.count; i++) {
    // Folds, and a slight lean towards the tip
    const [x, y, z] = [c.getX(i), c.getY(i), c.getZ(i)];
    const a = Math.atan2(z, x);
    const k = 1 + 0.06 * Math.sin(a * 5 + y * 9) + 0.05 * Math.sin(y * 34 + Math.sin(a) * 2);
    c.setXYZ(i, x * k + 0.13 * y * y, y, z * k);
  }
  cone.computeVertexNormals();
  felt.side = THREE.DoubleSide;
  add(cone, felt, 0, 0, 0, hat);
  const brim = add(new THREE.TorusGeometry(0.235, 0.065, 20, 64).rotateX(Math.PI / 2), wool, 0, 0.02, 0, hat);
  add(new THREE.SphereGeometry(0.095, 28, 20), wool, 0.09, -0.87, 0, hat);
  for (const m of [brim, hat.children.at(-1)]) {
    const p = m.geometry.attributes.position;
    const n = m.geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const k = 0.012 * Math.sin(p.getX(i) * 90) * Math.sin(p.getY(i) * 80 + 1) * Math.sin(p.getZ(i) * 85 + 2);
      p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k);
    }
    m.geometry.computeVertexNormals();
  }

  /* Red light from somewhere out of sight round the corner */
  const RED = '#ff2a18';
  const light = new THREE.PointLight(RED, 0, 24, 1);
  light.position.set(-20.6, 4.6, -4.8);
  // Shadows keep it from leaking through the wall into the office. Drawn once per
  // look, while the door is still shut: only the shaft may come out
  light.castShadow = true;
  light.shadow.mapSize.setScalar(512);
  light.shadow.camera.near = 0.5;
  light.shadow.bias = -0.004;
  light.shadow.normalBias = 0.06;
  light.shadow.autoUpdate = false;
  light.shadow.needsUpdate = true;
  // It also reaches out through the doorway, with shadows, so the door, its
  // frame and the figure all cut into the light as they move
  const shaft = new THREE.SpotLight(RED, 0, 0, 0.5, 0.35, 1.1);
  shaft.position.copy(light.position);
  shaft.target.position.set(left, -2.2, (DOOR.z0 + DOOR.z1) / 2);
  shaft.castShadow = true;
  shaft.shadow.mapSize.setScalar(LITE ? 512 : 1024);
  shaft.shadow.camera.near = 1;
  shaft.shadow.camera.far = 60;
  shaft.shadow.bias = -0.002;
  shaft.shadow.normalBias = 0.04;
  shaft.shadow.autoUpdate = false;
  pivot.traverse((o) => { o.castShadow = true; });
  for (const part of [hinge, knot, frayed, figure]) {
    await pause();
    fuse(part);
  }
  // Off costs nothing only if it is hidden: a dark lamp is still worked out for
  // every point on every wall
  light.visible = shaft.visible = room.visible = false;
  scene.add(room, hinge, light, shaft, shaft.target);

  const flicker = makeFlicker(0.8, 3.2);
  let swinging = false;
  frayed.visible = false;
  // It is not quite the same room each time you look
  let visits = 0;
  Object.assign(api, {
    parts: [room, hinge],
    lights: [light, shaft],
    arrive() {
      const kind = visits++ % 3;
      figure.visible = knot.visible = kind !== 2;
      frayed.visible = kind === 2;
      // Second look: it has come closer to the door and turned round
      pivot.position.set(...(kind === 1 ? [-17.2, ceiling, 5.7] : [-25, ceiling, 0.9]));
      figure.rotation.y = kind === 1 ? Math.PI : 0;
      swinging = kind === 2;
      light.shadow.needsUpdate = true;
      return kind;
    },
    tick(t, seen) {
      room.visible = light.visible = shaft.visible = seen;
      hinge.rotation.y = api.door;
      // Third look: only the rope, still moving
      pivot.rotation.z = swinging ? Math.sin(t * 1.1) * 0.11 : 0;
      const k = seen ? api.power * (REDUCED ? 1 : flicker(t)) : 0;
      light.intensity = 17 * k;
      shaft.intensity = 22 * k;
      shaft.shadow.needsUpdate = seen;
      pane.emissiveIntensity = 0.3 * k;
    }
  });
}
