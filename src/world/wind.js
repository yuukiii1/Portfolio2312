import { LITE, REDUCED } from '../config.js';

export function swayInWind({ mesh, h }, stage) {
  const p = mesh.geometry.attributes.position;
  const rest = p.array.slice();
  let next = 0;
  return (t) => {
    if (REDUCED) return;
    const gust = 0.55 + 0.45 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1);
    for (let i = 0; i < p.count; i++) {
      const v = 0.5 - rest[i * 3 + 1] / h;
      const u = rest[i * 3];
      const loose = v * v;
      const wave = Math.sin(t * 1.25 - v * 2.6 + u * 0.5);
      p.setX(i, rest[i * 3] + Math.sin(t * 0.8 - v) * 0.03 * loose * gust);
      p.setZ(i, rest[i * 3 + 2] + loose * gust * (0.075 + 0.07 * wave));
    }
    p.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    if (!LITE && t > next) {
      next = t + 0.06;
      stage.pulse();
    }
  };
}
