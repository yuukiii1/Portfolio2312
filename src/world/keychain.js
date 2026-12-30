import * as THREE from 'three';
import gsap from 'gsap';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';
import { inside } from '../core/bounds.js';
import { REDUCED } from '../config.js';
import { matte, shiny } from './material.js';
import { createSwing } from './swing.js';

const WIDE = 0.68;
const TALL = 0.32;
const HOLE = 0.07; // from the top end of a plate
const RING = 0.16;
// left to right. Each plate hangs upright from the hole at its top, the name running down it
const HANG = [
  { art: 'tagLapse', links: 2, link: 0.075, drop: 0.05, rest: -0.36, turn: -0.75, r: 0.17, z: 0.05 },
  { art: null, links: 8, link: 0.075, drop: 0.25, rest: 0.03, turn: 0.05, r: 0.05, z: 0.085 },
  { art: 'tagDrop', links: 3, link: 0.075, drop: 0.05, rest: 0.36, turn: 0.75, r: 0.17, z: 0.12 }
];

// grey grain drawn once, read as both roughness and relief: brushed for steel, handled for brass
function grain(streaks, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#b4b4b4';
  x.fillRect(0, 0, 256, 256);
  const mark = (px, py, dx, dy, wide) => {
    const v = 60 + Math.random() * 195;
    x.strokeStyle = `rgba(${v}, ${v}, ${v}, 0.55)`;
    x.lineWidth = wide;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + dx, py + dy);
    x.stroke();
  };
  const at = () => Math.random() * 256;
  if (streaks) for (let i = 0; i < 900; i++) mark(at(), at(), 20 + Math.random() * 120, 0, 0.5 + Math.random());
  else {
    for (let i = 0; i < 3500; i++) mark(at(), at(), 1.5, 1.5, 1.5);
    for (let i = 0; i < 45; i++) mark(at(), at(), Math.random() * 90 - 45, Math.random() * 90 - 45, 0.8);
  }
  const t = toTexture(c, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

// old bronze: dark tarnish, a little green in places
function patina() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#8a6c3c';
  x.fillRect(0, 0, 256, 256);
  for (const [color, count, size] of [['58, 40, 22', 260, 16], ['28, 20, 12', 500, 5], ['86, 112, 88', 90, 9], ['190, 156, 92', 160, 4]]) {
    x.fillStyle = `rgba(${color}, 0.42)`;
    for (let i = 0; i < count; i++) {
      x.beginPath();
      x.arc(Math.random() * 256, Math.random() * 256, Math.random() * size, 0, Math.PI * 2);
      x.fill();
    }
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// the ward plate at the foot of an old lock key, right of the shank
function bitShape() {
  const s = new THREE.Shape();
  [[0, -0.2], [0.11, -0.2], [0.11, -0.235], [0.065, -0.235], [0.065, -0.265], [0.11, -0.265], [0.11, -0.315], [0, -0.315]]
    .forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return s;
}

export function makeKeychain() {
  const contents = new THREE.Group();
  const add = (geo, mat, parent = contents, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const surface = (map, bumpScale) => ({ roughnessMap: map, bumpMap: map, bumpScale });
  const steel = shiny({ color: '#b9b6ad', metalness: 0.85, roughness: 0.5, ...surface(grain(true, 1), 0.6) });
  const bronze = shiny({ map: patina(), metalness: 0.65, roughness: 0.7, ...surface(grain(false, 1), 1.4) });
  const worn = grain(false, 1);
  const plate = shiny({ color: '#8a6c34', metalness: 0.7, roughness: 0.55, ...surface(worn, 1.2) });

  const ring = new THREE.Group();
  contents.add(ring);
  add(new THREE.TorusGeometry(RING, 0.017, 12, 48), steel, ring);
  add(new THREE.TorusGeometry(RING, 0.017, 12, 48), steel, ring, 0.01, -0.006, 0.022);

  const link = new THREE.TorusGeometry(0.047, 0.012, 8, 20);
  const hung = HANG.map((spec) => {
    const chain = Array.from({ length: spec.links }, () => add(link, steel));
    const tail = new THREE.Group();
    contents.add(tail);
    if (spec.art) {
      const mid = WIDE / 2 - HOLE; // the chain ends in the hole
      const hanging = new THREE.Group(); // the plate is drawn lying down, then stood on its holed end
      hanging.rotation.z = -Math.PI / 2;
      tail.add(hanging);
      add(new RoundedBoxGeometry(WIDE, TALL, 0.05, 4, 0.022), plate, hanging, mid);
      add(new THREE.TorusGeometry(0.055, 0.012, 10, 28), steel, tail).rotation.y = 0.9;
      // the engraving is its own relief: dark strokes sit below the brass
      const art = toTexture(baked(spec.art));
      const print = shiny({ map: art, bumpMap: art, bumpScale: 3, metalness: 0.55, roughness: 0.48, alphaTest: 0.5, alphaToCoverage: true });
      add(new THREE.PlaneGeometry(WIDE - 0.012, TALL - 0.012), print, hanging, mid, 0, 0.027);
      add(new THREE.CircleGeometry(0.024, 24), matte({ color: '#140d03' }), tail, 0, 0, -0.027).rotation.y = Math.PI;
    } else {
      // origin of the tail is the middle of the key; the top of its bow rests on the last link
      add(new THREE.TorusGeometry(0.085, 0.024, 12, 40), bronze, tail, 0, 0.15);
      for (const side of [-1, 1]) add(new THREE.TorusGeometry(0.034, 0.015, 10, 24), bronze, tail, side * 0.125, 0.135);
      add(new THREE.CylinderGeometry(0.024, 0.024, 0.41, 16), bronze, tail, 0, -0.14);
      for (const [y, r] of [[0.05, 0.043], [0.015, 0.033], [-0.17, 0.033], [-0.345, 0.03]]) {
        add(new THREE.CylinderGeometry(r, r, 0.018, 20), bronze, tail, 0, y);
      }
      add(new THREE.ExtrudeGeometry(bitShape(), { depth: 0.022, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 })
        .translate(0.012, 0, -0.011), bronze, tail);
    }
    return { spec, chain, tail };
  });

  const swing = createSwing(HANG, RING, (x, y, r) => inside(x, y, r * 2, r * 2, 0));
  let group = null;
  let pinY = 0;
  let cursor = null;

  // the pin in board space, then every part back into the hanger's own space
  function anchor() {
    const { position: p, rotation: r } = group;
    return [p.x - Math.sin(r.z) * pinY, p.y + Math.cos(r.z) * pinY];
  }
  function pose() {
    const { position: p, rotation: r } = group;
    const c = Math.cos(r.z);
    const s = Math.sin(r.z);
    const local = (x, y) => [(x - p.x) * c + (y - p.y) * s, -(x - p.x) * s + (y - p.y) * c];
    const lean = swing.lean();
    const pin = swing.pin();
    ring.position.set(...local(pin.x + RING * Math.sin(lean), pin.y - RING * Math.cos(lean)), 0);
    ring.rotation.z = lean - r.z;
    hung.forEach(({ spec, chain, tail }, i) => {
      const q = swing.chains[i].p;
      const angle = (a, b) => Math.atan2(b.x - a.x, a.y - b.y) - r.z;
      chain.forEach((m, n) => {
        m.position.set(...local((q[n].x + q[n + 1].x) / 2, (q[n].y + q[n + 1].y) / 2), (spec.z * (n + 1)) / (spec.links + 1));
        m.rotation.set(0, n % 2 ? Math.PI / 2 - 0.2 : 0.25, angle(q[n], q[n + 1]), 'ZYX');
      });
      const end = q[q.length - 1];
      tail.position.set(...local(end.x, end.y), spec.z);
      // a named plate only rocks a little with its chain, so the name stays readable
      tail.rotation.z = spec.art ? angle(q[0], end) * 0.3 : angle(q[q.length - 2], end);
    });
  }

  // hey, look: the keys' turn at the case file's shake (timed in world/index.js)
  function shake() {
    [1.6, -1.6, 1.2, -0.8].forEach((v, i) => gsap.delayedCall(i * 0.14, () => swing.push(v, i % 2 ? 0 : 0.6)));
  }
  return {
    contents,
    shake,
    hangOn(on, at) {
      group = on;
      pinY = at;
      swing.reset(...anchor());
      // let it find its resting shape before anyone sees it
      for (let i = 0; i < 400 && swing.step(1 / 60); i++);
      pose();
    },
    kick(speed) {
      if (!REDUCED) swing.push(speed, 0);
    },
    // the mouse bats whatever it passes over
    brush(x, y) {
      if (!REDUCED && cursor) swing.push((x - cursor.x) * 14, (y - cursor.y) * 14, x, y);
      cursor = { x, y };
    },
    tick(dt, stage) {
      if (REDUCED || !dt || !swing.step(dt, ...anchor())) return;
      pose();
      stage.touch();
    }
  };
}
