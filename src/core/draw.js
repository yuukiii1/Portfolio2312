import * as T from '../world/textures.js';

// Draws one entry from art.js. Seeded by name, so it looks the same every time
// no matter where, or in what order, it is drawn.
export async function draw(name, [fn, ...args], load) {
  const ready = await Promise.all(args.map((a) => (a?.img ? load(a.img) : a)));
  T.reseed([...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 2147483647, 7));
  return T[fn](...ready);
}

// Missing picture: a blank print rather than no board
export function blank(c) {
  Object.assign(c, { width: 800, height: 600 });
  const x = c.getContext('2d');
  x.fillStyle = '#191916';
  x.fillRect(0, 0, 800, 600);
  return c;
}
