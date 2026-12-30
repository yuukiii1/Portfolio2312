import { sfx } from './ambience.js';
import Lenis from 'lenis';
import gsap from 'gsap';
import { REDUCED, dur } from '../config.js';
import { initScratch } from './scratch.js';

const $ = (s, el = document) => el.querySelector(s);

// the side sheet thingy
export function createPanel({ settings, projects }, { go, onDrift, onPoint, onShowcase }) {
  const panel = $('#panel');
  const scroller = $('#panel-scroll');
  const covers = [];
  let current = null;

  for (const el of document.querySelectorAll('[data-set]')) {
    const v = settings[el.dataset.set];
    if (v) el.textContent = v;
  }
  for (const el of document.querySelectorAll('[data-href]')) {
    const v = settings[el.dataset.href];
    if (/^https?:/.test(v)) el.href = v;
  }
  for (const el of document.querySelectorAll('[data-commission]')) {
    const open = settings.commissionOpen !== false;
    el.textContent = `Commissions: [${open ? 'X' : ' '}] open [${open ? ' ' : 'X'}] closed`;
  }
  if (settings.resumeUrl) for (const a of document.querySelectorAll('#resume, [data-resume]')) a.href = settings.resumeUrl;

  const bio = $('#bio');
  bio.replaceChildren(...String(settings.bio || '').split(/(experimental techniques|unique color palettes)/i).map((part, i) => {
    if (i % 2 === 0) return part;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'redacted';
    b.setAttribute('aria-label', `${part} (redacted, select to toggle)`);
    b.textContent = part;
    return b;
  }));
  document.querySelectorAll('.redacted').forEach((b) => covers.push(initScratch(b)));

  $('#work-list').append(...projects.map((p, i) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `#work/${i + 1}`;
    const shot = new Image();
    shot.loading = 'lazy';
    shot.src = p.image;
    shot.alt = '';
    a.append(shot);
    for (const [cls, text] of [['no', `DS-${p.number}`], ['name', p.title], ['meta', `${p.category}, ${p.year}`]]) {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = text;
      a.append(s);
    }
    a.addEventListener('pointerenter', () => onPoint(`work/${i + 1}`));
    a.addEventListener('focus', () => onPoint(`work/${i + 1}`));
    li.append(a);
    return li;
  }));
  $('#work-list').addEventListener('pointerleave', () => current === 'work' && onPoint(null));

  // stuff the project details in
  function fillCase(n) {
    const p = projects[n - 1];
    const total = projects.length;
    $('#case-no').textContent = `DS-${p.number}`;
    $('#case-title').textContent = p.title;
    $('#case-year').textContent = p.year || 'Undated';
    $('#case-category').textContent = p.category || 'Project';
    $('#case-count').textContent = `${n} of ${total}`;
    $('#case-desc').textContent = p.description || '';
    $('#case-img').src = p.image;
    $('#case-img').alt = `Cover image for ${p.title}`;
    for (const key of ['process', 'outcome']) {
      $(`#case-${key}`).hidden = !p[key];
      $(`#case-${key} p`).textContent = p[key] || '';
    }
    $('#case-gallery').replaceChildren(...(p.images || []).map((src) => {
      const img = new Image();
      img.loading = 'lazy';
      img.src = src;
      img.alt = '';
      return img;
    }));
    const link = $('#case-link');
    link.hidden = !/^https?:/.test(p.behanceUrl);
    link.href = p.behanceUrl;
    $('#case-prev').href = `#work/${n === 1 ? total : n - 1}`;
    $('#case-next').href = `#work/${n === total ? 1 : n + 1}`;
  }

  function rewind() {
    scroller.scrollTop = 0;
    glide?.resize();
    glide?.scrollTo(0, { immediate: true, force: true });
  }

  const glide = REDUCED ? null : new Lenis({ wrapper: scroller, content: scroller.firstElementChild, lerp: 0.11 });
  scroller.addEventListener('scroll', () => {
    const face = $('.sheet > .face', panel);
    if (face) face.style.backgroundPositionY = `${-scroller.scrollTop}px`;
  }, { passive: true });
  if (!REDUCED) {
    scroller.addEventListener('scroll', () => {
      const room = scroller.scrollHeight - scroller.clientHeight;
      if (current !== null && current !== 'store' && room > 0) onDrift(scroller.scrollTop / room);
    }, { passive: true });
  }
  if (glide) gsap.ticker.add((t) => current !== null && glide.raf(t * 1000));

  $('#panel-close').addEventListener('click', () => go('home'));
  $('#copy-email').addEventListener('click', async () => {
    const out = $('#copy-status');
    try {
      await navigator.clipboard.writeText(settings.email);
      out.textContent = 'Email copied.';
    } catch {
      out.textContent = 'Copy failed. Select the address above instead.';
    }
    setTimeout(() => { out.textContent = ''; }, 3000);
  });
  if (location.search.includes('purchased=1')) $('#purchased').hidden = false;

  // Store rows: what is under a row drops into place, and its button answers the hand.
  if (!REDUCED) for (const row of document.querySelectorAll('.product')) {
    row.addEventListener('toggle', () => row.open && gsap.fromTo([...row.children].slice(1),
      { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: dur(0.4), stagger: 0.08, ease: 'power3.out', overwrite: 'auto', clearProps: 'opacity,transform' }));
    // <details> hides at once, so hold it open until the closing run ends. A second click turns back.
    const summary = row.querySelector('summary');
    let closing;
    const settle = () => { gsap.set(row, { clearProps: 'height,overflow' }); closing = null; };
    summary.addEventListener('click', (e) => {
      if (!row.open) return;
      e.preventDefault();
      const under = [...row.children].slice(1);
      if (closing) {
        closing.kill();
        settle();
        gsap.to(under, { opacity: 1, y: 0, duration: dur(0.2), overwrite: 'auto', clearProps: 'opacity,transform' });
        return;
      }
      gsap.set(row, { overflow: 'hidden' });
      closing = gsap.timeline({ onComplete: () => { row.open = false; gsap.set(under, { clearProps: 'opacity,transform' }); settle(); } })
        .to(under, { opacity: 0, y: -16, duration: dur(0.22), stagger: { each: 0.05, from: 'end' }, ease: 'power2.in', overwrite: 'auto' })
        .to(row, { height: summary.offsetHeight + parseFloat(getComputedStyle(summary).marginTop), duration: dur(0.3), ease: 'power2.inOut' }, dur(0.15));
    });
    const button = row.querySelector('a.btn');
    const size = (scale) => () => gsap.to(button, { scale, duration: dur(0.18), ease: 'power2.out', overwrite: 'auto' });
    for (const [type, scale] of [['pointerenter', 1.03], ['focus', 1.03], ['pointerdown', 0.97], ['pointerup', 1.03], ['pointerleave', 1], ['blur', 1]]) {
      button.addEventListener(type, size(scale));
    }
  }

  const atSide = () => panel.offsetTop < innerHeight * 0.3 && panel.offsetLeft > innerWidth * 0.2;

  // Large plugin screens for the open store row, centred in the free space. They come out from behind the sheet.
  const showcase = $('#showcase');
  const rows = [...document.querySelectorAll('.product')];
  let staged = null;
  const openRow = () => rows.find((r) => r.open)?.dataset.shots ?? null;
  const prints = () => showcase.querySelectorAll(`[data-for="${staged}"] a`);
  const away = () => innerWidth - showcase.offsetLeft;
  function place() {
    const zoom = panel.currentCSSZoom || 1;
    const side = atSide();
    const edge = side ? panel.offsetLeft * zoom : innerWidth;
    Object.assign(showcase.style, {
      right: `${innerWidth - edge}px`,
      width: `${Math.round(edge)}px`,
      top: side ? '0px' : '56px',
      bottom: side ? '0px' : `${innerHeight - panel.offsetTop * zoom}px`
    });
  }
  function stage(name) {
    if (name === staged) return;
    onShowcase(Boolean(name)); // the screens take the place of the keys
    if (!name) {
      gsap.to(prints(), { x: away(), duration: dur(0.4), ease: 'power2.in', overwrite: true, onComplete: () => { showcase.hidden = true; } });
      staged = null;
      return;
    }
    staged = name;
    for (const set of showcase.children) set.hidden = set.dataset.for !== name;
    showcase.hidden = false;
    place();
    gsap.fromTo(prints(), { x: away() }, { x: 0, duration: dur(0.8), stagger: 0.12, ease: 'power3.out', overwrite: true });
  }
  for (const row of rows) row.addEventListener('toggle', () => stage(row.open ? row.dataset.shots : openRow()));

  return {
    inset() {
      const zoom = panel.currentCSSZoom || 1;
      return atSide() ? { right: innerWidth - panel.offsetLeft * zoom } : { bottom: innerHeight - panel.offsetTop * zoom };
    },
    show(view) {
      const wasOpen = current !== null;
      if (wasOpen) sfx('page', { volume: 0.75 });
      else sfx('sheetIn', { volume: 0.7, after: 250 });
      current = view;
      const [kind, n] = view.split('/');
      const name = n ? 'case' : kind;
      if (n) fillCase(+n);
      for (const d of document.querySelectorAll('.doc')) d.hidden = d.dataset.doc !== name;
      const doc = $(`.doc[data-doc="${name}"]`);
      panel.hidden = false;
      panel.dataset.doc = name;
      stage(name === 'store' ? openRow() : null);
      panel.setAttribute('aria-labelledby', $('h2', doc).id);
      covers.forEach((fn) => fn());
      if (!wasOpen) {
        const wide = atSide();
        gsap.fromTo(panel, wide ? { xPercent: 112, yPercent: 0 } : { yPercent: 105, xPercent: 0 }, { xPercent: 0, yPercent: 0, duration: dur(0.95), delay: dur(0.25), ease: 'power3.out', overwrite: true });
      }
      rewind();
      panel.focus({ preventScroll: true });
    },
    hide() {
      if (current === null) return;
      current = null;
      stage(null);
      sfx('sheetOut', { volume: 0.7 });
      const wide = atSide();
      gsap.to(panel, { [wide ? 'xPercent' : 'yPercent']: 112, duration: dur(0.6), ease: 'power3.in', overwrite: true, onComplete: () => { panel.hidden = true; } });
    }
  };
}
