// Layout launcher. Drag a part or use the sliders, then Save. On the dev server
// Save writes src/layout.json; on the live site it publishes with the admin
// password.
import * as THREE from 'three';
import { FILE } from '../config.js';
import { FILE_BASE, layout as current } from '../core/layout.js';

const DEG = 180 / Math.PI;
const FIELDS = [['x', -10, 10, 0.01], ['y', -7, 7, 0.01], ['scale', 0.2, 3, 0.01], ['rot', -45, 45, 0.5]];

export function createDebug(world) {
  const { rig, stage, strings, folder } = world;
  const layout = structuredClone(current);

  // One entry per movable part: what it is now, and how to change it
  const parts = new Map([['file', {
    base: FILE_BASE,
    group: folder.group,
    scale: () => FILE.scale,
    apply(v) {
      Object.assign(FILE, v);
      folder.group.position.set(v.x, v.y, FILE.z);
      folder.group.rotation.z = v.rot;
      folder.group.scale.setScalar(v.scale);
    }
  }]]);
  for (const item of world.parts) {
    if (!item.key) continue;
    const base = { w: item.w / item.group.scale.x, h: item.h / item.group.scale.x, pinX: item.pinX / item.group.scale.x };
    parts.set(item.key, {
      base: item.base,
      group: item.group,
      scale: () => item.group.scale.x,
      apply(v) {
        Object.assign(item.home, { x: v.x, y: v.y });
        item.group.position.set(v.x, v.y, item.home.z);
        item.group.rotation.z = v.rot;
        item.group.scale.setScalar(v.scale);
        Object.assign(item, { w: base.w * v.scale, h: base.h * v.scale, pinX: base.pinX * v.scale });
        strings.relay(item);
      }
    });
  }
  const read = (key) => {
    const p = parts.get(key);
    return { x: p.group.position.x, y: p.group.position.y, scale: p.scale(), rot: p.group.rotation.z };
  };

  const box = document.createElement('form');
  box.style.cssText = "position:fixed;z-index:99;left:12px;top:90px;width:300px;padding:12px;background:#10100e;color:#d6c6a5;border:2px solid #d6c6a5;font:15px/1.6 'Merchant Copy Doublesize',monospace";
  box.innerHTML = `<div>Layout</div><select name="part" style="width:100%">${[...parts.keys()].map((k) => `<option>${k}</option>`).join('')}</select>
    ${FIELDS.map(([name, min, max, step]) => `<label style="display:block">${name}
      <input name="${name}N" type="number" step="${step}" style="width:90px;float:right">
      <input name="${name}" type="range" min="${min}" max="${max}" step="${step}" style="width:100%"></label>`).join('')}
    <button name="undo" type="button">Reset part</button> <button name="save" type="button">Save</button>
    <a href="admin.html" style="color:inherit;float:right">Admin</a><output name="state" style="display:block"></output>`;
  document.body.append(box);
  const f = box.elements;
  const round = (n) => Math.round(n * 1000) / 1000;

  function show() {
    const v = read(f.part.value);
    for (const [name] of FIELDS) f[name].value = f[`${name}N`].value = round(name === 'rot' ? v.rot * DEG : v[name]);
  }
  let dirty = false;
  function mark() {
    dirty = true;
    f.state.textContent = 'not saved';
  }
  async function send() {
    const body = (data) => ({ headers: { 'Content-Type': 'application/json', ...data } });
    if (import.meta.env.DEV) return fetch('/__layout', { method: 'POST', ...body(), body: JSON.stringify(layout) });
    const headers = { 'x-admin-password': sessionStorage.getItem('dheeman_admin_pwd') };
    const got = await fetch('/api/admin', { headers, cache: 'no-store' });
    if (!got.ok) return got;
    return fetch('/api/admin', { method: 'PUT', ...body(headers), body: JSON.stringify({ ...await got.json(), layout }) });
  }
  f.save.addEventListener('click', async () => {
    const sent = JSON.stringify(layout);
    f.state.textContent = 'saving';
    const res = await send().catch(() => null);
    if (res?.ok) dirty = JSON.stringify(layout) !== sent;
    f.state.textContent = res?.ok ? (dirty ? 'not saved' : 'saved') : 'SAVE FAILED';
  });
  addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
  function change(v) {
    const key = f.part.value;
    parts.get(key).apply(v);
    layout[key] = Object.fromEntries(Object.entries(v).map(([k, n]) => [k, round(n)]));
    stage.touch(0.3);
    show();
    mark();
  }

  box.addEventListener('input', (e) => {
    const name = e.target.name.replace(/N$/, '');
    if (name === 'part') return show();
    const n = parseFloat(e.target.value);
    if (!Number.isFinite(n) || (name === 'scale' && n <= 0)) return;
    change({ ...read(f.part.value), [name]: name === 'rot' ? n / DEG : n });
  });
  box.addEventListener('submit', (e) => e.preventDefault());
  // Back to where the code puts it
  f.undo.addEventListener('click', () => {
    const key = f.part.value;
    parts.get(key).apply({ ...parts.get(key).base });
    delete layout[key];
    stage.touch(0.3);
    show();
    mark();
  });
  // Typing here must not reach the site's own shortcuts
  box.addEventListener('keydown', (e) => e.stopPropagation());

  // On the board, a press selects and drags instead of opening anything
  const canvas = document.querySelector('#scene');
  const ray = new THREE.Raycaster();
  let drag = null;
  addEventListener('pointerdown', (e) => {
    if (e.target !== canvas) return;
    e.stopImmediatePropagation();
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), rig.camera);
    const hit = ray.intersectObjects([...parts.values()].map((p) => p.group), true)[0];
    if (!hit) return;
    let node = hit.object;
    let key;
    while (node && !key) {
      key = [...parts].find(([, p]) => p.group === node)?.[0];
      node = node.parent;
    }
    f.part.value = key;
    show();
    drag = { x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    e.stopImmediatePropagation();
    const v = read(f.part.value);
    const k = rig.unitsPerPx();
    change({ ...v, x: v.x + (e.clientX - drag.x) * k, y: v.y - (e.clientY - drag.y) * k });
    drag = { x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('pointerup', (e) => {
    if (e.target === canvas) e.stopImmediatePropagation();
    drag = null;
  }, true);

  show();
}
