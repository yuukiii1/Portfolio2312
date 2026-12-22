(() => {
  'use strict';

  /* ==================== SHARED STORAGE KEYS (SYNCED WITH ADMIN.HTML) ==================== */
  const STORAGE_KEY = 'dheeman_portfolio_data_v1';
  const INQUIRIES_KEY = 'dheeman_portfolio_inquiries_v1';

  /* ==================== CONFIG: FALLBACK DEFAULTS ==================== */
  const VIEWS = ['home', 'work', 'about', 'contact'];

  let TRACKS = [
    '[SONG NAME:ARTIST NAME]',
    '[NUDE:RADIOHEAD]',
    '[LET IT HAPPEN:TAME IMPALA]',
    '[PINK + WHITE:FRANK OCEAN]'
  ];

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
      title: 'KOFFEEBOY BRAND IDENTITY',
      category: 'BRAND IDENTITY',
      year: '2025',
      image: 'assets/stamp-texture.jpg',
      behanceUrl: 'https://www.behance.net/gallery/222414499/BOY-Brand-Identity',
      description: 'Complete brand identity system crafted for BOY.'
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

  /* ==================== LIVE YOUTUBE MUSIC (OPEN-SOURCE LISTENBRAINZ) ==================== */
  // 100% open-source & free, NO API key needed:
  //   1. Create a free ListenBrainz account: https://listenbrainz.org/
  //   2. Connect YouTube Music using an open-source scrobbler:
  //      - Desktop browser: Web Scrobbler (webscrobbler.com)
  //      - Android: Pano Scrobbler (GitHub / Play Store)
  //   3. Paste your public ListenBrainz username below.
  let LISTENBRAINZ_USERNAME = 'dheeemannn'; // Set here, in data.json, or via admin.html
  const SONG_POLL_INTERVAL_MS = 6000;
  let songPollingStarted = false;

  function applySettings(settings) {
    if (!settings) return;
    if (settings.name) {
      const heroName = document.querySelector('.hero-name');
      if (heroName) heroName.textContent = settings.name;
      const nameDd = document.querySelector('.about-meta div:nth-child(1) dd');
      if (nameDd) nameDd.textContent = settings.name;
    }
    if (settings.location) {
      const loc = document.querySelector('.hero-location');
      if (loc) loc.textContent = settings.location;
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
      if (bioEl) bioEl.textContent = settings.bio;
    }
    if (typeof settings.commissionOpen === 'boolean') {
      const status = document.querySelector('.commission-status');
      if (status) {
        status.innerHTML = settings.commissionOpen
          ? 'COMMISSION OPEN: <span class="status-star" aria-hidden="true">*</span>'
          : 'COMMISSION CLOSED: <span style="color:#d45d2a">*</span>';
      }
    }
    if (settings.email) {
      const btn = document.getElementById('copy-email-btn');
      if (btn) {
        btn.dataset.email = settings.email;
        const val = btn.querySelector('.contact-link-val');
        if (val) val.textContent = settings.email;
      }
    }
    if (settings.instagramUrl || settings.instagramLabel) {
      const ig = document.querySelector('.contact-links a:nth-of-type(1)');
      if (ig) {
        if (settings.instagramUrl) ig.href = settings.instagramUrl;
        const val = ig.querySelector('.contact-link-val');
        if (val && settings.instagramLabel) val.textContent = `${settings.instagramLabel} ↗`;
      }
    }
    if (settings.behanceUrl || settings.behanceLabel) {
      const be = document.querySelector('.contact-links a:nth-of-type(2)');
      if (be) {
        if (settings.behanceUrl) be.href = settings.behanceUrl;
        const val = be.querySelector('.contact-link-val');
        if (val && settings.behanceLabel) val.textContent = `${settings.behanceLabel} ↗`;
      }
    }
    if (settings.linkedinUrl || settings.linkedinLabel) {
      const li = document.querySelector('.contact-links a:nth-of-type(3)');
      if (li) {
        if (settings.linkedinUrl) li.href = settings.linkedinUrl;
        const val = li.querySelector('.contact-link-val');
        if (val && settings.linkedinLabel) val.textContent = `${settings.linkedinLabel} ↗`;
      }
    }
    if (typeof settings.listenbrainzUsername === 'string') {
      LISTENBRAINZ_USERNAME = settings.listenbrainzUsername.trim();
      if (LISTENBRAINZ_USERNAME && !songPollingStarted) {
        songPollingStarted = true;
        fetchLastHeardTrack();
        setInterval(fetchLastHeardTrack, SONG_POLL_INTERVAL_MS);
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
      if (Array.isArray(source.tracks) && source.tracks.length) TRACKS = source.tracks;
      if (Array.isArray(source.projects) && source.projects.length) PROJECTS = source.projects;
      applySettings(source.settings);
      renderWorkGrid();
    }
  }

  /* ==================== LIVE INDIA CLOCK ==================== */
  const clockEls = document.querySelectorAll('.live-clock');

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
  }

  updateClock();
  setInterval(updateClock, 1000);

  /* ==================== NOW PLAYING / LAST HEARD SONG ==================== */
  let trackIndex = 0;
  const nowPlayingBtn = document.getElementById('now-playing-btn');
  const nowPlayingText = document.getElementById('now-playing-text');

  async function fetchLastHeardTrack() {
    if (!LISTENBRAINZ_USERNAME || !nowPlayingText) return false;
    const user = encodeURIComponent(LISTENBRAINZ_USERNAME);

    try {
      // 1. Check if a track is currently playing right now
      const nowRes = await fetch(`https://api.listenbrainz.org/1/user/${user}/playing-now`);
      if (nowRes.ok) {
        const nowData = await nowRes.json();
        const playing = nowData?.payload?.listens?.[0]?.track_metadata;
        if (playing?.track_name) {
          const song = String(playing.track_name).toUpperCase();
          const artist = String(playing.artist_name || '').toUpperCase();
          nowPlayingText.textContent = `♪ [${song}:${artist}]`;
          if (nowPlayingBtn) {
            nowPlayingBtn.title = 'Now playing on YouTube Music';
            nowPlayingBtn.dataset.trackUrl =
              playing.additional_info?.origin_url ||
              `https://listenbrainz.org/user/${user}/`;
          }
          return true;
        }
      }

      // 2. Otherwise fall back to the most recent completed listen
      const res = await fetch(`https://api.listenbrainz.org/1/user/${user}/listens?count=1`);
      if (!res.ok) return false;
      const data = await res.json();
      const meta = data?.payload?.listens?.[0]?.track_metadata;
      if (!meta?.track_name) return false;

      const song = String(meta.track_name).toUpperCase();
      const artist = String(meta.artist_name || '').toUpperCase();
      nowPlayingText.textContent = `[${song}:${artist}]`;
      if (nowPlayingBtn) {
        nowPlayingBtn.title = 'Last heard on YouTube Music';
        nowPlayingBtn.dataset.trackUrl =
          meta.additional_info?.origin_url ||
          `https://listenbrainz.org/user/${user}/`;
      }
      return true;
    } catch {
      return false;
    }
  }

  if (nowPlayingBtn && nowPlayingText) {
    if (LISTENBRAINZ_USERNAME) {
      fetchLastHeardTrack();
      setInterval(fetchLastHeardTrack, SONG_POLL_INTERVAL_MS);
    }

    nowPlayingBtn.addEventListener('click', () => {
      if (nowPlayingBtn.dataset.trackUrl) {
        window.open(nowPlayingBtn.dataset.trackUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      trackIndex = (trackIndex + 1) % TRACKS.length;
      nowPlayingText.textContent = TRACKS[trackIndex];
    });
  }

  /* ==================== VIEW ROUTING ==================== */
  const viewSections = new Map(
    VIEWS.map((name) => [name, document.getElementById(`view-${name}`)])
  );
  let currentView = 'home';

  function showView(target, updateHash = true) {
    if (!viewSections.has(target)) return;
    currentView = target;

    viewSections.forEach((section, name) => {
      if (!section) return;
      if (name === target) {
        section.hidden = false;
        requestAnimationFrame(() => section.classList.add('active'));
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
      showView(raw, false);
    } else {
      showView('home', false);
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

  function renderWorkGrid() {
    if (!workGrid) return;
    workGrid.innerHTML = '';

    PROJECTS.forEach((project, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stamp-card';
      btn.setAttribute('role', 'listitem');
      btn.setAttribute('aria-label', `Open ${project.title}`);
      btn.innerHTML = `
        <div class="stamp-frame">
          <div class="stamp-inner">
            <img src="${project.image}" alt="${project.title}" loading="lazy" />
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
      btn.addEventListener('click', () => openModal(idx));
      workGrid.appendChild(btn);
    });
  }

  function openModal(idx) {
    activeProjectIdx = (idx + PROJECTS.length) % PROJECTS.length;
    const p = PROJECTS[activeProjectIdx];
    modalIndex.textContent = `${p.number} / ${String(PROJECTS.length).padStart(2, '0')}`;
    modalImg.src = p.image;
    modalImg.alt = p.title;
    modalTitle.textContent = p.title;
    modalMeta.textContent = `${p.category} — ${p.year}`;
    modalDesc.textContent = p.description;
    if (modalBehance) {
      modalBehance.href = p.behanceUrl || 'https://www.behance.net/dheeemannn';
    }
    modal.hidden = false;
  }

  function closeModal() {
    modal.hidden = true;
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalPrev) modalPrev.addEventListener('click', () => openModal(activeProjectIdx - 1));
  if (modalNext) modalNext.addEventListener('click', () => openModal(activeProjectIdx + 1));
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  }

  renderWorkGrid();
  hydrateFromDataSource();

  /* ==================== POLAROID STACK SHUFFLE ==================== */
  const stack = document.getElementById('polaroid-stack');
  const polaroidHint = document.getElementById('polaroid-hint');

  if (stack) {
    const cards = Array.from(stack.querySelectorAll('.polaroid-card'));
    let order = cards.map((_, i) => i);

    function applyStackOrder() {
      order.forEach((cardIdx, pos) => {
        const card = cards[cardIdx];
        card.classList.remove('pos-0', 'pos-1', 'pos-2', 'pos-3');
        card.classList.add(`pos-${pos}`);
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

  const contactForm = document.getElementById('contact-form');
  const formFeedback = document.getElementById('form-feedback');

  if (contactForm && formFeedback) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!contactForm.checkValidity()) {
        formFeedback.textContent = 'PLEASE FILL OUT ALL FIELDS.';
        return;
      }
      const data = new FormData(contactForm);
      const name = String(data.get('name') || '').trim();
      const email = String(data.get('email') || '').trim();
      const message = String(data.get('message') || '').trim();

      let savedOnline = false;
      if (window.location.protocol !== 'file:') {
        try {
          const res = await fetch('/api/inquiries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, message })
          });
          savedOnline = res.ok;
        } catch {
          savedOnline = false;
        }
      }

      if (!savedOnline) {
        try {
          const existing = JSON.parse(localStorage.getItem(INQUIRIES_KEY) || '[]');
          existing.unshift({
            id: Date.now(),
            name,
            email,
            message,
            status: 'NEW',
            notes: '',
            createdAt: new Date().toLocaleDateString('en-IN')
          });
          localStorage.setItem(INQUIRIES_KEY, JSON.stringify(existing));
        } catch {
          // Ignore storage errors in restricted browsing modes
        }
      }

      formFeedback.textContent = savedOnline
        ? `THANKS, ${name.toUpperCase()} — MESSAGE SENT!`
        : `THANKS, ${name.toUpperCase()} — SAVED TO LOCAL INBOX.`;
      contactForm.reset();
    });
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
