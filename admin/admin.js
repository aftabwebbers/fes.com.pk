/**
 * Falcon English School — Admin Dashboard Controller
 * Full CRUD, Image Uploader, Live Sync, and Inquiries Management
 */

(function () {
  'use strict';

  // Check if opened via file:// protocol
  if (window.location.protocol === 'file:') {
    document.addEventListener('DOMContentLoaded', () => {
      const banner = document.createElement('div');
      banner.style.cssText = 'position:fixed; top:0; left:0; right:0; background:#DC2626; color:#FFF; padding:16px 24px; z-index:999999; font-size:15px; text-align:center; box-shadow:0 4px 12px rgba(0,0,0,0.3);';
      banner.innerHTML = '<strong>⚠️ توجہ فرمائیں:</strong> آپ نے ایڈمن فائل کو فولڈر سے ڈائریکٹ کھولا ہے۔ ایڈمن ڈیش بورڈ چلانے کے لیے براؤزر میں <a href="http://localhost:3000/admin" style="color:#FDE047; font-weight:bold; text-decoration:underline;">http://localhost:3000/admin</a> کھولیں یا فولڈر میں موجود <strong>start-server.bat</strong> پر ڈبل کلک کریں۔';
      document.body.prepend(banner);
    });
  }

  let siteData = null;
  let inquiriesList = [];
  let currentModalAction = null; // { type, mode: 'add'|'edit', index, id }

  // DOM Elements
  const loginScreen = document.getElementById('login-screen');
  const appContainer = document.getElementById('app-container');
  const loginForm = document.getElementById('login-form');
  const btnLogout = document.getElementById('btn-logout');
  const btnGlobalSave = document.getElementById('btn-global-save');
  const saveStatus = document.getElementById('save-status');

  // Modal Elements
  const crudModal = document.getElementById('crud-modal');
  const crudModalTitle = document.getElementById('crud-modal-title');
  const crudModalFields = document.getElementById('crud-modal-fields');
  const crudModalForm = document.getElementById('crud-modal-form');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnCancelModal = document.getElementById('btn-cancel-modal');

  // Helper: Check if response is JSON from Node API
  function isApiJson(res) {
    const ct = (res && res.headers && res.headers.get('content-type')) || '';
    return ct.includes('application/json');
  }

  // Helper: Resolve image path cleanly (handles relative paths, root paths, URLs, and Data URLs)
  function resolveImgSrc(url, fallback = '/assets/images/hero-campus.jpg') {
    if (!url) return fallback;
    if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/')) {
      return url;
    }
    return '/' + url;
  }

  // Helper: Resize/compress image to Data URL for static cloud hosting fallback
  function compressImageToDataUrl(file, maxWidth = 1200, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function getStoredCredentials() {
    try {
      const raw = localStorage.getItem('fes_admin_creds');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.username && parsed.password) return parsed;
      }
    } catch (e) {}
    return { username: 'admin', password: 'kamran123' };
  }

  // ================= 1. AUTHENTICATION =================
  function checkAuth() {
    const token = sessionStorage.getItem('fes_admin_token') || localStorage.getItem('fes_admin_token');
    if (token) {
      loginScreen.style.display = 'none';
      appContainer.style.display = 'flex';
      initDashboard();
    } else {
      loginScreen.style.display = 'flex';
      appContainer.style.display = 'none';
    }
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    const completeLogin = (token) => {
      sessionStorage.setItem('fes_admin_token', token);
      loginScreen.style.display = 'none';
      appContainer.style.display = 'flex';
      initDashboard();
      showToast('Welcome to Falcon School CMS!');
    };

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (isApiJson(res)) {
        const data = await res.json();
        if (data.success) {
          return completeLogin(data.token);
        } else {
          alert(data.error || 'Invalid username or password');
          return;
        }
      }
    } catch (err) {
      // Fall through to static/cloud login check when Node backend is not present
    }

    // Static / Vercel hosting login validation
    const creds = getStoredCredentials();
    if (username === creds.username && password === creds.password) {
      completeLogin('fes_cloud_token_' + Date.now());
    } else {
      alert('Invalid username or password. Default password is kamran123.');
    }
  });

  btnLogout.addEventListener('click', () => {
    if (confirm('Are you sure you want to log out of the CMS?')) {
      sessionStorage.removeItem('fes_admin_token');
      localStorage.removeItem('fes_admin_token');
      checkAuth();
    }
  });

  // ================= 2. DASHBOARD INIT & DATA FETCH =================
  async function initDashboard() {
    await fetchContent();
    await fetchInquiries();
    initTabNavigation();
    initImageUploaders();
    initCrudButtons();

    // Live sync across tabs when a visitor submits an inquiry in static/Vercel mode
    window.addEventListener('storage', (e) => {
      if (e.key === 'fes_inquiries') {
        fetchInquiries();
        showToast('New admission inquiry received!');
      }
    });
  }

  async function fetchContent() {
    try {
      const res = await fetch('/api/content?t=' + Date.now());
      if (res.ok && isApiJson(res)) {
        siteData = await res.json();
        populateAllSections();
        updateOverviewStats();
        return;
      }
    } catch (err) {}

    // Fallback for Vercel / static hosting: check localStorage first, then /data/site-content.json
    try {
      const savedLocal = localStorage.getItem('fes_site_content');
      if (savedLocal) {
        siteData = JSON.parse(savedLocal);
        populateAllSections();
        updateOverviewStats();
        if (saveStatus) {
          saveStatus.innerHTML = `<span style="color: var(--success);">● Live Browser Edits Loaded</span>`;
        }
        return;
      }

      const fallbackRes = await fetch('/data/site-content.json?t=' + Date.now());
      if (fallbackRes.ok) {
        siteData = await fallbackRes.json();
        populateAllSections();
        updateOverviewStats();
      } else {
        showToast('Error loading site data', true);
      }
    } catch (err) {
      console.error(err);
      showToast('Connection error fetching content', true);
    }
  }

  async function fetchInquiries() {
    try {
      const res = await fetch('/api/inquiries?t=' + Date.now());
      if (res.ok && isApiJson(res)) {
        inquiriesList = await res.json();
        renderInquiriesTable();
        updateOverviewStats();
        return;
      }
    } catch (err) {}

    // Static fallback
    try {
      const savedInq = localStorage.getItem('fes_inquiries');
      if (savedInq) {
        inquiriesList = JSON.parse(savedInq);
      } else {
        const res = await fetch('/data/inquiries.json?t=' + Date.now());
        if (res.ok) {
          inquiriesList = await res.json();
          localStorage.setItem('fes_inquiries', JSON.stringify(inquiriesList));
        }
      }
      renderInquiriesTable();
      updateOverviewStats();
    } catch (err) {
      console.warn('Inquiries load failed:', err);
    }
  }

  // ================= 3. POPULATE FORM FIELDS FROM DATA =================
  function populateAllSections() {
    if (!siteData) return;

    // General
    const g = siteData.general || {};
    setVal('gen-school-name', g.schoolName);
    setVal('gen-tagline', g.tagline);
    setVal('gen-phone', g.phone);
    setVal('gen-admin-helpline', g.adminHelpline);
    setVal('gen-email', g.email);
    setVal('gen-address', g.address);
    setVal('gen-visiting-hours', g.visitingHours);
    setVal('gen-coordinates', g.coordinates);
    setVal('gen-maps-url', g.mapsUrl);
    setVal('gen-directions-url', g.mapsDirectionsUrl);
    setVal('val-gen-logo', g.logo || 'assets/images/real-logo.png');
    setSrc('preview-gen-logo', resolveImgSrc(g.logo, '/assets/images/real-logo.png'));

    // Hero
    const h = siteData.hero || {};
    setVal('hero-badge', h.badge);
    setVal('hero-heading', h.heading);
    setVal('hero-desc', h.description);
    setVal('hero-btn1-text', h.btn1Text);
    setVal('hero-btn1-link', h.btn1Link);
    setVal('hero-btn2-text', h.btn2Text);
    setVal('hero-btn2-link', h.btn2Link);
    setVal('hero-card1-title', h.card1Title);
    setVal('hero-card1-desc', h.card1Desc);
    setVal('hero-card2-title', h.card2Title);
    setVal('hero-card2-desc', h.card2Desc);
    setVal('val-hero-bg', h.bgImage);
    setSrc('preview-hero-bg', resolveImgSrc(h.bgImage, '/assets/images/hero-campus.jpg'));

    // About
    const a = siteData.about || {};
    setVal('about-heading', a.heading);
    setVal('about-lead', a.lead);
    setVal('about-p1', a.paragraph1);
    setVal('about-p2', a.paragraph2);
    setVal('val-about-img', a.image);
    setSrc('preview-about-img', resolveImgSrc(a.image, '/assets/images/about-img.png'));

    // Leadership
    const l = siteData.leadership || {};
    if (l.principal) {
      setVal('ldr-p-name', l.principal.name);
      setVal('ldr-p-title', l.principal.title);
      setVal('ldr-p-spec', l.principal.specialization);
      setVal('ldr-p-desc', l.principal.description);
      setVal('val-principal-img', l.principal.image);
      setSrc('preview-principal-img', resolveImgSrc(l.principal.image, '/assets/images/leadership/principal-hq.png'));
    }
    if (l.director) {
      setVal('ldr-d-name', l.director.name);
      setVal('ldr-d-title', l.director.title);
      setVal('ldr-d-spec', l.director.specialization);
      setVal('ldr-d-desc', l.director.description);
      setVal('val-director-img', l.director.image);
      setSrc('preview-director-img', resolveImgSrc(l.director.image, '/assets/images/leadership/director-hq.png'));
    }

    // Admissions
    const adm = siteData.admissions || {};
    setVal('adm-heading', adm.heading);
    setVal('adm-desc', adm.description);
    setVal('adm-helpline', adm.helpline);
    if (Array.isArray(adm.requiredDocs)) {
      setVal('adm-docs-input', adm.requiredDocs.join(', '));
    }

    // Location
    setVal('loc-address', g.address);
    setVal('loc-embed-url', g.mapsEmbedUrl);
    const mapFrame = document.getElementById('preview-map-frame');
    if (mapFrame && g.mapsEmbedUrl) mapFrame.src = g.mapsEmbedUrl;

    // Render Arrays
    renderFacilities();
    renderAcademics();
    renderReviews();
    renderGallery();
    renderEvents();
  }

  function setVal(id, val) {
    const el = document.getElementById(id);
    if (el && val !== undefined) el.value = val;
  }
  function setSrc(id, src) {
    const el = document.getElementById(id);
    if (el && src) el.src = src;
  }

  // ================= 4. TAB NAVIGATION =================
  function initTabNavigation() {
    const navBtns = document.querySelectorAll('.sidebar-nav .nav-btn');
    const panes = document.querySelectorAll('.tab-pane');
    const pageHeading = document.getElementById('page-heading');
    const pageSubheading = document.getElementById('page-subheading');

    const titles = {
      'tab-overview': ['Dashboard Overview', 'Manage all dynamic content and inquiries for Falcon English School'],
      'tab-inquiries': ['Admissions Inquiries Inbox', 'View and respond to inquiries submitted by prospective parents'],
      'tab-general': ['General & Brand Settings', 'School name, motto, official contacts, address, and logo'],
      'tab-hero': ['Homepage Hero Banner', 'First impression banner, headlines, buttons, and campus photo'],
      'tab-about': ['About Falcon School', 'School mission, introduction, and educational pillars'],
      'tab-leadership': ['School Leadership', 'Principal & Director profiles, specializations, and photographs'],
      'tab-facilities': ['Campus Facilities', 'Add, edit, or delete facility cards, images, and VIP amenity tags'],
      'tab-academics': ['Academic Programs', 'Curriculum offerings that scroll horizontally on the homepage'],
      'tab-reviews': ['Parents & Students Reviews', 'Testimonials displayed in the corner-to-corner review slider'],
      'tab-gallery': ['School Photo Gallery', 'Manage campus, classroom, lab, and event photo albums'],
      'tab-events': ['School Events & Activities', 'Upcoming academic ceremonies, sports, and exhibitions'],
      'tab-admissions': ['Admissions Configuration', 'Enrollment steps, requirements, checklist, and helpline'],
      'tab-location': ['Campus Location & Timings', 'Google Maps link, interactive embed, and visiting hours'],
      'tab-system': ['System Backups & Security', 'Download full site backup JSON, restore, or change admin password']
    };

    navBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-tab');
        switchTab(targetId);
      });
    });

    // Jump buttons
    document.querySelectorAll('.btn-jump').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-target');
        switchTab(target);
      });
    });

    function switchTab(targetId) {
      navBtns.forEach(b => b.classList.remove('active'));
      const activeBtn = document.querySelector(`.sidebar-nav .nav-btn[data-tab="${targetId}"]`);
      if (activeBtn) activeBtn.classList.add('active');

      panes.forEach(p => p.classList.remove('active'));
      const activePane = document.getElementById(targetId);
      if (activePane) activePane.classList.add('active');

      if (titles[targetId]) {
        pageHeading.textContent = titles[targetId][0];
        pageSubheading.textContent = titles[targetId][1];
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // ================= 5. RENDER FACILITIES CRUD =================
  function renderFacilities() {
    const container = document.getElementById('facilities-crud-list');
    if (!container || !siteData.facilities) return;

    container.innerHTML = siteData.facilities.map((fac, idx) => `
      <div class="crud-card">
        <img src="${resolveImgSrc(fac.image)}" alt="${fac.title}" class="crud-card-img" onerror="this.src='/assets/images/hero-campus.jpg'">
        <div class="crud-card-body">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span class="badge badge-teal">${fac.categoryLabel || fac.category}</span>
            <span style="font-size: 0.72rem; color: #D97706; font-weight: 700;">${fac.vipTag || 'VIP'}</span>
          </div>
          <h4 class="crud-card-title">${fac.title}</h4>
          <p class="crud-card-desc">${fac.description}</p>
          <div class="crud-card-footer">
            <button class="btn btn-outline btn-sm btn-edit-fac" data-index="${idx}">✏️ Edit</button>
            <button class="btn btn-danger btn-sm btn-del-fac" data-index="${idx}">🗑️ Delete</button>
          </div>
        </div>
      </div>
    `).join('');

    // Attach edit / delete
    container.querySelectorAll('.btn-edit-fac').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        openFacilityModal('edit', idx);
      });
    });

    container.querySelectorAll('.btn-del-fac').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        if (confirm(`Delete facility "${siteData.facilities[idx].title}"?`)) {
          siteData.facilities.splice(idx, 1);
          renderFacilities();
          saveSiteData('Facility deleted');
        }
      });
    });
  }

  // ================= 6. RENDER ACADEMIC PROGRAMS CRUD =================
  function renderAcademics() {
    const container = document.getElementById('academics-crud-list');
    if (!container || !siteData.academics) return;

    container.innerHTML = siteData.academics.map((prog, idx) => `
      <div class="crud-card">
        <div class="crud-card-body">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span class="badge badge-new">${prog.grade}</span>
            <span style="font-size: 0.75rem; color: var(--teal-primary); font-weight: 700;">Program #${idx + 1}</span>
          </div>
          <h4 class="crud-card-title">${prog.title}</h4>
          <p class="crud-card-desc">${prog.description}</p>
          <div class="crud-card-footer">
            <button class="btn btn-outline btn-sm btn-edit-prog" data-index="${idx}">✏️ Edit</button>
            <button class="btn btn-danger btn-sm btn-del-prog" data-index="${idx}">🗑️ Delete</button>
          </div>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('.btn-edit-prog').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        openProgramModal('edit', idx);
      });
    });

    container.querySelectorAll('.btn-del-prog').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        if (confirm(`Delete academic program "${siteData.academics[idx].title}"?`)) {
          siteData.academics.splice(idx, 1);
          renderAcademics();
          saveSiteData('Program deleted');
        }
      });
    });
  }

  // ================= 7. RENDER REVIEWS CRUD =================
  function renderReviews() {
    const container = document.getElementById('reviews-crud-list');
    if (!container || !siteData.reviews) return;

    container.innerHTML = siteData.reviews.map((rev, idx) => {
      const isParent = rev.type === 'parent';
      const badgeClass = isParent ? 'badge-teal' : 'badge-new';
      const badgeText = isParent ? 'Parent Review' : 'Student Review';
      const stars = '★'.repeat(rev.stars || 5);

      return `
        <div class="crud-card">
          <div class="crud-card-body">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span class="badge ${badgeClass}">${badgeText}</span>
              <span style="color: var(--warm-amber); font-weight: bold; font-size: 1rem;">${stars}</span>
            </div>
            <h4 class="crud-card-title" style="margin-bottom: 2px;">${rev.name}</h4>
            <div style="font-size: 0.78rem; color: var(--charcoal-muted); margin-bottom: 10px;">${rev.role}</div>
            <p class="crud-card-desc" style="font-style: italic;">"${rev.quote}"</p>
            <div class="crud-card-footer">
              <button class="btn btn-outline btn-sm btn-edit-rev" data-index="${idx}">✏️ Edit</button>
              <button class="btn btn-danger btn-sm btn-del-rev" data-index="${idx}">🗑️ Delete</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.btn-edit-rev').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        openReviewModal('edit', idx);
      });
    });

    container.querySelectorAll('.btn-del-rev').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        if (confirm(`Delete review from "${siteData.reviews[idx].name}"?`)) {
          siteData.reviews.splice(idx, 1);
          renderReviews();
          saveSiteData('Review deleted');
        }
      });
    });
  }

  // ================= 8. RENDER GALLERY CRUD =================
  function renderGallery() {
    const container = document.getElementById('gallery-crud-list');
    if (!container || !siteData.gallery) return;

    container.innerHTML = siteData.gallery.map((photo, idx) => {
      const thumbSrc = photo.mediaType === 'video' ? (photo.poster || '/assets/images/hero-campus.jpg') : photo.image;
      const videoBadge = photo.mediaType === 'video' ? '<span class="badge" style="background:#172A3A;color:#F4B942;margin-left:6px;">🎥 Video</span>' : '';
      return `
      <div class="crud-card">
        <img src="${resolveImgSrc(thumbSrc)}" alt="${photo.title}" class="crud-card-img" onerror="this.src='/assets/images/hero-campus.jpg'">
        <div class="crud-card-body">
          <div style="margin-bottom: 6px;">
            <span class="badge badge-teal">${photo.categoryLabel || photo.category}</span>${videoBadge}
          </div>
          <h4 class="crud-card-title">${photo.title}</h4>
          <div class="crud-card-footer" style="margin-top: auto;">
            <button class="btn btn-danger btn-sm btn-del-gal" data-index="${idx}" style="width: 100%;">🗑️ Delete Photo</button>
          </div>
        </div>
      </div>
    `;
    }).join('');

    container.querySelectorAll('.btn-del-gal').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        if (confirm(`Delete photo "${siteData.gallery[idx].title}"?`)) {
          siteData.gallery.splice(idx, 1);
          renderGallery();
          saveSiteData('Photo deleted');
        }
      });
    });
  }

  // ================= 9. RENDER EVENTS CRUD =================
  function renderEvents() {
    const container = document.getElementById('events-crud-list');
    if (!container || !siteData.events) return;

    container.innerHTML = siteData.events.map((evt, idx) => `
      <div class="crud-card">
        <img src="${resolveImgSrc(evt.image, '/assets/images/school-event.jpg')}" alt="${evt.title}" class="crud-card-img" onerror="this.src='/assets/images/school-event.jpg'">
        <div class="crud-card-body">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <span class="badge badge-enrolled">${evt.category || 'Event'}</span>
            <span style="font-size: 0.78rem; font-weight: 600; color: var(--teal-primary);">${evt.date}</span>
          </div>
          <h4 class="crud-card-title">${evt.title}</h4>
          <p class="crud-card-desc">${evt.description}</p>
          <div class="crud-card-footer">
            <button class="btn btn-outline btn-sm btn-edit-evt" data-index="${idx}">✏️ Edit</button>
            <button class="btn btn-danger btn-sm btn-del-evt" data-index="${idx}">🗑️ Delete</button>
          </div>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('.btn-edit-evt').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        openEventModal('edit', idx);
      });
    });

    container.querySelectorAll('.btn-del-evt').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-index'), 10);
        if (confirm(`Delete event "${siteData.events[idx].title}"?`)) {
          siteData.events.splice(idx, 1);
          renderEvents();
          saveSiteData('Event deleted');
        }
      });
    });
  }

  // ================= 10. RENDER INQUIRIES INBOX =================
  function renderInquiriesTable() {
    const tbody = document.getElementById('inquiries-list-tbody');
    const overviewTbody = document.querySelector('#overview-inquiries-table tbody');
    const filterStatus = document.getElementById('filter-inquiry-status')?.value || 'all';

    let filtered = inquiriesList;
    if (filterStatus !== 'all') {
      filtered = inquiriesList.filter(item => item.status === filterStatus);
    }

    // Update badge in sidebar
    const newCount = inquiriesList.filter(i => i.status === 'new').length;
    const badgeEl = document.getElementById('sidebar-inquiry-badge');
    if (badgeEl) badgeEl.textContent = newCount;

    // Overview Table
    if (overviewTbody) {
      if (inquiriesList.length === 0) {
        overviewTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--charcoal-muted); padding: 20px;">No admission inquiries yet.</td></tr>`;
      } else {
        overviewTbody.innerHTML = inquiriesList.slice(0, 5).map(inq => `
          <tr>
            <td>${formatDate(inq.timestamp)}</td>
            <td><strong>${inq.studentName}</strong></td>
            <td>${inq.parentName}</td>
            <td><span class="badge badge-teal">${inq.grade}</span></td>
            <td><a href="tel:${inq.phone}" style="color: var(--teal-primary); font-weight: 600;">${inq.phone}</a></td>
            <td>${getStatusBadge(inq.status)}</td>
          </tr>
        `).join('');
      }
    }

    // Full Inbox Table
    if (tbody) {
      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--charcoal-muted); padding: 30px;">No inquiries found matching selected filter.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered.map(inq => `
        <tr>
          <td><small>${formatDate(inq.timestamp)}</small></td>
          <td><strong>${inq.studentName}</strong></td>
          <td>${inq.parentName}</td>
          <td><span class="badge badge-teal">${inq.grade}</span></td>
          <td><a href="tel:${inq.phone}" style="color: var(--teal-primary); font-weight: 600;">${inq.phone}</a></td>
          <td style="max-width: 240px; font-size: 0.82rem;">${inq.message || '<em style="color:#AAA;">No message</em>'}</td>
          <td>${getStatusBadge(inq.status)}</td>
          <td>
            <div style="display: flex; gap: 6px;">
              <select class="form-control change-inq-status" data-id="${inq.id}" style="padding: 4px 8px; font-size: 0.78rem; width: auto;">
                <option value="new" ${inq.status === 'new' ? 'selected' : ''}>New</option>
                <option value="contacted" ${inq.status === 'contacted' ? 'selected' : ''}>Contacted</option>
                <option value="enrolled" ${inq.status === 'enrolled' ? 'selected' : ''}>Enrolled</option>
              </select>
              <button class="btn btn-danger btn-sm btn-del-inq" data-id="${inq.id}" title="Delete inquiry">🗑️</button>
            </div>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.change-inq-status').forEach(sel => {
        sel.addEventListener('change', async (e) => {
          const id = e.target.getAttribute('data-id');
          const status = e.target.value;
          await updateInquiryStatus(id, status);
        });
      });

      tbody.querySelectorAll('.btn-del-inq').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          if (confirm('Delete this inquiry record?')) {
            await deleteInquiry(id);
          }
        });
      });
    }
  }

  function getStatusBadge(status) {
    if (status === 'contacted') return `<span class="badge badge-contacted">Contacted</span>`;
    if (status === 'enrolled') return `<span class="badge badge-enrolled">Enrolled</span>`;
    return `<span class="badge badge-new">New / Pending</span>`;
  }

  function formatDate(iso) {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch(e) {
      return iso;
    }
  }

  async function updateInquiryStatus(id, status) {
    try {
      const res = await fetch('/api/inquiries/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'status', status })
      });
      if (res.ok && isApiJson(res)) {
        const item = inquiriesList.find(i => i.id === id);
        if (item) item.status = status;
        renderInquiriesTable();
        showToast('Inquiry status updated');
        return;
      }
    } catch (err) {}

    // Static fallback
    const item = inquiriesList.find(i => i.id === id);
    if (item) item.status = status;
    localStorage.setItem('fes_inquiries', JSON.stringify(inquiriesList));
    renderInquiriesTable();
    showToast('Inquiry status updated');
  }

  async function deleteInquiry(id) {
    try {
      const res = await fetch('/api/inquiries/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action: 'delete' })
      });
      if (res.ok && isApiJson(res)) {
        inquiriesList = inquiriesList.filter(i => i.id !== id);
        renderInquiriesTable();
        updateOverviewStats();
        showToast('Inquiry removed');
        return;
      }
    } catch (err) {}

    // Static fallback
    inquiriesList = inquiriesList.filter(i => i.id !== id);
    localStorage.setItem('fes_inquiries', JSON.stringify(inquiriesList));
    renderInquiriesTable();
    updateOverviewStats();
    showToast('Inquiry removed');
  }

  document.getElementById('filter-inquiry-status')?.addEventListener('change', renderInquiriesTable);
  document.getElementById('btn-refresh-inquiries')?.addEventListener('click', fetchInquiries);

  function updateOverviewStats() {
    const elInq = document.getElementById('stat-inquiries');
    const elFac = document.getElementById('stat-facilities');
    const elProg = document.getElementById('stat-programs');
    const elRev = document.getElementById('stat-reviews');
    const elPho = document.getElementById('stat-photos');

    if (elInq) elInq.textContent = inquiriesList.length;
    if (elFac && siteData?.facilities) elFac.textContent = siteData.facilities.length;
    if (elProg && siteData?.academics) elProg.textContent = siteData.academics.length;
    if (elRev && siteData?.reviews) elRev.textContent = siteData.reviews.length;
    if (elPho && siteData?.gallery) elPho.textContent = siteData.gallery.length;
  }

  // ================= 11. IMAGE UPLOAD HELPER =================
  function initImageUploaders() {
    // Connect upload trigger buttons to their hidden file inputs
    document.querySelectorAll('.btn-upload-trigger').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-target-input');
        const fileInput = document.getElementById(targetId);
        if (fileInput) fileInput.click();
      });
    });

    // Listen to changes on all image upload inputs
    document.querySelectorAll('.image-upload-input').forEach(input => {
      input.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const previewId = input.getAttribute('data-preview');
        const valFieldId = input.getAttribute('data-val-field');

        showToast('Uploading image... ⏳');

        try {
          const uploadedUrl = await uploadImageFile(file);
          if (previewId) {
            const previewImg = document.getElementById(previewId);
            if (previewImg) previewImg.src = resolveImgSrc(uploadedUrl);
          }
          if (valFieldId) {
            const valInput = document.getElementById(valFieldId);
            if (valInput) valInput.value = uploadedUrl;
          }
          showToast('Image uploaded and preview updated!');
        } catch (err) {
          alert('Upload failed: ' + err.message);
        }
      });
    });
  }

  // Generic Base64 uploader helper for modals & image fields
  async function uploadImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const res = await fetch('/api/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataUrl: e.target.result, filename: file.name })
          });
          if (isApiJson(res)) {
            const json = await res.json();
            if (json.success) return resolve(json.url);
            return reject(new Error(json.error));
          }
        } catch (err) {}

        // Fallback for static/Vercel hosting: compress to Data URL
        try {
          const compressedDataUrl = await compressImageToDataUrl(file);
          resolve(compressedDataUrl);
        } catch (err2) {
          reject(err2);
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // ================= 12. CRUD MODALS (FACILITY, PROGRAM, REVIEW, GALLERY, EVENT) =================
  function initCrudButtons() {
    document.getElementById('btn-add-facility')?.addEventListener('click', () => openFacilityModal('add'));
    document.getElementById('btn-add-program')?.addEventListener('click', () => openProgramModal('add'));
    document.getElementById('btn-add-review')?.addEventListener('click', () => openReviewModal('add'));
    document.getElementById('btn-add-gallery')?.addEventListener('click', () => openGalleryModal());
    document.getElementById('btn-add-event')?.addEventListener('click', () => openEventModal('add'));

    btnCloseModal.addEventListener('click', closeModal);
    btnCancelModal.addEventListener('click', closeModal);
    crudModal.addEventListener('click', (e) => {
      if (e.target === crudModal) closeModal();
    });

    crudModalForm.addEventListener('submit', handleModalSave);
  }

  function openModal(title, fieldsHTML, actionData) {
    crudModalTitle.textContent = title;
    crudModalFields.innerHTML = fieldsHTML;
    currentModalAction = actionData;
    crudModal.classList.add('active');

    // Wire up any modal file upload preview
    const modalFileInput = document.getElementById('modal-file-input');
    const modalImgPreview = document.getElementById('modal-img-preview');
    const modalImgPath = document.getElementById('modal-img-path');

    if (modalFileInput) {
      modalFileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          showToast('Uploading image... ⏳');
          const uploadedUrl = await uploadImageFile(file);
          if (modalImgPreview) modalImgPreview.src = resolveImgSrc(uploadedUrl);
          if (modalImgPath) modalImgPath.value = uploadedUrl;
          showToast('Image uploaded successfully!');
        } catch (err) {
          alert('Upload failed: ' + err.message);
        }
      });
    }
  }

  function closeModal() {
    crudModal.classList.remove('active');
    currentModalAction = null;
  }

  // 12a. Facility Modal
  function openFacilityModal(mode, index = null) {
    const isEdit = mode === 'edit';
    const fac = isEdit ? siteData.facilities[index] : {
      title: '',
      category: 'academic',
      categoryLabel: 'Classrooms & Library',
      vipTag: '⭐ VIP Campus Amenity',
      badge: 'Active Facility',
      description: '',
      image: 'assets/images/facilities/classrooms.jpg'
    };

    const html = `
      <div class="form-group">
        <label class="form-label">Facility Title *</label>
        <input type="text" id="m-fac-title" class="form-control" value="${fac.title}" required placeholder="e.g. Robotics & AI Lab">
      </div>
      <div class="form-grid-2">
        <div class="form-group">
          <label class="form-label">Category Filter</label>
          <select id="m-fac-cat" class="form-control">
            <option value="academic" ${fac.category === 'academic' ? 'selected' : ''}>Classrooms & Library</option>
            <option value="tech" ${fac.category === 'tech' ? 'selected' : ''}>Digital & Science Labs</option>
            <option value="wellness" ${fac.category === 'wellness' ? 'selected' : ''}>Sports & Well-being</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">VIP Tag Label</label>
          <input type="text" id="m-fac-vip" class="form-control" value="${fac.vipTag || '⭐ VIP Campus Amenity'}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Description *</label>
        <textarea id="m-fac-desc" class="form-control" rows="3" required>${fac.description}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Facility Photograph</label>
        <div style="display: flex; gap: 14px; align-items: center;">
          <img id="modal-img-preview" src="${resolveImgSrc(fac.image)}" alt="Preview" style="width: 100px; height: 65px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border-color);">
          <div>
            <input type="file" id="modal-file-input" accept="image/*" class="form-control" style="font-size: 0.8rem;">
            <input type="hidden" id="modal-img-path" value="${fac.image}">
          </div>
        </div>
      </div>
    `;

    openModal(isEdit ? 'Edit Facility' : 'Add New School Facility', html, {
      type: 'facility',
      mode,
      index
    });
  }

  // 12b. Academic Program Modal
  function openProgramModal(mode, index = null) {
    const isEdit = mode === 'edit';
    const prog = isEdit ? siteData.academics[index] : {
      title: '',
      grade: 'All Grades',
      description: '',
      modalDesc: ''
    };

    const html = `
      <div class="form-group">
        <label class="form-label">Program Name *</label>
        <input type="text" id="m-prog-title" class="form-control" value="${prog.title}" required placeholder="e.g. Spoken English Mastery">
      </div>
      <div class="form-group">
        <label class="form-label">Grade / Class Tag *</label>
        <input type="text" id="m-prog-grade" class="form-control" value="${prog.grade}" required placeholder="e.g. Grades 1 to 8">
      </div>
      <div class="form-group">
        <label class="form-label">Short Description (Card view) *</label>
        <textarea id="m-prog-desc" class="form-control" rows="2" required>${prog.description}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Detailed Description (Learn More Popup)</label>
        <textarea id="m-prog-modal-desc" class="form-control" rows="4">${prog.modalDesc || prog.description}</textarea>
      </div>
    `;

    openModal(isEdit ? 'Edit Academic Program' : 'Add New Academic Program', html, {
      type: 'program',
      mode,
      index
    });
  }

  // 12c. Review Modal
  function openReviewModal(mode, index = null) {
    const isEdit = mode === 'edit';
    const rev = isEdit ? siteData.reviews[index] : {
      name: '',
      role: 'Parent of Grade 3 Student',
      type: 'parent',
      stars: 5,
      quote: '',
      avatar: 'MR'
    };

    const html = `
      <div class="form-grid-2">
        <div class="form-group">
          <label class="form-label">Reviewer Name *</label>
          <input type="text" id="m-rev-name" class="form-control" value="${rev.name}" required placeholder="e.g. Tariq Ahmed">
        </div>
        <div class="form-group">
          <label class="form-label">Role / Student Relation *</label>
          <input type="text" id="m-rev-role" class="form-control" value="${rev.role}" required placeholder="e.g. Parent of Grade 4 Student">
        </div>
      </div>
      <div class="form-grid-2">
        <div class="form-group">
          <label class="form-label">Category Type</label>
          <select id="m-rev-type" class="form-control">
            <option value="parent" ${rev.type === 'parent' ? 'selected' : ''}>Parent Review</option>
            <option value="student" ${rev.type === 'student' ? 'selected' : ''}>Student Review</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Star Rating</label>
          <select id="m-rev-stars" class="form-control">
            <option value="5" ${rev.stars === 5 ? 'selected' : ''}>★★★★★ (5 Stars)</option>
            <option value="4" ${rev.stars === 4 ? 'selected' : ''}>★★★★☆ (4 Stars)</option>
            <option value="3" ${rev.stars === 3 ? 'selected' : ''}>★★★☆☆ (3 Stars)</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Testimonial Quote *</label>
        <textarea id="m-rev-quote" class="form-control" rows="4" required placeholder="Write the verified testimonial...">${rev.quote}</textarea>
      </div>
    `;

    openModal(isEdit ? 'Edit Client Review' : 'Add New Review / Testimonial', html, {
      type: 'review',
      mode,
      index
    });
  }

  // 12d. Gallery Photo Modal
  function openGalleryModal() {
    const html = `
      <div class="form-group">
        <label class="form-label">Photo Title / Caption *</label>
        <input type="text" id="m-gal-title" class="form-control" required placeholder="e.g. Science Lab Experiment Session">
      </div>
      <div class="form-group">
        <label class="form-label">Category</label>
        <select id="m-gal-cat" class="form-control">
          <option value="ptm">PTM & Results</option>
          <option value="events">Ceremonies & Stage</option>
          <option value="classrooms">Classrooms & Campus</option>
          <option value="celebrations">14 Aug & Pride</option>
          <option value="eco">Green & Awareness</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Grid Layout Size</label>
        <select id="m-gal-featured" class="form-control">
          <option value="">Standard Card</option>
          <option value="wide">Wide Feature (2 Columns)</option>
          <option value="tall">Tall Portrait (2 Rows)</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Choose Photograph File *</label>
        <div style="display: flex; gap: 14px; align-items: center;">
          <img id="modal-img-preview" src="/assets/images/hero-campus.jpg" alt="Preview" style="width: 120px; height: 80px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border-color);">
          <div>
            <input type="file" id="modal-file-input" accept="image/*" class="form-control" required style="font-size: 0.8rem;">
            <input type="hidden" id="modal-img-path" value="assets/images/hero-campus.jpg">
          </div>
        </div>
      </div>
    `;

    openModal('Upload New Gallery Photo', html, {
      type: 'gallery',
      mode: 'add'
    });
  }

  // 12e. Event Modal
  function openEventModal(mode, index = null) {
    const isEdit = mode === 'edit';
    const evt = isEdit ? siteData.events[index] : {
      title: '',
      date: 'Upcoming Academic Session',
      category: 'Celebration',
      description: '',
      image: 'assets/images/school-event.jpg'
    };

    const html = `
      <div class="form-group">
        <label class="form-label">Event Title *</label>
        <input type="text" id="m-evt-title" class="form-control" value="${evt.title}" required placeholder="e.g. Independence Day Ceremony">
      </div>
      <div class="form-grid-2">
        <div class="form-group">
          <label class="form-label">Event Date / Term</label>
          <input type="text" id="m-evt-date" class="form-control" value="${evt.date}" required placeholder="e.g. 14th August / Spring Term">
        </div>
        <div class="form-group">
          <label class="form-label">Category Label</label>
          <input type="text" id="m-evt-cat" class="form-control" value="${evt.category}" required placeholder="e.g. Sports / Academic">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Event Description *</label>
        <textarea id="m-evt-desc" class="form-control" rows="3" required>${evt.description}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Event Photo</label>
        <div style="display: flex; gap: 14px; align-items: center;">
          <img id="modal-img-preview" src="${resolveImgSrc(evt.image, '/assets/images/school-event.jpg')}" alt="Preview" style="width: 100px; height: 65px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border-color);">
          <div>
            <input type="file" id="modal-file-input" accept="image/*" class="form-control" style="font-size: 0.8rem;">
            <input type="hidden" id="modal-img-path" value="${evt.image}">
          </div>
        </div>
      </div>
    `;

    openModal(isEdit ? 'Edit School Event' : 'Add New Event / Activity', html, {
      type: 'event',
      mode,
      index
    });
  }

  // Handle Modal Save Submit
  function handleModalSave(e) {
    e.preventDefault();
    if (!currentModalAction) return;

    const { type, mode, index } = currentModalAction;

    if (type === 'facility') {
      const catSelect = document.getElementById('m-fac-cat');
      const catVal = catSelect.value;
      const catLabel = catSelect.options[catSelect.selectedIndex].text;

      const item = {
        id: mode === 'edit' ? siteData.facilities[index].id : 'fac-' + Date.now(),
        title: document.getElementById('m-fac-title').value.trim(),
        category: catVal,
        categoryLabel: catLabel,
        vipTag: document.getElementById('m-fac-vip').value.trim(),
        badge: 'Active Facility',
        description: document.getElementById('m-fac-desc').value.trim(),
        image: document.getElementById('modal-img-path').value
      };

      if (mode === 'edit') siteData.facilities[index] = item;
      else siteData.facilities.push(item);

      renderFacilities();
    } else if (type === 'program') {
      const item = {
        id: mode === 'edit' ? siteData.academics[index].id : 'prog-' + Date.now(),
        title: document.getElementById('m-prog-title').value.trim(),
        grade: document.getElementById('m-prog-grade').value.trim(),
        description: document.getElementById('m-prog-desc').value.trim(),
        modalDesc: document.getElementById('m-prog-modal-desc').value.trim()
      };

      if (mode === 'edit') siteData.academics[index] = item;
      else siteData.academics.push(item);

      renderAcademics();
    } else if (type === 'review') {
      const name = document.getElementById('m-rev-name').value.trim();
      const initials = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'MR';

      const item = {
        id: mode === 'edit' ? siteData.reviews[index].id : 'rev-' + Date.now(),
        name,
        role: document.getElementById('m-rev-role').value.trim(),
        type: document.getElementById('m-rev-type').value,
        stars: parseInt(document.getElementById('m-rev-stars').value, 10),
        quote: document.getElementById('m-rev-quote').value.trim(),
        avatar: initials
      };

      if (mode === 'edit') siteData.reviews[index] = item;
      else siteData.reviews.push(item);

      renderReviews();
    } else if (type === 'gallery') {
      const catSelect = document.getElementById('m-gal-cat');
      const catVal = catSelect.value;
      const catLabel = catSelect.options[catSelect.selectedIndex].text;
      const featuredVal = document.getElementById('m-gal-featured')?.value || '';

      const item = {
        id: 'gal-' + Date.now(),
        title: document.getElementById('m-gal-title').value.trim(),
        category: catVal,
        categoryLabel: catLabel,
        image: document.getElementById('modal-img-path').value
      };
      if (featuredVal) item.featured = featuredVal;

      siteData.gallery.push(item);
      renderGallery();
    } else if (type === 'event') {
      const item = {
        id: mode === 'edit' ? siteData.events[index].id : 'evt-' + Date.now(),
        title: document.getElementById('m-evt-title').value.trim(),
        date: document.getElementById('m-evt-date').value.trim(),
        category: document.getElementById('m-evt-cat').value.trim(),
        description: document.getElementById('m-evt-desc').value.trim(),
        image: document.getElementById('modal-img-path').value
      };

      if (mode === 'edit') siteData.events[index] = item;
      else siteData.events.push(item);

      renderEvents();
    }

    closeModal();
    saveSiteData('Item saved successfully!');
    updateOverviewStats();
  }

  // ================= 13. DATA PERSISTENCE & SAVING =================
  function gatherFormInputs() {
    if (!siteData) return;

    // General
    siteData.general = siteData.general || {};
    siteData.general.schoolName = document.getElementById('gen-school-name')?.value || siteData.general.schoolName;
    siteData.general.tagline = document.getElementById('gen-tagline')?.value || siteData.general.tagline;
    siteData.general.phone = document.getElementById('gen-phone')?.value || siteData.general.phone;
    siteData.general.adminHelpline = document.getElementById('gen-admin-helpline')?.value || siteData.general.adminHelpline;
    siteData.general.email = document.getElementById('gen-email')?.value || siteData.general.email;
    siteData.general.address = document.getElementById('gen-address')?.value || siteData.general.address;
    siteData.general.visitingHours = document.getElementById('gen-visiting-hours')?.value || siteData.general.visitingHours;
    siteData.general.coordinates = document.getElementById('gen-coordinates')?.value || siteData.general.coordinates;
    siteData.general.mapsUrl = document.getElementById('gen-maps-url')?.value || siteData.general.mapsUrl;
    siteData.general.mapsDirectionsUrl = document.getElementById('gen-directions-url')?.value || siteData.general.mapsDirectionsUrl;
    siteData.general.logo = document.getElementById('val-gen-logo')?.value || siteData.general.logo;
    siteData.general.mapsEmbedUrl = document.getElementById('loc-embed-url')?.value || siteData.general.mapsEmbedUrl;

    // Hero
    siteData.hero = siteData.hero || {};
    siteData.hero.badge = document.getElementById('hero-badge')?.value || siteData.hero.badge;
    siteData.hero.heading = document.getElementById('hero-heading')?.value || siteData.hero.heading;
    siteData.hero.description = document.getElementById('hero-desc')?.value || siteData.hero.description;
    siteData.hero.btn1Text = document.getElementById('hero-btn1-text')?.value || siteData.hero.btn1Text;
    siteData.hero.btn1Link = document.getElementById('hero-btn1-link')?.value || siteData.hero.btn1Link;
    siteData.hero.btn2Text = document.getElementById('hero-btn2-text')?.value || siteData.hero.btn2Text;
    siteData.hero.btn2Link = document.getElementById('hero-btn2-link')?.value || siteData.hero.btn2Link;
    siteData.hero.bgImage = document.getElementById('val-hero-bg')?.value || siteData.hero.bgImage;
    siteData.hero.card1Title = document.getElementById('hero-card1-title')?.value || siteData.hero.card1Title;
    siteData.hero.card1Desc = document.getElementById('hero-card1-desc')?.value || siteData.hero.card1Desc;
    siteData.hero.card2Title = document.getElementById('hero-card2-title')?.value || siteData.hero.card2Title;
    siteData.hero.card2Desc = document.getElementById('hero-card2-desc')?.value || siteData.hero.card2Desc;

    // About
    siteData.about = siteData.about || {};
    siteData.about.heading = document.getElementById('about-heading')?.value || siteData.about.heading;
    siteData.about.lead = document.getElementById('about-lead')?.value || siteData.about.lead;
    siteData.about.paragraph1 = document.getElementById('about-p1')?.value || siteData.about.paragraph1;
    siteData.about.paragraph2 = document.getElementById('about-p2')?.value || siteData.about.paragraph2;
    siteData.about.image = document.getElementById('val-about-img')?.value || siteData.about.image;

    // Leadership
    siteData.leadership = siteData.leadership || {};
    siteData.leadership.principal = {
      name: document.getElementById('ldr-p-name')?.value || 'MR. NASEEM ULLAH',
      title: document.getElementById('ldr-p-title')?.value || 'PRINCIPAL OF FALCON ENGLISH SCHOOL',
      badge: 'Principal',
      specialization: document.getElementById('ldr-p-spec')?.value || 'Educational Leadership & Academic Administration',
      description: document.getElementById('ldr-p-desc')?.value || '',
      image: document.getElementById('val-principal-img')?.value || 'assets/images/leadership/principal-hq.png'
    };
    siteData.leadership.director = {
      name: document.getElementById('ldr-d-name')?.value || 'MR. SHER AHMED',
      title: document.getElementById('ldr-d-title')?.value || 'DIRECTOR OF FALCON ENGLISH SCHOOL',
      badge: 'Director',
      specialization: document.getElementById('ldr-d-spec')?.value || 'Institutional Strategy & Development',
      description: document.getElementById('ldr-d-desc')?.value || '',
      image: document.getElementById('val-director-img')?.value || 'assets/images/leadership/director-hq.png'
    };

    // Admissions
    siteData.admissions = siteData.admissions || {};
    siteData.admissions.heading = document.getElementById('adm-heading')?.value || siteData.admissions.heading;
    siteData.admissions.description = document.getElementById('adm-desc')?.value || siteData.admissions.description;
    siteData.admissions.helpline = document.getElementById('adm-helpline')?.value || siteData.admissions.helpline;
    const docsRaw = document.getElementById('adm-docs-input')?.value;
    if (docsRaw) {
      siteData.admissions.requiredDocs = docsRaw.split(',').map(s => s.trim()).filter(Boolean);
    }
  }

  async function saveSiteData(customMsg) {
    gatherFormInputs();

    saveStatus.innerHTML = `<span style="color: #D97706;">⏳ Saving changes...</span>`;

    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(siteData)
      });
      if (isApiJson(res)) {
        const data = await res.json();
        if (data.success) {
          saveStatus.innerHTML = `<span style="color: var(--success);">● All changes saved live</span>`;
          showToast(customMsg || 'All changes saved live on the website!');
        } else {
          saveStatus.innerHTML = `<span style="color: var(--danger);">● Save error</span>`;
          showToast('Save failed: ' + data.error, true);
        }
        return;
      }
    } catch (err) {}

    // Fallback for Vercel / static hosting: save to browser localStorage
    try {
      localStorage.setItem('fes_site_content', JSON.stringify(siteData));
      saveStatus.innerHTML = `<span style="color: var(--success);">● Saved in Browser (Live Preview)</span>`;
      showToast(customMsg || 'Changes saved and updated in browser!');
    } catch (err) {
      saveStatus.innerHTML = `<span style="color: var(--danger);">● Storage limit exceeded</span>`;
      showToast('Image too large for browser storage. Try smaller image.', true);
    }
  }

  btnGlobalSave.addEventListener('click', () => saveSiteData());

  // Per-tab save buttons
  document.querySelectorAll('.btn-save-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = btn.getAttribute('data-section');
      saveSiteData(`Section "${sec}" saved!`);
    });
  });

  // ================= 14. BACKUPS & PASSWORD =================
  document.getElementById('btn-download-backup')?.addEventListener('click', () => {
    if (!siteData) return;
    gatherFormInputs();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(siteData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `falcon-school-backup-${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Complete backup JSON downloaded!');
  });

  const btnTriggerRestore = document.getElementById('btn-trigger-restore');
  const inputRestoreFile = document.getElementById('input-restore-file');

  btnTriggerRestore?.addEventListener('click', () => inputRestoreFile?.click());

  inputRestoreFile?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!confirm('Restoring will overwrite current site content with the selected file. Continue?')) {
      inputRestoreFile.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (parsed.general && parsed.hero) {
          siteData = parsed;
          await saveSiteData('Site restored from backup file!');
          populateAllSections();
        } else {
          alert('Invalid site backup JSON file.');
        }
      } catch (err) {
        alert('Could not parse backup JSON: ' + err.message);
      }
    };
    reader.readAsText(file);
  });

  // Password change form
  document.getElementById('form-change-password')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentPassword = document.getElementById('pwd-current').value;
    const newPassword = document.getElementById('pwd-new').value;

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      if (isApiJson(res)) {
        const data = await res.json();
        if (data.success) {
          showToast('Admin password changed successfully!');
          e.target.reset();
        } else {
          alert('Password change failed: ' + (data.error || 'Check current password'));
        }
        return;
      }
    } catch (err) {}

    // Static fallback
    const creds = getStoredCredentials();
    if (currentPassword !== creds.password) {
      alert('Current password is incorrect');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      alert('New password must be at least 6 characters');
      return;
    }
    creds.password = newPassword;
    localStorage.setItem('fes_admin_creds', JSON.stringify(creds));
    showToast('Admin password updated in this browser!');
    e.target.reset();
  });

  // ================= 15. TOAST NOTIFICATION =================
  function showToast(message, isError = false) {
    const toast = document.getElementById('admin-toast');
    const toastText = document.getElementById('admin-toast-text');
    if (!toast || !toastText) return;

    toastText.textContent = message;
    toast.style.borderLeftColor = isError ? 'var(--danger)' : 'var(--teal-primary)';
    toast.classList.add('active');

    setTimeout(() => {
      toast.classList.remove('active');
    }, 4500);
  }

  // Run on start
  checkAuth();
})();
