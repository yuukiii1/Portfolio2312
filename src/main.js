import './style.css';
import gsap from 'gsap';
import { loadData, loadFonts, loadImages } from './core/assets.js';
import { createWorld, openStage } from './world/index.js';
import { INDEX_ROWS } from './world/textures.js';
import { bakeAll, baked } from './core/bake.js';
import { createIntro } from './motion/intro.js';
import { createIdleManager } from './motion/idle.js';
import { createShortCircuit } from './motion/shortcircuit.js';
import { createGyro } from './ui/gyro.js';
import { createLoader } from './ui/loader.js';
import { createPanel } from './ui/panel.js';
import { createGamepad } from './ui/gamepad.js';
import { ambience } from './ui/ambience.js';
import { bindInput } from './ui/input.js';
import { tearElement } from './world/torn.js';
import { REDUCED, TOUCH, dur } from './config.js';

const $ = (s) => document.querySelector(s);
const STAMPS = ['ARCHIVED', 'CONFIDENTIAL', 'DS *', 'HIRE ME', 'IK YOU ARE ENJOYING IT', 'BHENCH*D', 'TMKC LAWDE BAS KAR'];

const loader = createLoader();
const textures = bakeAll(); // under way while everything else downloads
const fonts = loadFonts();
const data = await loadData().catch((err) => {
  loader.fail('The file did not arrive. Check your connection and refresh.');
  throw err;
});
const count = data.projects.length;
let world = null;
let panel = null;
let view = null;
let entered = false;
let input = null;
let pad = { rumble() {} };
let gyro = null;

/* ---------- routing: the hash is the single source of truth ---------- */
function parse() {
  const raw = location.hash.slice(1).toLowerCase();
  const m = raw.match(/^work\/(\d+)$/);
  if (m) return +m[1] >= 1 && +m[1] <= count ? raw : 'work';
  return ['file', 'work', 'about', 'contact', 'store'].includes(raw) ? raw : 'home';
}
function go(next) {
  if (next === 'resume') return $('#resume').click();
  if (location.hash.slice(1) === next) return;
  location.hash = next;
}
function render(d) {
  const next = parse();
  if (next === view) return;
  view = next;
  document.body.dataset.view = view.split('/')[0];
  $('#index').hidden = true;
  $('#index-toggle').setAttribute('aria-expanded', 'false');
  const bare = view === 'home' || (view === 'file' && world);
  if (bare) panel.hide();
  else panel.show(view);
  world?.rig.steady(view === 'home' ? 1 : 0.12);
  world?.focus(view, bare ? {} : panel.inset(), d);
  world?.hover(null);
  $('#tip').hidden = true;
  $('#hint').textContent = hint();
}
function hint() {
  if (view !== 'home') return '';
  if (!$('#cue').hidden) return '';
  if (!lampOn && !document.body.classList.contains('is-night')) return 'The lamp is off. Try night vision.';
  if (gyro?.isNew()) return 'Move your phone to look around';
  return TOUCH ? 'Tap the file to open it' : 'Click the file to open it';
}

/* ---------- always-available controls ---------- */
$('#sound').addEventListener('click', async () => {
  const on = await ambience.toggle();
  $('#sound').lastChild.textContent = on ? 'Sound on' : 'Sound off';
  $('#sound').setAttribute('aria-pressed', String(on));
});
$('#index-toggle').addEventListener('click', () => {
  const open = $('#index').hidden;
  $('#index').hidden = !open;
  $('#index-toggle').setAttribute('aria-expanded', String(open));
});
$('#back').addEventListener('click', back);
// One step back: close the index, or return to the board
function back() {
  if (!$('#index').hidden) $('#index-toggle').click();
  else go('home');
}

addEventListener('keydown', (e) => {
  if (!entered || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') back();
  if (e.key === 'n' || e.key === 'N') toggleNight();
  if (e.key === 'l' || e.key === 'L') toggleLamp();
  const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (move) step(move);
});

function step(by) {
  if (view.startsWith('work/')) go(`work/${((+view.slice(5) - 1 + by + count) % count) + 1}`);
  else {
    const order = ['home', 'file', 'work', 'about', 'contact', 'store'];
    go(order[(order.indexOf(view) + by + order.length) % order.length]);
  }
}

// The switch on the wall, also on L and in the index
let lampOn = true;
function toggleLamp() {
  if (!world || !entered) return;
  lampOn = !lampOn;
  world.power(lampOn);
  ambience.lamp(lampOn);
  pad.rumble(0.2, 0.5, 60);
  if (lampOn) cue(false);
  $('#lamp').textContent = lampOn ? 'Turn lamp off' : 'Turn lamp on';
  $('#hint').textContent = hint();
}
$('#lamp').addEventListener('click', toggleLamp);

// After a short: a note above the night vision button, pointing at it
let nod = null;
function cue(on) {
  $('#cue').hidden = !on;
  nod?.kill();
  nod = on && !REDUCED ? gsap.fromTo('#cue svg', { y: 0 }, { y: 9, duration: 0.55, ease: 'sine.inOut', repeat: -1, yoyo: true }) : null;
}

// Camcorder: sees in the dark, and picks out the lettering that matters
let taping = 0;
function toggleNight() {
  if (!world || !entered) return;
  const on = document.body.classList.toggle('is-night');
  $('#night').setAttribute('aria-pressed', String(on));
  $('#night').lastChild.textContent = on ? 'Camera off' : 'Night vision';
  world.night(on);
  if (on) cue(false);
  $('#hint').textContent = hint();
  clearInterval(taping);
  if (!on) return;
  const from = Date.now();
  const show = () => { $('#tape-time').textContent = new Date(Date.now() - from).toISOString().slice(12, 19); };
  show();
  taping = setInterval(show, 1000);
}
$('#night').addEventListener('click', toggleNight);

/* ---------- start ---------- */
for (const [sel, amp, rim] of [['#panel', 13, 9], ['.gate-card', 13, 9], ['#index', 9, 6], ['#tip', 5, 3], ['#cue', 7, 5], ['.hud .btn', 5, 3]]) {
  document.querySelectorAll(sel).forEach((el) => tearElement(el, amp, rim));
}

panel = createPanel(data, {
  go,
  onDrift: (p) => world && gsap.to(world.rig.pos, { drift: -p * 0.45, duration: dur(0.5), ease: 'power2.out', overwrite: 'auto' }),
  onPoint: (id) => world?.point(id)
});

const gate = $('#gate');
let intro = null;
try {
  const set = openStage($('#scene'));
  const [images] = await Promise.all([
    loadImages(data, (p) => loader.set(p * 0.45)),
    fonts,
    textures
  ]);
  loader.set(0.5);
  world = await createWorld(set, data, images, (p) => loader.set(0.5 + p * 0.4));
  intro = createIntro(world);
} catch (err) {
  // No WebGL: the index and every document still work
  console.error(err);
  document.body.classList.add('no-webgl');
}

function enter(cut) {
  if (entered) return;
  entered = true;
  document.body.classList.add('is-in');
  if (world) {
    setTimeout(world.wakePaper, 2500);
    createShortCircuit(world, () => view === 'home' && lampOn && !document.body.classList.contains('is-night') && $('#index').hidden
      && !input.isBusy() && !intro.isRunning() && !world.folder.isMoving() && world.rig.look.turn < 0.01, () => {
      if (!lampOn) return;
      cue(true);
      toggleLamp();
    });
    // Never while something is open, moving, or in the visitor's hand
    createIdleManager(world, () => (view === 'home' || view === 'file') && $('#index').hidden
      && !input.isBusy() && !intro.isRunning() && !world.folder.isMoving(), (kind) => {
      ambience.nextRoom(kind !== null);
      if (kind !== null) pad.rumble(0.15, 0.3 + kind * 0.2, 500);
    });
  }
  gsap.to(gate, { autoAlpha: 0, duration: dur(cut ? 0.3 : 0.8), onComplete: () => gate.remove() });
  addEventListener('hashchange', () => render());
  if (parse() !== 'home') {
    intro?.cut();
    return render();
  }
  view = 'home';
  document.body.dataset.view = 'home';
  $('#hint').textContent = world ? hint() : 'Use the index to read every section.';
  if (cut) intro?.cut();
  else {
    intro?.reveal();
  }
}

function nextPhoto() {
  if (view !== 'about') return;
  world?.inspector.next();
}
$('#next-photo').addEventListener('click', nextPhoto);

if (world) {
  let stampNo = 0;
  input = bindInput($('#scene'), world, {
    getView: () => view,
    onSelect(item) {
      if (item.row >= 0) return go(INDEX_ROWS[item.row][0]);
      if (item.isFile) return view === 'file' ? null : go('file');
      if (item.prop === 'switch') return toggleLamp();
      if (item.held || (item.id === view && view === 'about')) return nextPhoto();
      go(view === 'file' ? 'home' : item.id);
    },
    onEmpty(x, y) {
      if (view !== 'home') return go('home');
      if (world.stamp(x, y, STAMPS[stampNo % STAMPS.length], stampNo % 3 === 1)) {
        stampNo++;
      }
    },
    onMoved: () => { $('#reset').hidden = false; }
  });
  $('#reset').addEventListener('click', () => {
    world.resetLayout();
    $('#reset').hidden = true;
  });
  let settle;
  addEventListener('resize', () => {
    world.stage.resize();
    clearTimeout(settle);
    settle = setTimeout(() => entered && world.focus(view, ['home', 'file'].includes(view) ? {} : panel.inset(), 0.5), 150);
  });
  loader.set(0.92);
  gyro = createGyro(world.rig, () => {
    $('#gyro').textContent = gyro.isOn() ? 'Phone motion off' : 'Phone motion on';
    $('#hint').textContent = hint();
  });
  $('#gyro').hidden = !gyro.supported;
  $('#gyro').addEventListener('click', () => (gyro.isOn() ? gyro.stop() : gyro.start()));
  await world.warm();
  intro.warmUp();
  pad = createGamepad({
    world,
    canvas: $('#scene'),
    getView: () => view,
    isEntered: () => entered,
    onStart: () => enter(REDUCED),
    onBack: back,
    onIndex: () => $('#index-toggle').click(),
    onStep: step,
    onNight: toggleNight
  });
}

// The page's paper: the same relief as the sheets on the board
const shade = document.createElement('canvas');
const relief = baked('paperShade');
Object.assign(shade, { width: relief.width, height: relief.height }).getContext('2d').drawImage(relief, 0, 0);
shade.toBlob((blob) => document.documentElement.style.setProperty('--grain', `url(${URL.createObjectURL(blob)})`));
loader.set(1);
await loader.leave();
gate.classList.add('is-ready');
$('#enter').disabled = false;
// Asked for inside the tap, which is the only time an iPhone will listen
const move = () => { if (!REDUCED) gyro?.start(); };
$('#enter').addEventListener('click', () => { move(); enter(REDUCED); });
$('#skip').addEventListener('click', () => { move(); enter(true); });
if (parse() !== 'home') enter(true);
