import * as THREE from 'three';
import gsap from 'gsap';
import * as T from './textures.js';
import { paperGeo, makePin } from './paper.js';
import { makeFilm, makeFilmShade, makePenDrive, makeSlider } from './plastic.js';
import { paperRelief, printMaterial } from './surface.js';
import { swayInWind } from './wind.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';
import { LITE, SPOTS, dur } from '../config.js';

// Everything pinned around the file.
export function buildEvidence({ hang }, { settings, projects }, { covers, portraits, plugin, map }, stage) {
  /* background: the city, two cuttings and a palm */
  const flat = (o) => ({ curl: 0.008, ...o });
  const jobs = projects.map((p) => p.description).join(' ');
  hang(T.cityMap(map), ({ mono: true, curl: 0.003, x: 0.1, y: -0.45, w: 10.6, h: 8.15, z: 0.008, rot: -0.012, pin: null }));
  hang(T.newspaper('The Rajasthan Night', 'LAPSE!T V2 now on sale', jobs, plugin), flat({ x: 7.0, y: 1.5, w: 1.95, h: 2.7, z: 0.022, rot: 0.07, pin: 2 }));
  hang(T.newspaper('Delhi Evening', 'Designer leaves trail of posters', jobs, covers[4] || covers[0]), flat({ x: -7.05, y: 1.1, w: 1.95, h: 2.7, z: 0.022, rot: -0.07, pin: 2 }));
  const handprint = hang(T.handprint(baked('handBase')), flat({ x: -5.05, y: 0.85, w: 1.55, h: 2.03, z: 0.026, rot: 0.09, pin: 2 }));

  /* case photographs */
  const res = LITE ? 260 : 400;
  const cases = projects.map((p, i) => {
    const [x, y, w, rot] = SPOTS[i] || [T.rnd(-7, 7), T.rnd(-4, 4), 1.5, T.rnd(-0.1, 0.1)];
    const h = T.printHeight(w, covers[i]);
    const code = `DS-${p.number}`;
    return hang(T.casePrint(covers[i], w, h, p.title, code, res), {
      x, y, w, h, rot, id: `work/${i + 1}`, label: p.title, code, mono: true, pin: i % 3 === 1 ? 2 : 0, clip: i % 5 === 2,
      material: { roughness: 0.95 }
    });
  });

  /* the subject */
  const card = hang(T.idCard(settings, portraits[0]), {
    x: -6.0, y: -0.95, w: 2.1, h: 1.33, rot: -0.05, pin: 0, id: 'about', label: 'Personal identification', code: 'ABOUT'
  });

  /* sealed bags: hang() supplies the back sheet, contents go in, film goes on */
  function bag(opts, contents, puff, printed, kit) {
    const { w, h } = opts;
    const item = hang(T.plasticBack(w, h), {
      ...opts, curl: 0.004, z: 0.05, pin: null, plain: true, pinX: -w / 2 + 0.17,
      material: { transparent: true, roughness: 0.4, depthWrite: false, alphaTest: 0 }
    });
    item.group.add(contents);
    const film = makeFilm(w, h, puff, printed);
    film.mesh.position.z = 0.03;
    film.mesh.userData.item = item;
    item.group.add(film.mesh);
    const shade = makeFilmShade(w, h);
    shade.position.set(Math.sign(opts.x) * 0.05, -0.06, -0.025);
    item.group.add(shade);
    // Pinned at the corners so the mouth stays clear
    for (const x of [-1, 1]) {
      const pin = makePin(0);
      pin.position.set(x * (w / 2 - 0.17), h / 2 - 0.1, 0.02);
      item.group.add(pin);
    }
    const slide = w / 2 - 0.34;
    const slider = makeSlider();
    slider.position.set(-slide, h / 2 - 0.26, 0.09);
    item.group.add(slider);
    const { x, y, z } = contents.position;
    return {
      item, contents, film, slider, slide, mouth: { k: 0 }, home: { x, y, z, rz: contents.rotation.z },
      onOpen() {}, onClose() {}, ...kit
    };
  }

  // Resting places in the bag, then the pile from the old site: [x, y, degrees]
  const fan = [[0.05, -0.2, 0.03], [-0.66, 0.02, 0.11], [0.68, -0.05, -0.1], [-0.58, -0.36, -0.08], [0.6, -0.38, 0.07], [0.2, -0.02, -0.05], [-0.25, -0.1, 0.07]];
  const PILE = [[0, 0, -2.4], [0.02, 0.01, 3.1], [-0.02, -0.015, -4.8], [0.025, 0.015, 5.6], [-0.025, 0.01, -6.2], [-0.015, -0.02, 2.2], [0.03, -0.01, -3.5]];
  const inBag = (n) => 0.008 + (6 - n) * 0.006; // pressed flat under the film
  const prints = new THREE.Group();
  const stack = portraits.map((img, i) => {
    const [dx, dy, rot] = fan[i];
    const m = new THREE.Mesh(paperGeo(1.12, 1.35, 0.002), printMaterial(new THREE.MeshStandardMaterial({
      map: toTexture(T.polaroid(img, 1.6)), roughness: 0.62, alphaTest: 0.5, side: THREE.DoubleSide, bumpMap: paperRelief(1.12, 1.35), bumpScale: 1.5
    })));
    m.castShadow = m.receiveShadow = true;
    m.position.set(dx, dy, inBag(i));
    m.rotation.z = rot;
    m.userData.item = { id: 'about', held: true };
    prints.add(m);
    return m;
  });
  const sat = (m) => m.material.userData.sat;
  // Every card moves up one place together; the front one goes round the side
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
  const photos = bag({ x: -5.95, y: -2.98, w: 2.95, h: 2.6, rot: 0.035, id: 'about', label: 'Photographs of the subject', code: 'ABOUT' }, prints, 0.18, null, {
    key: 9, size: [1.2, 1.42], fill: 0.68, limit: 0.5, next: shuffle,
    onOpen(tl, when) {
      // They gather into a pile on the way up, before they clear the mouth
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

  const drive = makePenDrive(plugin);
  drive.position.set(0.08, -0.38, 0.086);
  drive.rotation.z = -0.42;
  drive.traverse((o) => { o.userData.item = { id: 'store', held: true }; });
  const pendrive = bag({ x: 5.25, y: 0.15, w: 1.95, h: 2.75, rot: -0.05, id: 'store', label: 'LAPSE!T v2', code: 'STORE' }, drive, 0.28, ['LAPSE!T V2', 'NO. LPT-02', 'Rs. 185 / $1.99'], {
    key: 24, size: [0.95, 1.7], fill: 0.66, spin: true
  });

  const contact = hang(T.receipt(settings), {
    x: 7.0, y: -2.3, w: 1.7, h: 3.27, rot: -0.045, curl: 0.03, id: 'contact', label: 'Known channels', code: 'CONTACT'
  });

  /* two notes, no more */
  for (const [t, c, x, y, rot] of [['WHO IS\nHE?', '#cbb765', -1.45, 2.42, 0.14], ['KAUN?', '#a9a878', 1.42, 2.4, -0.11]]) {
    hang(T.sticky(t, c), { x, y, w: 0.74, h: 0.74, rot, curl: 0, z: 0.03, pin: null, taped: true });
  }

  return {
    cases, card, contact, handprint, photos: photos.item, store: pendrive.item,
    kits: { about: photos, store: pendrive },
    breeze: swayInWind(contact, stage)
  };
}
