import { TOUCH } from '../config.js';
import { sfx } from './ambience.js';

// Pointer handling on the canvas: hover, click, drag evidence, pan, zoom.
export function bindInput(canvas, world, { getView, onSelect, onEmpty, onMoved }) {
  const tip = document.querySelector('#tip');
  const pointers = new Map();
  let start = null;
  let grabbed = null;
  let dragging = false;
  let pinch = 0;

  function setHover(e) {
    const it = world.pick(e.clientX, e.clientY);
    const row = it?.row ?? -1;
    world.folder.markRow(row);
    const item = it && !it.held && it.row === undefined && !(it.isFile && world.folder.isOpen()) ? it : null;
    world.hover(item);
    canvas.style.cursor = it?.held ? 'grab' : item || row >= 0 ? 'pointer' : '';
    tip.hidden = !item;
    if (item) {
      tip.querySelector('b').textContent = item.code;
      tip.lastElementChild.textContent = item.label;
      const flip = e.clientX > innerWidth - 280;
      tip.style.transform = `translate(${e.clientX + (flip ? -18 : 18)}px, ${e.clientY + 18}px) translateX(${flip ? '-100%' : '0'})`;
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    // The controller's crosshair is not a real pointer and cannot be captured
    if (e.isTrusted) canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    if (pointers.size === 2) {
      pinch = spread();
      dragging = true;
      grabbed = null;
      return;
    }
    start = e;
    dragging = false;
    const it = world.pick(e.clientX, e.clientY);
    // A mouse can move evidence around; a finger always pans
    grabbed = it?.group && e.pointerType === 'mouse' && getView() === 'home' ? it : null;
  });

  canvas.addEventListener('pointermove', (e) => {
    world.rig.pointer(e.clientX, e.clientY);
    world.brush(e.clientX, e.clientY);
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (!TOUCH) setHover(e);
      return;
    }
    pointers.set(e.pointerId, e);
    if (world.inspector.holding() && pointers.size === 1) {
      if (!dragging && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 6) return;
      dragging = true;
      tip.hidden = true;
      world.inspector.grab(true);
      canvas.style.cursor = 'grabbing';
      return world.inspector.turn(e.clientX - prev.clientX, e.clientY - prev.clientY);
    }
    if (getView() !== 'home') return;
    if (pointers.size === 2) {
      const now = spread();
      const [a, b] = [...pointers.values()];
      if (Math.abs(pinch / now - 1) > 0.012) sfx('swell', { volume: 0.7, rate: now > pinch ? 1.1 : 0.85, gap: 480 });
      world.rig.zoom(pinch / now, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      pinch = now;
      return;
    }
    if (!dragging) {
      if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 6) return;
      dragging = true;
      tip.hidden = true;
      if (grabbed) {
        world.raise(grabbed);
        sfx('lift', { volume: 0.8 });
      }
    }
    const dx = e.clientX - prev.clientX;
    const dy = e.clientY - prev.clientY;
    if (grabbed) world.drag(grabbed, dx, dy);
    else world.rig.pan(dx, dy);
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!pointers.delete(e.pointerId)) return;
    world.inspector.grab(false);
    if (dragging) {
      if (grabbed) {
        sfx('drop', { volume: 0.7 });
        onMoved();
      }
      if (!pointers.size) dragging = false;
      grabbed = null;
      return;
    }
    const it = world.pick(e.clientX, e.clientY);
    tip.hidden = true;
    if (it) onSelect(it);
    else onEmpty(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId);
    grabbed = null;
    dragging = false;
    world.inspector.grab(false);
  });
  canvas.addEventListener('pointerleave', () => {
    world.strings.letGo();
    tip.hidden = true;
    world.hover(null);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (world.inspector.holding()) world.inspector.zoom(Math.exp(-e.deltaY * 0.0011));
    else if (getView() === 'home') {
      sfx('swell', { volume: 0.7, rate: e.deltaY < 0 ? 1.1 : 0.85, gap: 480 });
      world.rig.zoom(Math.exp(e.deltaY * 0.0011), e.clientX, e.clientY);
    }
  }, { passive: false });

  return { isBusy: () => pointers.size > 0 };

  function spread() {
    const [a, b] = [...pointers.values()];
    return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
  }
}
