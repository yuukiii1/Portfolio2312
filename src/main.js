import './style.css';
import gsap from 'gsap';
import { loadData, loadFonts } from './core/assets.js';
import { createWorld, openStage } from './world/index.js';
import { INDEX_ROWS } from './world/textures.js';
import { drawSheets, loadBoard, paperUrl } from './core/bake.js';
import { createIntro } from './motion/intro.js';
import { createIdleManager } from './motion/idle.js';
import { createShortCircuit } from './motion/shortcircuit.js';
import { createLoader } from './ui/loader.js';
import { createPanel } from './ui/panel.js';
import { createTutorial } from './ui/tutorial.js';
import { watchTransitions } from './ui/transitions.js';
import { ambience, sfx } from './ui/ambience.js';
import { bindInput } from './ui/input.js';
import { tearElement } from './world/torn.js';
import { DEBUG, LITE, PHONE, REDUCED, TOUCH, dur, gl } from './config.js';
import { useLayout } from './core/layout.js';

const $ = (s) => document.querySelector(s);
const STAMPS = ['ARCHIVED', 'CONFIDENTIAL', 'DS *', 'HIRE ME', 'IK YOU ARE ENJOYING IT', 'BHENCH*D', 'TMKC LAWDE BAS KAR'];

if (import.meta.env.DEV && location.search === '?bake') await import('./core/bakeout.js').then((m) => m.bakeOut());
if (location.search.includes('purchased=1') && !location.hash) history.replaceState(null, '', '#store');
if (import.meta.env.PROD) document.head.append(Object.assign(document.createElement('script'), { defer: true, src: '/_vercel/insights/script.js' }));
tearElement($('.gate-card'), 13, 9);
const loader = createLoader();
const board = gl && loadBoard(() => loader.set(0.35));
const phone = PHONE ? import('./ui/gyro.js') : null;
loadFonts();
const data = await loadData().catch((err) => {
  loader.fail('The file did not arrive. Check your connection and try again.');
  throw err;
});
useLayout(data.layout);
const count = data.projects.length;
let world = null;
let panel = null;
let view = null;
let entered = false;
let input = null;
let pad = { rumble() {} };
let gyro = null;

function parse() {
  const raw = location.hash.slice(1).toLowerCase();
  const m = raw.match(/^work\/(\d+)$/);
  if (m) return +m[1] >= 1 && +m[1] <= count ? raw : 'work';
  return ['file', 'work', 'about', 'contact', 'store'].includes(raw) ? raw : 'home';
}
const TITLES = { file: 'Case file', work: 'Work', about: 'About', contact: 'Contact', store: 'Store' };
function go(next) {
  if (next === 'resume') return $('#resume').click();
  if (location.hash.slice(1) === next) return;
  location.hash = next;
}
function render(d) {
  const next = parse();
  if (next === view) return;
  const left = view && view !== 'home';
  view = next;
  const name = view.startsWith('work/') ? data.projects[+view.slice(5) - 1].title : TITLES[view];
  document.title = `${name || 'Portfolio'} — Dheeman Shrivastav`;
  if (view === 'home') document.title = 'Dheeman Shrivastav — Portfolio';
  document.body.dataset.view = view.split('/')[0];
  $('#index').hidden = true;
  $('#index-toggle').setAttribute('aria-expanded', 'false');
  if (view !== 'home') tour.close();
  const bare = view === 'home' || (view === 'file' && world);
  if (bare) panel.hide();
  else panel.show(view);
  // the sheet or menu that held the focus is gone, so hand it to a control that is still there
  if (bare && left && (document.activeElement === document.body || $('#panel').contains(document.activeElement) || $('#index').contains(document.activeElement))) {
    $('#index-toggle').focus({ preventScroll: true });
  }
  world?.rig.steady(view === 'home' ? 1 : 0.12);
  world?.focus(view, bare ? {} : panel.inset(), d);
  world?.hover(null);
  $('#tip').hidden = true;
  $('#hint').textContent = hint();
}
function hint() {
  if (view !== 'home') return '';
  if (!world) return 'Use the index to read every section.';
  if (!$('#cue').hidden) return '';
  if (tripped && document.body.classList.contains('is-night')) return TOUCH ? 'Tap the glowing switch' : 'The glowing switch turns the lamp back on';
  if (!lampOn && !document.body.classList.contains('is-night')) return 'The lamp is off. Try night vision.';
  if (gyro?.isNew()) return 'Move your phone to look around';
  return TOUCH ? 'Tap the file to open it' : 'Click the file to open it';
}

$('#sound').addEventListener('click', async () => {
  const on = await ambience.toggle();
  $('#sound').lastChild.textContent = on ? 'Sound on' : 'Sound off';
  $('#sound').setAttribute('aria-pressed', String(on));
});
$('#index-toggle').addEventListener('click', () => {
  sfx('rustle', { volume: 0.6 });
  const open = $('#index').hidden;
  $('#index').hidden = !open;
  $('#index-toggle').setAttribute('aria-expanded', String(open));
});
$('#back').addEventListener('click', back);
addEventListener('pointerdown', (e) => {
  if (!$('#index').hidden && !tour.open && !e.target.closest('#index, #index-toggle')) $('#index-toggle').click();
});
function back() {
  if (!$('#index').hidden) {
    $('#index-toggle').click();
    $('#index-toggle').focus({ preventScroll: true });
  } else if (tour.open) tour.close();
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

let lampOn = true;
let tripped = false;
// lights on, lights off
function toggleLamp(short = false) {
  if (!world || !entered) return;
  lampOn = !lampOn;
  const mended = lampOn && tripped;
  tripped = !lampOn && short;
  world.power(lampOn, short);
  ambience.lamp(lampOn);
  pad.rumble(0.2, 0.5, 60);
  if (lampOn) cue(false);
  if (mended && document.body.classList.contains('is-night')) toggleNight();
  $('#lamp').textContent = lampOn ? 'Turn lamp off' : 'Turn lamp on';
  $('#hint').textContent = hint();
}
$('#lamp').addEventListener('click', () => toggleLamp());

let nod = null;
// poke the visitor toward night vision
function cue(on) {
  $('#cue').hidden = !on;
  nod?.kill();
  nod = on && !REDUCED ? gsap.fromTo('#cue svg', { y: 0 }, { y: 9, duration: 0.55, ease: 'sine.inOut', repeat: -1, yoyo: true }) : null;
}

let taping = 0;
// spooky camcorder mode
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

document.addEventListener('click', (e) => {
  if (e.target.closest('a, button')) sfx('tap', { volume: 0.7 });
}, true);

watchTransitions();
const tour = createTutorial((step, card) => {
  const listed = step === 3;
  $('#index').hidden = !listed;
  $('#index-toggle').setAttribute('aria-expanded', String(listed));
  if (view !== 'home') return;
  world?.tour(step, step === null ? {} : { bottom: Math.min(innerHeight - card.offsetTop, innerHeight * 0.6) });
});
$('#how').addEventListener('click', () => {
  $('#index-toggle').click();
  if (view === 'home') return tour.start();
  addEventListener('hashchange', () => tour.start(), { once: true });
  go('home');
});
for (const [sel, amp, rim] of [['#panel', 13, 9], ['#index', 9, 6], ['#tip', 5, 3], ['#tour', 7, 5], ['#cue', 7, 5], ['.hud .btn', 5, 3], ['#showcase a', ...(PHONE ? [3, 2.5] : [6, 5])]]) {
  document.querySelectorAll(sel).forEach((el) => tearElement(el, amp, rim));
}

panel = createPanel(data, {
  go,
  onDrift: (p) => world && gsap.to(world.rig.pos, { drift: -p * 0.45, duration: dur(0.5), ease: 'power2.out', overwrite: 'auto' }),
  onPoint: (id) => world?.point(id),
  onShowcase: (on) => world?.showKeys(!on)
});

// front door of the whole thing
const gate = $('#gate');
let roomReady;
const room = new Promise((done) => { roomReady = done; });
let asked = false;
let skipped = false;
async function begin(cut, work = false) {
  if (entered || asked) return;
  asked = true;
  skipped = DEBUG || work || window.wish === 'skip';
  if (work) history.replaceState(null, '', '#work');
  $(work ? '#see-work' : '#enter').textContent = 'Opening the room';
  await room;
  await Promise.race([sharp, new Promise((done) => { setTimeout(done, 1500); })]);
  enter(cut);
}
$('#enter').addEventListener('click', () => begin(REDUCED));
$('#skip').addEventListener('click', () => { window.wish = 'skip'; begin(true); });
$('#see-work').addEventListener('click', () => begin(true, true));
if (window.wish) begin(window.wish !== 'enter' || REDUCED, window.wish === 'see-work');
let intro = null;
let sharp = null;
try {
  if (!gl) throw new Error('WebGL is not available');
  const sheets = drawSheets(data, () => loader.set(0.45));
  world = await createWorld(openStage($('#scene')), data, { board, sheets }, (p) => loader.set(0.45 + p * 0.5));
  intro = createIntro(world);
} catch (err) {
  console.error(err);
  document.body.classList.add('no-webgl');
}

function enter(cut) {
  if (entered) return;
  entered = true;
  document.body.classList.add('is-in');
  if (world) {
    const settle = () => {
      if (intro.isRunning()) return setTimeout(settle, 500);
      if (!DEBUG) world.wakePaper();
      world.buildAway().catch((err) => console.warn('Next room unavailable', err));
    };
    setTimeout(settle, LITE ? 3000 : 1500);
    if (!DEBUG) createShortCircuit(world, () => view === 'home' && !tour.open && lampOn && !document.body.classList.contains('is-night') && $('#index').hidden
      && !input.isBusy() && !intro.isRunning() && !world.folder.isMoving() && world.rig.look.turn < 0.01, () => {
      if (!lampOn) return;
      cue(true);
      toggleLamp(true);
    });
    if (!DEBUG) createIdleManager(world, () => (view === 'home' || view === 'file') && !tour.open && $('#index').hidden
      && !input.isBusy() && !intro.isRunning() && !world.folder.isMoving(), (kind) => {
      ambience.nextRoom(kind !== null);
      sfx(kind !== null ? 'riseIn' : 'riseOut', { volume: 0.6, rate: 0.85 });
      if (kind !== null) sfx('creak', { volume: 0.7, after: 1500 });
      if (kind !== null) pad.rumble(0.15, 0.3 + kind * 0.2, 500);
    });
  }
  gsap.to(gate, { autoAlpha: 0, duration: dur(cut ? 0.3 : 0.8), onComplete: () => gate.remove() });
  addEventListener('hashchange', () => render());
  // without the 3D room the front page is bare, so open the work register
  if (!world && parse() === 'home') history.replaceState(null, '', '#work');
  if (parse() !== 'home') {
    intro?.cut();
    return render();
  }
  view = 'home';
  document.body.dataset.view = 'home';
  $('#hint').textContent = hint();
  if (cut) intro?.cut();
  else {
    intro?.reveal();
  }
  if (world && asked && !skipped) {
    const offer = () => (intro.isRunning() ? setTimeout(offer, 300) : tour.start());
    offer();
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
    settle = setTimeout(() => {
      if (!entered) return;
      world.focus(view, ['home', 'file'].includes(view) ? {} : panel.inset(), 0.5);
      if (tour.open) tour.refresh();
    }, 150);
  });
  gyro = phone && (await phone).createGyro(world.rig, () => {
    $('#gyro').lastChild.textContent = gyro.isOn() ? 'Stop exploring' : 'Explore the room';
    $('#gyro').setAttribute('aria-pressed', String(gyro.isOn()));
    $('#hint').textContent = hint();
  });
  $('#gyro').hidden = !gyro?.supported;
  $('#gyro').addEventListener('click', async () => {
    if (gyro.isOn()) return gyro.stop();
    if (!await gyro.start()) $('#hint').textContent = 'Motion is blocked. Allow it in browser settings.';
  });
  await world.warm();
  const plug = () => import('./ui/gamepad.js').then(({ createGamepad }) => { pad = createGamepad({
    world,
    canvas: $('#scene'),
    getView: () => view,
    isEntered: () => entered,
    onStart: () => begin(REDUCED),
    onBack: back,
    onIndex: () => $('#index-toggle').click(),
    onStep: step,
    onNight: toggleNight
  }); });
  if ([...(navigator.getGamepads?.() || [])].some(Boolean)) plug();
  else addEventListener('gamepadconnected', plug, { once: true });
}

if (paperUrl) document.documentElement.style.setProperty('--grain', `url(${new URL(paperUrl, document.baseURI)})`);
await loader.leave(() => {
  if (parse() !== 'home') return enter(true);
  intro?.warmUp();
});
sharp = world?.sharpen();
roomReady();
if (parse() !== 'home') enter(true);
if (DEBUG && world) {
  const password = sessionStorage.getItem('dheeman_admin_pwd');
  const allowed = import.meta.env.DEV || (await fetch('/api/admin', { headers: { 'x-admin-password': password }, cache: 'no-store' }).catch(() => null))?.ok;
  if (allowed) {
    await begin(true);
    (await import('./ui/debug.js')).createDebug(world);
  }
}
