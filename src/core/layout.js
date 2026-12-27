// Where parts of the board have been moved to. src/layout.json is what was saved
// into the code; a layout published from the live launcher wins over it.
import inCode from '../layout.json';
import { FILE } from '../config.js';

export const layout = { ...inCode };
// The file as the code has it, for the launcher's reset
export const FILE_BASE = { x: FILE.x, y: FILE.y, scale: FILE.scale, rot: FILE.rot };
Object.assign(FILE, layout.file);

export function useLayout(published) {
  Object.assign(layout, published);
  Object.assign(FILE, layout.file);
}
