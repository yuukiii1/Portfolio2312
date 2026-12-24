(() => {
  'use strict';

  const STORAGE_KEY = 'dheeman_portfolio_data_v2';
  const SESSION_PWD_KEY = 'dheeman_admin_pwd';

  let cloudPassword = sessionStorage.getItem(SESSION_PWD_KEY) || '';
  let cloudConnected = false;

  let state = {
    settings: {},
    projects: []
  };

  let editingProjectIdx = null;

  const saveBadge = document.getElementById('save-badge');
  const countProjects = document.getElementById('count-projects');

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

    state = {
      settings: localData?.settings || base?.settings || {
        name: 'DHEEMAN SHRIVASTAV',
        location: 'JPR/DEL, IN',
        commissionOpen: true,
        resumeUrl: 'Dheeman_Resume+COV_2026.pdf',
        age: '23',
        sex: 'MALE',
        bio: '',
        email: 'hello@dheemanshrivastav.com',
        behanceUrl: 'https://www.behance.net/dheeemannn'
      },
      projects: localData?.projects || base?.projects || []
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
  }

  function renderAll() {
    updateCounts();
    renderProjects();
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

  function compressImageFile(file, maxWidth = 900, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(String(reader.result || ''));
        img.onload = () => {
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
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
          <div class="proj-cover-actions">
            <label class="proj-cover-btn" title="Upload a new cover photo directly">
              CHANGE COVER
              <input type="file" accept="image/*" data-quick-cover hidden />
            </label>
            <button class="proj-cover-btn proj-cover-remove" data-remove-cover type="button" title="Reset to default placeholder">
              REMOVE
            </button>
          </div>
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

      const quickInput = card.querySelector('[data-quick-cover]');
      quickInput?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const imgEl = card.querySelector('.proj-thumb img');
        try {
          const dataUrl = await compressImageFile(file);
          state.projects[idx].image = dataUrl;
          if (imgEl) imgEl.src = dataUrl;
          persist();
        } catch (err) {
          alert(err.message);
        } finally {
          quickInput.value = '';
        }
      });

      card.querySelector('[data-remove-cover]')?.addEventListener('click', () => {
        state.projects[idx].image = 'assets/stamp-texture.jpg';
        const imgEl = card.querySelector('.proj-thumb img');
        if (imgEl) imgEl.src = 'assets/stamp-texture.jpg';
        persist();
      });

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

  document.getElementById('editor-remove-cover')?.addEventListener('click', () => {
    projectForm.image.value = 'assets/stamp-texture.jpg';
    editorPreviewImg.src = 'assets/stamp-texture.jpg';
  });

  editorFile?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      projectForm.image.value = dataUrl;
      editorPreviewImg.src = dataUrl;
    } catch (err) {
      alert(err.message);
    } finally {
      editorFile.value = '';
    }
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

  /* ==================== SETTINGS ==================== */
  const settingsForm = document.getElementById('settings-form');
  const settingsFeedback = document.getElementById('settings-feedback');

  function populateSettings() {
    if (!settingsForm) return;
    const s = state.settings;
    ['name', 'location', 'age', 'sex', 'email', 'resumeUrl', 'behanceLabel', 'behanceUrl', 'instagramLabel', 'instagramUrl', 'linkedinLabel', 'linkedinUrl', 'bio'].forEach((key) => {
      if (settingsForm[key]) settingsForm[key].value = s[key] || '';
    });
    settingsForm.commissionOpen.checked = s.commissionOpen !== false;
  }

  settingsForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    ['name', 'location', 'age', 'sex', 'email', 'resumeUrl', 'behanceLabel', 'behanceUrl', 'instagramLabel', 'instagramUrl', 'linkedinLabel', 'linkedinUrl', 'bio'].forEach((key) => {
      if (settingsForm[key]) state.settings[key] = settingsForm[key].value.trim();
    });
    state.settings.commissionOpen = settingsForm.commissionOpen.checked;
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
          projects: parsed.projects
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

  /* ==================== AUTH GATE & CLOUD SYNC ==================== */
  const authGate = document.getElementById('auth-gate');
  const adminApp = document.getElementById('admin-app');
  const authGateForm = document.getElementById('auth-gate-form');
  const authPasswordInput = document.getElementById('auth-password-input');
  const authFeedback = document.getElementById('auth-feedback');
  const authSubmitBtn = document.getElementById('auth-submit-btn');
  const cloudLoginBtn = document.getElementById('cloud-login-btn');
  const publishLiveBtn = document.getElementById('publish-live-btn');
  const lockBtn = document.getElementById('lock-btn');

  function unlockAdmin(pwd, data) {
    cloudPassword = pwd;
    cloudConnected = true;
    sessionStorage.setItem(SESSION_PWD_KEY, pwd);
    state = {
      settings: data.settings || {},
      projects: Array.isArray(data.projects) ? data.projects : []
    };
    persist(false);
    setBadge('LIVE SYNCED', false);
    if (authGate) authGate.hidden = true;
    if (adminApp) adminApp.hidden = false;
    document.title = 'Admin / CRM — Dheeman Shrivastav';
    renderAll();
  }

  function lockAdmin() {
    cloudPassword = '';
    cloudConnected = false;
    sessionStorage.removeItem(SESSION_PWD_KEY);
    state = { settings: {}, projects: [] };
    if (adminApp) adminApp.hidden = true;
    if (authGate) authGate.hidden = false;
    if (authPasswordInput) authPasswordInput.value = '';
    if (authFeedback) authFeedback.textContent = '';
    document.title = 'Admin Locked — Dheeman Shrivastav';
  }

  const PRANK_URL = 'https://www.youtube.com/watch?v=FiARsQSlzDc';

  async function fetchCloudAdminData(pwd) {
    const res = await fetch('/api/admin', {
      headers: { 'x-admin-password': pwd },
      cache: 'no-store'
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const error = new Error(err.error || `HTTP ${res.status}`);
      error.status = res.status;
      throw error;
    }
    return res.json();
  }

  async function publishToCloud() {
    if (!cloudConnected || !cloudPassword) {
      lockAdmin();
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
        if (res.status === 401) {
          lockAdmin();
          if (authFeedback) authFeedback.textContent = 'SESSION EXPIRED. PLEASE UNLOCK AGAIN.';
          return;
        }
        const err = await res.json().catch(() => ({}));
        const reason = err.details ? `${err.error}: ${err.details}` : err.error;
        throw new Error(reason || `HTTP ${res.status}`);
      }
      setBadge('LIVE SYNCED', false);
    } catch (err) {
      setBadge('PUBLISH ERROR', true);
      alert(`Could not publish live: ${err.message}`);
    }
  }

  authGateForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (window.location.protocol === 'file:') {
      if (authFeedback) {
        authFeedback.textContent = 'HOST ON NETLIFY TO VERIFY ADMIN_PASSWORD.';
      }
      return;
    }
    const pwd = authPasswordInput.value;
    if (authFeedback) authFeedback.textContent = 'VERIFYING...';
    if (authSubmitBtn) authSubmitBtn.disabled = true;
    try {
      const data = await fetchCloudAdminData(pwd);
      unlockAdmin(pwd, data);
    } catch (err) {
      if (err.status === 401) {
        if (authFeedback) authFeedback.textContent = 'ACCESS DENIED. REDIRECTING...';
        window.location.replace(PRANK_URL);
        return;
      }
      if (authFeedback) authFeedback.textContent = `ACCESS DENIED: ${err.message}`;
      if (authPasswordInput) authPasswordInput.select();
    } finally {
      if (authSubmitBtn) authSubmitBtn.disabled = false;
    }
  });

  cloudLoginBtn?.addEventListener('click', async () => {
    if (!cloudConnected || !cloudPassword) {
      lockAdmin();
      return;
    }
    setBadge('SYNCING...', true);
    try {
      const data = await fetchCloudAdminData(cloudPassword);
      unlockAdmin(cloudPassword, data);
    } catch (err) {
      setBadge('AUTH ERROR', true);
      alert(`Sync failed: ${err.message}`);
    }
  });

  publishLiveBtn?.addEventListener('click', publishToCloud);
  lockBtn?.addEventListener('click', lockAdmin);

  // Stay locked by default; only auto-unlock if current tab session passes server check
  if (cloudPassword && window.location.protocol !== 'file:') {
    fetchCloudAdminData(cloudPassword)
      .then((data) => unlockAdmin(cloudPassword, data))
      .catch(() => lockAdmin());
  } else {
    lockAdmin();
  }
})();
