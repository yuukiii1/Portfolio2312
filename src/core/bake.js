import { AWAY_ART, BOARD_ART, sheetArt } from './art.js';
import { blank, draw } from './draw.js';
import { LITE } from '../config.js';

// name.webp, or name.0.webp and up when there are several; .glow for the words
// the camcorder picks out. Small screens and weak graphics use the set in lite/.
const files = import.meta.glob('../baked/**/*.webp', { eager: true, query: '?url', import: 'default' });
const file = (name) => files[`../baked/${LITE ? 'lite/' : ''}${name}.webp`];
export const paperUrl = file('paperShade');

const made = new Map();
export const baked = (name) => made.get(name);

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
  made.set(name, await draw(name, job, picture));
}

async function open(url, priority) {
  const res = await fetch(url, { priority });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return createImageBitmap(await res.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
async function fetchArt(art, priority, onDone = () => {}) {
  const pick = (key) => file(key) && Promise.all([open(file(key), priority), file(`${key}.glow`) && open(file(`${key}.glow`), priority)])
    .then(([map, glow]) => Object.assign(map, glow && { glow }));
  await Promise.all(Object.entries(art).map(async ([name, job]) => {
    try {
      const one = pick(name);
      const set = one || await Promise.all([0, 1, 2].map((n) => pick(`${name}.${n}`)).filter(Boolean));
      if (!one && !set.length) throw new Error('not baked');
      made.set(name, await set);
    } catch (err) {
      console.warn(`Drawing ${name} here instead:`, err.message);
      await drawHere(name, job);
    }
    onDone();
  }));
}
export function loadBoard(onDone) {
  // Reflections. Without them metal is only duller
  const env = file('env') ? open(file('env'), 'high').then((map) => made.set('env', map)).catch(() => {}) : null;
  return Promise.all([fetchArt(BOARD_ART, 'high', onDone), env]);
}
export const loadAway = () => fetchArt(AWAY_ART, 'low');
export const BOARD_COUNT = Object.keys(BOARD_ART).length;

// Names, projects and prices come from the admin page, so these are drawn here:
// in workers where the browser allows, on the page where it does not.
export async function drawSheets(data, onDone = () => {}) {
  const art = Object.entries(sheetArt(data)).map(([name, job]) => [name, job.map((a) => (a?.img ? { img: new URL(a.img, document.baseURI).href } : a))]);
  const queue = [...art];
  const hands = window.Worker && window.OffscreenCanvas ? Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)) : 0;
  await Promise.all(Array.from({ length: hands }, () => new Promise((done) => {
    const worker = new Worker(new URL('./bake.worker.js', import.meta.url), { type: 'module' });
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
      made.set(name, Object.assign(map, glow && { glow }));
      onDone();
      next();
    };
    worker.onerror = (e) => {
      console.warn('Drawing worker stopped', e.message);
      stop();
    };
    next();
  })));
  for (const [name, job] of art) {
    if (made.has(name)) continue;
    await drawHere(name, job);
    onDone();
  }
}
export const sheetCount = (data) => data.projects.length + 8;
