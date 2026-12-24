const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.18;
const POINTER = 99;

// Play the board with a controller. The left stick drives a crosshair that
// behaves like a mouse, so everything clickable stays clickable.
export function createGamepad({ world, canvas, getView, isEntered, onStart, onBack, onStep, onIndex, onNight }) {
  const cross = document.querySelector('#crosshair');
  const pos = { x: innerWidth / 2, y: innerHeight / 2 };
  let held = [];
  let raf = 0;
  let last = 0;
  let over = null;

  const curve = (v) => (Math.abs(v) < DEAD ? 0 : Math.sign(v) * ((Math.abs(v) - DEAD) / (1 - DEAD)) ** 1.8);
  const pad = () => [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
  const send = (type, el, more) => el?.dispatchEvent(new PointerEvent(type, {
    bubbles: type !== 'pointerenter' && type !== 'pointerleave', clientX: pos.x, clientY: pos.y, pointerId: POINTER, pointerType: 'mouse', ...more
  }));
  const wake = () => dispatchEvent(new Event('padinput'));

  function rumble(strong, weak, duration) {
    pad()?.vibrationActuator?.playEffect?.('dual-rumble', { strongMagnitude: strong, weakMagnitude: weak, duration }).catch(() => {});
  }

  function point(dx, dy) {
    pos.x = Math.min(innerWidth - 2, Math.max(2, pos.x + dx));
    pos.y = Math.min(innerHeight - 2, Math.max(2, pos.y + dy));
    cross.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
    const el = document.elementFromPoint(pos.x, pos.y);
    const target = el?.closest('a, button') || el;
    if (target !== over) {
      send('pointerleave', over);
      send('pointerleave', over?.closest?.('li'));
      over = target;
      send('pointerenter', target);
      send('pointerenter', target?.closest?.('li'));
      if (target?.matches?.('a, button')) target.focus({ preventScroll: true });
    }
    send('pointermove', el, { movementX: 1 });
  }

  function press() {
    const el = document.elementFromPoint(pos.x, pos.y);
    if (el === canvas) {
      send('pointerdown', canvas);
      send('pointerup', canvas);
      return;
    }
    const link = el?.closest('a, button');
    if (!link) return;
    // Browsers may refuse a new tab from a controller; open it here instead
    if (link.target === '_blank') {
      if (!window.open(link.href, '_blank', 'noopener')) location.href = link.href;
    } else link.click();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const p = pad();
    if (!p) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const down = p.buttons.map((b) => b.pressed);
    const hit = (i) => down[i] && !held[i];
    const [lx, ly, rx, ry] = [0, 1, 2, 3].map((i) => curve(p.axes[i] || 0));
    const any = lx || ly || rx || ry || down.some((d, i) => d && !held[i]);
    if (any) document.body.classList.add('has-pad');

    if (document.body.classList.contains('is-away')) {
      if (any) wake();
      held = down;
      return;
    }
    if (any) wake();
    if (!isEntered()) {
      if (hit(B.A) || hit(B.START)) onStart();
      held = down;
      return;
    }

    if (lx || ly) point(lx * 1050 * dt, ly * 1050 * dt);
    const panel = document.querySelector('#panel:not([hidden]) #panel-scroll');
    if (rx || ry) {
      if (world.inspector.holding()) world.inspector.turn(rx * 520 * dt, ry * 520 * dt);
      else if (panel) panel.scrollTop += ry * 1100 * dt;
      else if (getView() === 'home') world.rig.pan(-rx * 900 * dt, -ry * 900 * dt);
    }
    const zoom = (p.buttons[B.RT]?.value || 0) - (p.buttons[B.LT]?.value || 0);
    if (Math.abs(zoom) > 0.05) {
      wake();
      if (world.inspector.holding()) world.inspector.zoom(1 + zoom * dt * 1.4);
      else if (getView() === 'home') world.rig.zoom(1 - zoom * dt * 1.4, pos.x, pos.y);
    }
    if (panel && (down[B.UP] || down[B.DOWN])) panel.scrollTop += (down[B.DOWN] ? 900 : -900) * dt;
    if (hit(B.A)) press();
    if (hit(B.B)) onBack();
    if (hit(B.X)) onNight();
    if (hit(B.Y)) onIndex();
    if (hit(B.LB) || hit(B.LEFT)) onStep(-1);
    if (hit(B.RB) || hit(B.RIGHT)) onStep(1);
    held = down;
  }

  function start() {
    if (raf) return;
    document.body.classList.add('has-pad');
    cross.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
    held = pad()?.buttons.map((b) => b.pressed) || [];
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  addEventListener('gamepadconnected', start);
  addEventListener('gamepaddisconnected', () => {
    if (pad()) return;
    cancelAnimationFrame(raf);
    raf = 0;
    document.body.classList.remove('has-pad');
  });
  // Picking the mouse back up puts the crosshair away
  addEventListener('pointermove', (e) => { if (e.isTrusted && e.pointerType === 'mouse' && (e.movementX || e.movementY)) document.body.classList.remove('has-pad'); });
  if (pad()) start();
  return { rumble };
}
