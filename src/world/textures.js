import { blankCanvas, tearCanvas } from './torn.js';

// Everything on the board that isn't a photo is drawn here, on 2D canvases.

export const PAL = {
  ink: '#26231d', faded: '#39362f', paper: '#d6c6a5', bright: '#e6dcc4',
  manila: '#c4a878', red: '#8c2925'
};
// The house fonts and nothing else. See DESIGN.md for what each one is for.
const COPY = "'Merchant Copy'";
const WIDE = "'Merchant Copy Wide'";
const DOUBLE = "'Merchant Copy Doublesize'";
const GOTHIC = "'Jacquard 12'";

// Seeded so the board looks the same on every visit
let seed = 2312;
export const reseed = (n) => { seed = (Math.abs(n) % 2147483646) + 1; };
export function rnd(a = 1, b) {
  seed = (seed * 16807) % 2147483647;
  const t = seed / 2147483647;
  return b === undefined ? t * a : a + t * (b - a);
}

function make(w, h) {
  const c = blankCanvas(Math.round(w), Math.round(h));
  // Workers hand their canvases over as pixels, so keep those in main memory
  return [c, c.getContext('2d', { willReadFrequently: typeof document === 'undefined' })];
}

// Specks of dirt and fibre, drawn once and laid down as a repeating sheet
const DIRT = 0.12; // the dirtiest paper there is; cleaner sheets lay it on thinner
const TILE = 512;
let specks = null;
function speckle() {
  if (specks) return specks;
  const [c, x] = make(TILE, TILE);
  for (let i = 0; i < (TILE * TILE) / 45; i++) {
    x.fillStyle = `rgba(${rnd() > 0.5 ? '60,40,15' : '255,250,235'},${rnd(DIRT)})`;
    x.fillRect(rnd(TILE), rnd(TILE), rnd(1, 3), rnd(1, 2));
  }
  return specks = c;
}

function stock(x, w, h, color, { grain = 0.07, stain = 0.16 } = {}) {
  x.fillStyle = color;
  x.fillRect(0, 0, w, h);
  const [ox, oy] = [Math.floor(rnd(TILE)), Math.floor(rnd(TILE))];
  x.save();
  x.translate(-ox, -oy);
  x.globalAlpha = grain / DIRT;
  x.fillStyle = x.createPattern(speckle(), 'repeat');
  x.fillRect(ox, oy, w, h);
  x.restore();
  for (let i = 0; i < 4; i++) {
    const px = rnd() > 0.5 ? rnd(w * 0.2) : w - rnd(w * 0.2);
    const py = rnd(h);
    const r = rnd(0.2, 0.5) * Math.max(w, h);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(96,62,22,${stain})`);
    g.addColorStop(1, 'rgba(96,62,22,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
}

const rip = (c, amp, rim = amp * 0.8) => tearCanvas(c, amp, rim, rnd);

// Handling marks: creases, scuffs and a rubbed corner
function wear(x, w, h, n = 5) {
  x.save();
  x.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const px = rnd(w);
    const py = rnd(h);
    const a = rnd(6.28);
    const len = rnd(0.12, 0.4) * w;
    const bend = rnd(-0.2, 0.2) * len;
    for (const [off, col] of [[0, `rgba(255,248,230,${rnd(0.15, 0.4)})`], [2, 'rgba(30,18,5,.16)']]) {
      x.strokeStyle = col;
      x.lineWidth = rnd(1, 2.6);
      x.beginPath();
      x.moveTo(px, py + off);
      x.quadraticCurveTo(px + Math.cos(a) * len * 0.5 + bend, py + Math.sin(a) * len * 0.5 + off, px + Math.cos(a) * len, py + Math.sin(a) * len + off);
      x.stroke();
    }
  }
  x.fillStyle = 'rgba(255,248,230,.3)';
  for (let i = 0; i < n * 14; i++) x.fillRect(rnd(w), rnd(h), rnd(1, 7), rnd(0.6, 1.6));
  x.restore();
}

function wrap(x, text, px, py, maxW, lh, maxLines = 99) {
  let line = '';
  let n = 0;
  for (const word of String(text || '').split(/\s+/)) {
    const test = line ? `${line} ${word}` : word;
    if (x.measureText(test).width > maxW && line) {
      x.fillText(line, px, py + n * lh);
      line = word;
      if (++n >= maxLines) return n;
    } else line = test;
  }
  if (line) x.fillText(line, px, py + n++ * lh);
  return n;
}

function fit(x, text, maxW, size, family) {
  // These faces scale evenly, so one measurement gives the answer
  x.font = `${size}px ${family}`;
  const wide = x.measureText(text).width;
  if (wide > maxW) x.font = `${size = Math.max(8, Math.floor(size * maxW / wide))}px ${family}`;
  return size;
}

function crease(x, W, H, vertical, at) {
  const p = vertical ? [at, 0, 3, H] : [0, at, W, 3];
  x.fillStyle = 'rgba(255,255,255,.25)';
  x.fillRect(...p);
  x.fillStyle = 'rgba(30,18,5,.22)';
  x.fillRect(p[0] + (vertical ? 3 : 0), p[1] + (vertical ? 0 : 3), p[2], p[3]);
}

// Black section bar with the lettering knocked out, as on printed forms
function bar(x, text, px, py, w, size) {
  x.fillStyle = PAL.ink;
  x.fillRect(px, py, w, size * 1.15);
  x.fillStyle = PAL.bright;
  x.font = `${size}px ${WIDE}`;
  x.fillText(text, px + size * 0.25, py + size * 0.84);
  x.fillStyle = PAL.ink;
}

// Keep a second canvas holding only the words the camcorder should pick out.
// `draw` repeats those calls, so both copies land in the same place.
function pickOut(out, draw) {
  const [c, x] = make(out.width, out.height);
  x.fillStyle = '#fff';
  draw(x);
  out.glow = c;
  return out;
}

function rubber(x, text, px, py, size, rot, color = PAL.red) {
  x.save();
  x.translate(px, py);
  x.rotate(rot);
  x.globalAlpha = 0.82;
  x.font = `${size * 0.7}px ${DOUBLE}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const w = x.measureText(text).width + size * 0.8;
  x.strokeStyle = x.fillStyle = color;
  x.lineWidth = size * 0.1;
  x.strokeRect(-w / 2, -size * 0.68, w, size * 1.36);
  x.fillText(text, 0, size * 0.05);
  x.restore();
}

/* ---------- room ---------- */

// Colour and height. Pressed granules, gouges, and pale patches where older
// cases hung for years.
export function cork() {
  const W = 3072;
  const H = 1760;
  const [c, x] = make(W, H);
  const [b, y] = make(W, H);
  x.fillStyle = '#74492a';
  x.fillRect(0, 0, W, H);
  y.fillStyle = '#6a6a6a';
  y.fillRect(0, 0, W, H);
  const tones = ['#6a4022', '#94673f', '#744729', '#a57b50', '#50301a', '#885c38', '#7f5433'];
  const chip = (px, py, r, tone, lift, alpha) => {
    const n = 5 + Math.floor(rnd(4));
    const turn = rnd(6.28);
    const pts = Array.from({ length: n }, (_, i) => {
      const a = turn + (i / n) * 6.283;
      const q = r * rnd(0.6, 1.15);
      return [px + Math.cos(a) * q, py + Math.sin(a) * q * 0.75];
    });
    for (const [k, fill, a] of [[x, tone, alpha], [y, `rgb(${lift},${lift},${lift})`, 0.85]]) {
      k.globalAlpha = a;
      k.fillStyle = fill;
      k.beginPath();
      pts.forEach((q) => k.lineTo(...q));
      k.closePath();
      k.fill();
    }
  };
  for (let i = 0; i < 26000; i++) chip(rnd(W), rnd(H), rnd(4, 17), tones[Math.floor(rnd(tones.length))], Math.round(rnd(60, 215)), rnd(0.35, 0.85));
  // Crumbs are too small to have a shape
  for (let i = 0; i < 42000; i++) {
    const [px, py, w, h] = [rnd(W), rnd(H), rnd(2, 7), rnd(1.5, 5)];
    const lift = Math.round(rnd(30, 240));
    x.globalAlpha = rnd(0.3, 0.8);
    x.fillStyle = tones[Math.floor(rnd(tones.length))];
    x.fillRect(px, py, w, h);
    y.globalAlpha = 0.85;
    y.fillStyle = `rgb(${lift},${lift},${lift})`;
    y.fillRect(px, py, w, h);
  }
  // Crumbled-out pits
  for (let i = 0; i < 520; i++) chip(rnd(W), rnd(H), rnd(3, 11), '#2a1407', 8, 0.8);
  x.globalAlpha = y.globalAlpha = 1;
  // Sheets that came down left their shape behind
  for (let i = 0; i < 9; i++) {
    const w = rnd(260, 520);
    x.save();
    x.translate(rnd(W), rnd(H));
    x.rotate(rnd(-0.12, 0.12));
    x.fillStyle = 'rgba(214,160,100,.13)';
    x.fillRect(-w / 2, -w * 0.35, w, w * 0.7);
    x.restore();
  }
  for (let i = 0; i < 12; i++) {
    const px = rnd(W);
    const py = rnd(H);
    const r = rnd(160, 520);
    const g = x.createRadialGradient(px, py, r * 0.1, px, py, r);
    g.addColorStop(0, 'rgba(34,15,4,.34)');
    g.addColorStop(1, 'rgba(34,15,4,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  }
  // Pin holes and scratches
  for (let i = 0; i < 700; i++) {
    const px = rnd(W);
    const py = rnd(H);
    for (const [k, col] of [[x, '#190b03'], [y, '#000']]) {
      k.fillStyle = col;
      k.beginPath();
      k.arc(px, py, 2.6, 0, 7);
      k.fill();
    }
  }
  for (let i = 0; i < 46; i++) {
    const px = rnd(W);
    const py = rnd(H);
    const a = rnd(6.28);
    const len = rnd(40, 240);
    for (const [k, col] of [[x, 'rgba(38,18,6,.5)'], [y, 'rgba(0,0,0,.7)']]) {
      k.strokeStyle = col;
      k.lineWidth = 2.4;
      k.beginPath();
      k.moveTo(px, py);
      k.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
      k.stroke();
    }
  }
  return [c, b];
}

// Tileable height of handled paper: soft crumple facets, then fibre
export function paperHeight(size = 768) {
  const [c, x] = make(size, size);
  const im = x.createImageData(size, size);
  const layer = (n) => Array.from({ length: n * n }, () => [rnd(), rnd(), rnd(-1, 1), rnd(-1, 1)]);
  const crumple = [[4, layer(4), 0.6], [9, layer(9), 0.4]];
  const grain = Float32Array.from({ length: size * size }, () => rnd());
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let h = 0.5;
      for (const [n, cells, amp] of crumple) {
        const u = (i / size) * n;
        const v = (j / size) * n;
        const [cu, cv] = [Math.floor(u), Math.floor(v)];
        let sum = 0;
        let lift = 0;
        for (let dy = -1; dy < 2; dy++) {
          for (let dx = -1; dx < 2; dx++) {
            const q = cells[((cv + dy + n) % n) * n + ((cu + dx + n) % n)];
            const ax = u - cu - dx - q[0];
            const ay = v - cv - dy - q[1];
            // Facets blend into each other: a soft fold, not a crack
            const near = Math.exp(-14 * (ax * ax + ay * ay));
            sum += near;
            lift += near * (ax * q[2] + ay * q[3]);
          }
        }
        h += (lift / sum) * amp * 0.62;
      }
      // Fibre: noise smeared along two directions
      const g = (a, b) => grain[((j + b + size) % size) * size + ((i + a + size) % size)];
      h += ((g(0, 0) + g(1, 0) + g(2, 0) + g(3, 1)) / 4 - 0.5) * 0.2 + ((g(0, 1) + g(0, 2) + g(1, 3)) / 3 - 0.5) * 0.12;
      const p = (j * size + i) * 4;
      im.data[p] = im.data[p + 1] = im.data[p + 2] = Math.max(0, Math.min(255, h * 255));
      im.data[p + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  return c;
}

// The same relief lit from the upper left, as a see-through layer for the page
export function paperShade() {
  const src = paperHeight(512);
  const n = src.width;
  const d = src.getContext('2d').getImageData(0, 0, n, n).data;
  const [c, x] = make(n, n);
  const out = x.createImageData(n, n);
  const h = (i, j) => d[(((j + n) % n) * n + ((i + n) % n)) * 4];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const slope = h(i + 1, j) - h(i - 1, j) + h(i, j + 1) - h(i, j - 1) + (h(i + 5, j + 5) - h(i - 5, j - 5)) * 0.9;
      const p = (j * n + i) * 4;
      out.data[p] = slope > 0 ? 255 : 56;
      out.data[p + 1] = slope > 0 ? 250 : 38;
      out.data[p + 2] = slope > 0 ? 236 : 16;
      out.data[p + 3] = Math.min(56, Math.abs(slope) * 1.05);
    }
  }
  x.putImageData(out, 0, 0);
  return c;
}

// Colour and height. Cream paint above, institutional green below.
export function brick() {
  const [c, x] = make(2048, 1024);
  const [b, y] = make(2048, 1024);
  x.fillStyle = '#6f6959';
  x.fillRect(0, 0, 2048, 1024);
  y.fillStyle = '#3a3a3a';
  y.fillRect(0, 0, 2048, 1024);
  const bw = 128;
  const bh = 42.67;
  for (let r = 0; r < 24; r++) {
    for (let i = -1; i < 17; i++) {
      const px = i * bw + (r % 2 ? bw / 2 : 0) + 3;
      const py = r * bh + 3;
      const l = rnd(-7, 7);
      const [R, G, B] = r === 14 ? [46, 38, 30] : r > 14 ? [62, 84, 70] : [160, 150, 128];
      x.fillStyle = `rgb(${R + l},${G + l},${B + l})`;
      x.fillRect(px, py, bw - 6, bh - 6);
      const v = 170 + rnd(-30, 30);
      y.fillStyle = `rgb(${v},${v},${v})`;
      y.beginPath();
      y.roundRect(px, py, bw - 6, bh - 6, 5);
      y.fill();
    }
  }
  for (let i = 0; i < 30000; i++) {
    const px = rnd(2048);
    const py = rnd(1024);
    x.fillStyle = `rgba(${rnd() > 0.5 ? '30,24,16' : '255,250,235'},${rnd(0.12)})`;
    x.fillRect(px, py, rnd(1, 5), rnd(1, 4));
    y.fillStyle = `rgba(${rnd() > 0.5 ? '0,0,0' : '255,255,255'},${rnd(0.22)})`;
    y.fillRect(px, py, rnd(1, 5), rnd(1, 4));
  }
  return [c, b];
}

export function wood() {
  const [c, x] = make(1024, 64);
  x.fillStyle = '#4a2e1a';
  x.fillRect(0, 0, 1024, 64);
  for (let i = 0; i < 240; i++) {
    x.strokeStyle = `rgba(${rnd() > 0.5 ? '20,10,4' : '140,92,54'},${rnd(0.3)})`;
    const y = rnd(64);
    x.beginPath();
    x.moveTo(0, y);
    x.bezierCurveTo(300, y + rnd(-6, 6), 700, y + rnd(-6, 6), 1024, y + rnd(-4, 4));
    x.stroke();
  }
  return c;
}

// Boards: worn floor, or a desk top when fine
export function planks(fine = false) {
  const [c, x] = make(1024, 1024);
  x.fillStyle = fine ? '#5a3b22' : '#43372b';
  x.fillRect(0, 0, 1024, 1024);
  const rows = fine ? 3 : 8;
  for (let r = 0; r < rows; r++) {
    const y = (r * 1024) / rows;
    x.fillStyle = `rgba(${rnd() > 0.5 ? '15,8,3' : '150,110,70'},${rnd(0.16)})`;
    x.fillRect(0, y, 1024, 1024 / rows);
    x.fillStyle = 'rgba(8,5,3,.75)';
    x.fillRect(0, y, 1024, fine ? 1.5 : 4);
  }
  for (let i = 0; i < 1500; i++) {
    const y = rnd(1024);
    x.strokeStyle = `rgba(${rnd() > 0.45 ? '16,9,4' : '160,115,74'},${rnd(0.22)})`;
    x.lineWidth = rnd(0.5, 2);
    x.beginPath();
    x.moveTo(rnd(-200, 900), y);
    x.bezierCurveTo(300, y + rnd(-5, 5), 700, y + rnd(-5, 5), rnd(300, 1100), y + rnd(-4, 4));
    x.stroke();
  }
  return c;
}

/* ---------- case photographs ---------- */

const PRINT = { border: 0.1, foot: 0.25 };
const printHeight = (w, img) => (w - PRINT.border * 2) * (img.height / img.width) + PRINT.border + PRINT.foot;

export function casePrint(img, w, title, code, res) {
  const h = printHeight(w, img);
  const [c, x] = make(w * res, h * res);
  const m = PRINT.border * res;
  const foot = PRINT.foot * res;
  stock(x, c.width, c.height, PAL.bright, { grain: 0.05, stain: 0.1 });
  x.drawImage(img, m, m, c.width - m * 2, c.height - m - foot);
  wear(x, c.width, c.height, 6);
  x.fillStyle = PAL.ink;
  x.textBaseline = 'middle';
  const y = c.height - foot * 0.56;
  x.textAlign = 'right';
  x.font = `${foot * 0.56 * 0.7}px ${DOUBLE}`;
  x.fillText(code, c.width - m, y);
  const cw = x.measureText(code).width;
  x.textAlign = 'left';
  fit(x, title, c.width - m * 3 - cw, foot * 0.36, DOUBLE);
  x.fillText(title, m, y);
  return pickOut(rip(c, res * 0.045, res * 0.035), (g) => {
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    g.font = `${foot * 0.56 * 0.7}px ${DOUBLE}`;
    g.fillText(code, c.width - m, y);
  });
}

export function polaroid(img, q = 1) {
  const [c, x] = make(480 * q, 580 * q);
  x.scale(q, q);
  stock(x, 480, 580, PAL.bright, { grain: 0.04, stain: 0.08 });
  const k = Math.min(img.width, img.height);
  x.drawImage(img, (img.width - k) / 2, (img.height - k) * 0.35, k, k, 26, 26, 428, 428);
  wear(x, 480, 580, 3);
  return rip(c, 7 * q, 5 * q);
}

/* ---------- documents ---------- */

export function sticky(text, color) {
  const [c, x] = make(300, 300);
  stock(x, 300, 300, color, { grain: 0.04, stain: 0.06 });
  const g = x.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, 'rgba(0,0,0,.14)');
  g.addColorStop(0.25, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 300, 300);
  x.fillStyle = '#1c1b20';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const lines = text.split('\n');
  const size = Math.min(...lines.map((l) => fit(x, l, 250, 84, DOUBLE)), 190 / lines.length);
  x.font = `${size}px ${DOUBLE}`;
  x.translate(150, 156);
  x.rotate(-0.05);
  lines.forEach((l, i) => x.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.25));
  return rip(c, 9, 6);
}

export function newspaper(masthead, headline, body, img) {
  const [c, x] = make(620, 860);
  stock(x, 620, 860, '#bdb08f', { grain: 0.12, stain: 0.25 });
  wear(x, 620, 860, 8);
  x.fillStyle = PAL.ink;
  x.textAlign = 'center';
  fit(x, masthead, 560, 92, GOTHIC);
  x.fillText(masthead, 310, 84);
  x.fillRect(30, 104, 560, 3);
  x.fillRect(30, 111, 560, 1);
  x.textAlign = 'left';
  x.font = `38px ${DOUBLE}`;
  let y = 166;
  y += wrap(x, headline, 30, y, 560, 54, 3) * 54 - 26;
  const ih = 270;
  x.save();
  x.beginPath();
  x.rect(30, y, 560, ih);
  x.clip();
  x.filter = 'grayscale(1) contrast(1.2) sepia(.25)';
  const k = Math.max(560 / img.width, ih / img.height);
  x.drawImage(img, 310 - (img.width * k) / 2, y + ih / 2 - (img.height * k) / 2, img.width * k, img.height * k);
  x.restore();
  y += ih + 32;
  x.font = `27px ${COPY}`;
  const copy = Array(12).fill(body).join(' ').split(' ');
  const rows = Math.floor((835 - y) / 22);
  for (let col = 0; col < 3; col++) wrap(x, copy.slice(col * 31).join(' '), 30 + col * 192, y, 172, 22, rows);
  crease(x, 620, 860, false, 430);
  // Left out in the rain, then the sun: ink lifts, water leaves tide lines
  x.fillStyle = 'rgba(214,203,174,.5)';
  x.fillRect(0, 0, 620, 860);
  for (let i = 0; i < 6; i++) {
    const px = rnd(620);
    const py = rnd(860);
    const r = rnd(70, 230);
    const g = x.createRadialGradient(px, py, r * 0.2, px, py, r);
    g.addColorStop(0, 'rgba(226,217,192,.5)');
    g.addColorStop(0.88, 'rgba(226,217,192,.3)');
    g.addColorStop(0.95, 'rgba(122,88,42,.2)');
    g.addColorStop(1, 'rgba(122,88,42,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 620, 860);
  }
  return rip(c, 26, 18);
}

export function cityMap(img) {
  const [c, x] = make(img.width, img.height);
  x.drawImage(img, 0, 0);
  return rip(c, 34, 22);
}

// Ink ridges inside a set of capsules: [x1, y1, x2, y2, radius]
function ridges(x, W, H, shapes, freq, ink = [24, 24, 24]) {
  const im = x.getImageData(0, 0, W, H);
  const d = im.data;
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      for (const [x1, y1, x2, y2, r] of shapes) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const t = Math.max(0, Math.min(1, ((i - x1) * dx + (j - y1) * dy) / (dx * dx + dy * dy || 1)));
        const wob = Math.sin(i * 0.05 + j * 0.03) * 3 + Math.sin(j * 0.09) * 2;
        const dist = Math.hypot(i - x1 - dx * t, j - y1 - dy * t) + wob;
        if (dist > r) continue;
        const whorl = Math.hypot((i - x1) * 1.25, (j - y1) * 0.85 + Math.sin(i * 0.06) * 6);
        const a = Math.sin(whorl * freq + wob * 0.5) * 0.5 + 0.55;
        const blot = 0.75 + 0.25 * Math.sin(i * 0.11 + 2) * Math.cos(j * 0.07);
        const k = Math.min(1, a * blot * Math.min(1, (r - dist) / 5)) * 0.9;
        const p = (j * W + i) * 4;
        for (let q = 0; q < 3; q++) d[p + q] = d[p + q] * (1 - k) + ink[q] * k;
        break;
      }
    }
  }
  x.putImageData(im, 0, 0);
}

// Everything but the lettering
function handBase(ink) {
  const [c, x] = make(520, 680);
  stock(x, 520, 680, '#c4b99d');
  ridges(x, 520, 680, [
    [265, 430, 265, 480, 104], [172, 290, 142, 165, 29], [236, 270, 226, 112, 31],
    [302, 272, 318, 122, 30], [360, 310, 400, 194, 25], [170, 470, 78, 372, 32]
  ], 0.5, ink);
  return c;
}
export function handprint(ink) {
  const [c, x] = make(520, 680);
  x.drawImage(handBase(ink), 0, 0);
  x.fillStyle = PAL.ink;
  x.font = `25px ${DOUBLE}`;
  x.fillText('EXHIBIT H', 30, 646);
  return rip(c, 20);
}

export function idCard(s, img) {
  const [c, x] = make(980, 620);
  stock(x, 980, 620, '#b3bd9d', { grain: 0.05, stain: 0.12 });
  wear(x, 980, 620, 5);
  x.fillStyle = PAL.ink;
  x.fillRect(0, 0, 980, 92);
  x.fillStyle = PAL.bright;
  x.font = `41px ${DOUBLE}`;
  x.fillText('PERSONAL IDENTIFICATION', 40, 66);
  const k = Math.min(img.width, img.height);
  x.drawImage(img, 0, 0, k, k, 40, 130, 330, 330);
  x.fillStyle = PAL.ink;
  [['NAME', s.name], ['AGE', s.age], ['SEX', s.sex], ['BASED', s.location]].forEach(([a, b], i) => {
    x.font = `30px ${COPY}`;
    x.fillText(a, 410, 160 + i * 84);
    fit(x, String(b || ''), 530, 35, DOUBLE);
    x.fillText(String(b || ''), 410, 204 + i * 84);
  });
  x.fillRect(40, 500, 900, 2);
  x.font = `34px ${COPY}`;
  x.fillText('MULTIMEDIA / BRANDING / DIRECTION', 40, 560);
  return rip(c, 15, 11);
}

export function receipt(s) {
  const [c, x] = make(520, 1000);
  stock(x, 520, 1000, PAL.bright, { grain: 0.04, stain: 0.07 });
  wear(x, 520, 1000, 4);
  x.fillStyle = PAL.ink;
  x.textAlign = 'center';
  fit(x, s.name, 450, 42, DOUBLE);
  x.fillText(s.name, 260, 92);
  x.font = `32px ${COPY}`;
  x.fillText(s.location, 260, 134);
  const rule = (y) => {
    for (let i = 34; i < 486; i += 14) x.fillRect(i, y, 8, 2);
  };
  rule(168);
  let y = 222;
  for (const [k, v] of [
    ['01 EMAIL', s.email], ['02 INSTAGRAM', s.instagramLabel],
    ['03 BEHANCE', s.behanceLabel], ['04 LINKEDIN', s.linkedinLabel]
  ]) {
    x.textAlign = 'left';
    x.font = `28px ${COPY}`;
    x.fillText(k, 34, y);
    fit(x, v || '', 450, 27, DOUBLE);
    x.fillText(v || '', 34, y + 38);
    y += 100;
  }
  rule(y - 20);
  x.font = `32px ${DOUBLE}`;
  x.fillText('TOTAL', 34, y + 40);
  x.textAlign = 'right';
  x.fillText("LET'S WORK", 486, y + 40);
  rule(y + 72);
  for (let bx = 70; bx < 440;) {
    const w = rnd(2, 9);
    x.fillRect(bx, y + 104, w, 100);
    bx += w + rnd(3, 8);
  }
  x.textAlign = 'center';
  x.font = `28px ${COPY}`;
  x.fillText('THANK YOU FOR VISITING!', 260, y + 250);
  return pickOut(rip(c, 13, 5), (g) => {
    fit(g, s.email || '', 450, 27, DOUBLE);
    g.fillText(s.email || '', 34, 260);
    g.textAlign = 'right';
    g.font = `32px ${DOUBLE}`;
    g.fillText("LET'S WORK", 486, y + 40);
  });
}

/* ---------- lamp ---------- */

// Station-green enamel, chipped to the steel along the rim. V runs neck to rim.
export function enamel() {
  const [c, x] = make(2048, 512);
  const [b, y] = make(2048, 512);
  x.fillStyle = '#1c3a2e';
  x.fillRect(0, 0, 2048, 512);
  y.fillStyle = '#909090';
  y.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(${rnd() > 0.5 ? '8,18,13' : '120,150,130'},${rnd(0.12)})`;
    x.fillRect(rnd(2048), rnd(512), rnd(1, 9), rnd(1, 3));
  }
  // Canvas y=0 is the end of the profile, which is the rim
  for (let i = 0; i < 150; i++) {
    const px = rnd(2048);
    const py = i < 110 ? rnd() ** 2 * 60 : rnd(512);
    const r = rnd(2, i < 110 ? 17 : 9);
    for (const [k, col, q] of [[x, '#5a2f16', 1.5], [x, '#1a1613', 1], [y, '#303030', 1.1]]) {
      k.fillStyle = col;
      k.beginPath();
      k.ellipse(px, py, r * q, r * q * 0.7, rnd(3), 0, 7);
      k.fill();
    }
    if (i % 5 === 0) {
      x.fillStyle = 'rgba(104,56,24,.35)';
      x.fillRect(px, Math.max(0, py - 40), 3, 40);
    }
  }
  return [c, b];
}

export function lampGlow() {
  const [c, x] = make(8, 256);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#3d2a12');
  g.addColorStop(0.45, '#8d6a38');
  g.addColorStop(1, '#fff0cf');
  x.fillStyle = g;
  x.fillRect(0, 0, 8, 256);
  return c;
}

export function braid() {
  const [c, x] = make(64, 64);
  x.fillStyle = '#17130f';
  x.fillRect(0, 0, 64, 64);
  x.lineWidth = 7;
  for (let i = -64; i < 128; i += 16) {
    x.strokeStyle = i % 32 ? '#5f4a2c' : '#33291d';
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 64, 64);
    x.stroke();
  }
  return c;
}

// What the shade lets through, as the bulb sees it. half: half-angle covered;
// dip: how far below level the light points. Everything above the rim is black.
export function lampThrow(half, dip) {
  const n = 1024;
  const [c, x] = make(n, n);
  const im = x.createImageData(n, n);
  const k = Math.tan(half);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const dx = ((i + 0.5) / n * 2 - 1) * k;
      const dy = (1 - (j + 0.5) / n * 2) * k;
      const len = Math.hypot(dx, dy, 1);
      const down = Math.asin((Math.sin(dip) - dy * Math.cos(dip)) / len);
      // The rim eats the light over a few degrees because the bulb has width
      const t = Math.max(0, Math.min(1, (down - 0.02) / 0.1));
      const v = 255 * t * t * (3 - 2 * t);
      const p = (j * n + i) * 4;
      im.data[p] = im.data[p + 1] = im.data[p + 2] = v;
      im.data[p + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  return c;
}

export function flyShadow() {
  const [c, x] = make(128, 128);
  for (const [px, py, r, a] of [[64, 64, 46, 0.6], [44, 56, 30, 0.3], [84, 56, 30, 0.3]]) {
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(0.45, `rgba(0,0,0,${a * 0.55})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  return c;
}

// Handled metal: colour with tarnish gathered in blots, and its roughness
export function metal(tone, tarnish) {
  const [c, x] = make(512, 512);
  const [b, y] = make(512, 512);
  x.fillStyle = tone;
  x.fillRect(0, 0, 512, 512);
  y.fillStyle = '#6c6c6c';
  y.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    const px = rnd(512);
    const py = rnd(512);
    const r = rnd(12, 90);
    const a = rnd(0.1, 0.4);
    for (const [k, col] of [[x, tarnish], [y, '#f0f0f0']]) {
      k.save();
      k.globalAlpha = a;
      const g = k.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, col);
      g.addColorStop(1, `${col}00`);
      k.fillStyle = g;
      k.fillRect(px - r, py - r, r * 2, r * 2);
      k.restore();
    }
  }
  for (let i = 0; i < 900; i++) {
    const v = rnd() > 0.5;
    const px = rnd(512);
    const py = rnd(512);
    const a = rnd(6.28);
    const len = rnd(4, 60);
    for (const [k, col] of [[x, v ? 'rgba(255,240,205,.2)' : 'rgba(20,14,6,.25)'], [y, v ? 'rgba(30,30,30,.4)' : 'rgba(230,230,230,.4)']]) {
      k.strokeStyle = col;
      k.lineWidth = 0.9;
      k.beginPath();
      k.moveTo(px, py);
      k.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
      k.stroke();
    }
  }
  return [c, b];
}

export function tape() {
  const [c, x] = make(360, 130);
  x.beginPath();
  x.moveTo(8, 0);
  for (let y = 0; y <= 130; y += 9) x.lineTo(352 + (y % 18 ? 7 : -5), y);
  for (let y = 130; y >= 0; y -= 9) x.lineTo(8 + (y % 18 ? -6 : 5), y);
  x.closePath();
  x.clip();
  x.fillStyle = 'rgba(206,190,140,.62)';
  x.fillRect(0, 0, 360, 130);
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(${rnd() > 0.5 ? '255,250,225' : '120,95,50'},${rnd(0.05, 0.2)})`;
    x.fillRect(0, rnd(130), 360, rnd(1, 7));
  }
  return c;
}

// Drawn metal: hairlines along the plug, wear at the mouth, deeper scratches
export function brushed() {
  const [c, x] = make(512, 512);
  const [b, y] = make(512, 512);
  x.fillStyle = '#94918a';
  x.fillRect(0, 0, 512, 512);
  y.fillStyle = '#7a7a7a';
  y.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) {
    const px = rnd(512);
    const py = rnd(-80, 512);
    const len = rnd(30, 260);
    const v = Math.round(rnd(90, 235));
    x.fillStyle = `rgba(${v},${v},${v - 6},.2)`;
    x.fillRect(px, py, rnd(0.5, 1.6), len);
    const q = Math.round(rnd(40, 230));
    y.fillStyle = `rgba(${q},${q},${q},.34)`;
    y.fillRect(px, py, rnd(0.5, 1.8), len);
  }
  for (let i = 0; i < 34; i++) {
    const px = rnd(512);
    const py = rnd(512);
    const qx = px + rnd(-60, 60);
    const qy = py + rnd(-190, 190);
    for (const [k, col] of [[x, 'rgba(52,48,42,.6)'], [y, 'rgba(255,255,255,.85)']]) {
      k.strokeStyle = col;
      k.lineWidth = rnd(0.7, 2.2);
      k.beginPath();
      k.moveTo(px, py);
      k.lineTo(qx, qy);
      k.stroke();
    }
  }
  // Tarnish creeping in from the edges, with a few rust pits
  for (let i = 0; i < 70; i++) {
    const side = rnd() > 0.5;
    const px = side ? rnd(512) : rnd() > 0.5 ? rnd(40) : 512 - rnd(40);
    const py = side ? (rnd() > 0.5 ? rnd(46) : 512 - rnd(46)) : rnd(512);
    const r = rnd(3, 26);
    for (const [k, col] of [[x, `rgba(${rnd() > 0.6 ? '104,58,28' : '74,66,54'},${rnd(0.12, 0.4)})`], [y, 'rgba(255,255,255,.3)']]) {
      k.fillStyle = col;
      k.beginPath();
      k.ellipse(px, py, r, r * rnd(0.4, 1), rnd(3), 0, 7);
      k.fill();
    }
  }
  return [c, b];
}

// Plate on the lamp switch
export function switchPlate() {
  const [c, x] = make(546, 798);
  const [b, y] = make(546, 798);
  x.fillStyle = '#5a7062';
  x.fillRect(0, 0, 546, 798);
  y.fillStyle = '#909090';
  y.fillRect(0, 0, 546, 798);
  chips(x, y, 546, 798, 60, '#2c2723');
  for (const [k, ink] of [[x, PAL.bright], [y, '#d8d8d8']]) {
    k.fillStyle = ink;
    k.textAlign = 'center';
    k.font = `92px ${DOUBLE}`;
    k.fillText('LAMP', 273, 176);
    k.font = `58px ${DOUBLE}`;
    k.fillText('ON', 118, 440);
    k.fillText('OFF', 118, 640);
  }
  // Paint rubbed away by thumbs either side of the lever
  const g = x.createRadialGradient(273, 490, 60, 273, 490, 190);
  g.addColorStop(0, 'rgba(24,20,15,.55)');
  g.addColorStop(1, 'rgba(24,20,15,0)');
  x.fillStyle = g;
  x.fillRect(0, 250, 546, 500);
  return [c, b];
}

// Paint knocked off down to metal: dark core, pale primer rim, dropped relief
function chips(x, y, w, h, n, core, size = 0.045) {
  for (let i = 0; i < n; i++) {
    const edge = rnd() > 0.45;
    const px = edge ? (rnd() > 0.5 ? rnd(w * 0.07) : w - rnd(w * 0.07)) : rnd(w);
    const py = rnd(h);
    const r = rnd() ** 2 * w * size + 2;
    const pts = Array.from({ length: 22 }, (_, k) => [Math.cos(k * 0.2856) * r * rnd(0.75, 1.15), Math.sin(k * 0.2856) * r * rnd(1.1, 1.55)]);
    for (const [ctx, col, k] of [[x, '#8b8976', 1.13], [x, core, 1], [y, '#303030', 1.1]]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      pts.forEach(([a, b]) => ctx.lineTo(px + a * k, py + b * k));
      ctx.fill();
    }
  }
}

/* ---------- the room next door ---------- */

// Old steel door: gloss paint gone chalky, rust coming through, and marks
// round the lock made by somebody in a hurry.
export function doorFace() {
  const W = 1000;
  const H = 2400;
  const [c, x] = make(W, H);
  const [b, y] = make(W, H);
  x.fillStyle = '#6c7667';
  x.fillRect(0, 0, W, H);
  y.fillStyle = '#909090';
  y.fillRect(0, 0, W, H);
  for (let i = 0; i < 5200; i++) {
    const py = rnd(H);
    x.fillStyle = `rgba(${rnd() > 0.5 ? '24,34,26' : '190,205,185'},${rnd(0.09)})`;
    x.fillRect(rnd(W), py, rnd(1, 5), rnd(20, 220));
    const v = rnd() > 0.5 ? 255 : 0;
    y.fillStyle = `rgba(${v},${v},${v},.05)`;
    y.fillRect(rnd(W), py, rnd(1, 5), rnd(20, 220));
  }
  chips(x, y, W, H, 420, '#4a2b18', 0.026);
  // Rust weeping down from the chips
  for (let i = 0; i < 60; i++) {
    const px = rnd() > 0.5 ? rnd(W) : rnd() > 0.5 ? rnd(80) : W - rnd(80);
    const py = rnd(H);
    const len = rnd(50, 360);
    const g = x.createLinearGradient(0, py, 0, py + len);
    g.addColorStop(0, 'rgba(96,48,20,.55)');
    g.addColorStop(1, 'rgba(96,48,20,0)');
    x.fillStyle = g;
    x.fillRect(px, py, rnd(2, 10), len);
  }
  // Four fingers dragged down and across, then smaller scrapes at the lock
  const gouge = (px, py, qx, qy, lw) => {
    for (const [k, col, off] of [[x, '#2a1d14', 0], [x, 'rgba(206,214,196,.7)', lw * 0.7], [y, '#000', 0]]) {
      k.strokeStyle = col;
      k.lineWidth = lw * (off ? 0.4 : 1);
      k.lineCap = 'round';
      k.beginPath();
      k.moveTo(px + off, py);
      k.quadraticCurveTo((px + qx) / 2 + 26 + off, (py + qy) / 2, qx + off, qy);
      k.stroke();
    }
  };
  for (let i = 0; i < 4; i++) gouge(560 + i * 40, 1120 + Math.abs(i - 1.5) * 22, 470 + i * 44, 1500 + (i % 2) * 70, 7 - i * 0.8);
  for (let i = 0; i < 26; i++) {
    const px = rnd(760, 960);
    const py = rnd(1160, 1420);
    gouge(px, py, px + rnd(-70, 70), py + rnd(-60, 60), rnd(1, 3.4));
  }
  const g = x.createLinearGradient(0, H * 0.62, 0, H);
  g.addColorStop(0, 'rgba(14,12,8,0)');
  g.addColorStop(1, 'rgba(14,12,8,.8)');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  return [c, b];
}

// Frosted glass with wire cast in it, wiped once by a hand
export function wiredGlass() {
  const [c, x] = make(560, 800);
  x.fillStyle = '#a5ab98';
  x.fillRect(0, 0, 560, 800);
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(${rnd() > 0.5 ? '30,30,20' : '255,255,235'},${rnd(0.16)})`;
    x.fillRect(rnd(560), rnd(800), rnd(1, 5), rnd(1, 5));
  }
  x.strokeStyle = 'rgba(24,26,20,.8)';
  x.lineWidth = 3;
  for (let i = -800; i < 1400; i += 56) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 800, 800);
    x.moveTo(i, 800);
    x.lineTo(i + 800, 0);
    x.stroke();
  }
  const g = x.createRadialGradient(280, 380, 120, 280, 400, 520);
  g.addColorStop(0, 'rgba(12,12,8,0)');
  g.addColorStop(1, 'rgba(12,12,8,.92)');
  x.fillStyle = g;
  x.fillRect(0, 0, 560, 800);
  x.drawImage(blood(560, 800, { smear: false, hands: 1, runs: 3, spatter: 70, hand: 62 }), 0, 0);
  return c;
}


// Smooth random field, 0..255
function clouds(w, h, cells) {
  const [c, x] = make(w, h);
  const [n, y] = make(cells, Math.max(2, Math.round((cells * h) / w)));
  const im = y.createImageData(n.width, n.height);
  for (let i = 0; i < im.data.length; i += 4) {
    im.data[i] = rnd(255);
    im.data[i + 3] = 255;
  }
  y.putImageData(im, 0, 0);
  x.imageSmoothingQuality = 'high';
  x.drawImage(n, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

// Three-strand rope: U runs along it, V round it
export function hemp() {
  const [c, x] = make(256, 256);
  const [b, y] = make(256, 256);
  x.fillStyle = '#8a7048';
  x.fillRect(0, 0, 256, 256);
  for (let i = -3; i < 6; i++) {
    for (let k = 0; k < 85; k++) {
      const lift = Math.sin((k / 85) * Math.PI);
      const at = i * 85.33 + k;
      for (const [ctx, col] of [[x, `rgba(${40 + 130 * lift},${30 + 106 * lift},${16 + 66 * lift},.9)`], [y, `rgb(${255 * lift},${255 * lift},${255 * lift})`]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(at, 0);
        ctx.lineTo(at + 256 / 3, 256);
        ctx.stroke();
      }
    }
  }
  for (let i = 0; i < 1500; i++) {
    const [px, py, l] = [rnd(256), rnd(256), rnd(6, 26)];
    x.strokeStyle = `rgba(${rnd() > 0.5 ? '214,186,132' : '34,22,8'},.35)`;
    x.lineWidth = 0.8;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + l * 0.5, py + l);
    x.stroke();
  }
  return [c, b];
}

export function fur() {
  const [c, x] = make(256, 256);
  const [b, y] = make(256, 256);
  x.fillStyle = '#d9d4c6';
  x.fillRect(0, 0, 256, 256);
  y.fillStyle = '#777';
  y.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const [px, py, a, l] = [rnd(256), rnd(256), rnd(6.28), rnd(4, 13)];
    const v = Math.round(rnd(255));
    for (const [ctx, col] of [[x, v > 128 ? 'rgba(255,252,242,.5)' : 'rgba(120,110,92,.35)'], [y, `rgba(${v},${v},${v},.6)`]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, l, a, a + 1.4);
      ctx.stroke();
    }
  }
  return [c, b];
}

// Dried blood. Shapes are laid down as thickness, then broken up by two noise
// fields and cut off, which gives ragged edges, dry patches and dark rims.
export function blood(w, h, { smear = true, hands = 3, runs = 22, spatter = 420, pool = false, hand = w * 0.021 } = {}) {
  const [c, x] = make(w, h);
  x.fillStyle = x.strokeStyle = '#fff';
  x.lineCap = 'round';
  const blot = (px, py, rx, ry, a = 0, alpha = 1) => {
    x.globalAlpha = alpha;
    x.beginPath();
    x.ellipse(px, py, rx, ry, a, 0, 7);
    x.fill();
  };
  // Thins as it falls, stops at a bead
  const run = (px, py, len, r) => {
    for (let t = 0; t < 1; t += 1.5 / len) blot(px + Math.sin(t * 5 + px) * r * 0.3, py + t * len, r * (0.75 - 0.4 * t), 2, 0, 0.85 - 0.25 * t);
    blot(px + Math.sin(5 + px) * r * 0.3, py + len, r * 0.6, r * 0.95);
  };
  if (smear) {
    // Something heavy dragged along the wall: many fine bristles, one path
    for (let i = 0; i < 130; i++) {
      const o = rnd(-1, 1);
      const y0 = h * 0.4 + o * h * 0.055;
      x.globalAlpha = rnd(0.12, 0.5) * (1 - Math.abs(o) * 0.5);
      x.lineWidth = rnd(1.5, 9);
      x.beginPath();
      x.moveTo(w * (0.16 + Math.abs(o) * 0.05 + rnd(0.03)), y0);
      x.bezierCurveTo(w * 0.34, y0 - h * 0.03, w * 0.46, y0 + h * 0.06, w * rnd(0.5, 0.82), y0 + h * (0.12 + o * 0.03));
      x.stroke();
    }
    blot(w * 0.2, h * 0.4, w * 0.035, h * 0.05, 0.2, 0.8);
  }
  if (pool) {
    for (let i = 0; i < 15; i++) blot(w * (0.5 + rnd(-0.12, 0.12)), h * (0.42 + rnd(-0.09, 0.09)), w * rnd(0.05, 0.12), h * rnd(0.04, 0.09), rnd(3), 0.7);
    for (let i = 0; i < 70; i++) {
      const o = rnd(-1, 1) * w * 0.07;
      x.globalAlpha = rnd(0.1, 0.42);
      x.lineWidth = rnd(1.5, 8);
      x.beginPath();
      x.moveTo(w * 0.5 + o, h * 0.46);
      x.quadraticCurveTo(w * 0.52 + o, h * 0.7, w * 0.6 + o * 1.2, h * rnd(0.72, 0.97));
      x.stroke();
    }
  }
  for (let i = 0; i < runs; i++) run(w * rnd(0.16, 0.7), h * rnd(0.36, 0.5), h * rnd(0.05, 0.34), rnd(2, 5.5));
  for (let i = 0; i < hands; i++) {
    x.save();
    x.translate(w * rnd(0.25, 0.8), h * rnd(0.34, 0.62));
    x.rotate(rnd(-0.5, 0.5));
    const k = hand;
    const side = rnd() > 0.5 ? 1 : -1;
    // Heel, thumb mound and the pads under the fingers; the hollow stays bare
    blot(side * -0.35 * k, 0.55 * k, 0.55 * k, 0.62 * k, 0.3 * side, 0.9);
    blot(side * 0.5 * k, 0.45 * k, 0.42 * k, 0.72 * k, -0.2 * side, 0.85);
    blot(0, -0.45 * k, 0.95 * k, 0.4 * k, 0.08 * side, 0.95);
    for (let f = 0; f < 4; f++) {
      const a = (f - 1.5) * 0.17;
      const len = [1.15, 1.45, 1.35, 1][f] * k;
      for (let s = 0; s < 3; s++) {
        const d = 0.95 * k + (s + 0.35) * (len / 2.7);
        blot((f - 1.5) * 0.5 * k + Math.sin(a) * d * 0.6, -Math.cos(a) * d, k * (0.2 - s * 0.012), len * 0.165, a, rnd(0.7, 1));
      }
    }
    blot(side * -1.15 * k, 0.05 * k, k * 0.2, k * 0.42, -0.75 * side, 0.9);
    blot(side * -1.5 * k, -0.5 * k, k * 0.19, k * 0.27, -0.7 * side, 0.9);
    for (let f = 0; f < 4; f++) if (rnd() > 0.35) run((f - 1.5) * 0.48 * k, k * rnd(-0.3, 0.8), k * rnd(1, 4.5), k * 0.1);
    x.restore();
  }
  // Cast off from two swings: drops stretch away from where they started
  for (let i = 0; i < spatter; i++) {
    const [ox, oy] = i % 3 ? [0.3, 0.36] : [0.62, 0.5];
    const a = rnd(6.28);
    const d = rnd() ** 1.4 * w * 0.34;
    const r = rnd() ** 5 * w * 0.0065 + 0.9;
    blot(w * ox + Math.cos(a) * d, h * oy + Math.sin(a) * d * 0.8, r * (1 + (d / w) * 3.2), r, a);
  }

  const im = x.getImageData(0, 0, c.width, c.height);
  const p = im.data;
  const broad = clouds(c.width, c.height, 46);
  const fine = clouds(c.width, c.height, 330);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const e = p[i + 3] / 255 + (broad[i] / 255 - 0.5) * 0.42 + (fine[i] / 255 - 0.5) * 0.34;
    const cut = Math.max(0, Math.min(1, (e - 0.3) / 0.12));
    const thick = Math.max(0, Math.min(1, (e - 0.4) * 1.5));
    const rim = e < 0.52 ? 0.72 : 1;
    p[i] = (58 - 34 * thick) * rim;
    p[i + 1] = (8 - 5 * thick) * rim;
    p[i + 2] = (6 - 4 * thick) * rim;
    p[i + 3] = cut * (0.66 + 0.3 * thick) * 255;
  }
  x.putImageData(im, 0, 0);
  return c;
}

export function tiles() {
  const [c, x] = make(1024, 1024);
  const [b, y] = make(1024, 1024);
  x.fillStyle = '#3b3c33';
  x.fillRect(0, 0, 1024, 1024);
  y.fillStyle = '#202020';
  y.fillRect(0, 0, 1024, 1024);
  for (let r = 0; r < 8; r++) {
    for (let q = 0; q < 8; q++) {
      const l = rnd(-12, 12) - (rnd() > 0.93 ? 60 : 0);
      x.fillStyle = `rgb(${176 + l},${182 + l},${164 + l})`;
      x.fillRect(q * 128 + 4, r * 128 + 4, 120, 120);
      const v = 180 + rnd(-24, 24);
      y.fillStyle = `rgb(${v},${v},${v})`;
      y.beginPath();
      y.roundRect(q * 128 + 4, r * 128 + 4, 120, 120, 9);
      y.fill();
      // Glaze pooled unevenly, dirt gathered against the grout
      const [tx, ty] = [q * 128 + 64, r * 128 + 64];
      const dirt = x.createRadialGradient(tx + rnd(-16, 16), ty + rnd(-20, 6), 44, tx, ty, 88);
      dirt.addColorStop(0, 'rgba(46,38,20,0)');
      dirt.addColorStop(1, `rgba(46,38,20,${rnd(0.12, 0.4)})`);
      x.fillStyle = dirt;
      x.fillRect(q * 128 + 4, r * 128 + 4, 120, 120);
      const kind = rnd();
      if (kind > 0.93) {
        // Cracked corner to corner
        const pts = [[4, rnd(20, 100)], [rnd(30, 60), rnd(30, 90)], [rnd(70, 95), rnd(20, 100)], [124, rnd(20, 100)]];
        for (const [k, col, lw] of [[x, 'rgba(22,18,10,.9)', 2], [y, '#000', 3]]) {
          k.strokeStyle = col;
          k.lineWidth = lw;
          k.beginPath();
          pts.forEach(([a, b]) => k.lineTo(q * 128 + a, r * 128 + b));
          k.stroke();
        }
      } else if (kind > 0.905) {
        // Fallen off: mortar with trowel ridges
        x.fillStyle = '#4c4636';
        x.fillRect(q * 128, r * 128, 128, 128);
        y.fillStyle = '#101010';
        y.fillRect(q * 128, r * 128, 128, 128);
        for (let i = 0; i < 9; i++) {
          x.fillStyle = 'rgba(20,16,8,.4)';
          x.fillRect(q * 128, r * 128 + i * 14 + rnd(4), 128, 5);
          y.fillStyle = '#3c3c3c';
          y.fillRect(q * 128, r * 128 + i * 14 + 6, 128, 5);
        }
      }
    }
  }
  for (let i = 0; i < 90; i++) {
    const px = rnd(1024);
    const len = rnd(60, 420);
    const py = rnd(1024);
    const g = x.createLinearGradient(0, py, 0, py + len);
    g.addColorStop(0, `rgba(58,44,22,${rnd(0.1, 0.4)})`);
    g.addColorStop(1, 'rgba(58,44,22,0)');
    x.fillStyle = g;
    x.fillRect(px, py, rnd(3, 26), len);
  }
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(30,26,14,${rnd(0.25)})`;
    x.fillRect(rnd(1024), rnd(1024), rnd(1, 5), rnd(1, 4));
  }
  return [c, b];
}

export function shroud() {
  const [c, x] = make(1024, 2048);
  const [b, y] = make(1024, 2048);
  stock(x, 1024, 2048, '#adb0ab', { grain: 0.1, stain: 0.12 });
  y.fillStyle = '#808080';
  y.fillRect(0, 0, 1024, 2048);
  for (let i = 0; i < 40000; i++) {
    const v = Math.round(rnd(70, 190));
    y.fillStyle = `rgba(${v},${v},${v},.5)`;
    if (i % 2) y.fillRect(rnd(1024), rnd(2048), rnd(4, 18), 1.4);
    else y.fillRect(rnd(1024), rnd(2048), 1.4, rnd(4, 18));
  }
  // Old damp, darkest where the cloth is tied
  for (const [px, py, r, a] of [[512, 1880, 330, 0.55], [300, 1600, 260, 0.4], [760, 1300, 240, 0.3], [200, 620, 200, 0.3], [880, 100, 260, 0.4]]) {
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(46,36,26,${a})`);
    g.addColorStop(0.7, `rgba(46,36,26,${a * 0.6})`);
    g.addColorStop(1, 'rgba(46,36,26,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 1024, 2048);
  }
  return [c, b];
}

/* ---------- plastic ---------- */

// Fine moulded grain with a few pocket scratches
export function moulding() {
  const [c, x] = make(512, 512);
  x.fillStyle = '#a0a0a0';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 30000; i++) {
    const v = Math.round(rnd(110, 210));
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(rnd(512), rnd(512), 2, 2);
  }
  x.strokeStyle = 'rgba(255,255,255,.6)';
  for (let i = 0; i < 26; i++) {
    const px = rnd(512);
    const py = rnd(512);
    x.lineWidth = rnd(0.5, 1.6);
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + rnd(-110, 110), py + rnd(-110, 110));
    x.stroke();
  }
  return c;
}

export function driveLabel(logo, text) {
  const [c, x] = make(480, 600);
  stock(x, 480, 600, PAL.bright, { grain: 0.05, stain: 0.1 });
  if (logo) {
    const k = Math.min(400 / logo.width, 400 / logo.height);
    x.drawImage(logo, 240 - (logo.width * k) / 2, 236 - (logo.height * k) / 2, logo.width * k, logo.height * k);
  }
  x.fillStyle = PAL.ink;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  fit(x, text, 390, logo ? 60 : 110, DOUBLE);
  x.fillText(text, 240, logo ? 505 : 300);
  return rip(c, 9, 6);
}

export function plasticBack(w, h) {
  const [c, x] = make(w * 120, h * 120);
  x.fillStyle = 'rgba(205,212,205,.2)';
  x.roundRect(4, 4, c.width - 8, c.height - 8, 14);
  x.fill();
  return c;
}

// Colour (with alpha) and relief for a press-seal bag
export function plasticFilm(w, h, printed) {
  const s = 300;
  const [c, x] = make(w * s, h * s);
  const [b, y] = make(w * s, h * s);
  // Red: clear-coat. Green: roughness. The label is matt so it can be read.
  const [m, z] = make(w * 40, h * 40);
  z.fillStyle = 'rgb(255,70,0)';
  z.fillRect(0, 0, m.width, m.height);
  const W = c.width;
  const H = c.height;
  x.roundRect(6, 6, W - 12, H - 12, 26);
  x.clip();
  x.fillStyle = 'rgba(222,232,228,.09)';
  x.fillRect(0, 0, W, H);
  // Slack film: broad dents first, then sharp creases. Light finds these; no
  // highlight is painted on.
  y.drawImage(paperHeight(256), 0, 0, W, H);
  // Creases pull in from the edges and the seal
  for (let i = 0; i < 46; i++) {
    const side = rnd() > 0.5;
    const px = side ? (rnd() > 0.5 ? 0 : W) : rnd(W);
    const py = side ? rnd(H) : rnd() > 0.5 ? H : 90;
    const qx = px + (W / 2 - px) * rnd(0.15, 0.6) + rnd(-60, 60);
    const qy = py + (H / 2 - py) * rnd(0.15, 0.6) + rnd(-60, 60);
    const lw = rnd(1, 5);
    for (const [k, off, col] of [[x, 0, `rgba(255,255,250,${rnd(0.03, 0.12)})`], [x, lw, 'rgba(20,24,22,.1)'], [y, 0, '#fff'], [y, lw * 2, '#222']]) {
      k.strokeStyle = col;
      k.lineWidth = lw;
      k.beginPath();
      k.moveTo(px, py + off);
      k.quadraticCurveTo((px + qx) / 2 + rnd(-24, 24), (py + qy) / 2 + rnd(-24, 24) + off, qx, qy + off);
      k.stroke();
    }
  }
  // Heat-sealed sides, press seal across the top
  x.strokeStyle = 'rgba(225,230,225,.24)';
  x.lineWidth = 12;
  x.strokeRect(10, 10, W - 20, H - 20);
  x.fillStyle = 'rgba(225,230,225,.2)';
  x.fillRect(0, 62, W, 34);
  x.fillStyle = 'rgba(140,41,37,.85)';
  x.fillRect(0, 70, W, 7);
  x.fillStyle = 'rgba(225,230,225,.5)';
  x.fillRect(0, 84, W, 4);
  if (printed) {
    y.fillStyle = '#808080';
    y.fillRect(0, 112, W, 262);
    z.fillStyle = 'rgb(0,240,0)';
    z.fillRect(0, 15, m.width, 35);
    x.fillStyle = '#8c2925';
    x.fillRect(0, 118, W, 84);
    x.fillStyle = PAL.bright;
    x.textAlign = 'center';
    x.font = `54px ${WIDE}`;
    x.fillText('EVIDENCE', W / 2, 180);
    x.fillRect(36, 220, W - 72, 146);
    x.fillStyle = PAL.ink;
    x.textAlign = 'left';
    x.font = `34px ${DOUBLE}`;
    printed.forEach((t, i) => x.fillText(t, 54, 264 + i * 42));
    pickOut(c, (g) => {
      g.textAlign = 'center';
      g.font = `54px ${WIDE}`;
      g.fillText('EVIDENCE', W / 2, 180);
      g.textAlign = 'left';
      g.font = `34px ${DOUBLE}`;
      g.fillText(printed[0], 54, 264);
    });
  }
  return [c, b, m];
}

/* ---------- the file ---------- */

export function manilaBlank(w, h, color = PAL.manila) {
  const [c, x] = make(w * 300, h * 300);
  stock(x, c.width, c.height, color, { grain: 0.09, stain: 0.2 });
  return rip(c, 13, 8);
}

export function folderCover(s, count) {
  const [c, x] = make(1044, 1368);
  stock(x, 1044, 1368, PAL.manila, { grain: 0.09, stain: 0.24 });
  wear(x, 1044, 1368, 9);
  x.fillStyle = PAL.ink;
  x.font = `31px ${DOUBLE}`;
  x.fillText('CASE FILE NO.', 72, 112);
  x.font = `123px ${DOUBLE}`;
  fit(x, 'DS-2026', 530, 123, DOUBLE);
  x.fillText('DS-2026', 66, 246);
  x.fillRect(72, 300, 430, 4);
  x.font = `32px ${DOUBLE}`;
  [`CONTAINS ${count} CASES`, `BASED ${s.location}`].forEach((t, i) => x.fillText(t, 72, 360 + i * 50));
  rubber(x, s.commissionOpen === false ? 'COMMISSIONS CLOSED' : 'COMMISSIONS OPEN', 640, 1150, 78, -0.07);
  // tea ring
  x.strokeStyle = 'rgba(80,42,12,.2)';
  x.lineWidth = 13;
  x.beginPath();
  x.arc(190, 1120, 118, 0.4, 5.9);
  x.stroke();
  // worn hinge and soft handling creases
  crease(x, 1044, 1368, true, 34);
  x.strokeStyle = 'rgba(255,240,205,.35)';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(1044, 1240);
  x.lineTo(915, 1368);
  x.stroke();
  return pickOut(rip(c, 15, 9), (g) => {
    fit(g, 'DS-2026', 530, 123, DOUBLE);
    g.fillText('DS-2026', 66, 246);
    rubber(g, s.commissionOpen === false ? 'COMMISSIONS CLOSED' : 'COMMISSIONS OPEN', 640, 1150, 78, -0.07, '#fff');
  });
}

export function folderLabel(s) {
  const [c, x] = make(1000, 520);
  stock(x, 1000, 520, PAL.bright, { grain: 0.04, stain: 0.06 });
  x.strokeStyle = PAL.red;
  x.lineWidth = 7;
  x.strokeRect(24, 24, 952, 472);
  x.fillStyle = PAL.ink;
  x.font = `32px ${DOUBLE}`;
  x.fillText('PROJECT EVIDENCE ROOM', 60, 92);
  x.textAlign = 'right';
  x.fillText(s.location || '', 940, 92);
  x.textAlign = 'left';
  x.fillRect(60, 114, 880, 3);
  const words = s.name.split(' ').map((w) => w[0] + w.slice(1).toLowerCase());
  const first = words.shift();
  const rest = words.join(' ');
  const size = Math.min(fit(x, first, 870, 210, GOTHIC), fit(x, rest, 870, 210, GOTHIC));
  x.font = `${size}px ${GOTHIC}`;
  x.fillText(first, 56, 268);
  x.fillText(rest, 56, 432);
  return pickOut(rip(c, 15, 10), (g) => {
    g.font = `${size}px ${GOTHIC}`;
    g.fillText(first, 56, 268);
    g.fillText(rest, 56, 432);
  });
}

export function folderInside(s, img) {
  const [c, x] = make(1044, 1368);
  stock(x, 1044, 1368, '#b99b68', { grain: 0.09, stain: 0.15 });
  x.fillStyle = '#d9ceb2';
  x.fillRect(80, 80, 884, 1208);
  x.fillStyle = PAL.ink;
  bar(x, 'SUBJECT', 130, 124, 784, 76);
  const k = Math.min(img.width, img.height);
  x.drawImage(img, 0, 0, k, k, 130, 240, 400, 400);
  [['NAME', s.name], ['AGE', s.age], ['SEX', s.sex], ['LOCATION', s.location]].forEach(([a, b], i) => {
    x.font = `34px ${COPY}`;
    x.fillText(a, 566, 268 + i * 100);
    fit(x, String(b || ''), 350, 39, DOUBLE);
    x.fillText(String(b || ''), 566, 318 + i * 100);
  });
  x.font = `58px ${COPY}`;
  wrap(x, s.bio, 130, 734, 784, 54, 10);
  return rip(c, 15, 9);
}

export const INDEX_ROWS = [
  ['work', 'WORK'], ['about', 'ABOUT'], ['contact', 'CONTACT'], ['store', 'STORE'], ['resume', 'RESUME']
];
// Row geometry as fractions of the sheet height, shared with hit-testing
export const INDEX_TOP = 0.2;
export const INDEX_ROW = 0.128;

export function folderIndex(count) {
  const [c, x] = make(960, 1290);
  stock(x, 960, 1290, '#dfd4ba', { grain: 0.05, stain: 0.1 });
  wear(x, 960, 1290, 4);
  x.fillStyle = PAL.ink;
  bar(x, 'CONTENTS', 70, 100, 820, 80);
  const notes = [`${count} case files`, 'Personal record', 'Known channels', 'LAPSE!T v2', 'PDF download'];
  INDEX_ROWS.forEach(([, label], i) => {
    const top = (INDEX_TOP + i * INDEX_ROW) * 1290;
    const mid = top + INDEX_ROW * 645;
    x.textBaseline = 'middle';
    x.font = `87px ${DOUBLE}`;
    x.fillText(label, 70, mid + 6);
    x.font = `56px ${COPY}`;
    x.textAlign = 'right';
    x.fillText(notes[i], 890, mid + 6);
    x.textAlign = 'left';
    x.fillRect(70, top + INDEX_ROW * 1290 - 2, 820, 2);
  });
  x.textBaseline = 'alphabetic';
  return rip(c, 17, 11);
}

export function inkStamp(text, dark) {
  const [c, x] = make(640, 200);
  x.font = `63px ${DOUBLE}`;
  const size = Math.min(90, (90 * 500) / x.measureText(text).width);
  rubber(x, text, 320, 100, size, 0, dark ? '#15110d' : '#7d150d');
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) x.fillRect(Math.random() * 640, Math.random() * 200, Math.random() * 4, 2);
  return c;
}
