import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AWAY_ART, BOARD_ART, PAGE_ART } from './art.js';
import { draw } from './draw.js';
import { bakeEnv } from './env.js';

// Development only. Opening /?bake draws every fixed surface and hands it to
// the dev server, which saves it in src/baked (see vite.config.js).
const FAITHFUL = ['lampThrow', 'flyShadow', 'lampGlow']; // smooth ramps, where compression shows
const COARSE = ['cork', 'moulding', 'shroud', 'brick', 'doorFace']; // busy relief: nobody can see what is lost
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
function shrink(c) {
  if (c.width < 600) return c;
  const s = document.createElement('canvas');
  Object.assign(s, { width: Math.round(c.width * 0.6), height: Math.round(c.height * 0.6) });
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

export async function bakeOut() {
  await Promise.all(['Merchant Copy', 'Merchant Copy Wide', 'Merchant Copy Doublesize', 'Jacquard 12'].map((f) => document.fonts.load(`40px '${f}'`)));
  const total = { full: 0, lite: 0 };
  for (const [name, job] of Object.entries({ ...BOARD_ART, ...PAGE_ART, ...AWAY_ART })) {
    const out = await draw(name, job, picture);
    const list = Array.isArray(out) ? out.map((c, n) => [`${name}.${n}`, c, n > 0]) : [[name, out, /Height|moulding/.test(name)]];
    for (const [key, c, relief] of list) {
      const q = FAITHFUL.includes(name) ? 1 : relief ? (COARSE.includes(name) ? 0.55 : 0.86) : 0.8;
      if (name === 'paperShade') level(c);
      for (const [k, v] of [[key, c], ...(c.glow ? [[`${key}.glow`, c.glow]] : [])]) {
        total.full += await save(k, v, q);
        total.lite += await save(`lite/${k}`, shrink(v), q);
      }
    }
  }
  // What metal and plastic reflect
  const env = bakeEnv(new THREE.WebGLRenderer(), new RoomEnvironment());
  for (const set of ['', 'lite/']) await save(`${set}env`, env.canvas, 1);
  document.title = `baked ${JSON.stringify(total)} ${env.note}`;
}
