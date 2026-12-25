import { sfx } from './ambience.js';

// Marker over sensitive details. Sweep to scratch it off, or click to toggle.
export function initScratch(btn) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  btn.append(canvas);
  const x = canvas.getContext('2d', { willReadFrequently: true });
  let last = null;
  let ticks = 0;

  function cover() {
    const { offsetWidth: w, offsetHeight: h } = canvas;
    if (!w) return;
    canvas.width = w;
    canvas.height = h;
    x.fillStyle = '#10100e';
    x.fillRect(0, 0, w, h);
    btn.classList.remove('revealed');
  }
  function cleared() {
    const { data } = x.getImageData(0, 0, canvas.width, canvas.height);
    let gone = 0;
    for (let i = 3; i < data.length; i += 64) if (data[i] < 128) gone++;
    return gone / (data.length / 64) > 0.5;
  }
  canvas.addEventListener('pointermove', (e) => {
    sfx('scratch', { volume: 0.6, spread: 0.2, gap: 90 });
    const p = [e.offsetX, e.offsetY];
    x.globalCompositeOperation = 'destination-out';
    x.lineCap = 'round';
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(...(last || p));
    x.lineTo(...p);
    x.stroke();
    x.globalCompositeOperation = 'source-over';
    last = p;
    if (++ticks % 6 === 0 && cleared()) btn.classList.add('revealed');
  });
  canvas.addEventListener('pointerleave', () => { last = null; });
  btn.addEventListener('click', () => {
    if (btn.classList.contains('revealed')) cover();
    else btn.classList.add('revealed');
  });
  return cover;
}
