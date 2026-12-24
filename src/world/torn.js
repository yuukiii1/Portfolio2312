// Ripped edges, shared by the canvases on the board and the paper in the page.

// Two outlines: where the sheet ends, and where its printed face ends. The gap
// between them is the pale fibre a rip leaves behind.
export function tornOutline(w, h, amp, rim, rand = Math.random) {
  const outer = [];
  const inner = [];
  const step = Math.max(3, amp * 0.55);
  const sides = [
    [w, (t, d) => [t, d]], [h, (t, d) => [w - d, t]],
    [w, (t, d) => [w - t, h - d]], [h, (t, d) => [d, h - t]]
  ];
  for (const [len, at] of sides) {
    let slow = rand();
    let fibre = rand();
    for (let t = amp; t < len - amp; t += step * (0.5 + rand())) {
      slow = Math.min(1, Math.max(0, slow + (rand() - 0.5) * 0.45));
      fibre = Math.min(1, Math.max(0, fibre + (rand() - 0.5) * 0.8));
      const d = amp * (slow * 0.7 + rand() * 0.3);
      outer.push(at(t, d));
      inner.push(at(t, d + rim * fibre * fibre + 0.5));
    }
  }
  return { outer, inner };
}

// Workers have no document to make a canvas from
export function blankCanvas(w, h) {
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

const FIBRE = '#efe8d6';

// Returns a copy of the canvas with its edges ripped away
export function tearCanvas(src, amp, rim, rand) {
  const c = blankCanvas(src.width, src.height);
  const x = c.getContext('2d');
  const { outer, inner } = tornOutline(c.width, c.height, amp, rim, rand);
  const clip = (pts) => {
    x.beginPath();
    pts.forEach(([px, py]) => x.lineTo(px, py));
    x.closePath();
    x.clip();
  };
  x.save();
  clip(outer);
  x.fillStyle = FIBRE;
  x.fillRect(0, 0, c.width, c.height);
  x.restore();
  x.save();
  clip(inner);
  x.drawImage(src, 0, 0);
  x.restore();
  return c;
}

const polygon = (pts) => `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;

// Lays a torn sheet behind an element's content and re-tears it on resize
export function tearElement(el, amp = 9, rim = 6) {
  const sheet = document.createElement('span');
  sheet.className = 'sheet';
  sheet.setAttribute('aria-hidden', 'true');
  const edge = document.createElement('span');
  const face = document.createElement('span');
  face.className = 'face';
  sheet.append(edge, face);
  el.prepend(sheet);
  let was = '';
  new ResizeObserver(() => {
    const { offsetWidth: w, offsetHeight: h } = el;
    if (!w || was === `${w}x${h}`) return;
    was = `${w}x${h}`;
    const { outer, inner } = tornOutline(w, h, amp, rim);
    edge.style.clipPath = polygon(outer);
    face.style.clipPath = polygon(inner);
  }).observe(el);
}
