import inCode from '../layout.json';
import { FILE } from '../config.js';

export const layout = { ...inCode };
export const FILE_BASE = { x: FILE.x, y: FILE.y, scale: FILE.scale, rot: FILE.rot };
Object.assign(FILE, layout.file);

export function useLayout(published) {
  Object.assign(layout, published);
  Object.assign(FILE, layout.file);
}
