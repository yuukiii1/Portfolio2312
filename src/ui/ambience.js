import SHEET from './effects.json';

// Everything you can hear: the room (night air, the lamp's hum, next door) and
// what is handled in it. Silent, and not even downloaded, until somebody asks.
const FADE = 900;
const MASTER = 0.1; // everything, beds and effects alike
let beds = null;
let effects = null;
let on = false;
let lampOn = true;
let near = false;

function level() {
  const want = { room: near ? 0.12 : 0.3, lamp: lampOn && !near ? 0.05 : 0, next: near ? 0.55 : 0 };
  for (const [name, bed] of Object.entries(beds)) bed.fade(bed.volume(), on ? want[name] : 0, FADE);
}

// Takes of the same sound are numbered; the same one is never heard twice running
const takes = {};
for (const key of Object.keys(SHEET)) (takes[key.replace(/\d$/, '')] ||= []).push(key);
const heard = {};
const lately = {};

// `gap`: shortest time between two of these, in ms. `spread`: how far the pitch
// may wander, so nothing sounds like a recording
export function sfx(name, { volume = 1, rate = 1, spread = 0.05, gap = 60, after = 0 } = {}) {
  if (!on || !effects || document.hidden) return;
  if (after) return setTimeout(sfx, after, name, { volume, rate, spread, gap });
  const now = performance.now();
  if (now - (lately[name] ?? -1e9) < gap) return;
  lately[name] = now;
  const set = takes[name];
  const choice = set.length > 1 ? set.filter((k) => k !== heard[name]) : set;
  const key = heard[name] = choice[Math.floor(Math.random() * choice.length)];
  const id = effects.play(key);
  effects.volume(volume, id);
  effects.rate(rate * (1 + (Math.random() * 2 - 1) * spread), id);
}

let loading = null;
export const ambience = {
  async toggle() {
    on = !on;
    loading ||= import('howler').then(({ Howl, Howler }) => {
      Howler.volume(MASTER);
      const bed = (file) => new Howl({ src: [`/assets/audio/${file}.flac`], loop: true, volume: 0 });
      beds = { room: bed('room'), lamp: bed('lamp'), next: bed('next-room') };
      effects = new Howl({ src: ['/assets/audio/effects.mp3'], sprite: SHEET, onload: () => sfx('tap') });
      for (const b of Object.values(beds)) b.play();
    });
    await loading;
    level();
    return on;
  },
  lamp(v) {
    lampOn = v;
    if (beds) level();
  },
  nextRoom(v) {
    near = v;
    if (beds) level();
  }
};
document.addEventListener('visibilitychange', () => {
  if (!beds) return;
  for (const b of [...Object.values(beds), effects]) b.mute(document.hidden);
});
