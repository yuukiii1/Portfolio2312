// verlet chains on a split ring that hangs from a pin: links, weights on the ends, knocks
const STEP = 1 / 120;
const G = 9;
const KEEP = 0.985;
const PASSES = 24;
const HEAVY = 0.2;
const MOST = 1.6;

const point = (x, y, w) => ({ x, y, px: x, py: y, w });

// specs: { links, link, drop, rest, turn, r }; keep(x, y, r) -> [x, y] holds points inside the frame
export function createSwing(specs, R, keep = (x, y) => [x, y]) {
  let pin = { x: 0, y: 0 };
  let ring = point(0, -2 * R, 1);
  let calm = 0;
  const chains = specs.map((s) => ({ ...s, p: [] }));

  const lean = () => Math.atan2(ring.x - pin.x, pin.y - ring.y);
  function root(c) {
    const a = lean();
    return [
      pin.x + R * (Math.sin(a) + Math.sin(a + c.turn)),
      pin.y - R * (Math.cos(a) + Math.cos(a + c.turn))
    ];
  }
  function reset(x, y) {
    pin = { x, y };
    ring = point(x, y - 2 * R, 1);
    for (const c of chains) {
      let [px, py] = root(c);
      c.p = [point(px, py, 0)];
      for (let i = 0; i <= c.links; i++) {
        const long = i === c.links ? c.drop : c.link;
        px += Math.sin(c.rest) * long;
        py -= Math.cos(c.rest) * long;
        c.p.push(point(px, py, i === c.links ? HEAVY : 1));
      }
    }
    calm = 0;
  }

  function fall(q, gx, gy) {
    const vx = (q.x - q.px) * KEEP;
    const vy = (q.y - q.py) * KEEP;
    q.px = q.x;
    q.py = q.y;
    q.x += vx + gx * STEP * STEP;
    q.y += vy + gy * STEP * STEP;
  }
  function tie(a, b, long, wa, wb) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    const k = (d - long) / d / (wa + wb || 1);
    a.x += dx * k * wa;
    a.y += dy * k * wa;
    b.x -= dx * k * wb;
    b.y -= dy * k * wb;
  }
  const end = (c) => c.p[c.p.length - 1];

  function once() {
    fall(ring, 0, -G);
    for (const c of chains) for (const q of c.p.slice(1)) fall(q, G * Math.sin(c.rest), -G * Math.cos(c.rest));
    tie(pin, ring, 2 * R, 0, 1);
    for (const c of chains) [c.p[0].x, c.p[0].y] = root(c);
    for (let n = 0; n < PASSES; n++) {
      for (const c of chains) {
        for (let i = 1; i < c.p.length; i++) tie(c.p[i - 1], c.p[i], i > c.links ? c.drop : c.link, c.p[i - 1].w, c.p[i].w);
      }
      chains.forEach((c, i) => {
        for (const d of chains.slice(i + 1)) {
          // c is listed left of d: part them sideways so they can never swap or stack
          const a = end(c);
          const b = end(d);
          const near = c.r + d.r;
          const over = Math.sqrt(Math.max(0, near * near - (b.y - a.y) ** 2)) - (b.x - a.x);
          if (over > 0) {
            a.x -= over / 2;
            b.x += over / 2;
          }
        }
        const q = end(c);
        // no weight can climb back over the ring
        [q.x, q.y] = keep(q.x, Math.min(q.y, pin.y - 2 * R), c.r);
      });
    }
    let most = 0;
    for (const c of chains) for (const q of c.p.slice(1)) most = Math.max(most, Math.hypot(q.x - q.px, q.y - q.py));
    return most;
  }

  reset(0, 0);
  return {
    chains,
    reset,
    lean,
    pin: () => pin,
    // shove the weight nearest (x, y), or all of them when no point is given
    push(vx, vy, x, y) {
      const fast = Math.min(1, MOST / (Math.hypot(vx, vy) || 1));
      vx *= fast;
      vy *= fast;
      for (const c of chains) {
        const q = end(c);
        if (x !== undefined && Math.hypot(q.x - x, q.y - y) > c.r + 0.05) continue;
        for (const p of x === undefined ? c.p.slice(1) : [q]) {
          p.px -= vx * STEP;
          p.py -= vy * STEP;
        }
        calm = 0;
      }
    },
    // moves the pin to (x, y) over dt. returns false once everything hangs still
    step(dt, x = pin.x, y = pin.y) {
      const moved = Math.hypot(x - pin.x, y - pin.y);
      if (moved > 1e-6) calm = 0;
      if (calm > 30) return false;
      const n = Math.max(1, Math.round(Math.min(dt, 0.05) / STEP));
      const from = pin;
      for (let i = 1; i <= n; i++) {
        pin = { x: from.x + ((x - from.x) * i) / n, y: from.y + ((y - from.y) * i) / n };
        calm = once() < 2e-4 ? calm + 1 : 0;
      }
      return true;
    }
  };
}
