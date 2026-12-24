// Room tone only: night air, the hum of the lamp, and the room next door when
// you look into it. Silent, and not even downloaded, until somebody asks.
const FADE = 900;
let beds = null;
let on = false;
let lampOn = true;
let near = false;

function level() {
  const want = { room: near ? 0.12 : 0.3, lamp: lampOn && !near ? 0.05 : 0, next: near ? 0.55 : 0 };
  for (const [name, bed] of Object.entries(beds)) bed.fade(bed.volume(), on ? want[name] : 0, FADE);
}
export const ambience = {
  async toggle() {
    on = !on;
    if (!beds) {
      const loading = import('howler').then(({ Howl }) => {
        const bed = (file) => new Howl({ src: [`/assets/audio/${file}.flac`], loop: true, volume: 0 });
        beds = { room: bed('room'), lamp: bed('lamp'), next: bed('next-room') };
        for (const b of Object.values(beds)) b.play();
      });
      await loading;
    }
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
  if (beds) for (const b of Object.values(beds)) b.mute(document.hidden);
});
