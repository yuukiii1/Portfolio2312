// Layout and tuning. Units are "board units": the cork is 16.4 wide.

// The layout launcher (/?debug): open on the dev server, and on the live site
// only in a tab where the admin password has been entered. Saving is checked again
// by the server.
export const DEBUG = new URLSearchParams(location.search).has('debug')
  && (import.meta.env.DEV || Boolean(sessionStorage.getItem('dheeman_admin_pwd')));
// The launcher needs a still board, so it counts as reduced motion
export const REDUCED = DEBUG || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const TOUCH = matchMedia('(pointer: coarse)').matches;
// Held in the hand. A laptop with a touch screen is not, whatever its sensors say
export const PHONE = TOUCH && !matchMedia('(any-hover: hover)').matches;

// The board's own drawing context, opened first because it knows what is inside
// the machine. Graphics built into the processor get the lighter board.
export const gl = document.querySelector('#scene')?.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }) || null;
const card = gl?.getExtension('WEBGL_debug_renderer_info');
export const WEAK = Boolean(card) && /intel|uhd|iris|vega \d|radeon\(tm\) (graphics|\d{3}m|r\d|vega)|swiftshader|llvmpipe|basic render/i.test(gl.getParameter(card.UNMASKED_RENDERER_WEBGL));
export const LITE = TOUCH || WEAK || innerWidth < 900 || (navigator.hardwareConcurrency || 8) <= 4;

export const BOARD = { w: 16.4, h: 9.4 };
export const FILE = { w: 2.9, h: 3.8, x: 0, y: 0, z: 0.045, scale: 1, rot: -0.018 };
export const HUB = [0, 2.34, 0.18];

// Where each case photo hangs: [x, y, width, rotation], by position in the project list
export const SPOTS = [
  [-3.0, 2.98, 2.35, 0.07], [3.0, 3.1, 2.45, -0.06], [-2.92, 0.92, 2.15, -0.06],
  [5.6, 3.05, 1.8, 0.09], [0, 3.52, 2.6, 0.02], [2.75, 1.0, 1.7, 0.06],
  [-5.5, 3.05, 1.8, -0.08], [2.9, -1.0, 2.05, -0.07], [-2.95, -1.12, 2.05, 0.07],
  [3.6, -3.1, 2.4, 0.05]
];
// Red thread, pin to pin. Numbers are positions in the project list. Routed
// across bare cork where possible so it doesn't cut through the artwork.
export const THREADS = [
  ['hub', 0], ['hub', 1], ['hub', 2], ['hub', 5], [0, 6], [1, 3], [5, 'store'], [2, 'card']
];

export const ABOUT_ZONE = { x: -5.95, y: -2.3, w: 3.4, h: 4.3 };

// Room shell and the doorway in its left wall (z range, top edge)
export const ROOM = { left: -12.5, right: 14, floor: -10.5, ceiling: 7.2, back: 25 };
export const DOOR = { z0: 6.2, z1: 11.9, top: 3.2 };
// Where the investigator stands, and how far they turn to see through the door
export const STAND = { x: 0, y: -0.2, z: 17.2 };
export const LOOK_LEFT = 0.97;

// The lamp: filament position, then what it looks at, how bright, and how much
// light the room bounces back
export const LAMP_AT = [0, 4.32, 3.5];
export const HOME_LAMP = { x: 0, y: -0.5, level: 1, fill: 0.62, cool: 1 };
// The lamp's light is cyan. Orange is never a second light: it is the bulb, and
// things that are orange themselves (cork, timber, the manila file). Under a cyan
// lamp those would turn olive, so WARMED gives them back the red it lacks.
// `bounce` is what comes back off the walls and floor
export const LIGHT = { cool: '#adf2fa', bounce: ['#5d8e98', '#3a2a20'] };
export const WARMED = [1.75, 0.8, 0.42];

export const dur = (s) => (REDUCED ? 0.01 : s);

// What the lampshade lets through: half-angle its shadow camera has to cover,
// and how far below level the light points
export const LAMP_THROW = [1.28, Math.atan2(LAMP_AT[1] - HOME_LAMP.y, LAMP_AT[2])];
