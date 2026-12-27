import { sfx } from './ambience.js';
import Lenis from 'lenis';
import gsap from 'gsap';
import { REDUCED, dur } from '../config.js';
import { initScratch } from './scratch.js';

const $ = (s, el = document) => el.querySelector(s);

// The paper that slides in beside the evidence.
export function createPanel({ settings, projects }, { go, onDrift, onPoint }) {
  const panel = $('#panel');
  const scroller = $('#panel-scroll');
  const covers = [];
  let current = null;

  /* fill in the static documents */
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
  const resume = $('#resume');
  if (settings.resumeUrl) resume.href = settings.resumeUrl;

  // Two phrases in the bio stay blacked out until scratched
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

  /* work list */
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
    // Optional fields: shown only when written in data.json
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

  // Weighted scrolling inside the documents; touch screens keep their own
  const glide = REDUCED ? null : new Lenis({ wrapper: scroller, content: scroller.firstElementChild, lerp: 0.11 });
  // Reading down the page lets the camera drift down the evidence
  if (!REDUCED) {
    scroller.addEventListener('scroll', () => {
      const room = scroller.scrollHeight - scroller.clientHeight;
      if (current !== null && room > 0) onDrift(scroller.scrollTop / room);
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

  // Beside the picture, or below it
  const atSide = () => panel.offsetTop < innerHeight * 0.3 && panel.offsetLeft > innerWidth * 0.2;

  return {
    inset() {
      // Where the stylesheet has put it, not where it has slid to so far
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
      sfx('sheetOut', { volume: 0.7 });
      const wide = atSide();
      gsap.to(panel, { [wide ? 'xPercent' : 'yPercent']: 112, duration: dur(0.6), ease: 'power3.in', overwrite: true, onComplete: () => { panel.hidden = true; } });
    }
  };
}
