import { blank, draw } from './draw.js';

// Draws paperwork away from the page's own thread. Results come back flipped,
// the way the graphics card wants them.
const FACES = { 'Merchant Copy': 'Merchant_Copy', 'Merchant Copy Wide': 'Merchant_Copy_Wide', 'Merchant Copy Doublesize': 'Merchant_Copy_Doublesize', 'Jacquard 12': 'Jacquard12-Regular' };
const fonts = Promise.all(Object.entries(FACES).map(async ([name, file]) => {
  const face = new FontFace(name, `url(/fonts/${file}.woff2)`);
  self.fonts.add(await face.load());
}));
fonts.catch(() => {}); // answered below, with the first job

const pictures = new Map();
function load(url) {
  if (!pictures.has(url)) {
    pictures.set(url, fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((b) => createImageBitmap(b)).catch(() => {
      console.warn(`Image not found: ${url}`);
      return blank(new OffscreenCanvas(1, 1));
    }));
  }
  return pictures.get(url);
}

self.onmessage = async ({ data: { name, job } }) => {
  // A browser that cannot do some of this says so, and the page draws it instead
  try {
    await fonts;
    const out = await draw(name, job, load);
    const send = [out, out.glow].filter(Boolean);
    const [map, glow] = await Promise.all(send.map((c) => createImageBitmap(c, { premultiplyAlpha: 'none', imageOrientation: 'flipY' })));
    self.postMessage({ name, map, glow }, [map, glow].filter(Boolean));
  } catch {
    self.postMessage({ name });
  }
};
