import * as THREE from 'three';
import { fuse } from './fuse.js';
import * as T from './textures.js';
import { toTexture } from '../core/assets.js';
import { baked } from '../core/bake.js';
import { BOARD, DOOR, ROOM } from '../config.js';

// The investigator's office. One board unit is about 15cm, so the camera looks
// from standing eye height and the door is a real door.
export function buildRoom(scene) {
  const { left, right, floor, ceiling, back } = ROOM;
  const high = ceiling - floor;
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  /* shell */
  const [paint, relief] = baked('brick');
  const brick = (u, v, oy = 0) => {
    const [map, bumpMap] = [paint, relief].map((c, i) => {
      const t = toTexture(c, i === 0);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(u, v);
      t.offset.y = oy;
      return t;
    });
    return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 5, roughness: 0.9, color: '#a39d92', side: THREE.DoubleSide });
  };
  const wide = right - left;
  add(new THREE.PlaneGeometry(wide, high), brick(wide / 22, 1), (left + right) / 2, (floor + ceiling) / 2, -0.32);
  add(new THREE.PlaneGeometry(back, high), brick(back / 22, 1), right, (floor + ceiling) / 2, back / 2).rotation.y = -Math.PI / 2;

  // Left wall, with the doorway cut through it. Drawn in (z, y).
  const side = new THREE.Shape([[-8, floor], [back, floor], [back, ceiling], [-8, ceiling]].map((p) => new THREE.Vector2(...p)));
  side.holes.push(new THREE.Path([[DOOR.z0, floor], [DOOR.z0, DOOR.top], [DOOR.z1, DOOR.top], [DOOR.z1, floor]].map((p) => new THREE.Vector2(...p))));
  const leftWall = add(new THREE.ExtrudeGeometry(side, { depth: 0.8, bevelEnabled: false }), brick(1 / 22, 1 / high, -floor / high), left - 0.8);
  leftWall.rotation.y = -Math.PI / 2;
  leftWall.position.x = left;

  const boards = toTexture(baked('planks'));
  boards.wrapS = boards.wrapT = THREE.RepeatWrapping;
  boards.repeat.set(4, 4);
  add(new THREE.PlaneGeometry(wide, back), new THREE.MeshStandardMaterial({ map: boards, bumpMap: boards, bumpScale: 2, roughness: 0.6, color: '#8d8479' }), (left + right) / 2, floor, back / 2).rotation.x = -Math.PI / 2;
  const plaster = new THREE.MeshStandardMaterial({ color: '#4b463c', roughness: 1 });
  add(new THREE.PlaneGeometry(wide, back), plaster, (left + right) / 2, ceiling, back / 2).rotation.x = Math.PI / 2;

  /* evidence board */
  const [cork, pits] = baked('cork').map((c, i) => toTexture(c, i === 0));
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD.w, BOARD.h),
    new THREE.MeshStandardMaterial({ map: cork, bumpMap: pits, bumpScale: 3.6, roughness: 1 })
  );
  board.receiveShadow = true;
  scene.add(board);
  const grain = toTexture(T.wood());
  const timber = new THREE.MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 3, roughness: 0.55 });
  const F = 0.34;
  for (const [w, x, y, r] of [
    [BOARD.w + F * 2, 0, BOARD.h / 2 + F / 2, 0], [BOARD.w + F * 2, 0, -BOARD.h / 2 - F / 2, 0],
    [BOARD.h, BOARD.w / 2 + F / 2, 0, Math.PI / 2], [BOARD.h, -BOARD.w / 2 - F / 2, 0, Math.PI / 2]
  ]) add(new THREE.BoxGeometry(w, F, 0.5), timber, x, y, 0).rotation.z = r;
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(wide, 0.7, 0.7), timber, (left + right) / 2, ceiling - 0.35, 5 + i * 6);

  /* door frame and skirting */
  const gloss = new THREE.MeshStandardMaterial({ color: '#33423a', roughness: 0.42 });
  const doorH = DOOR.top - floor;
  for (const z of [DOOR.z0 - 0.2, DOOR.z1 + 0.2]) add(new THREE.BoxGeometry(1, doorH + 0.4, 0.42), gloss, left - 0.4, floor + doorH / 2 + 0.2, z);
  add(new THREE.BoxGeometry(1, 0.42, DOOR.z1 - DOOR.z0 + 0.8), gloss, left - 0.4, DOOR.top + 0.2, (DOOR.z0 + DOOR.z1) / 2);
  add(new THREE.BoxGeometry(wide, 0.8, 0.16), gloss, (left + right) / 2, floor + 0.4, -0.22);

  // Conduit for the lamp switch
  add(new THREE.CylinderGeometry(0.09, 0.09, 18, 16), gloss, 10.3, -1.6, -0.16);
  fuse(scene, [board]);
  return board;
}
