import * as THREE from 'three';

// Original placeholder used for every project; swapped for the real cover when
// saved admin data still points at it.
const PLACEHOLDER = 'assets/stamp-texture.jpg';

// The house fonts have no rupee, alpha or middle dot. Spell them instead of
// letting a system font show through.
const spell = (v) => typeof v === 'string' && !/^(https?:|assets\/)/.test(v)
  ? v.replaceAll('₹', 'Rs. ').replace(/α\s?/g, 'ALPHA ').replaceAll('·', '/')
  : v;
const spellAll = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, spell(v)]));

export async function loadData() {
  const get = async (url) => {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return res.json();
  };
  let data = null;
  // Asked for in index.html, before this script had even arrived. If the
  // server is having a bad day, use the copy that shipped with the site.
  if (import.meta.env.PROD) data = await Promise.race([window.siteData, new Promise((r) => { setTimeout(r, 4000); })]);
  if (!data?.projects?.length) data = await get('data.json');
  for (const p of data.projects) {
    if (!p.image || p.image === PLACEHOLDER) p.image = `assets/covers/${p.number}.jpg`;
    p.image = p.image.replace(/^(assets\/covers\/\d+)\.jpg$/, '$1.webp');
  }
  return { settings: spellAll(data.settings), projects: data.projects.map(spellAll) };
}

export function loadFonts() {
  // Canvas text needs the faces ready before anything is drawn
  const faces = ['Merchant Copy', 'Merchant Copy Wide', 'Merchant Copy Doublesize', 'Jacquard 12'];
  return Promise.allSettled(faces.map((f) => document.fonts.load(`40px '${f}'`)));
}

export async function loadImages(data, onProgress) {
  const urls = [
    ...data.projects.map((p) => p.image),
    ...[1, 2, 3, 4, 5, 6, 7].map((n) => `assets/about/about-0${n}.webp`),
    'assets/lapseit-icon.png',
    'assets/jaipur-map.webp'
  ];
  let done = 0;
  const images = await Promise.all(urls.map((u) => loadImage(u).then((img) => {
    onProgress(++done / urls.length);
    return img;
  })));
  const n = data.projects.length;
  return { covers: images.slice(0, n), portraits: images.slice(n, -2), plugin: images.at(-2), map: images.at(-1) };
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      // Missing picture: hang a blank print rather than losing the board
      console.warn(`Image not found: ${src}`);
      const c = document.createElement('canvas');
      c.width = 800;
      c.height = 600;
      const x = c.getContext('2d');
      x.fillStyle = '#191916';
      x.fillRect(0, 0, 800, 600);
      resolve(c);
    };
    img.src = src;
  });
}

let anisotropy = 4;
export const setAnisotropy = (n) => { anisotropy = Math.min(8, n); };

// The same picture used twice is sent to the graphics card once
const sent = [new WeakMap(), new WeakMap()];
export function toTexture(source, srgb = true) {
  const known = sent[+srgb];
  if (known.has(source)) return known.get(source).clone();
  const t = new THREE.CanvasTexture(source);
  known.set(source, t);
  t.flipY = !(window.ImageBitmap && source instanceof ImageBitmap); // workers flip theirs
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}
