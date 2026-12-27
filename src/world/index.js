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
import { ABOUT_ZONE, BOARD, FILE, HOME_LAMP, LITE, REDUCED, TOUCH, dur } from '../config.js';
import { matte, samples } from './material.js';

// What can be made before any picture or texture has arrived
export function openStage(canvas) {
  const rig = createRig();
  const stage = createStage(canvas, rig.camera);
  rig.setView(stage.view);
  stage.resize();
  const bench = samples(clearFilm);
  if (bench) stage.compile(bench);
  return { rig, stage };
}

// Assembles the room and exposes what the UI needs to drive it. `board` and
// `sheets` are the pictures on their way: fixed ones, and ones with names on.
export async function createWorld({ rig, stage }, data, { board, sheets }, onProgress) {
  // Let the page answer a tap between the heavy steps. The loader needs no
  // frames from here: it moves by itself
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
  // Reflections for metal, enamel and plastic only; paper stays dull
  const polished = new Set();
  const polish = (root) => root.traverse(({ material: m }) => {
    if (!env || !m || Array.isArray(m) || polished.has(m) || !m.userData.shiny) return;
    polished.add(m);
    m.envMap = env;
    light.gloss.push(m);
  });
  polish(scene);
  // Start on the shaders now, with samples of the paper still being drawn: the
  // graphics card works on them while the workers finish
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
  const pickables = [...wall.pickables, ...hanger.pickables, ...folder.pickables];

  const inspector = createInspector(stage, rig, light, evidence.kits, held);

  polish(scene);

  // Next door is put together once somebody is in and settled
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
  // Drawn only when it could be in view
  stage.onTick((t) => nextRoom.tick(t, rig.look.turn > 0.02));
  stage.onTick(evidence.breeze);
  stage.onTick(strings.tick);
  stage.onTick(wall.tick);
  stage.onTick((t) => light.tick(t, rig.camera.position));

  // Flare only from a bulb that is on, in shot, and not behind something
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
    // In night mode the board falls back so the lettering stands alone; anywhere
    // else the picture stays readable
    stage.lens.focus = current === 'home' ? Math.max(0, 1 - rig.look.turn * 3) : 0.25;
  });

  // Focus: the thing in hand, or through the doorway
  const pull = { at: 13, range: 6, blur: 0 };
  stage.onTick((_, dt) => {
    const { look, camera } = rig;
    const kit = inspector.holding();
    let want = { at: pull.at, range: pull.range, blur: 0 };
    if (kit && inspector.isReady()) want = { at: camera.position.distanceTo(kit.contents.getWorldPosition(p)), range: 2.2, blur: 3 };
    else if (look.turn > 0.3) {
      // Rack from the door to what is behind it as it opens
      const through = THREE.MathUtils.smoothstep(nextRoom.door, 0.3, 0.85);
      want = { at: 18 + 13 * through, range: 13, blur: 2 * look.turn };
    }
    const k = 1 - Math.exp(-dt * 5);
    for (const key in pull) stage.focus[key] = pull[key] += (want[key] - pull[key]) * k;
  });

  // A big download, so it waits until somebody is in; until then sheets simply slide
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

  // What the lamp does for each view
  function lampFor(id) {
    if (id === 'home') return HOME_LAMP;
    if (id === 'work') return { ...HOME_LAMP, fill: 0.6 };
    if (id === 'file') return { x: 0, y: 0, level: 0.95, fill: rig.isWide() ? 0.25 : 0.45, cool: 1 };
    const { x, y } = itemFor(id).group.position;
    const dim = evidence.kits[id] && inspector.holding() === evidence.kits[id] ? 0.8 : 1;
    // Work is shown in its own colours, so the lamp turns nearly white for it
    return { x, y, level: light.levelAt(x, y) * dim, fill: 0.3 * dim, cool: id.startsWith('work/') ? 0.25 : 0.7 };
  }

  function focus(id, inset, d) {
    // The camera's own move, heard as air: rising on the way in, falling on the way out
    if (id !== current) {
      if (id === 'home') sfx('riseOut', { volume: 0.75, spread: 0.03 });
      else sfx('riseIn', current === 'home' ? { volume: 0.85, spread: 0.03 } : { volume: 0.4, rate: 1.15 });
    }
    folder.set(id === 'file', rig.isWide());
    current = id;
    recolour();
    if (!evidence.kits[id]) inspector.close();
    const inHand = evidence.kits[id] && inspector.holding() === evidence.kits[id];
    if (!inHand) light.to(lampFor(id), d);
    if (id === 'home') {
      rig.to(rig.home(), d);
    } else if (id === 'file') {
      // Both pages side by side, or on a tall screen only the one with the list
      const f = rig.frame(0, FILE.y, FILE.w * FILE.scale * (rig.isWide() ? 2 : 1), FILE.h * FILE.scale, inset, rig.isWide() ? 1.16 : 1.12);
      rig.to({ ...f, z: f.z + 1.3 }, d);
    } else if (id === 'work') {
      rig.to(rig.frame(0, 0.5, 13.2, 9.4, inset, 1), d);
    } else {
      const it = itemFor(id);
      const { x, y } = it.group.position;
      const z = ABOUT_ZONE;
      const f = id === 'about' ? rig.frame(z.x, z.y, z.w, z.h, inset, 1.08) : rig.frame(x, y, it.w, it.h, inset, 1.35);
      rig.to(f, d);
      if (evidence.kits[id]) inspector.open(id, f, inset);
    }
  }

  // Prints are black and white until looked at
  let current = 'home';
  let pointed = null;
  let hovered = null;
  function recolour() {
    for (const it of evidence.cases) {
      // Fingers cannot hover, so there the opened case is ringed instead
      pencil.mark(it, it === hovered || it.id === pointed || (TOUCH && it.id === current));
      const on = it === hovered || it.id === current || it.id === pointed ? 1 : 0;
      if (it.lit === on) continue;
      it.lit = on;
      gsap.to(it.sat, { value: on, duration: dur(on ? 0.4 : 0.7), ease: 'power2.out', overwrite: true });
    }
  }

  // Closes in on what the visitor slip is describing: a photograph, the file,
  // a sheet to drag. Anything else, or null, is the whole board
  function tour(step, inset) {
    const sheet = [evidence.cases[0], null, evidence.cases[5] || evidence.cases.at(-1)][step];
    if (step === 1) return rig.to(rig.frame(FILE.x, FILE.y, FILE.w * FILE.scale, FILE.h * FILE.scale, inset, 1.25), 1.2);
    if (!sheet) return rig.to(rig.home(), 1.2);
    const { x, y } = sheet.group.position;
    rig.to(rig.frame(x, y, sheet.w, sheet.h, inset, 1.6), 1.2);
  }

  // Swing the lamp to one print without moving the camera
  function point(id) {
    const it = id && itemFor(id);
    pointed = id;
    recolour();
    // Tip the lamp that way and let the rest of the board drop back
    light.to(it ? { ...lampFor(id), level: light.levelAt(it.group.position.x, it.group.position.y) * 0.8, fill: 0.12 } : lampFor('work'), 0.6);
  }

  /* picking */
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
      if (held) return held.object.userData.item;
    }
    const hit = cast(px, py, pickables);
    if (!hit) return null;
    if (hit.object.userData.index) return { isFile: true, row: folder.rowAt(hit.uv) };
    return hit.object.userData.item;
  }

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
      if (item.group) paper?.nudge(item, item.group.position.x < 0 ? 0.32 : -0.32);
    }
    recolour();
  }

  // Anything picked up lands above every sheet already on the board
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

  // The camcorder: the picture turns at once, the lettering burns in after it
  const glow = { v: 0 };
  let tripped = false; // the switch has shorted and nobody has turned it back on
  let watching = false;
  function night(on) {
    watching = on;
    sfx(on ? 'camOn' : 'camOff', { volume: 0.8 });
    wall.mark(on && tripped);
    if (on && tripped) guide(true);
    gsap.to(stage.lens, { night: on ? 1 : 0, duration: dur(0.25), overwrite: true });
    gsap.to(glow, { v: on ? 1 : 0, duration: dur(on ? 1.4 : 0.2), overwrite: true, onUpdate: () => setGlow(glow.v), onComplete: () => setGlow(glow.v) });
  }
  // Sparks at the switch while the lamp struggles. Resolves when it gives out
  function shortCircuit() {
    light.brownout();
    return wall.short().then(() => new Promise((done) => { setTimeout(done, 120); }));
  }
  // A narrow screen cannot see the switch from the file, so go to it, and come
  // back when the light does. A hand on the board always takes over.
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

  // Draw everything once behind the loader so nothing hitches later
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
    // The real pictures, once the room is on show
    sharpen() {
      roomIsUp();
      return stage.sharpen(nextSwap, Promise.all([board.full, sheets.full]));
    },
    night, power, warm, shortCircuit, wakePaper, buildAway,
    // After the empty rope, the handprint on the board is not ink any more
    stainHand: () => { if (!evidence.handprint.red) {
        evidence.handprint.red = true;
        evidence.handprint.mesh.material.map = toTexture(baked('handRed'));
      } },
    // The cursor passing over the board, for the threads to catch on
    brush(px, py) {
      if (inspector.holding() || rig.look.turn > 0.05) return strings.letGo();
      ndc.set((px / view.w) * 2 - 1, 1 - (py / view.h) * 2);
      ray.setFromCamera(ndc, rig.camera);
      const { origin: o, direction: v } = ray.ray;
      const k = (0.13 - o.z) / v.z;
      strings.brush(o.x + v.x * k, o.y + v.y * k);
    },
    inspector, nextRoom, rig, light, tour, parts: hanger.items,
    relight: (d) => light.to(lampFor(current), d), strings, folder, stage, focus, point, pick, hover, stamp,
    raise: (it) => { it.home.z = raised += 0.002; },
    drag(it, dx, dy) {
      const g = it.group.position;
      const k = rig.unitsPerPx();
      if (paper?.has(it)) {
        const at = paper.pinOf(it);
        return paper.carry(it, THREE.MathUtils.clamp(at.x + dx * k, 0.4 - BOARD.w / 2, BOARD.w / 2 - 0.4), THREE.MathUtils.clamp(at.y - dy * k, 1 - BOARD.h / 2, BOARD.h / 2 - 0.2));
      }
      g.x = THREE.MathUtils.clamp(g.x + dx * k, 0.4 - BOARD.w / 2, BOARD.w / 2 - 0.4);
      g.y = THREE.MathUtils.clamp(g.y - dy * k, 0.4 - BOARD.h / 2, BOARD.h / 2 - 0.4);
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
