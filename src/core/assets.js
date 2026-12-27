import * as THREE from 'three';

const PLACEHOLDER = 'assets/stamp-texture.jpg';

const spell = (v) => typeof v === 'string' && !/^(https?:|assets\/)/.test(v)
  ? v.replaceAll('₹', 'Rs. ').replace(/α\s?/g, 'ALPHA ').replaceAll('·', '/')
  : v;
const spellAll = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, spell(v)]));

// loading stuff, nothing fancy
export async function loadData() {
  const get = async (url) => {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return res.json();
  };
  let data = null;
  if (import.meta.env.PROD) data = await Promise.race([window.siteData, new Promise((r) => { setTimeout(r, 4000); })]);
  if (!data?.projects?.length) data = await get('data.json');
  for (const p of data.projects) {
    if (!p.image || p.image === PLACEHOLDER) p.image = +p.number <= 10 ? `assets/covers/${p.number}.jpg` : PLACEHOLDER;
    p.image = p.image.replace(/^(assets\/covers\/\d+)\.jpg$/, '$1.webp');
  }
  return { settings: spellAll(data.settings), projects: data.projects.map(spellAll), layout: data.layout };
}

export function loadFonts() {
  const faces = ['Merchant Copy', 'Merchant Copy Wide', 'Merchant Copy Doublesize', 'Jacquard 12'];
  return Promise.allSettled(faces.map((f) => document.fonts.load(`40px '${f}'`)));
}

let anisotropy = 4;
export const setAnisotropy = (n) => { anisotropy = Math.min(8, n); };

const sent = [new WeakMap(), new WeakMap()];
export function toTexture(source, srgb = true) {
  const known = sent[+srgb];
  if (known.has(source)) return known.get(source).clone();
  const t = new THREE.CanvasTexture(source);
  known.set(source, t);
  t.flipY = !(window.ImageBitmap && source instanceof ImageBitmap);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}
