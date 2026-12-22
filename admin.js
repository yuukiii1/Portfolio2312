(() => {
  'use strict';

  const STORAGE_KEY = 'dheeman_portfolio_data_v1';
  const INQUIRIES_KEY = 'dheeman_portfolio_inquiries_v1';
  const SESSION_PWD_KEY = 'dheeman_admin_pwd';

  let cloudPassword = sessionStorage.getItem(SESSION_PWD_KEY) || '';
  let cloudConnected = false;

  let state = {
    settings: {},
    tracks: [],
    projects: [],
    inquiries: []
  };

  let editingProjectIdx = null;
  let activeLeadFilter = 'ALL';

  const saveBadge = document.getElementById('save-badge');
  const countProjects = document.getElementById('count-projects');
  const countInquiries = document.getElementById('count-inquiries');

  /* ==================== LOAD / SAVE ==================== */
  async function loadData() {
    let base = null;
    try {
      const res = await fetch('data.json', { cache: 'no-store' });
      if (res.ok) base = await res.json();
    } catch {
      // Fallback when opened via file:// without a local server
    }

    const localRaw = localStorage.getItem(STORAGE_KEY);
    const localData = localRaw ? JSON.parse(localRaw) : null;
    const localInqRaw = localStorage.getItem(INQUIRIES_KEY);
    const localInq = localInqRaw ? JSON.parse(localInqRaw) : null;

    state = {
      settings: localData?.settings || base?.settings || {
        name: 'DHEEMAN SHRIVASTAV',
        location: 'JPR/DEL, IN',
        commissionOpen: true,
        listenbrainzUsername: '',
        age: '23',
        sex: 'MALE',
        bio: '',
        email: 'hello@dheemanshrivastav.com',
        behanceUrl: 'https://www.behance.net/dheeemannn'
      },
      tracks: localData?.tracks || base?.tracks || ['[SONG NAME:ARTIST NAME]'],
      projects: localData?.projects || base?.projects || [],
      inquiries: Array.isArray(localInq)
        ? localInq
        : Array.isArray(localData?.inquiries)
          ? localData.inquiries
          : Array.isArray(base?.inquiries)
            ? base.inquiries
            : []
    };

    if (localData) {
      setBadge('LOCAL DRAFT', true);
    } else {
      setBadge('SYNCED', false);
    }

    renderAll();
  }

  function persist(markDirty = true) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(INQUIRIES_KEY, JSON.stringify(state.inquiries));
    if (markDirty) setBadge('LOCAL DRAFT', true);
    updateCounts();
  }

  function setBadge(text, dirty) {
    if (!saveBadge) return;
    saveBadge.textContent = text;
    saveBadge.classList.toggle('dirty', dirty);
  }

  function updateCounts() {
    if (countProjects) countProjects.textContent = String(state.projects.length);
    if (countInquiries) countInquiries.textContent = String(state.inquiries.length);
  }

  function renderAll() {
    updateCounts();
    renderProjects();
    renderInquiries();
    populateSettings();
  }

  /* ==================== TABS ==================== */
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        const match = panel.id === `tab-${target}`;
        panel.hidden = !match;
        panel.classList.toggle('active', match);
      });
    });
  });

  /* ==================== PROJECTS CRUD ==================== */
  const projectsList = document.getElementById('projects-list');
  const projectEditor = document.getElementById('project-editor');
  const projectForm = document.getElementById('project-form');
  const editorTitle = document.getElementById('editor-title');
  const editorPreviewImg = document.getElementById('editor-preview-img');
  const editorFile = document.getElementById('editor-file');
  const editorClose = document.getElementById('editor-close');
  const editorDelete = document.getElementById('editor-delete');

  function renumberProjects() {
    state.projects.forEach((p, idx) => {
      p.id = idx + 1;
      p.number = String(idx + 1).padStart(2, '0');
    });
  }

  function renderProjects() {
    if (!projectsList) return;
    if (!state.projects.length) {
      projectsList.innerHTML = '<div class="empty-state">NO PROJECTS YET. CLICK "+ ADD PROJECT".</div>';
      return;
    }

    projectsList.innerHTML = '';
    state.projects.forEach((p, idx) => {
      const card = document.createElement('article');
      card.className = 'proj-card';
      card.innerHTML = `
        <div class="proj-thumb">
          <img src="${escapeAttr(p.image || 'assets/stamp-texture.jpg')}" alt="${escapeAttr(p.title)}" />
          <span class="proj-num">${escapeHtml(p.number || String(idx + 1).padStart(2, '0'))}</span>
        </div>
        <div class="proj-body">
          <h3 class="proj-title">${escapeHtml(p.title)}</h3>
          <p class="proj-meta">${escapeHtml(p.category || 'PROJECT')} · ${escapeHtml(p.year || '')}</p>
          <div class="proj-actions">
            <div class="order-btns">
              <button class="btn btn-sm" data-move="-1" type="button" ${idx === 0 ? 'disabled' : ''}>←</button>
              <button class="btn btn-sm" data-move="1" type="button" ${idx === state.projects.length - 1 ? 'disabled' : ''}>→</button>
            </div>
            <button class="btn btn-sm btn-accent" data-edit type="button">EDIT</button>
          </div>
        </div>
      `;

      card.querySelector('[data-edit]').addEventListener('click', () => openProjectEditor(idx));
      card.querySelectorAll('[data-move]').forEach((moveBtn) => {
        moveBtn.addEventListener('click', () => {
          const delta = Number(moveBtn.dataset.move);
          const swapIdx = idx + delta;
          if (swapIdx < 0 || swapIdx >= state.projects.length) return;
          const temp = state.projects[idx];
          state.projects[idx] = state.projects[swapIdx];
          state.projects[swapIdx] = temp;
          renumberProjects();
          persist();
          renderProjects();
        });
      });

      projectsList.appendChild(card);
    });
  }

  function openProjectEditor(idx = null) {
    editingProjectIdx = idx;
    const isNew = idx === null;
    const p = isNew
      ? {
          title: '',
          category: 'GRAPHIC DESIGN',
          year: String(new Date().getFullYear()),
          behanceUrl: 'https://www.behance.net/dheeemannn',
          image: 'assets/stamp-texture.jpg',
          description: ''
        }
      : state.projects[idx];

    editorTitle.textContent = isNew ? 'ADD PROJECT' : `EDIT PROJECT #${p.number}`;
    projectForm.title.value = p.title || '';
    projectForm.category.value = p.category || '';
    projectForm.year.value = p.year || '';
    projectForm.behanceUrl.value = p.behanceUrl || '';
    projectForm.image.value = p.image || '';
    projectForm.description.value = p.description || '';
    editorPreviewImg.src = p.image || 'assets/stamp-texture.jpg';
    editorDelete.hidden = isNew;
    projectEditor.hidden = false;
  }

  function closeProjectEditor() {
    projectEditor.hidden = true;
    editingProjectIdx = null;
  }

  document.getElementById('add-project-btn')?.addEventListener('click', () => openProjectEditor(null));
  editorClose?.addEventListener('click', closeProjectEditor);
  projectForm.image.addEventListener('input', () => {
    editorPreviewImg.src = projectForm.image.value.trim() || 'assets/stamp-texture.jpg';
  });

  editorFile?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      projectForm.image.value = String(reader.result || '');
      editorPreviewImg.src = projectForm.image.value;
    };
    reader.readAsDataURL(file);
  });

  projectForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const updated = {
      title: projectForm.title.value.trim().toUpperCase(),
      category: projectForm.category.value.trim().toUpperCase(),
      year: projectForm.year.value.trim(),
      behanceUrl: projectForm.behanceUrl.value.trim(),
      image: projectForm.image.value.trim() || 'assets/stamp-texture.jpg',
      description: projectForm.description.value.trim()
    };

    if (editingProjectIdx === null) {
      state.projects.push(updated);
    } else {
      state.projects[editingProjectIdx] = { ...state.projects[editingProjectIdx], ...updated };
    }

    renumberProjects();
    persist();
    renderProjects();
    closeProjectEditor();
  });

  editorDelete?.addEventListener('click', () => {
    if (editingProjectIdx === null) return;
    if (!confirm('Delete this project from your portfolio?')) return;
    state.projects.splice(editingProjectIdx, 1);
    renumberProjects();
    persist();
    renderProjects();
    closeProjectEditor();
  });

  /* ==================== INQUIRIES (CRM) ==================== */
  const inquiriesList = document.getElementById('inquiries-list');
  const leadEditor = document.getElementById('lead-editor');
  const leadForm = document.getElementById('lead-form');

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeLeadFilter = btn.dataset.status;
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderInquiries();
    });
  });

  function renderInquiries() {
    if (!inquiriesList) return;
    const filtered = state.inquiries.filter(
      (inq) => activeLeadFilter === 'ALL' || inq.status === activeLeadFilter
    );

    if (!filtered.length) {
      inquiriesList.innerHTML =
        '<div class="empty-state">NO INQUIRIES YET. SUBMISSIONS FROM THE CONTACT FORM APPEAR HERE.</div>';
      return;
    }

    inquiriesList.innerHTML = '';
    filtered.forEach((inq) => {
      const card = document.createElement('article');
      card.className = 'lead-card';
      card.innerHTML = `
        <div>
          <h3 class="lead-name">${escapeHtml(inq.name)}</h3>
          <p class="lead-meta">${escapeHtml(inq.email)} · ${escapeHtml(inq.createdAt || '')}</p>
          <p>${escapeHtml(inq.message)}</p>
          <textarea class="lead-notes" rows="2" placeholder="Private CRM notes...">${escapeHtml(inq.notes || '')}</textarea>
        </div>
        <div class="lead-controls">
          <select aria-label="Lead status">
            ${['NEW', 'IN PROGRESS', 'REPLIED', 'ARCHIVED']
              .map((s) => `<option value="${s}" ${inq.status === s ? 'selected' : ''}>${s}</option>`)
              .join('')}
          </select>
          <button class="btn btn-sm btn-danger" type="button">DELETE</button>
        </div>
      `;

      card.querySelector('select').addEventListener('change', (e) => {
        inq.status = e.target.value;
        persist();
        renderInquiries();
      });

      card.querySelector('.lead-notes').addEventListener('change', (e) => {
        inq.notes = e.target.value;
        persist();
      });

      card.querySelector('.btn-danger').addEventListener('click', () => {
        if (!confirm('Delete this inquiry?')) return;
        state.inquiries = state.inquiries.filter((x) => x.id !== inq.id);
        persist();
        renderInquiries();
      });

      inquiriesList.appendChild(card);
    });
  }

  document.getElementById('add-inquiry-btn')?.addEventListener('click', () => {
    leadForm.reset();
    leadEditor.hidden = false;
  });
  document.getElementById('lead-close')?.addEventListener('click', () => {
    leadEditor.hidden = true;
  });

  leadForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    state.inquiries.unshift({
      id: Date.now(),
      name: leadForm.name.value.trim(),
      email: leadForm.email.value.trim(),
      message: leadForm.message.value.trim(),
      status: leadForm.status.value,
      notes: '',
      createdAt: new Date().toLocaleDateString('en-IN')
    });
    persist();
    renderInquiries();
    leadEditor.hidden = true;
  });

  /* ==================== SETTINGS ==================== */
  const settingsForm = document.getElementById('settings-form');
  const settingsFeedback = document.getElementById('settings-feedback');

  function populateSettings() {
    if (!settingsForm) return;
    const s = state.settings;
    ['name', 'location', 'age', 'sex', 'email', 'listenbrainzUsername', 'behanceLabel', 'behanceUrl', 'instagramLabel', 'instagramUrl', 'linkedinLabel', 'linkedinUrl', 'bio'].forEach((key) => {
      if (settingsForm[key]) settingsForm[key].value = s[key] || '';
    });
    settingsForm.commissionOpen.checked = s.commissionOpen !== false;
    settingsForm.tracks.value = (state.tracks || []).join('\n');
  }

  settingsForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    ['name', 'location', 'age', 'sex', 'email', 'listenbrainzUsername', 'behanceLabel', 'behanceUrl', 'instagramLabel', 'instagramUrl', 'linkedinLabel', 'linkedinUrl', 'bio'].forEach((key) => {
      if (settingsForm[key]) state.settings[key] = settingsForm[key].value.trim();
    });
    state.settings.commissionOpen = settingsForm.commissionOpen.checked;
    state.tracks = settingsForm.tracks.value
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    persist();
    if (settingsFeedback) {
      settingsFeedback.textContent = 'SETTINGS SAVED LOCALLY. EXPORT DATA.JSON TO PUBLISH.';
      setTimeout(() => { settingsFeedback.textContent = ''; }, 3500);
    }
  });

  /* ==================== EXPORT / IMPORT / RESET ==================== */
  function exportDataJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  document.getElementById('export-btn')?.addEventListener('click', exportDataJson);
  document.getElementById('export-btn-2')?.addEventListener('click', exportDataJson);

  document.getElementById('import-input')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    const fb = document.getElementById('import-feedback');
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed.projects || !Array.isArray(parsed.projects)) throw new Error('Invalid format');
        state = {
          settings: parsed.settings || state.settings,
          tracks: Array.isArray(parsed.tracks) ? parsed.tracks : state.tracks,
          projects: parsed.projects,
          inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : []
        };
        persist();
        renderAll();
        if (fb) fb.textContent = 'IMPORTED SUCCESSFULLY.';
      } catch {
        if (fb) fb.textContent = 'INVALID DATA.JSON FILE.';
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('reset-btn')?.addEventListener('click', () => {
    if (!confirm('Discard local browser draft and reload from hosted data.json?')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(INQUIRIES_KEY);
    loadData();
  });

  /* ==================== HELPERS ==================== */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, '&#39;');
  }

  /* ==================== CLOUD SYNC (NETLIFY FUNCTIONS + BLOBS) ==================== */
  const cloudLoginBtn = document.getElementById('cloud-login-btn');
  const publishLiveBtn = document.getElementById('publish-live-btn');
  const cloudLoginModal = document.getElementById('cloud-login-modal');
  const cloudLoginForm = document.getElementById('cloud-login-form');
  const cloudLoginClose = document.getElementById('cloud-login-close');
  const cloudPasswordInput = document.getElementById('cloud-password-input');
  const cloudLoginFeedback = document.getElementById('cloud-login-feedback');

  function updateCloudUi() {
    if (publishLiveBtn) publishLiveBtn.hidden = !cloudConnected;
    if (cloudLoginBtn) {
      cloudLoginBtn.textContent = cloudConnected ? 'SYNC CLOUD' : 'CLOUD LOGIN';
    }
  }

  async function fetchCloudAdminData(pwd) {
    const res = await fetch('/api/admin', {
      headers: { 'x-admin-password': pwd },
      cache: 'no-store'
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  async function publishToCloud() {
    if (!cloudConnected || !cloudPassword) {
      if (cloudLoginModal) cloudLoginModal.hidden = false;
      return;
    }
    setBadge('PUBLISHING...', true);
    try {
      const res = await fetch('/api/admin', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': cloudPassword
        },
        body: JSON.stringify(state)
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      setBadge('LIVE SYNCED', false);
    } catch (err) {
      setBadge('PUBLISH ERROR', true);
      alert(`Could not publish live: ${err.message}`);
    }
  }

  cloudLoginBtn?.addEventListener('click', async () => {
    if (cloudConnected && cloudPassword) {
      setBadge('SYNCING...', true);
      try {
        const data = await fetchCloudAdminData(cloudPassword);
        state = {
          settings: data.settings || state.settings,
          tracks: Array.isArray(data.tracks) ? data.tracks : state.tracks,
          projects: Array.isArray(data.projects) ? data.projects : state.projects,
          inquiries: Array.isArray(data.inquiries) ? data.inquiries : state.inquiries
        };
        persist(false);
        setBadge('LIVE SYNCED', false);
        renderAll();
      } catch (err) {
        setBadge('AUTH ERROR', true);
        alert(`Sync failed: ${err.message}`);
      }
      return;
    }
    if (cloudLoginFeedback) cloudLoginFeedback.textContent = '';
    if (cloudLoginModal) cloudLoginModal.hidden = false;
  });

  cloudLoginClose?.addEventListener('click', () => {
    if (cloudLoginModal) cloudLoginModal.hidden = true;
  });

  cloudLoginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = cloudPasswordInput.value;
    if (cloudLoginFeedback) cloudLoginFeedback.textContent = 'CONNECTING...';
    try {
      const data = await fetchCloudAdminData(pwd);
      cloudPassword = pwd;
      cloudConnected = true;
      sessionStorage.setItem(SESSION_PWD_KEY, pwd);
      state = {
        settings: data.settings || state.settings,
        tracks: Array.isArray(data.tracks) ? data.tracks : state.tracks,
        projects: Array.isArray(data.projects) ? data.projects : state.projects,
        inquiries: Array.isArray(data.inquiries) ? data.inquiries : []
      };
      persist(false);
      updateCloudUi();
      setBadge('LIVE SYNCED', false);
      renderAll();
      cloudPasswordInput.value = '';
      if (cloudLoginModal) cloudLoginModal.hidden = true;
    } catch (err) {
      if (cloudLoginFeedback) cloudLoginFeedback.textContent = `ERROR: ${err.message}`;
    }
  });

  publishLiveBtn?.addEventListener('click', publishToCloud);

  // Auto-connect silently if password already in current tab session
  if (cloudPassword && window.location.protocol !== 'file:') {
    fetchCloudAdminData(cloudPassword)
      .then((data) => {
        cloudConnected = true;
        state = {
          settings: data.settings || state.settings,
          tracks: Array.isArray(data.tracks) ? data.tracks : state.tracks,
          projects: Array.isArray(data.projects) ? data.projects : state.projects,
          inquiries: Array.isArray(data.inquiries) ? data.inquiries : []
        };
        persist(false);
        updateCloudUi();
        setBadge('LIVE SYNCED', false);
        renderAll();
      })
      .catch(() => {
        sessionStorage.removeItem(SESSION_PWD_KEY);
        cloudPassword = '';
      });
  }

  loadData();
})();
