import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AWAY_ART, BOARD_ART, PAGE_ART, sheetArt } from './art.js';
import { thumbKey } from './bake.js';
import { loadData } from './assets.js';
import { draw } from './draw.js';
import { bakeEnv } from './env.js';

// Development only. Opening /?bake draws every fixed surface and hands it to
// the dev server, which saves it in src/baked (see vite.config.js).
const FAITHFUL = ['lampThrow', 'flyShadow', 'lampGlow']; // smooth ramps, where compression shows
const COARSE = ['cork', 'moulding', 'brick', 'doorFace']; // busy relief: nobody can see what is lost
const picture = (url) => new Promise((done, fail) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = fail;
  img.src = url;
});
async function save(name, canvas, quality) {
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/webp', quality); });
  const res = await fetch(`/__bake?name=${name}`, { method: 'POST', body: blob });
  if (!res.ok) throw new Error(`${name} not saved`);
  return blob.size;
}
// Relief needs fewer dots than colour
const SMALL = { 'cork.1': 0.45, paperShade: 0.4, cityMap: 0.5 };
const THRIFTY = { 'cork.0': 0.62, 'cork.1': 0.4, cityMap: 0.6 }; // the three big ones, for phones
function shrink(c, k = c.width < 600 ? 1 : 0.6) {
  if (k === 1) return c;
  const s = document.createElement('canvas');
  Object.assign(s, { width: Math.round(c.width * k), height: Math.round(c.height * k) });
  const x = s.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(c, 0, 0, s.width, s.height);
  return s;
}

// Transparency is stored exactly, which is dear for fine noise: use fewer levels
function level(c) {
  const x = c.getContext('2d');
  const im = x.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = Math.round(im.data[i] / 12) * 12;
  x.putImageData(im, 0, 0);
}

// Thumbnails of everything, packed into one file. Things close to the camera
// when the form is up get more dots.
const NEAR = { cityMap: 300, fileCover: 260, fileLabel: 220, fileIndex: 90, fileInside: 90, 'cork.0': 256, 'cork.1': 200, 'brick.0': 160, 'brick.1': 160, lampThrow: 128, paperHeight: 160 };
async function pack(all) {
  const W = 1024;
  const cells = all.map(([key, c]) => {
    const k = Math.min(1, (NEAR[key.split('.glow')[0]] || (/^assets/.test(key) ? 150 : 112)) / Math.max(c.width, c.height));
    return { key, c, w: Math.max(1, Math.round(c.width * k)), h: Math.max(1, Math.round(c.height * k)) };
  }).sort((a, b) => b.h - a.h);
  const at = {};
  let [x, y, row] = [0, 0, 0];
  for (const o of cells) {
    if (x + o.w > W) [x, y, row] = [0, y + row, 0];
    Object.assign(o, { x, y });
    at[o.key] = [x, y, o.w, o.h, +(o.c.height / o.c.width).toFixed(5)];
    row = Math.max(row, Math.ceil((o.h + 4) / 8) * 8);
    x += Math.ceil((o.w + 4) / 8) * 8;
  }
  const sheet = Object.assign(document.createElement('canvas'), { width: W, height: y + row });
  const g = sheet.getContext('2d');
  g.imageSmoothingQuality = 'high';
  for (const o of cells) {
    // Halved again and again: one big step would skip most of the picture
    let c = o.c;
    while (c.width > o.w * 2) {
      const half = Object.assign(document.createElement('canvas'), { width: Math.ceil(c.width / 2), height: Math.ceil(c.height / 2) });
      half.getContext('2d').drawImage(c, 0, 0, half.width, half.height);
      c = half;
    }
    g.drawImage(c, o.x, o.y, o.w, o.h);
  }
  level(sheet);
  await fetch('/__bake?name=first.json', { method: 'POST', body: JSON.stringify(at) });
  return save('first', sheet, 0.6);
}

export async function bakeOut() {
  await Promise.all(['Merchant Copy', 'Merchant Copy Wide', 'Merchant Copy Doublesize', 'Jacquard 12'].map((f) => document.fonts.load(`40px '${f}'`)));
  const total = { full: 0, lite: 0, first: 0 };
  const tiny = [];
  const keep = (key, c) => {
    tiny.push([key, c]);
    if (c.glow) tiny.push([`${key}.glow`, c.glow]);
  };
  for (const [name, job] of Object.entries({ ...BOARD_ART, ...PAGE_ART, ...AWAY_ART })) {
    const out = await draw(name, job, picture);
    const list = Array.isArray(out) ? out.map((c, n) => [`${name}.${n}`, c, n > 0]) : [[name, out, /Height|moulding/.test(name)]];
    for (const [key, c, relief] of list) {
      const q = FAITHFUL.includes(name) ? 1 : relief ? (COARSE.includes(name) ? 0.55 : 0.86) : 0.8;
      if (name === 'paperShade') level(c);
      if (name in BOARD_ART) keep(key, c);
      for (const [k, v] of [[key, c], ...(c.glow ? [[`${key}.glow`, c.glow]] : [])]) {
        total.full += await save(k, v, q);
        total.lite += await save(`lite/${k}`, shrink(v, SMALL[k]), THRIFTY[k] || q);
      }
    }
  }
  for (const [name, job] of Object.entries(sheetArt(await loadData()))) keep(thumbKey(name, job), await draw(name, job, picture));
  total.first = await pack(tiny);
  // What metal and plastic reflect
  const env = bakeEnv(new THREE.WebGLRenderer(), new RoomEnvironment());
  for (const set of ['', 'lite/']) await save(`${set}env`, env.canvas, 1);
  document.title = `baked ${JSON.stringify(total)} ${env.note}`;
}
