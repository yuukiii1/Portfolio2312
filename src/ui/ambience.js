import SHEET from './effects.json';

const FADE = 900;
const MASTER = 0.1;
let beds = null;
let effects = null;
let on = false;
let lampOn = true;
let near = false;

function level() {
  const want = { room: near ? 0.12 : 0.3, lamp: lampOn && !near ? 0.05 : 0, next: near ? 0.55 : 0 };
  for (const [name, bed] of Object.entries(beds)) bed.fade(bed.volume(), on ? want[name] : 0, FADE);
}

const takes = {};
for (const key of Object.keys(SHEET)) (takes[key.replace(/\d$/, '')] ||= []).push(key);
const heard = {};
const lately = {};

// tiny noises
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
