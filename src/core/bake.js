import { AWAY_ART, BOARD_ART, sheetArt } from './art.js';
import { blank, draw } from './draw.js';
import FIRST from '../baked/first.json';
import { LITE } from '../config.js';

// name.webp, or name.0.webp and up when there are several; .glow for the words
// the camcorder picks out. Small screens and weak graphics use the set in lite/.
const files = import.meta.glob('../baked/**/*.webp', { eager: true, query: '?url', import: 'default' });
const file = (name) => files[`../baked/${LITE ? 'lite/' : ''}${name}.webp`];
export const paperUrl = file('paperShade');

const made = new Map();
export const baked = (name) => made.get(name);

// The room opens on thumbnails, all in one small file, and each is replaced
// when the real picture arrives. `swaps` lists the ones still to be exchanged.
const swaps = [];
let begin;
const shown = new Promise((done) => { begin = done; }); // the room is up: now there is time to open big files
const waiting = new Map();
const flat = (art) => [art].flat().flatMap((m) => [m, m.glow]);
function deliver(name, art) {
  const was = made.get(name);
  made.set(name, art);
  if (was) {
    const now = flat(art);
    flat(was).forEach((old, i) => old && now[i] && swaps.push([old, now[i]]));
  }
  waiting.get(name)?.();
}
const arrival = (name) => (made.has(name) ? null : new Promise((done) => { waiting.set(name, done); }));
export const nextSwap = () => swaps.shift();
export const roomIsUp = () => begin();

// A case print is only the same shape if it is the same picture at the same size
export const thumbKey = (name, [, img, w]) => (name.startsWith('case') ? `${img.img.replace(/^.*?(assets\/)/, '$1').replace('/lite/', '/')} ${w}` : name);
const cells = {}; // thumbnails by key
const thumbs = (async () => {
  const sheet = await createImageBitmap(await (await ask(files['../baked/first.webp'], 'high')).blob(), { colorSpaceConversion: 'none' });
  // Cut up on the page: eighty small round trips to the decoder take far longer
  const c = Object.assign(document.createElement('canvas'), { width: sheet.width, height: sheet.height });
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(sheet, 0, 0);
  for (const [key, [left, top, w, h, ratio]] of Object.entries(FIRST)) cells[key] = Object.assign(x.getImageData(left, top, w, h), { ratio });
  for (const key in cells) if (cells[`${key}.glow`]) cells[key].glow = cells[`${key}.glow`];
})().catch((err) => console.warn('No thumbnails', err));
function thumb(name, key = name) {
  if (made.has(name)) return;
  const set = [0, 1, 2].map((n) => cells[`${key}.${n}`]).filter(Boolean);
  if (cells[key] || set.length) made.set(name, cells[key] || set);
}

function picture(url) {
  return new Promise((done) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => done(img);
    img.onerror = () => done(blank(document.createElement('canvas')));
    img.src = url;
  });
}
async function drawHere(name, job) {
  await document.fonts.ready;
  deliver(name, await draw(name, job, picture));
}

// Some are asked for by the page itself, before this script has arrived
async function ask(url, priority) {
  const res = await window.early?.[url] || await fetch(url, { priority });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}
async function open(url, priority, when) {
  const blob = await (await ask(url, priority)).blob();
  await when;
  return createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
async function fetchArt(art, priority, when) {
  const pick = (key) => file(key) && Promise.all([open(file(key), priority, when), file(`${key}.glow`) && open(file(`${key}.glow`), priority, when)])
    .then(([map, glow]) => Object.assign(map, glow && { glow }));
  await Promise.all(Object.entries(art).map(async ([name, job]) => {
    try {
      const one = pick(name);
      const set = one || await Promise.all([0, 1, 2].map((n) => pick(`${name}.${n}`)).filter(Boolean));
      if (!one && !set.length) throw new Error('not baked');
      deliver(name, await set);
    } catch (err) {
      console.warn(`Drawing ${name} here instead:`, err.message);
      await drawHere(name, job);
    }
  }));
}
// `open`: enough to build the room with. `full`: the real pictures
export function loadBoard(onDone) {
  if (window.early) window.early.late = true; // from here on this script does the asking
  // Reflections. Without them metal is only duller
  const env = open(files['../baked/lite/env.webp'], 'high').then((map) => made.set('env', map)).catch(() => {});
  // Whatever has no thumbnail is needed at once
  const full = thumbs.then(() => fetchArt(BOARD_ART, 'high', Object.keys(cells).length ? shown : null));
  const ready = thumbs.then(() => {
    const names = Object.keys(BOARD_ART);
    for (const name of names) thumb(name);
    return Promise.all([env, ...names.map(arrival)]);
  }).then(onDone);
  return { open: ready, full };
}
export const loadAway = () => fetchArt(AWAY_ART, 'low');

// Names, projects and prices come from the admin page, so these are drawn here:
// in workers where the browser allows, on the page where it does not.
export function drawSheets(data, onDone) {
  const art = Object.entries(sheetArt(data)).map(([name, job]) => [name, job.map((a) => (a?.img ? { img: new URL(a.img, document.baseURI).href } : a))]);
  const ready = thumbs.then(() => {
    for (const [name, job] of art) thumb(name, thumbKey(name, job));
    return Promise.all(art.map(([name]) => arrival(name)));
  }).then(onDone);
  const missing = ([name, job]) => !cells[thumbKey(name, job)];
  const full = thumbs.then(async () => {
    await drawAll(art.filter(missing));
    await shown;
    await drawAll(art.filter((a) => !missing(a)));
  });
  return { open: ready, full };
}
async function drawAll(art) {
  if (!art.length) return;
  const queue = [...art];
  const drawn = new Set();
  const early = window.early?.hands || []; // started by the page itself, on phones
  const hands = window.Worker && window.OffscreenCanvas ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)) : 0;
  await Promise.all(Array.from({ length: Math.min(hands, art.length) }, () => new Promise((done) => {
    const worker = early.pop() || new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' });
    const stop = () => {
      worker.terminate();
      done();
    };
    const next = () => {
      if (!queue.length) return stop();
      const [name, job] = queue.shift();
      worker.postMessage({ name, job });
    };
    worker.onmessage = ({ data: { name, map, glow } }) => {
      if (!map) return stop();
      drawn.add(name);
      deliver(name, Object.assign(map, glow && { glow }));
      next();
    };
    worker.onerror = (e) => {
      console.warn('Drawing worker stopped', e.message);
      stop();
    };
    next();
  })));
  for (const [name, job] of art) {
    if (!drawn.has(name)) await drawHere(name, job);
  }
}
