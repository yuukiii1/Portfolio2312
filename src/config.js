
export const DEBUG = new URLSearchParams(location.search).has('debug')
  && (import.meta.env.DEV || Boolean(sessionStorage.getItem('dheeman_admin_pwd')));
export const REDUCED = DEBUG || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const TOUCH = matchMedia('(pointer: coarse)').matches;
export const PHONE = TOUCH && !matchMedia('(any-hover: hover)').matches;

export const gl = document.querySelector('#scene')?.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }) || null;
const card = gl?.getExtension('WEBGL_debug_renderer_info');
export const WEAK = Boolean(card) && /intel|uhd|iris|vega \d|radeon\(tm\) (graphics|\d{3}m|r\d|vega)|swiftshader|llvmpipe|basic render/i.test(gl.getParameter(card.UNMASKED_RENDERER_WEBGL));
export const LITE = TOUCH || WEAK || innerWidth < 900 || (navigator.hardwareConcurrency || 8) <= 4;

// all the magic numbers, dont ask
export const BOARD = { w: 16.4, h: 9.4 };
export const FILE = { w: 2.9, h: 3.8, x: 0, y: 0, z: 0.045, scale: 1, rot: -0.018 };
export const HUB = [0, 2.34, 0.18];

// where each photo hangs, nudged by eye
export const SPOTS = [
  [-3.0, 2.98, 2.35, 0.07], [3.0, 3.1, 2.45, -0.06], [-2.92, 0.92, 2.15, -0.06],
  [5.6, 3.05, 1.8, 0.09], [0, 3.52, 2.6, 0.02], [2.75, 1.0, 1.7, 0.06],
  [-5.5, 3.05, 1.8, -0.08], [2.9, -1.0, 2.05, -0.07], [-2.95, -1.12, 2.05, 0.07],
  [3.6, -3.1, 2.4, 0.05]
];
export const THREADS = [
  ['hub', 0], ['hub', 1], ['hub', 2], ['hub', 5], [0, 6], [1, 3], [5, 'store'], [2, 'card']
];

export const ABOUT_ZONE = { x: -5.95, y: -2.3, w: 3.4, h: 4.3 };

export const ROOM = { left: -12.5, right: 14, floor: -10.5, ceiling: 7.2, back: 25 };
export const DOOR = { z0: 6.2, z1: 11.9, top: 3.2 };
export const STAND = { x: 0, y: -0.2, z: 17.2 };
export const LOOK_LEFT = 0.97;

export const LAMP_AT = [0, 4.32, 3.5];
export const HOME_LAMP = { x: 0, y: -0.5, level: 1, fill: 0.62, cool: 1 };
// took forever to get this colour right
export const LIGHT = { cool: '#adf2fa', bounce: ['#5d8e98', '#3a2a20'] };
export const WARMED = [1.75, 0.8, 0.42];

export const dur = (s) => (REDUCED ? 0.01 : s);

export const LAMP_THROW = [1.28, Math.atan2(LAMP_AT[1] - HOME_LAMP.y, LAMP_AT[2])];
