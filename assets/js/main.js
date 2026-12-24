/**
 * FALCON ENGLISH SCHOOL - Main Interactive Engine
 * Handles navigation, mobile drawer, gallery filtering, lightbox,
 * live form validations, localStorage submissions, and modal dialogues.
 */

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initScrollSpy();
  initGalleryBoot();
  initHorizontalCarousels();
  initTestimonialTabs();
  initFacilityFilter();
  initAdmissionsForm();
  initContactForm();
  initModals();
});

/* ---------------- 1. Mobile Navigation Drawer ---------------- */
function initMobileNav() {
  const toggleBtn = document.querySelector('.mobile-toggle');
  const drawer = document.querySelector('.mobile-drawer');
  const overlay = document.querySelector('.mobile-drawer-overlay');
  const closeBtn = document.querySelector('.mobile-drawer-close');
  const navLinks = document.querySelectorAll('.mobile-drawer .nav-link');

  if (!toggleBtn || !drawer) return;

  function openDrawer() {
    toggleBtn.classList.add('active');
    drawer.classList.add('active');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    toggleBtn.classList.remove('active');
    drawer.classList.remove('active');
    overlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  toggleBtn.addEventListener('click', () => {
    if (drawer.classList.contains('active')) {
      closeDrawer();
    } else {
      openDrawer();
    }
  });

  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  if (overlay) overlay.addEventListener('click', closeDrawer);

  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      closeDrawer();
    });
  });
}

/* ---------------- 2. Scroll Spy & Smooth Navigation ---------------- */
function initScrollSpy() {
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.main-nav .nav-link, .mobile-drawer .nav-link');

  window.addEventListener('scroll', () => {
    let currentId = '';
    const scrollPos = window.scrollY + 120;

    sections.forEach(sec => {
      const top = sec.offsetTop;
      const height = sec.offsetHeight;
      if (scrollPos >= top && scrollPos < top + height) {
        currentId = sec.getAttribute('id');
      }
    });

    navLinks.forEach(link => {
      link.classList.remove('active');
      const href = link.getAttribute('href');
      if (href === `#${currentId}` || (currentId === '' && href === '#home')) {
        link.classList.add('active');
      }
    });
  }, { passive: true });
}

/* ---------------- 3 & 4. Advanced Gallery Engine & Cinema Lightbox ---------------- */
const GALLERY_STATE = {
  items: [],
  filtered: [],
  filter: 'all',
  search: '',
  view: 'bento',
  isFullPage: false,
  limit: 12,
  botoOffset: 0,
  lightboxIndex: 0
};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getCategoryMeta(cat) {
  const map = {
    ptm: 'PTM & Results',
    events: 'Ceremonies & Stage',
    classrooms: 'Classrooms & Campus',
    celebrations: '14 Aug & Pride',
    eco: 'Green & Awareness'
  };
  return map[cat] || 'Campus Life';
}

function initGalleryBoot() {
  const galSection = document.getElementById('gallery');
  if (!galSection) return;

  GALLERY_STATE.isFullPage = galSection.dataset.galleryMode === 'full';
  GALLERY_STATE.limit = GALLERY_STATE.isFullPage ? 24 : 12;

  // Load inline seed JSON first (works offline / file:// & instant first paint)
  const seedEl = document.getElementById('fes-gallery-seed');
  if (seedEl) {
    try {
      const parsed = JSON.parse(seedEl.textContent);
      if (Array.isArray(parsed) && parsed.length) {
        initAdvancedGallery(parsed);
        return;
      }
    } catch (e) {}
  }

  // Fallback: extract from static DOM items if no seed script
  const domItems = Array.from(galSection.querySelectorAll('.gallery-item')).map((el, idx) => ({
    id: el.dataset.id || `gal-dom-${idx}`,
    title: el.querySelector('.gallery-item-title')?.textContent?.trim() || 'Falcon English School',
    category: el.dataset.category || 'classrooms',
    categoryLabel: el.querySelector('.gallery-tag')?.textContent?.trim() || '',
    featured: el.classList.contains('is-wide') ? 'wide' : (el.classList.contains('is-tall') ? 'tall' : ''),
    mediaType: el.dataset.mediaType || 'image',
    image: el.dataset.src || el.querySelector('img')?.getAttribute('src') || '',
    poster: el.querySelector('img')?.getAttribute('src') || ''
  }));
  if (domItems.length) {
    initAdvancedGallery(domItems);
  }
}

function initAdvancedGallery(items) {
  const galSection = document.getElementById('gallery');
  if (!galSection || !Array.isArray(items) || !items.length) return;

  GALLERY_STATE.items = items;
  GALLERY_STATE.isFullPage = galSection.dataset.galleryMode === 'full';
  if (!GALLERY_STATE.limit) {
    GALLERY_STATE.limit = GALLERY_STATE.isFullPage ? 24 : 12;
  }

  updateGalleryCounts();
  bindGalleryControls();
  bindLightboxControls();
  renderAdvancedGallery();
}

function updateGalleryCounts() {
  const items = GALLERY_STATE.items;
  const counts = {
    all: items.length,
    ptm: 0,
    events: 0,
    classrooms: 0,
    celebrations: 0,
    eco: 0,
    video: 0
  };
  items.forEach(it => {
    if (counts[it.category] !== undefined) counts[it.category]++;
    if (it.mediaType === 'video') counts.video++;
  });

  document.querySelectorAll('.gallery-filter-btn[data-filter]').forEach(btn => {
    const key = btn.getAttribute('data-filter');
    const countSpan = btn.querySelector('.filter-count');
    if (countSpan && counts[key] !== undefined) {
      countSpan.textContent = counts[key];
    }
    if (key === 'video') {
      btn.style.display = counts.video > 0 ? '' : 'none';
    }
  });

  document.querySelectorAll('.album-card[data-filter]').forEach(card => {
    const key = card.getAttribute('data-filter');
    const badge = card.querySelector('.album-count');
    if (badge && counts[key] !== undefined) {
      badge.textContent = `${counts[key]} items`;
    }
  });

  const heroTotal = document.getElementById('gallery-hero-total');
  if (heroTotal) heroTotal.textContent = items.length;
}

function getFilteredGalleryItems() {
  const q = GALLERY_STATE.search.trim().toLowerCase();
  return GALLERY_STATE.items.filter(item => {
    const matchesCat =
      GALLERY_STATE.filter === 'all' ||
      (GALLERY_STATE.filter === 'video' ? item.mediaType === 'video' : item.category === GALLERY_STATE.filter);
    if (!matchesCat) return false;
    if (!q) return true;
    const hay = `${item.title || ''} ${item.categoryLabel || ''} ${getCategoryMeta(item.category)}`.toLowerCase();
    return hay.includes(q);
  });
}

function renderBotoShowcase() {
  const wrap = document.getElementById('boto-showcase');
  if (!wrap) return;

  const list = GALLERY_STATE.filtered.filter(it => it.mediaType !== 'video');
  const pool = list.length ? list : GALLERY_STATE.filtered;
  if (!pool.length) {
    wrap.innerHTML = '';
    return;
  }

  const n = pool.length;
  const idx0 = ((GALLERY_STATE.botoOffset % n) + n) % n;
  const idx1 = ((GALLERY_STATE.botoOffset + 1) % n + n) % n;
  const idx2 = ((GALLERY_STATE.botoOffset + 2) % n + n) % n;
  const slots = [
    { item: pool[idx0], isCenter: false },
    { item: pool[idx1], isCenter: true },
    { item: pool[idx2], isCenter: false }
  ];

  wrap.innerHTML = slots.map(slot => {
    const it = slot.item;
    const realIndex = GALLERY_STATE.filtered.findIndex(x => x.id === it.id);
    const thumb = it.mediaType === 'video' ? (it.poster || 'assets/images/hero-campus.jpg') : it.image;
    const catLabel = it.categoryLabel || getCategoryMeta(it.category);
    return `
      <div class="boto-card ${slot.isCenter ? 'is-center' : ''}" data-index="${realIndex >= 0 ? realIndex : 0}">
        <img src="${escapeHtml(thumb)}" alt="${escapeHtml(it.title)}" loading="lazy">
        <div class="boto-card-caption">
          <span class="boto-card-cat">${escapeHtml(catLabel)}</span>
          <div class="boto-card-title">${escapeHtml(it.title)}</div>
        </div>
      </div>
    `;
  }).join('');
}

function renderAdvancedGallery() {
  const galSection = document.getElementById('gallery');
  const grid = galSection?.querySelector('.gallery-grid');
  if (!grid) return;

  const filtered = GALLERY_STATE.items.filter(item =>
    GALLERY_STATE.filter === 'all' || item.category === GALLERY_STATE.filter
  );
  GALLERY_STATE.filtered = filtered;

  renderBotoShowcase();

  // Toggle spotlight when filtering on gallery.html
  const spotlight = document.getElementById('gallery-spotlight');
  if (spotlight) {
    spotlight.style.display = GALLERY_STATE.filter === 'all' ? '' : 'none';
  }

  const isFiltered = GALLERY_STATE.filter !== 'all';
  const showCount = isFiltered ? filtered.length : Math.min(GALLERY_STATE.limit, filtered.length);
  const visibleSlice = filtered.slice(0, showCount);

  const emptyState = document.getElementById('gallery-empty-state');
  if (emptyState) {
    emptyState.classList.toggle('visible', filtered.length === 0);
  }

  const expandSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>';

  grid.innerHTML = visibleSlice.map((item, idx) => {
    const isVideo = item.mediaType === 'video';
    const thumb = isVideo ? (item.poster || 'assets/images/hero-campus.jpg') : item.image;
    const featureClass =
      item.featured === 'wide' ? 'is-wide' : (item.featured === 'tall' ? 'is-tall' : '');
    const catLabel = item.categoryLabel || getCategoryMeta(item.category);
    const delayMs = Math.min(idx * 25, 350);
    return `
      <div class="gallery-item ${featureClass}" style="animation-delay:${delayMs}ms;" data-index="${idx}" data-id="${escapeHtml(item.id)}" data-category="${escapeHtml(item.category)}" data-media-type="${isVideo ? 'video' : 'image'}">
        <img src="${escapeHtml(thumb)}" alt="${escapeHtml(item.title)}" loading="lazy">
        ${isVideo ? `<span class="gallery-top-tag">Ceremony Video</span>` : ''}
        <div class="gallery-item-actions">
          <span class="gallery-expand-pill" aria-hidden="true">${expandSvg}</span>
        </div>
        ${isVideo ? '<span class="gallery-video-badge" aria-label="Play Video">&#9654;</span>' : ''}
        <div class="gallery-overlay">
          <span class="gallery-tag">${escapeHtml(catLabel)}</span>
          <div class="gallery-item-title">${escapeHtml(item.title)}</div>
        </div>
      </div>
    `;
  }).join('');

  const loadMoreBtn = document.getElementById('btn-gallery-load-more');
  const viewAllBtn = document.getElementById('btn-gallery-show-all');
  if (loadMoreBtn) {
    const remaining = filtered.length - visibleSlice.length;
    if (!isFiltered && remaining > 0) {
      loadMoreBtn.style.display = 'inline-flex';
      loadMoreBtn.innerHTML = `Load More Moments <span style="opacity:.8;">(+${remaining})</span>`;
    } else {
      loadMoreBtn.style.display = 'none';
    }
  }
  if (viewAllBtn) {
    const remaining = filtered.length - visibleSlice.length;
    viewAllBtn.style.display = (!isFiltered && remaining > 0) ? 'inline-flex' : 'none';
  }
}

function setGalleryFilter(filterKey, scrollToGrid = false) {
  GALLERY_STATE.filter = filterKey;
  GALLERY_STATE.botoOffset = 0;
  document.querySelectorAll('.gallery-filter-btn[data-filter]').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-filter') === filterKey);
  });
  document.querySelectorAll('.album-card[data-filter]').forEach(c => {
    c.classList.toggle('active', c.getAttribute('data-filter') === filterKey);
  });
  renderAdvancedGallery();
  if (scrollToGrid) {
    const filtersBar = document.querySelector('#gallery .gallery-filters');
    if (filtersBar) filtersBar.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function bindGalleryControls() {
  const galSection = document.getElementById('gallery');
  if (!galSection || galSection.dataset.controlsBound === '1') return;
  galSection.dataset.controlsBound = '1';

  galSection.addEventListener('click', (e) => {
    const filterBtn = e.target.closest('.gallery-filter-btn[data-filter]');
    if (filterBtn) {
      setGalleryFilter(filterBtn.getAttribute('data-filter'));
      return;
    }

    const albumCard = e.target.closest('.album-card[data-filter]');
    if (albumCard) {
      setGalleryFilter(albumCard.getAttribute('data-filter'), true);
      return;
    }

    const viewBtn = e.target.closest('.gallery-view-btn[data-view]');
    if (viewBtn) {
      GALLERY_STATE.view = viewBtn.getAttribute('data-view');
      document.querySelectorAll('.gallery-view-btn').forEach(v => v.classList.remove('active'));
      viewBtn.classList.add('active');
      renderAdvancedGallery();
      return;
    }

    const spotTrigger = e.target.closest('[data-spotlight-id]');
    if (spotTrigger) {
      const targetId = spotTrigger.getAttribute('data-spotlight-id');
      const idx = GALLERY_STATE.items.findIndex(x => x.id === targetId);
      if (idx !== -1) {
        openLightboxFromList(GALLERY_STATE.items, idx);
      }
      return;
    }

    const botoPrev = e.target.closest('.boto-prev');
    if (botoPrev) {
      GALLERY_STATE.botoOffset -= 1;
      renderBotoShowcase();
      return;
    }

    const botoNext = e.target.closest('.boto-next');
    if (botoNext) {
      GALLERY_STATE.botoOffset += 1;
      renderBotoShowcase();
      return;
    }

    const botoCard = e.target.closest('.boto-card');
    if (botoCard) {
      const idx = parseInt(botoCard.getAttribute('data-index'), 10);
      if (!Number.isNaN(idx)) {
        openLightboxFromList(GALLERY_STATE.filtered, idx);
      }
      return;
    }

    const card = e.target.closest('.gallery-item');
    if (card) {
      const idx = parseInt(card.getAttribute('data-index'), 10);
      if (!Number.isNaN(idx)) {
        openLightboxFromList(GALLERY_STATE.filtered, idx);
      }
    }
  });

  const searchInput = document.getElementById('gallery-search-input');
  const clearBtn = document.getElementById('gallery-search-clear');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      GALLERY_STATE.search = searchInput.value;
      if (clearBtn) clearBtn.classList.toggle('visible', searchInput.value.length > 0);
      renderAdvancedGallery();
    });
  }
  if (clearBtn && searchInput) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      GALLERY_STATE.search = '';
      clearBtn.classList.remove('visible');
      renderAdvancedGallery();
    });
  }

  const resetEmptyBtn = document.getElementById('btn-gallery-reset-empty');
  if (resetEmptyBtn) {
    resetEmptyBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      if (clearBtn) clearBtn.classList.remove('visible');
      GALLERY_STATE.search = '';
      setGalleryFilter('all');
    });
  }

  const loadMoreBtn = document.getElementById('btn-gallery-load-more');
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', () => {
      GALLERY_STATE.limit += GALLERY_STATE.isFullPage ? 20 : 16;
      renderAdvancedGallery();
    });
  }

  const viewAllBtn = document.getElementById('btn-gallery-show-all');
  if (viewAllBtn) {
    viewAllBtn.addEventListener('click', () => {
      GALLERY_STATE.limit = GALLERY_STATE.items.length;
      renderAdvancedGallery();
    });
  }
}

let activeLightboxList = [];

function openLightboxFromList(list, index) {
  const modal = document.getElementById('gallery-lightbox');
  if (!modal || !list || !list.length) return;
  activeLightboxList = list;
  showLightboxItem(index);
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function showLightboxItem(index) {
  const modal = document.getElementById('gallery-lightbox');
  if (!modal || !activeLightboxList.length) return;

  if (index < 0) index = activeLightboxList.length - 1;
  if (index >= activeLightboxList.length) index = 0;
  GALLERY_STATE.lightboxIndex = index;

  const item = activeLightboxList[index];
  const imgEl = modal.querySelector('.lightbox-img');
  const videoEl = modal.querySelector('.lightbox-video');
  const captionEl = modal.querySelector('.lightbox-caption');
  const zoomBtn = modal.querySelector('#lightbox-zoom-btn');
  const downloadBtn = modal.querySelector('#lightbox-download-btn');
  const filmstripEl = modal.querySelector('.lightbox-filmstrip');

  const isVideo = item.mediaType === 'video';
  const catLabel = item.categoryLabel || getCategoryMeta(item.category);

  if (videoEl) {
    videoEl.pause();
    videoEl.removeAttribute('src');
  }

  if (isVideo && videoEl) {
    if (imgEl) {
      imgEl.style.display = 'none';
      imgEl.classList.remove('is-zoomed');
    }
    videoEl.style.display = 'block';
    videoEl.src = item.image;
    if (item.poster) videoEl.poster = item.poster;
    videoEl.play().catch(() => {});
    if (zoomBtn) zoomBtn.style.display = 'none';
  } else if (imgEl) {
    if (videoEl) videoEl.style.display = 'none';
    imgEl.style.display = 'block';
    imgEl.classList.remove('is-zoomed');
    imgEl.src = item.image;
    imgEl.alt = item.title || 'Falcon English School';
    if (zoomBtn) zoomBtn.style.display = '';
  }

  if (downloadBtn) {
    downloadBtn.href = item.image;
    downloadBtn.setAttribute('download', (item.id || 'falcon-gallery') + (isVideo ? '.mp4' : '.jpg'));
  }

  if (captionEl) {
    captionEl.innerHTML = `
      <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(item.title)}</div>
      <div style="font-size:0.8rem; color:#F4B942; margin-top:2px;">${escapeHtml(catLabel)} &bull; ${index + 1} / ${activeLightboxList.length}</div>
    `;
  }

  if (filmstripEl) {
    // Render lightweight window or full strip (<= 64 items is fast!)
    if (filmstripEl.dataset.listLen !== String(activeLightboxList.length) || filmstripEl.dataset.firstId !== (activeLightboxList[0]?.id || '')) {
      filmstripEl.dataset.listLen = String(activeLightboxList.length);
      filmstripEl.dataset.firstId = activeLightboxList[0]?.id || '';
      filmstripEl.innerHTML = activeLightboxList.map((it, i) => {
        const t = it.mediaType === 'video' ? (it.poster || 'assets/images/hero-campus.jpg') : it.image;
        return `<button class="lightbox-thumb" data-thumb-idx="${i}" aria-label="${escapeHtml(it.title)}"><img src="${escapeHtml(t)}" alt="" loading="lazy"></button>`;
      }).join('');
    }
    filmstripEl.querySelectorAll('.lightbox-thumb').forEach((th, i) => {
      th.classList.toggle('active', i === index);
      if (i === index) {
        th.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    });
  }
}

function bindLightboxControls() {
  const modal = document.getElementById('gallery-lightbox');
  if (!modal || modal.dataset.lightboxBound === '1') return;
  modal.dataset.lightboxBound = '1';

  const imgEl = modal.querySelector('.lightbox-img');
  const videoEl = modal.querySelector('.lightbox-video');
  const closeBtn = modal.querySelector('.lightbox-close');
  const prevBtn = modal.querySelector('.lightbox-prev');
  const nextBtn = modal.querySelector('.lightbox-next');
  const zoomBtn = modal.querySelector('#lightbox-zoom-btn');
  const fsBtn = modal.querySelector('#lightbox-fs-btn');
  const filmstripEl = modal.querySelector('.lightbox-filmstrip');

  function closeLightbox() {
    if (videoEl) {
      videoEl.pause();
      videoEl.removeAttribute('src');
    }
    if (imgEl) imgEl.classList.remove('is-zoomed');
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
  if (prevBtn) prevBtn.addEventListener('click', () => showLightboxItem(GALLERY_STATE.lightboxIndex - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => showLightboxItem(GALLERY_STATE.lightboxIndex + 1));

  if (imgEl) {
    imgEl.addEventListener('click', () => imgEl.classList.toggle('is-zoomed'));
  }
  if (zoomBtn && imgEl) {
    zoomBtn.addEventListener('click', () => imgEl.classList.toggle('is-zoomed'));
  }
  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        modal.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }
  if (filmstripEl) {
    filmstripEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.lightbox-thumb');
      if (btn) {
        const i = parseInt(btn.getAttribute('data-thumb-idx'), 10);
        if (!Number.isNaN(i)) showLightboxItem(i);
      }
    });
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal || e.target.classList.contains('lightbox-stage') || e.target.classList.contains('lightbox-content')) {
      closeLightbox();
    }
  });

  // Mobile swipe navigation
  let touchStartX = 0;
  modal.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });
  modal.addEventListener('touchend', (e) => {
    const diff = e.changedTouches[0].screenX - touchStartX;
    if (Math.abs(diff) > 50) {
      showLightboxItem(GALLERY_STATE.lightboxIndex + (diff < 0 ? 1 : -1));
    }
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('active')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showLightboxItem(GALLERY_STATE.lightboxIndex - 1);
    if (e.key === 'ArrowRight') showLightboxItem(GALLERY_STATE.lightboxIndex + 1);
    if ((e.key === 'z' || e.key === 'Z') && imgEl && imgEl.style.display !== 'none') {
      imgEl.classList.toggle('is-zoomed');
    }
  });
}

window.initAdvancedGallery = initAdvancedGallery;
window.initGalleryFilter = initGalleryBoot;
window.initGalleryLightbox = bindLightboxControls;
window.initFacilityFilter = initFacilityFilter;
window.initTestimonialTabs = initTestimonialTabs;

/* ---------------- 5. Horizontal Carousels (Corner-to-Corner Scroll) ---------------- */
function initHorizontalCarousels() {
  // Programs Carousel
  const progTrack = document.getElementById('programs-track');
  const progPrev = document.getElementById('prog-prev');
  const progNext = document.getElementById('prog-next');

  if (progTrack && progPrev && progNext) {
    progPrev.addEventListener('click', () => {
      progTrack.scrollBy({ left: -340, behavior: 'smooth' });
    });
    progNext.addEventListener('click', () => {
      progTrack.scrollBy({ left: 340, behavior: 'smooth' });
    });
  }

  // Reviews Carousel
  const revTrack = document.getElementById('reviews-track');
  const revPrev = document.getElementById('rev-prev');
  const revNext = document.getElementById('rev-next');

  if (revTrack && revPrev && revNext) {
    revPrev.addEventListener('click', () => {
      revTrack.scrollBy({ left: -360, behavior: 'smooth' });
    });
    revNext.addEventListener('click', () => {
      revTrack.scrollBy({ left: 360, behavior: 'smooth' });
    });
  }
}

/* ---------------- 6. Testimonial Category Tabs & Filters ---------------- */
function initTestimonialTabs() {
  const tabs = document.querySelectorAll('.testimonials-tabs .tab-btn');
  const reviews = document.querySelectorAll('.testimonial-scroll-card');

  if (!tabs.length || !reviews.length) return;

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const target = tab.getAttribute('data-target');

      reviews.forEach(card => {
        const type = card.getAttribute('data-type');
        if (target === 'all' || type === target) {
          card.style.display = 'flex';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });
}

/* ---------------- 7. VIP Facility Filters ---------------- */
function initFacilityFilter() {
  const filterPills = document.querySelectorAll('.facility-filter-pill');
  const cards = document.querySelectorAll('.facility-card');

  if (!filterPills.length || !cards.length) return;

  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');

      const cat = pill.getAttribute('data-filter') || pill.getAttribute('data-cat');

      cards.forEach(card => {
        const itemCat = card.getAttribute('data-cat');
        if (cat === 'all' || itemCat === cat) {
          card.style.display = 'flex';
          card.style.opacity = '0';
          setTimeout(() => {
            card.style.transition = 'opacity 0.25s ease';
            card.style.opacity = '1';
          }, 20);
        } else {
          card.style.display = 'none';
        }
      });
    });
  });
}

/* ---------------- 6. Admissions Form Validation & Submission ---------------- */
async function persistDashboardInquiry(inquiryPayload) {
  let savedToServer = false;
  try {
    const res = await fetch('/api/inquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inquiryPayload)
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const result = await res.json();
      if (result && result.success) savedToServer = true;
    }
  } catch (err) {}

  if (!savedToServer) {
    try {
      const list = JSON.parse(localStorage.getItem('fes_inquiries') || '[]');
      list.unshift({
        id: 'inq-' + Date.now(),
        timestamp: new Date().toISOString(),
        studentName: inquiryPayload.studentName || 'Not Provided',
        parentName: inquiryPayload.parentName || 'Not Provided',
        grade: inquiryPayload.grade || 'Not Specified',
        phone: inquiryPayload.phone || 'Not Provided',
        message: inquiryPayload.message || '',
        status: 'new'
      });
      localStorage.setItem('fes_inquiries', JSON.stringify(list));
    } catch (err) {
      console.warn('Storage error:', err);
    }
  }
}

function initAdmissionsForm() {
  const form = document.getElementById('admissions-inquiry-form');
  const modal = document.getElementById('success-modal');
  if (!form || !modal) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const studentName = form.querySelector('#student-name');
    const parentName = form.querySelector('#parent-name');
    const grade = form.querySelector('#applying-grade');
    const phone = form.querySelector('#contact-phone');
    const message = form.querySelector('#inquiry-message');

    let isValid = true;

    [studentName, parentName, grade, phone].forEach(input => {
      if (!input.value.trim()) {
        showError(input, 'This field is required');
        isValid = false;
      } else {
        clearError(input);
      }
    });

    if (phone.value.trim() && !/^[\d\s+\-()]{8,18}$/.test(phone.value.trim())) {
      showError(phone, 'Please enter a valid phone number');
      isValid = false;
    }

    if (!isValid) return;

    const sName = studentName.value.trim();
    const pName = parentName.value.trim();
    const sGrade = grade.value;
    const sPhone = phone.value.trim();
    const sMsg = message.value.trim();

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';
    }

    const timestamp = Date.now().toString().slice(-4);
    const refCode = `FES-${new Date().getFullYear()}-${timestamp}`;

    try {
      await persistDashboardInquiry({
        studentName: sName,
        parentName: pName,
        grade: sGrade,
        phone: sPhone,
        message: sMsg
      });

      const existing = JSON.parse(localStorage.getItem('fes_admissions') || '[]');
      existing.unshift({
        refCode,
        studentName: sName,
        parentName: pName,
        grade: sGrade,
        phone: sPhone,
        message: sMsg,
        submittedAt: new Date().toISOString()
      });
      localStorage.setItem('fes_admissions', JSON.stringify(existing));
    } catch (err) {
      console.warn('Inquiry persistence warning:', err);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
      }
    }

    const refDisplay = modal.querySelector('#modal-ref-code');
    const nameDisplay = modal.querySelector('#modal-applicant-name');
    if (refDisplay) refDisplay.textContent = refCode;
    if (nameDisplay) nameDisplay.textContent = sName;

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';

    form.reset();
  });

  function showError(input, msg) {
    const group = input.closest('.form-group');
    let err = group.querySelector('.form-error-msg');
    if (!err) {
      err = document.createElement('div');
      err.className = 'form-error-msg';
      group.appendChild(err);
    }
    err.textContent = msg;
    err.style.display = 'block';
    input.style.borderColor = '#D93025';
  }

  function clearError(input) {
    const group = input.closest('.form-group');
    const err = group.querySelector('.form-error-msg');
    if (err) err.style.display = 'none';
    input.style.borderColor = '';
  }
}

/* ---------------- 7. Contact Form Validation ---------------- */
function initContactForm() {
  const form = document.getElementById('contact-form');
  const statusDiv = document.getElementById('contact-form-status');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = form.querySelector('#contact-name');
    const email = form.querySelector('#contact-email');
    const phone = form.querySelector('#contact-tel');
    const message = form.querySelector('#contact-msg');

    if (!name.value.trim() || !phone.value.trim() || !message.value.trim()) {
      if (statusDiv) {
        statusDiv.innerHTML = '<div style="color: #D93025; font-size: 0.9rem; margin-top: 10px;">Please complete all required fields.</div>';
      }
      return;
    }

    const cName = name.value.trim();
    const cEmail = email.value.trim();
    const cPhone = phone.value.trim();
    const cMsg = message.value.trim();

    await persistDashboardInquiry({
      studentName: cName,
      parentName: cEmail ? `Email: ${cEmail}` : 'Contact Page Visitor',
      grade: 'Contact Inquiry',
      phone: cPhone,
      message: cMsg
    });

    try {
      const existing = JSON.parse(localStorage.getItem('fes_contact_inquiries') || '[]');
      existing.unshift({ name: cName, email: cEmail, phone: cPhone, message: cMsg, date: new Date().toISOString() });
      localStorage.setItem('fes_contact_inquiries', JSON.stringify(existing));
    } catch (err) {}

    if (statusDiv) {
      statusDiv.innerHTML = `
        <div style="background: #E6F4F1; border: 1px solid #CBE6E1; color: #055B64; padding: 14px 18px; border-radius: 8px; margin-top: 14px; font-size: 0.92rem;">
          <strong>Thank you, ${escapeHtml(cName)}!</strong> Your message has been received. Our administration will contact you shortly.
        </div>
      `;
    }

    form.reset();
  });
}

/* ---------------- 8. Generic Modal Closer & Triggers ---------------- */
function initModals() {
  const closeButtons = document.querySelectorAll('[data-close-modal]');
  closeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.modal-backdrop');
      if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
  });

  const backdrops = document.querySelectorAll('.modal-backdrop');
  backdrops.forEach(bd => {
    bd.addEventListener('click', (e) => {
      if (e.target === bd) {
        bd.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
  });

  // Read More About modal trigger
  const aboutBtn = document.getElementById('btn-about-more');
  const aboutModal = document.getElementById('about-modal');
  if (aboutBtn && aboutModal) {
    aboutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      aboutModal.classList.add('active');
      document.body.style.overflow = 'hidden';
    });
  }

  // Program details triggers
  const programButtons = document.querySelectorAll('.btn-learn-program');
  const programModal = document.getElementById('program-modal');
  if (programModal && programButtons.length) {
    programButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const title = btn.getAttribute('data-title');
        const desc = btn.getAttribute('data-desc');
        const grade = btn.getAttribute('data-grade');

        const titleEl = programModal.querySelector('#program-modal-title');
        const descEl = programModal.querySelector('#program-modal-desc');
        const gradeEl = programModal.querySelector('#program-modal-grade');

        if (titleEl) titleEl.textContent = title;
        if (descEl) descEl.textContent = desc;
        if (gradeEl) gradeEl.textContent = grade;

        programModal.classList.add('active');
        document.body.style.overflow = 'hidden';
      });
    });
  }
}
