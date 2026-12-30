import * as THREE from 'three';
import gsap from 'gsap';
import * as T from './textures.js';
import { createStage } from '../core/stage.js';
import { createRig } from '../core/camera.js';
import { toTexture } from '../core/assets.js';
import { baked, loadAway, nextSwap, roomIsUp } from '../core/bake.js';
import { buildRoom } from './room.js';
import { buildLighting } from './lighting.js';
import { createHanger, sheetMaterial } from './paper.js';
import { buildEvidence } from './evidence.js';
import { buildStrings } from './strings.js';
import { buildFolder } from './folder.js';
import { createPencil } from './pencil.js';
import { makeSwitch } from './switch.js';
import { setGlow } from './glow.js';
import { createInspector, heldLights } from './inspect.js';
import { clearFilm } from './plastic.js';
import { makeEnv } from '../core/env.js';
import { sfx } from '../ui/ambience.js';
import { inside } from '../core/bounds.js';
import { ABOUT_ZONE, FILE, HOME_LAMP, LITE, REDUCED, TOUCH, dur } from '../config.js';
import { matte, samples } from './material.js';

export function openStage(canvas) {
  const rig = createRig();
  const stage = createStage(canvas, rig.camera);
  rig.setView(stage.view);
  stage.resize();
  const bench = samples(clearFilm);
  if (bench) stage.compile(bench);
  return { rig, stage };
}

// glues the whole room together
export async function createWorld({ rig, stage }, data, { board, sheets }, onProgress) {
  let steps = 0;
  const breathe = () => {
    onProgress(++steps / 5);
    return new Promise((done) => { setTimeout(done); });
  };
  const { scene, view } = stage;

  await board.open;
  const env = baked('env') ? makeEnv() : null;
  const cork = buildRoom(scene);
  await breathe();
  const light = buildLighting(stage);
  const wall = makeSwitch(scene);
  const pencil = createPencil(scene);
  const held = heldLights(scene);
  const polished = new Set();
  const polish = (root) => root.traverse(({ material: m }) => {
    if (!env || !m || Array.isArray(m) || polished.has(m) || !m.userData.shiny) return;
    polished.add(m);
    m.envMap = env;
    light.gloss.push(m);
  });
  polish(scene);
  const first = new THREE.Group();
  for (const mono of [true, false]) first.add(new THREE.Mesh(new THREE.PlaneGeometry(), sheetMaterial(baked('handprint'), { relief: [1, 1], mono })));
  scene.add(first);
  const early = stage.compile();
  scene.remove(first);
  await breathe();
  await sheets.open;
  const hanger = createHanger(scene);
  const evidence = buildEvidence(hanger, data, stage);
  await breathe();
  const strings = buildStrings(scene, evidence, stage);
  const folder = buildFolder(stage);
  const pickables = [...wall.pickables, ...hanger.pickables, ...folder.pickables, ...evidence.tags];

  const inspector = createInspector(stage, rig, light, evidence.kits, held);

  polish(scene);

  const nextRoom = { door: 0.07, power: 0, ready: false, tick() {}, arrive: () => 0 };
  async function buildAway() {
    const pause = () => new Promise((done) => { (window.requestIdleCallback || setTimeout)(done, { timeout: 400 }); });
    const [{ buildNextRoom }] = await Promise.all([import('./nextroom.js'), loadAway()]);
    await buildNextRoom(scene, nextRoom, pause);
    nextRoom.parts.forEach(polish);
    await stage.prepare(scene.children.filter((o) => !o.isLight), nextRoom.lights, pause);
    stage.pulse();
    nextRoom.ready = true;
  }

  await breathe();
  stage.onTick(rig.tick);
  stage.onTick(inspector.tick);
  stage.onTick((t) => nextRoom.tick(t, rig.look.turn > 0.02));
  stage.onTick(evidence.breeze);
  stage.onTick(evidence.jingle);
  // every 20 seconds the case file or the keys, picked at random, shakes for attention
  const fidget = () => {
    (Math.random() < 0.5 ? folder.shake : evidence.keys.shake)();
    gsap.delayedCall(20, fidget);
  };
  if (!REDUCED) gsap.delayedCall(20, fidget);
  stage.onTick(strings.tick);
  stage.onTick(wall.tick);
  stage.onTick((t) => light.tick(t, rig.camera.position));

  const p = new THREE.Vector3();
  const flare = (name, at, on) => {
    p.copy(at).project(rig.camera);
    const inShot = p.z < 1 && on > 0.01 ? THREE.MathUtils.smoothstep(1.12 - Math.max(Math.abs(p.x), Math.abs(p.y)), 0, 0.2) : 0;
    stage.lens.set(name, p.x / 2 + 0.5, p.y / 2 + 0.5, inShot * on);
  };
  stage.onTick(() => {
    rig.camera.updateMatrixWorld();
    light.facing = Math.max(0, 1 - rig.look.turn * 2.5);
    flare('lampA', light.at, light.on * (1 - 0.8 * light.covered()));
    stage.lens.focus = current === 'home' ? Math.max(0, 1 - rig.look.turn * 3) : 0.25;
  });

  const pull = { at: 13, range: 6, blur: 0 };
  stage.onTick((_, dt) => {
    const { look, camera } = rig;
    const kit = inspector.holding();
    let want = { at: pull.at, range: pull.range, blur: 0 };
    if (kit && inspector.isReady()) want = { at: camera.position.distanceTo(kit.contents.getWorldPosition(p)), range: 2.2, blur: 3 };
    else if (look.turn > 0.3) {
      const through = THREE.MathUtils.smoothstep(nextRoom.door, 0.3, 0.85);
      want = { at: 18 + 13 * through, range: 13, blur: 2 * look.turn };
    }
    const k = 1 - Math.exp(-dt * 5);
    for (const key in pull) stage.focus[key] = pull[key] += (want[key] - pull[key]) * k;
  });

  let paper = null;
  function wakePaper() {
    if (REDUCED || LITE) return;
    import('./physics.js')
      .then((m) => m.createPaper(hanger.items.filter((it) => it.id && it.swings), stage, strings.relay))
      .then((made) => {
        paper = made;
        stage.onTick(paper.tick);
      })
      .catch((err) => console.warn('Paper physics unavailable', err));
  }

  const itemFor = (id) => id.startsWith('work/')
    ? evidence.cases[+id.slice(5) - 1]
    : { about: evidence.photos, contact: evidence.contact, store: evidence.store }[id];

  function lampFor(id) {
    if (id === 'home') return HOME_LAMP;
    if (id === 'work') return { ...HOME_LAMP, fill: 0.6 };
    if (id === 'file') return { x: 0, y: 0, level: 0.95, fill: rig.isWide() ? 0.25 : 0.45, cool: 1 };
    const { x, y } = itemFor(id).group.position;
    const dim = evidence.kits[id] && inspector.holding() === evidence.kits[id] ? 0.8 : 1;
    return { x, y, level: light.levelAt(x, y) * dim, fill: 0.3 * dim, cool: id.startsWith('work/') ? 0.25 : 0.7 };
  }

  function focus(id, inset, d) {
    if (id !== current) {
      if (id === 'home') sfx('riseOut', { volume: 0.75, spread: 0.03 });
      else sfx('riseIn', current === 'home' ? { volume: 0.85, spread: 0.03 } : { volume: 0.4, rate: 1.15 });
    }
    folder.set(id === 'file', rig.isWide());
    current = id;
    pointed = null;
    if (spotted) light.shine((spotted = null));
    recolour();
    if (!evidence.kits[id]) inspector.close();
    const inHand = evidence.kits[id] && inspector.holding() === evidence.kits[id];
    if (!inHand) light.to(lampFor(id), d);
    spotlight();
    if (id === 'home') {
      rig.to(rig.home(), d);
    } else if (id === 'file') {
      const f = rig.frame(0, FILE.y, FILE.w * FILE.scale * (rig.isWide() ? 2 : 1), FILE.h * FILE.scale, inset, rig.isWide() ? 1.16 : 1.12);
      rig.to({ ...f, z: f.z + 1.3 }, d);
    } else if (id === 'work') {
      rest = rig.frame(0, 0.5, 13.2, 9.4, inset, 1);
      rig.to(rest, d);
    } else {
      const it = itemFor(id);
      const { x, y } = it.group.position;
      const z = ABOUT_ZONE;
      const f = id === 'about' ? rig.frame(z.x, z.y, z.w, z.h, inset, 1.08) : rig.frame(x, y, it.w, it.h, inset, 1.35);
      rig.to(f, d);
      if (evidence.kits[id]) inspector.open(id, f, inset);
    }
  }

  let current = 'home';
  let pointed = null;
  let hovered = null;
  function recolour() {
    for (const it of evidence.cases) {
      pencil.mark(it, it === hovered || it.id === pointed || (TOUCH && it.id === current));
      const on = it === hovered || it.id === current || it.id === pointed ? 1 : 0;
      if (it.lit === on) continue;
      it.lit = on;
      gsap.to(it.sat, { value: on, duration: dur(on ? 0.4 : 0.7), ease: 'power2.out', overwrite: true });
    }
  }

  let spotted = null;
  let rest = null;
  // lights out, one star of the show
  function spotlight() {
    const open = TOUCH && current.startsWith('work/');
    const board = current === 'work';
    if (!open && !board) return;
    const it = open ? itemFor(current) : (!TOUCH && (evidence.cases.find((c) => c.id === pointed) || evidence.cases.find((c) => c === hovered))) || null;
    if (it === spotted) return;
    if (board && !REDUCED) {
      // rest is offset from (0, 0.5) by the panel; keep that offset so the print lands beside it
      const k = 0.75;
      const at = it?.group.position;
      rig.to(at ? { x: at.x + rest.x * k, y: at.y + (rest.y - 0.5) * k, z: rest.z * k } : rest, 0.5);
    }
    spotted = it;
    light.shine(it, open ? 0.65 : undefined);
    const base = lampFor(current);
    light.to(it ? { ...base, level: 0.05, fill: 0.05 } : base, 0.4);
  }

  function tour(step, inset) {
    const sheet = [evidence.cases[0], null, evidence.cases[5] || evidence.cases.at(-1)][step];
    if (step === 1) return rig.to(rig.frame(FILE.x, FILE.y, FILE.w * FILE.scale, FILE.h * FILE.scale, inset, 1.25), 1.2);
    if (!sheet) return rig.to(rig.home(), 1.2);
    const { x, y } = sheet.group.position;
    rig.to(rig.frame(x, y, sheet.w, sheet.h, inset, 1.6), 1.2);
  }

  function point(id) {
    pointed = id;
    recolour();
    spotlight();
  }

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function cast(px, py, targets) {
    ndc.set((px / view.w) * 2 - 1, 1 - (py / view.h) * 2);
    ray.setFromCamera(ndc, rig.camera);
    return ray.intersectObjects(targets, false)[0];
  }
  function pick(px, py) {
    const kit = inspector.holding();
    if (kit) {
      ndc.set((px / view.w) * 2 - 1, 1 - (py / view.h) * 2);
      ray.setFromCamera(ndc, rig.camera);
      const held = ray.intersectObject(kit.contents, true)[0];
      if (held) return held.object.userData.inHand ?? held.object.userData.item;
    }
    const hit = cast(px, py, pickables);
    if (!hit) return null;
    if (hit.object.userData.index) return { isFile: true, row: folder.rowAt(hit.uv) };
    return hit.object.userData.item;
  }

  // lift the print when you hover
  function hover(item) {
    if (item?.held || item?.prop) item = null;
    if (item === hovered) return;
    const lift = (it, on) => {
      if (it.isFile) return folder.hover(on);
      stage.touch(0.4);
      gsap.to(it.group.position, { z: it.home.z + (on ? 0.1 : 0), duration: dur(0.35), ease: 'power2.out', onUpdate: () => strings.relay(it) });
      gsap.to(it.group.rotation, { x: on ? -0.05 : 0, duration: dur(0.35) });
    };
    if (hovered) lift(hovered, false);
    hovered = item;
    if (item) {
      sfx('rustle', { volume: 0.4, spread: 0.12, gap: 140 });
      lift(item, true);
      item.kick?.(1.2);
      if (item.group) paper?.nudge(item, item.group.position.x < 0 ? 0.32 : -0.32);
    }
    recolour();
    spotlight();
  }

  let raised = 0.07;
  const stamps = [];
  function stamp(px, py, text, dark) {
    const at = cast(px, py, [cork])?.point;
    if (!at) return false;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 0.625),
      matte({ map: toTexture(T.inkStamp(text, dark)), transparent: true, roughness: 1, depthWrite: false })
    );
    m.position.set(at.x, at.y, 0.018);
    m.rotation.z = Math.random() * 0.4 - 0.2;
    scene.add(m);
    sfx('stamp', { volume: 0.95, spread: 0.07 });
    gsap.from(m.scale, { x: 1.5, y: 1.5, duration: dur(0.18), ease: 'power4.in' });
    stamps.push(m);
    if (stamps.length > 14) {
      const old = stamps.shift();
      scene.remove(old);
      old.material.map.dispose();
      old.material.dispose();
      old.geometry.dispose();
    }
    return true;
  }

  const glow = { v: 0 };
  let tripped = false;
  let watching = false;
  function night(on) {
    watching = on;
    sfx(on ? 'camOn' : 'camOff', { volume: 0.8 });
    wall.mark(on && tripped);
    if (on && tripped) guide(true);
    gsap.to(stage.lens, { night: on ? 1 : 0, duration: dur(0.25), overwrite: true });
    gsap.to(glow, { v: on ? 1 : 0, duration: dur(on ? 1.4 : 0.2), overwrite: true, onUpdate: () => setGlow(glow.v), onComplete: () => setGlow(glow.v) });
  }
  function shortCircuit() {
    if (current === 'home') rig.to(rig.home(), 1.2);
    light.brownout();
    return wall.short().then(() => new Promise((done) => { setTimeout(done, 120); }));
  }
  let guided = null;
  function guide(on) {
    guided?.kill();
    guided = null;
    if (rig.isWide() || current !== 'home') return;
    if (on) guided = gsap.delayedCall(1.3, () => current === 'home' && rig.to({ ...rig.home(), x: 8.8, y: -1 }, 1.6));
    else guided = gsap.delayedCall(0.7, () => current === 'home' && rig.to(rig.home(), 1.4));
  }
  function power(on, short = false) {
    if (on && tripped && watching) guide(false);
    tripped = !on && short;
    wall.mark(watching && tripped);
    wall.set(on);
    light.power(on);
  }

  async function warm() {
    await early;
    await stage.compile();
    await stage.upload();
    onProgress(1);
    stage.start();
    inspector.warm(true);
    wall.warm(true);
    setGlow(0, true);
    await new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); });
    inspector.warm(false);
    wall.warm(false);
    setGlow(0);
  }

  return {
    sharpen() {
      roomIsUp();
      return stage.sharpen(nextSwap, Promise.all([board.full, sheets.full]));
    },
    night, power, warm, shortCircuit, wakePaper, buildAway,
    stainHand: () => { if (!evidence.handprint.red) {
        evidence.handprint.red = true;
        evidence.handprint.mesh.material.map = toTexture(baked('handRed'));
      } },
    brush(px, py) {
      if (inspector.holding() || rig.look.turn > 0.05) return strings.letGo();
      ndc.set((px / view.w) * 2 - 1, 1 - (py / view.h) * 2);
      ray.setFromCamera(ndc, rig.camera);
      const { origin: o, direction: v } = ray.ray;
      const k = (0.13 - o.z) / v.z;
      strings.brush(o.x + v.x * k, o.y + v.y * k);
      evidence.keys.brush(o.x + v.x * k, o.y + v.y * k);
    },
    inspector, nextRoom, rig, light, tour, parts: hanger.items,
    relight: (d) => light.to(lampFor(current), d), strings, folder, stage, focus, showKeys: (on) => { evidence.keys.contents.visible = on; }, point, pick, hover, stamp,
    raise: (it) => { it.home.z = raised += 0.002; },
    drag(it, dx, dy) {
      const g = it.group.position;
      const k = rig.unitsPerPx();
      if (paper?.has(it)) {
        const at = paper.pinOf(it);
        return paper.carry(it, at.x + dx * k, at.y - dy * k);
      }
      [g.x, g.y] = inside(g.x + dx * k, g.y - dy * k, it.w, it.h, it.group.rotation.z);
      stage.touch();
      strings.relay(it);
    },
    resetLayout() {
      stage.touch(0.9);
      paper?.home();
      for (const it of hanger.items) {
        if (paper?.has(it)) continue;
        gsap.to(it.group.position, { x: it.home.x, y: it.home.y, duration: dur(0.8), ease: 'power3.inOut', onUpdate: () => strings.relay(it) });
      }
    }
  };
}
