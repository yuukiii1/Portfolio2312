import * as T from '../world/textures.js';

// Draws textures away from the page's own thread. Results come back flipped,
// the way the graphics card wants them, unless another canvas will use them.
self.onmessage = async ({ data: { id, name, args, plain, scale } }) => {
  // A browser that cannot do some of this says so, and the page draws it instead
  try {
    T.reseed([...name].reduce((n, c) => n * 31 + c.charCodeAt(0), args.length + 7));
    const out = T[name](...args);
    const how = { premultiplyAlpha: 'none', ...(!plain && { imageOrientation: 'flipY' }) };
    // Phones get about a third of the pixels: their memory runs out before their patience
    const fit = (c) => (plain || scale === 1 || c.width < 600 ? how : { ...how, resizeWidth: Math.round(c.width * scale), resizeHeight: Math.round(c.height * scale), resizeQuality: 'high' });
    const maps = await Promise.all([out].flat().map((c) => createImageBitmap(c, fit(c))));
    self.postMessage({ id, out: Array.isArray(out) ? maps : maps[0] }, maps);
  } catch {
    self.postMessage({ id });
  }
};
