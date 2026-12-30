import * as THREE from 'three';
import gsap from 'gsap';
import { paperGeo, makePin } from './paper.js';
import { makeFilm, makeFilmShade, makeSlider } from './plastic.js';
import { makeKeychain } from './keychain.js';
import { paperRelief, printMaterial } from './surface.js';
import { swayInWind } from './wind.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';
import { BAGS, spotFor } from '../core/art.js';
import { dur } from '../config.js';
import { matte } from './material.js';

export function buildEvidence({ hang }, { projects }, stage) {
  const flat = (o) => ({ curl: 0.008, ...o });
  hang(baked('cityMap'), ({ key: 'map', mono: true, curl: 0.003, x: 0.1, y: -0.45, w: 10.6, h: 8.15, z: 0.008, rot: -0.012, pin: null }));
  hang(baked('newsLocal'), flat({ key: 'newsLocal', x: 7.0, y: 1.5, w: 1.35, h: 1.87, z: 0.022, rot: 0.07, pin: 2 }));
  hang(baked('newsCity'), flat({ key: 'newsCity', x: -7.05, y: 1.1, w: 1.35, h: 1.87, z: 0.022, rot: -0.07, pin: 2 }));
  const handprint = hang(baked('handprint'), flat({ key: 'handprint', x: -5.05, y: 0.95, w: 1.05, h: 1.38, z: 0.026, rot: 0.09, pin: 2 }));

  const cases = projects.map((p, i) => {
    const [x, y, w, rot] = spotFor(i);
    const print = baked(`case${i}`);
    const h = w * (print.ratio || print.height / print.width);
    const code = `DS-${p.number}`;
    return hang(print, {
      key: `case${i + 1}`, x, y, w, h, rot, id: `work/${i + 1}`, label: p.title, code, mono: true, pin: i % 3 === 1 ? 2 : 0, clip: i % 5 === 2,
      material: { roughness: 0.95 }
    });
  });

  const card = hang(baked('idCard'), {
    key: 'idCard', x: -6.0, y: -0.85, w: 2.4, h: 1.52, rot: -0.05, pin: 0, id: 'about', label: 'Personal identification', code: 'ABOUT'
  });

  // the zip: a raised red ridge along the film's printed line (73.5px down a 300px-a-unit picture), and the
  // slider seated on it, both following the plastic as the mouth bends
  const LIFT = 0.018;
  function onZip(slider, film, w, h) {
    const geo = film.mesh.geometry;
    const { widthSegments: nx, heightSegments: ny } = geo.parameters;
    const p = geo.attributes.position;
    const row = (73.5 / 300 / h) * ny;
    const q = Array.from({ length: 4 }, () => new THREE.Vector3());
    const at = (col, line, out) => {
      const c = THREE.MathUtils.clamp(col, 0, nx - 1e-6);
      const r = THREE.MathUtils.clamp(line, 0, ny - 1e-6);
      const [i, j, u, v] = [Math.floor(c), Math.floor(r), c % 1, r % 1];
      const get = (a, b, t) => t.fromBufferAttribute(p, b * (nx + 1) + a);
      return out.copy(get(i, j, q[0]).lerp(get(i + 1, j, q[1]), u)).lerp(get(i, j + 1, q[2]).lerp(get(i + 1, j + 1, q[3]), u), v);
    };
    const [a, b, along, up, out] = Array.from({ length: 5 }, () => new THREE.Vector3());
    // the point on the line at a column, lifted off the surface; along/up/out are left as its frame
    const seat = (col, to) => {
      along.copy(at(col + 1, row, a)).sub(at(col - 1, row, b)).normalize();
      up.copy(at(col, row - 1, a)).sub(at(col, row + 1, b));
      out.crossVectors(along, up).normalize();
      up.crossVectors(out, along);
      return at(col, row, to).add(film.mesh.position).addScaledVector(out, LIFT);
    };
    const ridge = new THREE.Mesh(new THREE.BufferGeometry(), slider.children[0].material);
    ridge.renderOrder = 3;
    ridge.castShadow = true;
    const seam = () => {
      const path = Array.from({ length: nx + 1 }, (_, i) => seat(THREE.MathUtils.clamp(i, 0.3, nx - 0.3), new THREE.Vector3()));
      ridge.geometry.dispose();
      ridge.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), nx * 2, 0.017, 8);
    };
    const here = new THREE.Vector3();
    const basis = new THREE.Matrix4();
    const ride = () => {
      seat((slider.position.x / w + 0.5) * nx, here);
      slider.quaternion.setFromRotationMatrix(basis.makeBasis(along, up, out));
      // x is left alone: the zip tween owns it
      slider.position.y = here.y;
      slider.position.z = here.z;
    };
    return { ridge, ride, seam };
  }

  function bag(name, opts, contents, puff, kit) {
    const [w, h] = BAGS[name];
    Object.assign(opts, { w, h });
    const back = baked('backPhotos');
    const item = hang(back, {
      ...opts, curl: 0.004, z: 0.05, pin: null, plain: true, pinX: -w / 2 + 0.17,
      material: { transparent: true, roughness: 0.4, depthWrite: false, alphaTest: 0, alphaToCoverage: false }
    });
    item.group.add(contents);
    const film = makeFilm(w, h, puff, baked('filmPhotos'));
    film.mesh.position.z = 0.03;
    film.mesh.userData.item = item;
    item.group.add(film.mesh);
    const shade = makeFilmShade(w, h);
    shade.position.set(Math.sign(opts.x) * 0.22, -0.27, -0.004);
    item.group.add(shade);
    for (const x of [-1, 1]) {
      const pin = makePin(0);
      pin.position.set(x * (w / 2 - 0.17), h / 2 - 0.1, 0.02);
      item.group.add(pin);
    }
    const slide = w / 2 - 0.34;
    const slider = makeSlider();
    slider.position.x = -slide;
    item.group.add(slider);
    const { ridge, ride, seam } = onZip(slider, film, w, h);
    ridge.userData.item = item;
    item.group.add(ridge);
    seam();
    ride();
    const open = film.open;
    film.open = (k) => {
      open(k);
      seam();
      ride();
    };
    const { x, y, z } = contents.position;
    return {
      item, contents, film, slider, slide, ride, mouth: { k: 0 }, home: { x, y, z, rz: contents.rotation.z },
      onOpen() {}, onClose() {}, ...kit
    };
  }

  const fan = [[0.05, -0.2, 0.03], [-0.66, 0.02, 0.11], [0.68, -0.05, -0.1], [-0.58, -0.36, -0.08], [0.6, -0.38, 0.07], [0.2, -0.02, -0.05], [-0.25, -0.1, 0.07]];
  const PILE = [[0, 0, -2.4], [0.02, 0.01, 3.1], [-0.02, -0.015, -4.8], [0.025, 0.015, 5.6], [-0.025, 0.01, -6.2], [-0.015, -0.02, 2.2], [0.03, -0.01, -3.5]];
  const inBag = (n) => 0.008 + (6 - n) * 0.006;
  const prints = new THREE.Group();
  const stack = fan.map(([dx, dy, rot], i) => {
    const m = new THREE.Mesh(paperGeo(1.12, 1.35, 0.002), printMaterial(matte({
      map: toTexture(baked(`photo${i + 1}`)), roughness: 0.62, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, bumpMap: paperRelief(1.12, 1.35), bumpScale: 1.5
    })));
    m.castShadow = m.receiveShadow = true;
    m.position.set(dx, dy, inBag(i));
    m.rotation.z = rot;
    m.userData.item = { id: 'about', held: true };
    prints.add(m);
    return m;
  });
  const sat = (m) => m.material.userData.sat;
  function shuffle() {
    if (stack.moving?.isActive()) return;
    const front = stack.shift();
    stack.push(front);
    stage.touch(0.9);
    const tl = stack.moving = gsap.timeline({ defaults: { duration: dur(0.36), ease: 'power3.out' } });
    tl.to(front.position, { x: 1.15, y: 0.06, z: 0.2, duration: dur(0.26), ease: 'power2.out' }, 0)
      .to(front.rotation, { z: -0.24, duration: dur(0.26) }, 0)
      .to(sat(front), { value: 0 }, 0);
    stack.forEach((m, n) => {
      const [x, y, deg] = PILE[n];
      const when = m === front ? dur(0.26) : dur(0.08);
      if (m === front) tl.set(m.position, { z: -0.02 }, when);
      tl.to(m.position, { x, y, z: (6 - n) * 0.014 }, when).to(m.rotation, { z: THREE.MathUtils.degToRad(deg) }, when);
    });
    tl.to(sat(stack[0]), { value: 1 }, dur(0.12));
  }
  const photos = bag('photos', { key: 'photos', x: -5.95, y: -2.98, rot: 0.035, id: 'about', label: 'Photographs of the subject', code: 'ABOUT' }, prints, 0.18, {
    key: 9, size: [1.2, 1.42], fill: 0.68, limit: 0.5, next: shuffle,
    onOpen(tl, when) {
      stack.forEach((m, n) => {
        const [x, y, deg] = PILE[n];
        tl.to(m.position, { x, y, z: inBag(n), duration: 0.45, ease: 'power2.inOut' }, when - 0.7)
          .to(m.rotation, { z: THREE.MathUtils.degToRad(deg), duration: 0.45 }, when - 0.7);
      });
      tl.to(sat(stack[0]), { value: 1, duration: 0.6 }, when + 0.6);
    },
    onClose(tl, when) {
      stack.moving?.progress(1);
      stack.forEach((m, n) => {
        const [x, y, rot] = fan[n];
        tl.to(m.position, { x, y, z: inBag(n), duration: 0.35 }, when + 0.35)
          .to(m.rotation, { z: rot, duration: 0.35 }, when + 0.35)
          .to(sat(m), { value: 0, duration: 0.4 }, when);
      });
    }
  });

  const keys = makeKeychain();
  const keyring = hang(baked('tagLapse'), {
    key: 'store', x: 5.25, y: 0.15, w: 1.2, h: 1.5, rot: -0.05, z: 0.09, curl: 0, pin: 0, plain: true,
    id: 'store', label: 'LAPSE!T and DROP!T', code: 'STORE', material: { visible: false }
  });
  // hangs by its own chains, not by the paper physics
  keyring.swings = false;
  keyring.kick = keys.kick;
  keyring.group.add(keys.contents);
  keys.hangOn(keyring.group, keyring.h / 2 - 0.1);
  // on the board any part of it opens the store; in the hand it is only there to be turned
  const parts = [];
  keys.contents.traverse((o) => {
    o.userData = { item: keyring, inHand: { id: 'store', held: true } };
    if (o.isMesh) parts.push(o);
  });
  const keychain = {
    item: keyring, contents: keys.contents, home: { x: 0, y: 0, z: 0, rz: 0 }, onOpen() {}, onClose() {},
    key: 24, size: [1.5, 1.5], fill: 0.62, spin: true
  };

  const contact = hang(baked('receipt'), {
    key: 'receipt', x: 7.0, y: -2.3, w: 1.85, h: 3.56, rot: -0.045, curl: 0.03, id: 'contact', label: 'Known channels', code: 'CONTACT'
  });

  for (const [note, x, y, rot] of [['noteWho', -1.45, 2.42, 0.14], ['noteKaun', 1.42, 2.4, -0.11]]) {
    hang(baked(note), { key: note, x, y, w: 0.54, h: 0.54, rot, curl: 0, z: 0.03, pin: null, taped: true });
  }

  return {
    cases, card, contact, handprint, photos: photos.item, store: keyring, keys, tags: parts,
    kits: { about: photos, store: keychain },
    breeze: swayInWind(contact, stage),
    jingle: (_, dt) => keys.tick(dt, stage)
  };
}
