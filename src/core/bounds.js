import { BOARD } from '../config.js';

// nearest centre that keeps a w x h sheet, turned by a, fully inside the frame
export function inside(x, y, w, h, a) {
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  const rx = Math.max(0, (BOARD.w - c * w - s * h) / 2);
  const ry = Math.max(0, (BOARD.h - s * w - c * h) / 2);
  return [Math.min(rx, Math.max(-rx, x)), Math.min(ry, Math.max(-ry, y))];
}

// centre of a sheet that hangs from a pin at (px, py), with the pin at (lx, ly) on the sheet
export const hung = (px, py, lx, ly, a) => [px - (Math.cos(a) * lx - Math.sin(a) * ly), py - (Math.sin(a) * lx + Math.cos(a) * ly)];

// the angle nearest a, coming from rest, where the sheet stays in the frame without moving its pin
export function swingStop(px, py, lx, ly, w, h, rest, a) {
  const fits = (t) => {
    const [x, y] = hung(px, py, lx, ly, t);
    const [ix, iy] = inside(x, y, w, h, t);
    return Math.abs(ix - x) + Math.abs(iy - y) < 1e-6;
  };
  if (fits(a)) return a;
  let ok = rest;
  let out = a;
  for (let i = 0; i < 16; i++) {
    const mid = (ok + out) / 2;
    if (fits(mid)) ok = mid;
    else out = mid;
  }
  return ok;
}
