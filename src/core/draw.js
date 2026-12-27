import * as T from '../world/textures.js';

export async function draw(name, [fn, ...args], load) {
  const ready = await Promise.all(args.map((a) => (a?.img ? load(a.img) : a)));
  T.reseed([...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 2147483647, 7));
  return T[fn](...ready);
}

export function blank(c) {
  Object.assign(c, { width: 800, height: 600 });
  const x = c.getContext('2d');
  x.fillStyle = '#191916';
  x.fillRect(0, 0, 800, 600);
  return c;
}
