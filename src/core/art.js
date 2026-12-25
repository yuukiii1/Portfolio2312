import { FILE, LAMP_THROW, LITE, SPOTS } from '../config.js';

// Every drawn surface, as [function in textures.js, ...arguments]. A picture is
// named with { img } and fetched by whoever does the drawing.
const pic = (img) => ({ img });
const portrait = (n) => pic(`assets/about/about-0${n}.webp`);
const PLUGIN = pic('assets/lapseit-icon.png');
export const BAGS = { photos: [2.95, 2.6], store: [1.95, 2.75] };

// The same for every visitor, so they are drawn once, by us, and shipped as
// files in src/baked. After changing one: `npm run dev`, then open /?bake
export const BOARD_ART = {
  cork: ['cork'], brick: ['brick'], planks: ['planks'], wood: ['wood'], paperHeight: ['paperHeight'],
  lampThrow: ['lampThrow', ...LAMP_THROW], enamel: ['enamel'], lampGlow: ['lampGlow'], braid: ['braid'],
  switchPlate: ['switchPlate'], flyShadow: ['flyShadow'], moulding: ['moulding'], brushed: ['brushed'], tape: ['tape'],
  cityMap: ['cityMap', pic('assets/jaipur-map.webp')],
  handprint: ['handprint'],
  noteWho: ['sticky', 'WHO IS\nHE?', '#cbb765'], noteKaun: ['sticky', 'KAUN?', '#a9a878'],
  backPhotos: ['plasticBack', ...BAGS.photos], backStore: ['plasticBack', ...BAGS.store],
  filmPhotos: ['plasticFilm', ...BAGS.photos, null],
  filmStore: ['plasticFilm', ...BAGS.store, ['LAPSE!T V2', 'NO. LPT-02', 'Rs. 185 / $1.99']],
  driveFront: ['driveLabel', PLUGIN, 'LAPSE!T V2'], driveBack: ['driveLabel', null, 'LPT-02'],
  fileBack: ['manilaBlank', FILE.w, FILE.h], fileTab: ['manilaBlank', 0.98, 0.42], filePage: ['manilaBlank', 2.76, 3.72, '#d5cab0'],
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`photo${n}`, ['polaroid', portrait(n), 1.6]]))
};
// The page's own paper; the browser fetches it with the stylesheet
export const PAGE_ART = { paperShade: ['paperShade'] };
// Only seen by somebody who stays, so only fetched for somebody who has
export const AWAY_ART = {
  tiles: ['tiles'], doorFace: ['doorFace'], wiredGlass: ['wiredGlass'], hemp: ['hemp'], fur: ['fur'],
  steel: ['metal', '#85857f', '#5b3a22'], brass: ['metal', '#8f6d31', '#3d4a35'],
  bloodWall: ['blood', 1400, 1100], bloodSide: ['blood', 1100, 1000, { hands: 4, runs: 34 }],
  bloodFloor: ['blood', 900, 900, { smear: false, hands: 0, runs: 0, spatter: 260, pool: true }],
  handRed: ['handprint', [112, 10, 6]]
};

// More projects than there are places: scatter the rest, the same way each time
export function spotFor(i) {
  const at = (n) => (((i + 1) * n) % 1) * 2 - 1;
  return SPOTS[i] || [at(0.618) * 7, at(0.755) * 4, 1.5, at(0.317) * 0.1];
}

// Phones print the shipped covers from a smaller copy; the case report itself
// still opens the full one
const cover = (src) => pic(LITE ? src.replace(/^assets\/covers\/(\d+\.webp)$/, 'assets/covers/lite/$1') : src);

// What the admin page can change: drawn in the visitor's browser
export function sheetArt({ settings, projects }) {
  const count = projects.length;
  const jobs = projects.map((p) => p.description).join(' ');
  return {
    newsLocal: ['newspaper', 'The Rajasthan Night', 'LAPSE!T V2 now on sale', jobs, PLUGIN],
    newsCity: ['newspaper', 'Delhi Evening', 'Designer leaves trail of posters', jobs, cover((projects[4] || projects[0]).image)],
    fileCover: ['folderCover', settings, count], fileLabel: ['folderLabel', settings],
    fileInside: ['folderInside', settings, portrait(1)], fileIndex: ['folderIndex', count],
    idCard: ['idCard', settings, portrait(1)], receipt: ['receipt', settings],
    ...Object.fromEntries(projects.map((p, i) => [`case${i}`, ['casePrint', cover(p.image), spotFor(i)[2], p.title, `DS-${p.number}`, LITE ? 260 : 400]]))
  };
}
