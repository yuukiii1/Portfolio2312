(() => {
  'use strict';

  /* ==================== SHARED STORAGE KEYS (SYNCED WITH ADMIN.HTML) ==================== */
  const STORAGE_KEY = 'dheeman_portfolio_data_v2';
  const INQUIRIES_KEY = 'dheeman_portfolio_inquiries_v1';

  /* ==================== CONFIG: FALLBACK DEFAULTS ==================== */
  const VIEWS = ['home', 'work', 'about', 'contact', 'store'];

  // Fallback projects used only if opened offline via file:// without data.json / localStorage
  let PROJECTS = [
    {
      id: 1,
      number: '01',
      title: 'ARTWORKS 2026',
      category: 'GRAPHIC DESIGN',
      year: '2026',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/257495307/ARTWORKS-2026',
      description: 'A curated collection of graphic design explorations and visual artworks from 2026.'
    },
    {
      id: 2,
      number: '02',
      title: 'KOFFEEBOY',
      category: 'BRAND IDENTITY',
      year: '2025',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/222414499/BOY-Brand-Identity',
      description: 'Complete brand identity system crafted for KOFFEEBOY.'
    },
    {
      id: 3,
      number: '03',
      title: 'FRIED HUB BRANDING',
      category: 'BRANDING',
      year: '2025',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/224419299/Fried-Hub-Branding',
      description: 'Bold visual identity, packaging, and branding system for Fried Hub.'
    },
    {
      id: 4,
      number: '04',
      title: 'HINDI TYPOGRAPHY EXPLORATIONS',
      category: 'TYPOGRAPHY',
      year: '2025',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/223158473/HINDI-TYPOGRAPHY-EXPLORATIONS',
      description: 'Experimental Devanagari lettering, form studies, and expressive Hindi type compositions.'
    },
    {
      id: 5,
      number: '05',
      title: 'ROLLING LOUD INDIA POSTER',
      category: 'POSTER DESIGN',
      year: '2025',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/234751143/Rolling-Loud-India-Lineup-MockPoster',
      description: 'Mock lineup poster design for Rolling Loud India.'
    },
    {
      id: 6,
      number: '06',
      title: 'GREEN OASIS RESTAURANT',
      category: 'BRANDING',
      year: '2024',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/201609651/Green-Oasis-Restaurant',
      description: 'Visual identity and dining brand design for Green Oasis Restaurant.'
    },
    {
      id: 7,
      number: '07',
      title: 'DEHRADUN.RAW',
      category: 'VISUAL ART',
      year: '2024',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/210612615/dehradunARW',
      description: 'Atmospheric visual archive and raw photography series from Dehradun.'
    },
    {
      id: 8,
      number: '08',
      title: 'THE WALLFLOWER KITCHEN',
      category: 'BRANDING',
      year: '2024',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/206149061/The-Wallflower-Kitchen-Branding',
      description: 'Warm editorial brand identity and collateral design for The Wallflower Kitchen.'
    },
    {
      id: 9,
      number: '09',
      title: 'TIJORI VOL. 1 (APR–AUG)',
      category: 'ARCHIVE',
      year: '2025',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/234705425/Tijori-vol1-(APR-AUG)',
      description: 'Volume 1 visual archive compiling design experiments from April to August.'
    },
    {
      id: 10,
      number: '10',
      title: 'THE HOOD (SONY α6600)',
      category: 'PHOTOGRAPHY',
      year: '2024',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/210649869/The-Hood-Sony-Alpha-6600-',
      description: 'Street and documentary photography series shot on the Sony Alpha 6600.'
    }
  ];

  /* ==================== SETTINGS & DATA HYDRATION ==================== */
  function applySettings(settings) {
    if (!settings) return;
    if (settings.name) {
      const heroName = document.querySelector('.hero-name');
      if (heroName) heroName.textContent = settings.name;
      const nameDd = document.querySelector('.about-meta div:nth-child(1) dd');
      if (nameDd) nameDd.textContent = settings.name;
      const receiptName = document.getElementById('receipt-name');
      if (receiptName) receiptName.textContent = settings.name;
    }
    if (settings.location) {
      const loc = document.querySelector('.hero-location');
      if (loc) loc.textContent = settings.location;
      const receiptLoc = document.getElementById('receipt-location');
      if (receiptLoc) receiptLoc.textContent = settings.location;
    }
    if (settings.resumeUrl) {
      const resumeBtn = document.getElementById('resume-btn');
      if (resumeBtn) resumeBtn.href = settings.resumeUrl;
    }
    if (settings.age) {
      const ageDd = document.querySelector('.about-meta div:nth-child(2) dd');
      if (ageDd) ageDd.textContent = settings.age;
    }
    if (settings.sex) {
      const sexDd = document.querySelector('.about-meta div:nth-child(3) dd');
      if (sexDd) sexDd.textContent = settings.sex;
    }
    if (settings.bio) {
      const bioEl = document.querySelector('.about-bio');
      if (bioEl) {
        const normalize = (s) => String(s || '').replace(/\s+/g, ' ').trim();
        if (normalize(bioEl.textContent) !== normalize(settings.bio)) {
          const escaped = String(settings.bio)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
          const withBars = escaped.replace(
            /(experimental techniques|unique color palettes)/gi,
            '<button class="redacted" type="button" aria-label="Click to reveal text">$1</button>'
          );
          bioEl.innerHTML = withBars;
          if (typeof initRedactedBar === 'function') {
            bioEl.querySelectorAll('.redacted').forEach(initRedactedBar);
          }
          if (currentView === 'about' && typeof refreshScratchBars === 'function') {
            refreshScratchBars();
          }
        }
      }
    }
    if (typeof settings.commissionOpen === 'boolean') {
      const status = document.querySelector('.commission-status');
      if (status) {
        status.innerHTML = settings.commissionOpen
          ? 'COMMISSION OPEN: <span class="status-star" aria-hidden="true">*</span>'
          : 'COMMISSION CLOSED: <span style="color:#d45d2a">*</span>';
      }
      const receiptStatus = document.getElementById('receipt-status');
      if (receiptStatus) {
        receiptStatus.innerHTML = settings.commissionOpen
          ? 'OPEN <span style="color:#18c934">*</span>'
          : 'CLOSED <span style="color:#d45d2a">*</span>';
      }
    }
    if (settings.email) {
      const btn = document.getElementById('copy-email-btn');
      if (btn) {
        btn.dataset.email = settings.email;
        const val = btn.querySelector('.receipt-item-val');
        if (val) val.textContent = settings.email;
      }
    }
    if (settings.instagramUrl || settings.instagramLabel) {
      const ig = document.querySelector('.receipt-items a:nth-of-type(1)');
      if (ig) {
        if (settings.instagramUrl) ig.href = settings.instagramUrl;
        const val = ig.querySelector('.receipt-item-val');
        if (val && settings.instagramLabel) val.textContent = `${settings.instagramLabel} ↗`;
      }
    }
    if (settings.behanceUrl || settings.behanceLabel) {
      const be = document.querySelector('.receipt-items a:nth-of-type(2)');
      if (be) {
        if (settings.behanceUrl) be.href = settings.behanceUrl;
        const val = be.querySelector('.receipt-item-val');
        if (val && settings.behanceLabel) val.textContent = `${settings.behanceLabel} ↗`;
      }
    }
    if (settings.linkedinUrl || settings.linkedinLabel) {
      const li = document.querySelector('.receipt-items a:nth-of-type(3)');
      if (li) {
        if (settings.linkedinUrl) li.href = settings.linkedinUrl;
        const val = li.querySelector('.receipt-item-val');
        if (val && settings.linkedinLabel) val.textContent = `${settings.linkedinLabel} ↗`;
      }
    }
  }

  async function hydrateFromDataSource() {
    let source = null;

    // 1. Try live Netlify cloud API when hosted
    if (window.location.protocol !== 'file:') {
      try {
        const apiRes = await fetch('/api/portfolio', { cache: 'no-store' });
        if (apiRes.ok) {
          source = await apiRes.json();
        }
      } catch {
        // Fall through to local draft / static data.json
      }
    }

    // 2. Local admin draft preview (for offline editing)
    if (!source) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) source = JSON.parse(raw);
      } catch {
        source = null;
      }
    }

    // 3. Static bundled data.json fallback
    if (!source) {
      try {
        const res = await fetch('data.json', { cache: 'no-store' });
        if (res.ok) source = await res.json();
      } catch {
        // Use built-in defaults if offline / file://
      }
    }

    if (source) {
      if (Array.isArray(source.projects) && source.projects.length) PROJECTS = source.projects;
      applySettings(source.settings);
      renderWorkGrid();
    }
  }

  /* ==================== LIVE INDIA CLOCK ==================== */
  const clockEls = document.querySelectorAll('.live-clock');

  const receiptDateEl = document.getElementById('receipt-date');

  function updateClock() {
    const now = new Date();
    const formatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(now);
    const label = `${formatted.toUpperCase()}, INDIA`;
    clockEls.forEach((el) => {
      el.textContent = label;
    });
    if (receiptDateEl) {
      receiptDateEl.textContent = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
        .format(now)
        .toUpperCase();
    }
  }

  updateClock();
  setInterval(updateClock, 1000);

  /* ==================== VIEW ROUTING + FILE TRANSITION ==================== */
  const viewSections = new Map(
    VIEWS.map((name) => [name, document.getElementById(`view-${name}`)])
  );
  const fileTransition = document.getElementById('file-transition');
  const fileTransitionLabel = document.getElementById('file-transition-label');
  const fileTransitionTitle = document.getElementById('file-transition-title');
  let currentView = 'home';
  let isTransitioning = false;

  function applyViewImmediate(target, updateHash = true) {
    currentView = target;

    viewSections.forEach((section, name) => {
      if (!section) return;
      if (name === target) {
        section.hidden = false;
        requestAnimationFrame(() => {
          section.classList.add('active');
          if (target === 'about' && typeof refreshScratchBars === 'function') {
            refreshScratchBars();
          }
          if (target === 'home' && typeof playHeroNameJitter === 'function' && loaderHidden) {
            playHeroNameJitter();
          }
          if (target === 'store' && window.location.search.includes('purchased=1')) {
            const msg = document.getElementById('store-purchased-msg');
            if (msg) msg.hidden = false;
          }
        });
      } else {
        section.classList.remove('active');
        section.hidden = true;
      }
    });

    if (updateHash) {
      history.replaceState(null, '', target === 'home' ? '#home' : `#${target}`);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function showView(target, updateHash = true, animate = true) {
    if (!viewSections.has(target)) return;

    if (!animate || !fileTransition || target === currentView || isTransitioning) {
      if (target !== currentView && !isTransitioning) {
        applyViewImmediate(target, updateHash);
      } else if (!animate) {
        applyViewImmediate(target, updateHash);
      }
      return;
    }

    const fromIdx = VIEWS.indexOf(currentView);
    const toIdx = VIEWS.indexOf(target);
    const isBack =
      toIdx < fromIdx && !(fromIdx === VIEWS.length - 1 && toIdx === 0);

    isTransitioning = true;
    const label = target.toUpperCase();
    if (fileTransitionLabel) fileTransitionLabel.textContent = `FILE // ${label}`;
    if (fileTransitionTitle) fileTransitionTitle.textContent = label;

    fileTransition.classList.remove('is-forward', 'is-back', 'is-running');
    void fileTransition.offsetWidth;
    fileTransition.classList.add('is-running', isBack ? 'is-back' : 'is-forward');

    setTimeout(() => {
      applyViewImmediate(target, updateHash);
    }, 260);

    setTimeout(() => {
      fileTransition.classList.remove('is-running', 'is-forward', 'is-back');
      isTransitioning = false;
    }, 580);
  }

  document.querySelectorAll('[data-target]').forEach((btn) => {
    btn.addEventListener('click', () => showView(btn.dataset.target));
  });

  document.querySelectorAll('[data-prev]').forEach((btn) => {
    btn.addEventListener('click', () => showView(btn.dataset.prev));
  });

  document.querySelectorAll('[data-next]').forEach((btn) => {
    btn.addEventListener('click', () => showView(btn.dataset.next));
  });

  function syncFromHash() {
    const raw = window.location.hash.replace('#', '').toLowerCase();
    if (VIEWS.includes(raw)) {
      showView(raw, false, false);
    } else {
      showView('home', false, false);
    }
  }

  window.addEventListener('hashchange', syncFromHash);
  syncFromHash();

  /* ==================== WORK STAMP GRID & MODAL ==================== */
  const workGrid = document.getElementById('work-grid');
  const modal = document.getElementById('project-modal');
  const modalClose = document.getElementById('modal-close');
  const modalIndex = document.getElementById('modal-index');
  const modalImg = document.getElementById('modal-img');
  const modalTitle = document.getElementById('modal-title');
  const modalMeta = document.getElementById('modal-meta');
  const modalDesc = document.getElementById('modal-desc');
  const modalBehance = document.getElementById('modal-behance');
  const modalPrev = document.getElementById('modal-prev');
  const modalNext = document.getElementById('modal-next');
  let activeProjectIdx = 0;
  let stickerZ = 10;
  const resetStampsBtn = document.getElementById('reset-stamps-btn');

  function makeStampDraggable(btn, idx) {
    let startX = 0;
    let startY = 0;
    let baseDx = 0;
    let baseDy = 0;
    let isDown = false;
    let hasDragged = false;
    const tilt = idx % 2 === 0 ? 2.6 : -2.6;

    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isDown = true;
      hasDragged = false;
      startX = e.clientX;
      startY = e.clientY;
      baseDx = parseFloat(btn.dataset.dx || '0');
      baseDy = parseFloat(btn.dataset.dy || '0');
      btn.setPointerCapture(e.pointerId);
      stickerZ += 1;
      btn.style.zIndex = String(stickerZ);
      btn.style.setProperty('--drag-rot', `${tilt}deg`);
    });

    btn.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const moveX = e.clientX - startX;
      const moveY = e.clientY - startY;

      if (!hasDragged && Math.hypot(moveX, moveY) > 6) {
        hasDragged = true;
        btn.classList.add('dragging');
      }

      if (hasDragged) {
        const dx = baseDx + moveX;
        const dy = baseDy + moveY;
        btn.dataset.dx = String(dx);
        btn.dataset.dy = String(dy);
        btn.style.setProperty('--dx', `${dx}px`);
        btn.style.setProperty('--dy', `${dy}px`);
      }
    });

    function endDrag(e) {
      if (!isDown) return;
      isDown = false;
      btn.classList.remove('dragging');
      if (btn.hasPointerCapture(e.pointerId)) {
        btn.releasePointerCapture(e.pointerId);
      }

      if (hasDragged) {
        // Give dropped sticker a subtle organic resting tilt
        btn.style.setProperty('--rot', `${(tilt * 0.55).toFixed(1)}deg`);
        if (resetStampsBtn) resetStampsBtn.hidden = false;
        btn.dataset.skipClick = '1';
      }
    }

    btn.addEventListener('pointerup', endDrag);
    btn.addEventListener('pointercancel', endDrag);
    btn.addEventListener('dragstart', (e) => e.preventDefault());

    btn.addEventListener('click', () => {
      if (btn.dataset.skipClick === '1') {
        btn.dataset.skipClick = '';
        return;
      }
      openModal(idx);
    });
  }

  resetStampsBtn?.addEventListener('click', () => {
    document.querySelectorAll('.stamp-card').forEach((card) => {
      card.dataset.dx = '0';
      card.dataset.dy = '0';
      card.style.setProperty('--dx', '0px');
      btnResetProps(card);
    });
    resetStampsBtn.hidden = true;
  });

  function btnResetProps(card) {
    card.style.setProperty('--dy', '0px');
    card.style.setProperty('--rot', '0deg');
    card.style.zIndex = '';
  }

  function renderWorkGrid() {
    if (!workGrid) return;
    workGrid.innerHTML = '';
    if (resetStampsBtn) resetStampsBtn.hidden = true;

    PROJECTS.forEach((project, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stamp-card';
      btn.setAttribute('role', 'listitem');
      btn.setAttribute('aria-label', `Open or drag ${project.title}`);
      btn.innerHTML = `
        <div class="stamp-frame">
          <div class="stamp-inner">
            <img src="${project.image}" alt="${project.title}" loading="lazy" decoding="async" draggable="false" />
            <div class="stamp-overlay">
              <div class="stamp-overlay-meta">
                <div class="stamp-title">${project.title}</div>
                <div class="stamp-cat">${project.category} · ${project.year}</div>
              </div>
              <span class="stamp-num">${project.number}</span>
            </div>
          </div>
        </div>
      `;
      makeStampDraggable(btn, idx);
      workGrid.appendChild(btn);
    });
  }

  const modalTabLabel = document.getElementById('modal-tab-label');
  const modalFileNo = document.getElementById('modal-file-no');
  const modalYear = document.getElementById('modal-year');
  const modalCategory = document.getElementById('modal-category');
  const modalPrint = document.getElementById('modal-print');

  let isModalClosing = false;
  let isModalSwitching = false;

  function populateModal(idx) {
    activeProjectIdx = (idx + PROJECTS.length) % PROJECTS.length;
    const p = PROJECTS[activeProjectIdx];
    const fileCode = `DS-${p.number}`;
    if (modalTabLabel) modalTabLabel.textContent = `CASE FILE // ${fileCode}`;
    if (modalFileNo) modalFileNo.textContent = fileCode;
    if (modalYear) modalYear.textContent = p.year || '—';
    if (modalCategory) modalCategory.textContent = p.category || 'PROJECT';
    modalIndex.textContent = `${p.number} / ${String(PROJECTS.length).padStart(2, '0')}`;
    modalImg.src = p.image;
    modalImg.alt = p.title;
    modalTitle.textContent = p.title;
    modalMeta.textContent = `${p.category} — ${p.year}`;
    modalDesc.textContent = p.description;
    if (modalBehance) {
      modalBehance.href = p.behanceUrl || 'https://www.behance.net/dheeemannn';
    }
  }

  function openModal(idx) {
    if (!modal) return;
    if (!modal.hidden && !isModalClosing) {
      if (isModalSwitching) return;
      const nextIdx = (idx + PROJECTS.length) % PROJECTS.length;
      if (nextIdx === activeProjectIdx) return;
      const forward =
        (nextIdx > activeProjectIdx && !(activeProjectIdx === 0 && nextIdx === PROJECTS.length - 1)) ||
        (activeProjectIdx === PROJECTS.length - 1 && nextIdx === 0);
      isModalSwitching = true;
      const cls = forward ? 'is-switching-next' : 'is-switching-prev';
      modal.classList.remove('is-opening', 'is-switching-next', 'is-switching-prev');
      void modal.offsetWidth;
      modal.classList.add(cls);
      setTimeout(() => populateModal(nextIdx), 150);
      setTimeout(() => {
        modal.classList.remove(cls);
        isModalSwitching = false;
      }, 330);
      return;
    }

    isModalClosing = false;
    modal.classList.remove('is-closing', 'is-switching-next', 'is-switching-prev', 'is-opening');
    populateModal(idx);
    modal.hidden = false;
    void modal.offsetWidth;
    modal.classList.add('is-opening');
    setTimeout(() => {
      modal.classList.remove('is-opening');
    }, 520);
  }

  function closeModal() {
    if (!modal || modal.hidden || isModalClosing) return;
    isModalClosing = true;
    modal.classList.remove('is-opening', 'is-switching-next', 'is-switching-prev');
    modal.classList.add('is-closing');
    setTimeout(() => {
      modal.hidden = true;
      modal.classList.remove('is-closing');
      isModalClosing = false;
    }, 240);
  }

  if (modalPrint) modalPrint.addEventListener('click', () => window.print());
  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalPrev) modalPrev.addEventListener('click', () => openModal(activeProjectIdx - 1));
  if (modalNext) modalNext.addEventListener('click', () => openModal(activeProjectIdx + 1));
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  renderWorkGrid();

  /* ==================== RUBBER STAMP PERCENTAGE LOADER ==================== */
  const archiveLoader = document.getElementById('archive-loader');
  const loaderPercentEl = document.getElementById('loader-percent');
  const loaderStampEl = document.getElementById('loader-stamp');
  let displayedPct = 0;
  let targetPct = 82;
  let isAssetsReady = false;
  let loaderHidden = false;
  let lastStampWord = '';

  function slamStamp(word) {
    if (!loaderStampEl || lastStampWord === word) return;
    lastStampWord = word;
    loaderStampEl.textContent = word;
    loaderStampEl.classList.remove('is-slam');
    void loaderStampEl.offsetWidth;
    loaderStampEl.classList.add('is-slam');
  }

  /* ==================== HERO NAME JITTER DECODE (0.5s) ==================== */
  const heroNameEl = document.querySelector('.hero-name');
  const JITTER_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789*#/+';
  let jitterRafId = null;

  function playHeroNameJitter() {
    if (!heroNameEl) return;
    const finalText = heroNameEl.dataset.finalText || heroNameEl.textContent.trim();
    heroNameEl.dataset.finalText = finalText;
    if (jitterRafId) cancelAnimationFrame(jitterRafId);

    const duration = 500;
    const start = performance.now();

    function frame(now) {
      const progress = Math.min(1, (now - start) / duration);
      const lockedCount = Math.floor(progress * finalText.length);
      let out = '';

      for (let i = 0; i < finalText.length; i += 1) {
        const ch = finalText[i];
        if (ch === ' ' || i < lockedCount) {
          out += ch;
        } else {
          out += JITTER_CHARS[Math.floor(Math.random() * JITTER_CHARS.length)];
        }
      }

      heroNameEl.textContent = out;
      if (progress < 1) {
        jitterRafId = requestAnimationFrame(frame);
      } else {
        heroNameEl.textContent = finalText;
        jitterRafId = null;
      }
    }

    jitterRafId = requestAnimationFrame(frame);
  }

  heroNameEl?.addEventListener('mouseenter', playHeroNameJitter);

  function finishLoader() {
    if (loaderHidden || !archiveLoader) return;
    loaderHidden = true;
    if (loaderPercentEl) loaderPercentEl.textContent = '100%';
    slamStamp('APPROVED');
    setTimeout(() => {
      archiveLoader.classList.add('is-done');
      if (currentView === 'home') playHeroNameJitter();
      setTimeout(() => archiveLoader.remove(), 380);
    }, 340);
  }

  const pctTimer = setInterval(() => {
    if (loaderHidden) {
      clearInterval(pctTimer);
      return;
    }
    const step = isAssetsReady ? 9 : Math.max(1, Math.round((targetPct - displayedPct) * 0.14));
    displayedPct = Math.min(isAssetsReady ? 100 : targetPct, displayedPct + step);
    if (loaderPercentEl) loaderPercentEl.textContent = `${displayedPct}%`;

    if (displayedPct >= 30 && displayedPct < 70) slamStamp('INDEXING');
    else if (displayedPct >= 70 && displayedPct < 100) slamStamp('VERIFIED');

    if (displayedPct >= 100) {
      clearInterval(pctTimer);
      finishLoader();
    }
  }, 36);

  const dataReady = hydrateFromDataSource().finally(() => {
    targetPct = 95;
  });

  const fontsReady =
    document.fonts && document.fonts.ready
      ? document.fonts.ready.catch(() => {})
      : Promise.resolve();

  Promise.allSettled([dataReady, fontsReady]).then(() => {
    isAssetsReady = true;
  });

  // Hard safety cap so slow networks never trap visitors
  setTimeout(() => {
    isAssetsReady = true;
  }, 2000);

  /* ==================== REDACTED SCRATCH-OFF REVEALS ==================== */
  const scratchInitters = [];

  function initRedactedBar(btn) {
    const canvas = document.createElement('canvas');
    canvas.className = 'redacted-scratch';
    canvas.setAttribute('aria-hidden', 'true');
    btn.appendChild(canvas);

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let lastPos = null;
    let isScratching = false;
    let moveTicks = 0;

    let logicalW = 0;
    let logicalH = 0;

    function paintMarkerCover(force = false) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      if (!force && Math.abs(rect.width - logicalW) < 1 && Math.abs(rect.height - logicalH) < 1) {
        return;
      }

      logicalW = rect.width;
      logicalH = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(logicalW * dpr));
      canvas.height = Math.max(1, Math.round(logicalH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, logicalW, logicalH);

      // Solid black marker fill
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(0, 0, logicalW, logicalH);

      // Subtle dry-marker scratch grain
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      for (let i = 0; i < 24; i += 1) {
        const y = Math.random() * logicalH;
        ctx.fillRect(0, y, logicalW, 0.8);
      }
      btn.classList.remove('revealed');
    }

    function getLocalPos(e) {
      const r = canvas.getBoundingClientRect();
      const scaleX = r.width ? logicalW / r.width : 1;
      const scaleY = r.height ? logicalH / r.height : 1;
      return {
        x: (e.clientX - r.left) * scaleX,
        y: (e.clientY - r.top) * scaleY
      };
    }

    function scratchAt(pos) {
      if (btn.classList.contains('revealed')) return;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const from = lastPos || pos;
      // Primary rough eraser stroke
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();

      // Secondary dry-scratch bristle marks
      ctx.lineWidth = 3.5;
      for (let i = 0; i < 2; i += 1) {
        const ox = (Math.random() - 0.5) * 9;
        const oy = (Math.random() - 0.5) * 9;
        ctx.beginPath();
        ctx.moveTo(from.x + ox, from.y + oy);
        ctx.lineTo(pos.x - ox * 0.5, pos.y + oy * 0.5);
        ctx.stroke();
      }
      lastPos = pos;

      moveTicks += 1;
      if (moveTicks % 6 === 0) {
        checkCleared();
      }
    }

    function checkCleared() {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return;
      const pixels = ctx.getImageData(0, 0, w, h).data;
      let cleared = 0;
      const step = 16;
      let total = 0;
      for (let i = 3; i < pixels.length; i += 4 * step) {
        total += 1;
        if (pixels[i] < 128) cleared += 1;
      }
      if (total > 0 && cleared / total > 0.55) {
        btn.classList.add('revealed');
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      isScratching = true;
      lastPos = getLocalPos(e);
      scratchAt(lastPos);
    });

    canvas.addEventListener('pointermove', (e) => {
      // Scratch simply by sweeping the cursor across (or dragging on touch)
      if (e.pointerType === 'mouse' || isScratching) {
        scratchAt(getLocalPos(e));
      }
    });

    canvas.addEventListener('pointerleave', () => {
      lastPos = null;
      isScratching = false;
    });

    canvas.addEventListener('pointerup', () => {
      isScratching = false;
      lastPos = null;
      checkCleared();
    });

    // Click toggles full reveal/re-cover for accessibility
    btn.addEventListener('click', () => {
      if (btn.classList.contains('revealed')) {
        paintMarkerCover(true);
      } else {
        btn.classList.add('revealed');
      }
    });

    scratchInitters.push(paintMarkerCover);
  }

  document.querySelectorAll('.redacted').forEach(initRedactedBar);

  function refreshScratchBars() {
    scratchInitters.forEach((fn) => fn());
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (currentView === 'about') refreshScratchBars();
    });
  }

  window.addEventListener('resize', () => {
    if (currentView === 'about') refreshScratchBars();
  });

  if (currentView === 'about') {
    requestAnimationFrame(refreshScratchBars);
  }

  /* ==================== POLAROID STACK SHUFFLE ==================== */
  const stack = document.getElementById('polaroid-stack');
  const polaroidHint = document.getElementById('polaroid-hint');

  if (stack) {
    const cards = Array.from(stack.querySelectorAll('.polaroid-card'));
    let order = cards.map((_, i) => i);

    function applyStackOrder() {
      order.forEach((cardIdx, pos) => {
        const card = cards[cardIdx];
        card.className = `polaroid-card pos-${pos}`;
      });
      if (polaroidHint) {
        const num = String(order[0] + 1).padStart(2, '0');
        const total = String(cards.length).padStart(2, '0');
        polaroidHint.textContent = `CLICK STACK TO SHUFFLE [${num}/${total}]`;
      }
    }

    function shuffleStack() {
      const first = order.shift();
      order.push(first);
      applyStackOrder();
    }

    applyStackOrder();
    stack.addEventListener('click', shuffleStack);
    stack.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        shuffleStack();
      }
    });
  }

  /* ==================== HOME INTERACTIONS (STAMPS & GHOST PREVIEWS) ==================== */
  const homeView = document.getElementById('view-home');
  const inkStampLayer = document.getElementById('ink-stamp-layer');
  const STAMP_LABELS = [
    'ARCHIVED',
    'CONFIDENTIAL',
    'DS *',
    'HIRE ME',
    'IK YOU ARE ENJOYING IT',
    'BHENCH*D',
    'TMKC LAWDE BAS KAR'
  ];
  let stampLabelIdx = 0;

  if (homeView && inkStampLayer) {
    homeView.addEventListener('click', (e) => {
      // Ignore clicks on buttons, links, nav bar, header, or footer
      if (e.target.closest('button, a, .hero-nav, .home-top, .home-footer')) return;

      const rect = homeView.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const mark = document.createElement('span');
      const useDark = stampLabelIdx % 3 === 1;
      mark.className = `ink-stamp${useDark ? ' ink-stamp-dark' : ''}`;
      mark.textContent = STAMP_LABELS[stampLabelIdx % STAMP_LABELS.length];
      stampLabelIdx += 1;

      const rot = (Math.random() * 24 - 12).toFixed(1);
      mark.style.left = `${x}px`;
      mark.style.top = `${y}px`;
      mark.style.setProperty('--stamp-rot', `${rot}deg`);

      inkStampLayer.appendChild(mark);

      // Keep DOM clean
      while (inkStampLayer.children.length > 14) {
        inkStampLayer.firstElementChild.remove();
      }

      setTimeout(() => mark.remove(), 5600);
    });

  }

  /* ==================== CONTACT INTERACTIONS ==================== */
  const copyEmailBtn = document.getElementById('copy-email-btn');
  const copyFeedback = document.getElementById('copy-feedback');

  if (copyEmailBtn && copyFeedback) {
    copyEmailBtn.addEventListener('click', async () => {
      const email = copyEmailBtn.dataset.email || '';
      try {
        await navigator.clipboard.writeText(email);
        copyFeedback.textContent = 'EMAIL COPIED TO CLIPBOARD.';
      } catch {
        copyFeedback.textContent = `EMAIL: ${email}`;
      }
      setTimeout(() => {
        copyFeedback.textContent = '';
      }, 2800);
    });
  }

  /* ==================== GAMEPAD / CONTROLLER EASTER EGG ==================== */
  let gpRafId = null;
  let gpPrevButtons = [];
  let gpFocusIdx = 0;
  let gpToastEl = null;
  let gpToastTimer = null;

  function showGamepadToast(title, sub = 'D-PAD / A / B / X ACTIVE', badge = 'P1') {
    if (!gpToastEl) {
      gpToastEl = document.createElement('div');
      gpToastEl.className = 'gamepad-toast';
      gpToastEl.setAttribute('role', 'status');
      gpToastEl.innerHTML = `
        <div class="gp-file-tab">ACHIEVEMENT // DS-GG</div>
        <div class="gp-file-body">
          <div class="gp-file-icon" aria-hidden="true"></div>
          <div class="gp-file-copy">
            <span class="gp-file-title"></span>
            <span class="gp-file-sub"></span>
          </div>
        </div>
      `;
      document.body.appendChild(gpToastEl);
    }
    gpToastEl.querySelector('.gp-file-icon').textContent = badge;
    gpToastEl.querySelector('.gp-file-title').textContent = title;
    gpToastEl.querySelector('.gp-file-sub').textContent = sub;
    gpToastEl.classList.add('is-visible');
    clearTimeout(gpToastTimer);
    gpToastTimer = setTimeout(() => {
      gpToastEl?.classList.remove('is-visible');
    }, 4500);
  }

  function updateStampFocus(nextIdx) {
    const cards = Array.from(document.querySelectorAll('.stamp-card'));
    if (!cards.length) return;
    cards.forEach((c) => c.classList.remove('gp-focus'));
    gpFocusIdx = (nextIdx + cards.length) % cards.length;
    cards[gpFocusIdx].classList.add('gp-focus');
    cards[gpFocusIdx].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function triggerHomeStamp() {
    if (!homeView || !inkStampLayer) return;
    const x = homeView.clientWidth * (0.2 + Math.random() * 0.6);
    const y = homeView.clientHeight * (0.22 + Math.random() * 0.56);
    const mark = document.createElement('span');
    const useDark = stampLabelIdx % 3 === 1;
    mark.className = `ink-stamp${useDark ? ' ink-stamp-dark' : ''}`;
    mark.textContent = STAMP_LABELS[stampLabelIdx % STAMP_LABELS.length];
    stampLabelIdx += 1;
    mark.style.left = `${x}px`;
    mark.style.top = `${y}px`;
    mark.style.setProperty('--stamp-rot', `${(Math.random() * 24 - 12).toFixed(1)}deg`);
    inkStampLayer.appendChild(mark);
    while (inkStampLayer.children.length > 14) inkStampLayer.firstElementChild.remove();
    setTimeout(() => mark.remove(), 5600);
  }

  function handleGamepadButton(index) {
    const isModalOpen = modal && !modal.hidden;
    const viewIdx = VIEWS.indexOf(currentView);

    // D-Pad Left (14) or LB (4)
    if (index === 14 || index === 4) {
      if (isModalOpen) openModal(activeProjectIdx - 1);
      else showView(VIEWS[(viewIdx - 1 + VIEWS.length) % VIEWS.length]);
      return;
    }
    // D-Pad Right (15) or RB (5)
    if (index === 15 || index === 5) {
      if (isModalOpen) openModal(activeProjectIdx + 1);
      else showView(VIEWS[(viewIdx + 1) % VIEWS.length]);
      return;
    }
    // D-Pad Up (12) / Down (13) on WORK cycles focused stamp
    if (currentView === 'work' && !isModalOpen && (index === 12 || index === 13)) {
      updateStampFocus(gpFocusIdx + (index === 13 ? 1 : -1));
      return;
    }
    // A / Cross (0) — primary action per page
    if (index === 0) {
      if (isModalOpen) {
        const href = modalBehance?.href;
        if (href) window.open(href, '_blank', 'noopener,noreferrer');
      } else if (currentView === 'home') {
        triggerHomeStamp();
      } else if (currentView === 'work') {
        openModal(gpFocusIdx);
      } else if (currentView === 'about') {
        document.getElementById('polaroid-stack')?.click();
      } else if (currentView === 'contact') {
        document.getElementById('copy-email-btn')?.click();
      }
      return;
    }
    // B / Circle (1) — back / close modal
    if (index === 1) {
      if (isModalOpen) closeModal();
      else if (currentView !== 'home') showView('home');
      return;
    }
    // X / Square (2) — declassify next redacted bar on ABOUT, or shuffle stamp focus on WORK
    if (index === 2) {
      if (currentView === 'about') {
        const locked = Array.from(document.querySelectorAll('.redacted:not(.revealed)'));
        if (locked.length) locked[0].click();
        else document.querySelectorAll('.redacted').forEach((b) => b.click());
      } else if (currentView === 'work') {
        updateStampFocus(gpFocusIdx + 1);
      }
    }
  }

  function pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads).find(Boolean);
    if (!pad) {
      gpRafId = null;
      return;
    }
    pad.buttons.forEach((btn, idx) => {
      const pressed = Boolean(btn?.pressed);
      if (pressed && !gpPrevButtons[idx]) {
        handleGamepadButton(idx);
      }
      gpPrevButtons[idx] = pressed;
    });
    gpRafId = requestAnimationFrame(pollGamepad);
  }

  window.addEventListener('gamepadconnected', () => {
    showGamepadToast('EASTER EGG UNLOCKED: TRUE GAMER', 'D-PAD / LB / RB / A / B / X ACTIVE', '★');
    if (!gpRafId) gpRafId = requestAnimationFrame(pollGamepad);
  });

  window.addEventListener('gamepaddisconnected', () => {
    showGamepadToast('CONTROLLER DISCONNECTED', 'RETURNING TO MOUSE & KEYBOARD', '—');
    document.querySelectorAll('.stamp-card.gp-focus').forEach((c) => c.classList.remove('gp-focus'));
  });

  // Secret keyboard trigger: type "ctrllr" on HOME to preview the achievement popup
  let cheatBuffer = '';
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (currentView !== 'home' || e.key.length !== 1) return;
    cheatBuffer = (cheatBuffer + e.key.toLowerCase()).slice(-6);
    if (cheatBuffer === 'ctrllr') {
      cheatBuffer = '';
      showGamepadToast('EASTER EGG UNLOCKED: TRUE GAMER', 'D-PAD / LB / RB / A / B / X ACTIVE', '★');
    }
  });

  /* ==================== AGGRESSIVE MOUSE SHAKE GRAVITY EASTER EGG ==================== */
  let shakeLastX = null;
  let shakeLastDir = 0;
  let shakeFlipTimes = [];
  let gravityActive = false;
  let gravityRafId = null;
  let gravityBodies = [];
  let gravityResetBtn = null;

  function restoreGravity() {
    if (gravityRafId) {
      cancelAnimationFrame(gravityRafId);
      gravityRafId = null;
    }
    gravityBodies.forEach((b) => {
      b.el.style.transform = b.origTransform;
      b.el.style.transition = b.origTransition;
      b.el.style.willChange = '';
      b.el.style.zIndex = b.origZ;
    });
    gravityBodies = [];
    gravityActive = false;
    shakeFlipTimes = [];
    if (gravityResetBtn) {
      gravityResetBtn.remove();
      gravityResetBtn = null;
    }
  }

  function triggerGravityDrop() {
    if (gravityActive || !homeView || currentView !== 'home') return;
    gravityActive = true;

    if (typeof showGamepadToast === 'function') {
      showGamepadToast('EARTHQUAKE MODE: TOO MUCH SHAKE', 'PRESS [R] OR RESET TO RESTORE', '!');
    }

    const targets = Array.from(
      homeView.querySelectorAll(
        '.home-stamp-hint, .resume-btn, .hero-name, .hero-location, .hero-nav .nav-cell, .home-footer .live-clock, .home-footer .commission-status'
      )
    );

    const vh = window.innerHeight;
    const vw = window.innerWidth;

    gravityBodies = targets.map((el) => {
      const rect = el.getBoundingClientRect();
      const body = {
        el,
        origTransform: el.style.transform,
        origTransition: el.style.transition,
        origZ: el.style.zIndex,
        baseLeft: rect.left,
        baseTop: rect.top,
        width: rect.width,
        height: rect.height,
        x: 0,
        y: 0,
        vx: (Math.random() - 0.5) * 14,
        vy: -4 - Math.random() * 6,
        rot: 0,
        vr: (Math.random() - 0.5) * 11,
        rest: false
      };
      el.style.transition = 'none';
      el.style.willChange = 'transform';
      el.style.zIndex = '20';
      return body;
    });

    if (!gravityResetBtn) {
      gravityResetBtn = document.createElement('button');
      gravityResetBtn.type = 'button';
      gravityResetBtn.className = 'gravity-reset-btn';
      gravityResetBtn.textContent = 'RESET GRAVITY [R]';
      gravityResetBtn.addEventListener('click', restoreGravity);
      document.body.appendChild(gravityResetBtn);
    }

    const gravity = 0.72;
    const bounce = 0.44;
    const floorPadding = 6;

    function stepPhysics() {
      let moving = 0;

      gravityBodies.forEach((b) => {
        if (b.rest) return;

        b.vy += gravity;
        b.x += b.vx;
        b.y += b.vy;
        b.rot += b.vr;

        const maxFloorY = vh - b.baseTop - b.height - floorPadding;
        if (b.y > maxFloorY) {
          b.y = maxFloorY;
          b.vy = -b.vy * bounce;
          b.vx *= 0.84;
          b.vr *= 0.82;
          if (Math.abs(b.vy) < 1.1 && Math.abs(b.vx) < 0.35 && Math.abs(b.vr) < 0.25) {
            b.vy = 0;
            b.vx = 0;
            b.vr = 0;
            b.rest = true;
          }
        }

        const minX = -b.baseLeft + 8;
        const maxX = vw - b.baseLeft - b.width - 8;
        if (b.x < minX) {
          b.x = minX;
          b.vx = -b.vx * 0.6;
        } else if (b.x > maxX) {
          b.x = maxX;
          b.vx = -b.vx * 0.6;
        }

        b.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;
        if (!b.rest) moving += 1;
      });

      if (moving > 0 && gravityActive) {
        gravityRafId = requestAnimationFrame(stepPhysics);
      } else {
        gravityRafId = null;
      }
    }

    gravityRafId = requestAnimationFrame(stepPhysics);
  }

  document.addEventListener('mousemove', (e) => {
    if (gravityActive || currentView !== 'home') {
      shakeLastX = null;
      return;
    }
    if (shakeLastX === null) {
      shakeLastX = e.clientX;
      return;
    }
    const dx = e.clientX - shakeLastX;
    shakeLastX = e.clientX;

    if (Math.abs(dx) < 28) return;
    const dir = dx > 0 ? 1 : -1;
    if (shakeLastDir !== 0 && dir !== shakeLastDir) {
      const now = performance.now();
      shakeFlipTimes.push(now);
      shakeFlipTimes = shakeFlipTimes.filter((t) => now - t < 750);
      if (shakeFlipTimes.length >= 6) {
        triggerGravityDrop();
      }
    }
    shakeLastDir = dir;
  });

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (gravityActive && (e.key === 'r' || e.key === 'R')) {
      restoreGravity();
    }
  });

  /* ==================== SUBTLE SCROLL-VELOCITY MOTION BLUR ==================== */
  const appShell = document.querySelector('.app-shell');
  let lastScrollY = window.scrollY;
  let scrollBlurTimer = null;

  if (appShell) {
    window.addEventListener(
      'scroll',
      () => {
        const currentY = window.scrollY;
        const speed = Math.abs(currentY - lastScrollY);
        lastScrollY = currentY;
        const blurPx = Math.min(2.2, speed * 0.04);
        if (blurPx > 0.25) {
          appShell.style.filter = `blur(${blurPx.toFixed(2)}px)`;
        }
        clearTimeout(scrollBlurTimer);
        scrollBlurTimer = setTimeout(() => {
          appShell.style.filter = '';
        }, 90);
      },
      { passive: true }
    );
  }

  /* ==================== KEYBOARD NAVIGATION ==================== */
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (!modal.hidden) {
      if (e.key === 'Escape') closeModal();
      if (e.key === 'ArrowLeft') openModal(activeProjectIdx - 1);
      if (e.key === 'ArrowRight') openModal(activeProjectIdx + 1);
      return;
    }

    const idx = VIEWS.indexOf(currentView);
    if (e.key === 'ArrowRight') {
      showView(VIEWS[(idx + 1) % VIEWS.length]);
    } else if (e.key === 'ArrowLeft') {
      showView(VIEWS[(idx - 1 + VIEWS.length) % VIEWS.length]);
    }
  });
})();
