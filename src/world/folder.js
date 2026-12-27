import * as THREE from 'three';
import gsap from 'gsap';
import { sfx } from '../ui/ambience.js';
import { addGlow } from './glow.js';
import * as T from './textures.js';
import { makeClip, paperGeo } from './paper.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';
import { paperRelief } from './surface.js';
import { FILE, dur } from '../config.js';
import { matte } from './material.js';

const SHEET = { w: 2.68, h: 3.6 };

// The case file: back board, tab, contents sheet, and a hinged cover.
export function buildFolder(stage) {
  const group = new THREE.Group();
  const face = (c, side = THREE.FrontSide, color = '#fff') => matte({
    map: toTexture(c), color, roughness: 0.85, alphaTest: 0.5, alphaToCoverage: true, side, bumpMap: paperRelief(2.8, 3.7), bumpScale: 3, shadowSide: THREE.DoubleSide
  });
  const manila = (c) => face(c, THREE.FrontSide, new THREE.Color().setRGB(1.6, 0.86, 0.52));
  const edge = new THREE.MeshBasicMaterial({ visible: false });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  add(group, paperGeo(FILE.w, FILE.h, 0), manila(baked('fileBack')));
  add(group, paperGeo(0.98, 0.42, 0), manila(baked('fileTab')), -0.9, FILE.h / 2 + 0.06, -0.004);
  // Loose pages peeking past the cover
  const page = face(baked('filePage'));
  add(group, new THREE.PlaneGeometry(2.76, 3.72), page, 0.07, -0.03, 0.018).rotation.z = -0.012;
  const sheet = add(group, new THREE.PlaneGeometry(SHEET.w, SHEET.h), face(baked('fileIndex')), 0, 0, 0.03);

  const marker = new THREE.Mesh(
    new THREE.PlaneGeometry(SHEET.w * 0.9, SHEET.h * T.INDEX_ROW * 0.86),
    new THREE.MeshBasicMaterial({ color: '#e0b93a', transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true })
  );
  marker.position.z = 0.036;
  marker.visible = false;
  group.add(marker);

  const hinge = new THREE.Group();
  hinge.position.set(-FILE.w / 2, 0, 0.055);
  group.add(hinge);
  const front = baked('fileCover');
  const cover = add(hinge, new THREE.BoxGeometry(FILE.w, FILE.h, 0.02), [
    edge, edge, edge, edge, manila(front), manila(baked('fileInside'))
  ], FILE.w / 2);
  addGlow(cover, front, new THREE.PlaneGeometry(FILE.w, FILE.h), 0.011);
  const name = baked('fileLabel');
  const labelTex = toTexture(name);
  const label = add(cover, new THREE.PlaneGeometry(2.45, 1.274), matte({
    map: labelTex, alphaTest: 0.5, alphaToCoverage: true, bumpMap: paperRelief(2.45, 1.27), bumpScale: 2.5, emissiveMap: labelTex, emissive: '#ffe0a3', emissiveIntensity: 0, roughness: 0.8
  }), 0, -0.3, 0.013);
  addGlow(label, name);
  const photo = new THREE.Group();
  photo.position.set(0.82, 1.12, 0.02);
  photo.rotation.z = -0.06;
  add(photo, paperGeo(1.05, 1.27, 0.05), face(baked('photo1')));
  const clip = makeClip();
  clip.position.set(-0.2, 0.62, 0);
  photo.add(clip);
  cover.add(photo);

  // Bound down the spine, so the open file reads as one thing and not two sheets
  const spine = -FILE.w / 2;
  add(group, new THREE.BoxGeometry(0.16, FILE.h * 0.98, 0.012), matte({ color: '#3a2a20', roughness: 0.9 }), spine, 0, 0.07);
  const wire = matte({ color: '#8c8c86', roughness: 0.4 });
  for (const at of [-0.32, 0, 0.32]) {
    add(group, new THREE.TorusGeometry(0.12, 0.022, 8, 20, Math.PI), wire, spine, at * FILE.h, 0.072).rotation.x = Math.PI / 2;
  }

  group.position.set(FILE.x, FILE.y, FILE.z);
  group.rotation.z = FILE.rot;
  group.scale.setScalar(FILE.scale);
  stage.scene.add(group);

  cover.userData.item = { id: 'file', label: 'Open the file', code: 'DS-2026', isFile: true };
  sheet.userData.index = true;

  let open = false;
  let motion = null;
  function markRow(i) {
    marker.visible = i >= 0;
    if (i >= 0) marker.position.y = SHEET.h * (0.5 - T.INDEX_TOP - (i + 0.5) * T.INDEX_ROW);
  }
  return {
    group, pickables: [cover, sheet], markRow,
    isOpen: () => open,
    isMoving: () => Boolean(motion?.isActive()),
    rowAt(uv) {
      const i = Math.floor((1 - uv.y - T.INDEX_TOP) / T.INDEX_ROW);
      return open && i >= 0 && i < T.INDEX_ROWS.length ? i : -1;
    },
    hover(on) {
      // Never while it is opening or closing: this would take over halfway
      if (open || motion?.isActive()) return;
      stage.touch(0.5);
      gsap.to(group.position, { z: FILE.z + (on ? 0.12 : 0), duration: dur(0.45), ease: 'power2.out', overwrite: true });
      gsap.to(group.rotation, { x: on ? -0.045 : 0, duration: dur(0.45), ease: 'power2.out' });
      gsap.to(label.material, { emissiveIntensity: on ? 0.3 : 0, duration: dur(0.35) });
    },
    // `spread`: room for both pages. Without it the file stays where it hangs
    // and the cover swings out of view
    set(next, spread) {
      const x = next && spread ? (FILE.w / 2) * FILE.scale : FILE.x;
      if (next === open) {
        if (open && !motion?.isActive()) group.position.x = x;
        return;
      }
      open = next;
      sfx(open ? 'fileOpen' : 'fileShut', { volume: 0.9, after: open ? 180 : 0 });
      markRow(-1);
      const d = open ? 1.25 : 0.95;
      stage.touch(d + 0.4);
      gsap.killTweensOf([group.position, group.rotation, hinge.rotation]);
      motion = gsap.timeline({ defaults: { overwrite: true } })
        .to(group.position, { x, z: open ? 1.3 : FILE.z, duration: dur(d), ease: 'power3.inOut' }, 0)
        .to(group.rotation, { x: 0, z: open ? 0 : FILE.rot, duration: dur(d) }, 0)
        .to(label.material, { emissiveIntensity: 0, duration: dur(0.3) }, 0)
        .to(hinge.rotation, { y: open ? -Math.PI + 0.05 : 0, duration: dur(d), ease: 'power2.inOut' }, open ? dur(0.25) : 0);
    }
  };
}
