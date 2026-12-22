/**
 * Falcon English School - Dynamic Content Loader
 * Connects the website to the CMS / data/site-content.json
 * Updates text, images, facilities, reviews, programs, and handles form submissions.
 */

(function () {
  'use strict';

  // Fetch content and render
  async function loadSiteContent() {
    try {
      let data = null;
      try {
        const response = await fetch('/api/content?t=' + Date.now());
        const ct = response.headers.get('content-type') || '';
        if (response.ok && ct.includes('application/json')) {
          data = await response.json();
        }
      } catch (e) {}

      if (!data) {
        try {
          const fallbackRes = await fetch('/data/site-content.json?t=' + Date.now());
          if (fallbackRes.ok) {
            data = await fallbackRes.json();
          }
        } catch (e) {}
      }

      if (!data) {
        try {
          const localSaved = localStorage.getItem('fes_site_content');
          if (localSaved) {
            data = JSON.parse(localSaved);
          }
        } catch (e) {}
      }

      if (data) {
        applyContent(data);
      }
    } catch (err) {
      console.warn('Error loading dynamic content:', err);
    }
  }

  function applyContent(data) {
    if (!data) return;

    // 1. General & Brand
    if (data.general) {
      const g = data.general;
      document.querySelectorAll('.school-name-text').forEach(el => el.textContent = g.schoolName);
      document.querySelectorAll('.school-tagline-text').forEach(el => el.textContent = g.tagline);
      document.querySelectorAll('.school-phone-text').forEach(el => el.textContent = g.phone);
      document.querySelectorAll('.school-email-text').forEach(el => el.textContent = g.email);
      document.querySelectorAll('.school-address-text').forEach(el => el.textContent = g.address);
      document.querySelectorAll('.school-hours-text').forEach(el => el.textContent = g.visitingHours);
      
      document.querySelectorAll('.school-phone-link').forEach(el => {
        el.href = 'tel:' + g.phone.replace(/[^0-9+]/g, '');
        el.textContent = g.phone;
      });
      document.querySelectorAll('.school-email-link').forEach(el => {
        el.href = 'mailto:' + g.email;
        el.textContent = g.email;
      });
      document.querySelectorAll('.school-maps-link').forEach(el => el.href = g.mapsUrl);
      document.querySelectorAll('.school-directions-link').forEach(el => el.href = g.mapsDirectionsUrl);
    }

    // 2. Hero Section
    if (data.hero) {
      const h = data.hero;
      const heroBadge = document.querySelector('#home .hero-badge');
      if (heroBadge) heroBadge.textContent = h.badge;

      const heroHeading = document.querySelector('#home .hero-heading');
      if (heroHeading) heroHeading.textContent = h.heading;

      const heroDesc = document.querySelector('#home .hero-description');
      if (heroDesc) heroDesc.textContent = h.description;

      const heroBtn1 = document.querySelector('#home .hero-cta-btn1');
      if (heroBtn1) {
        heroBtn1.textContent = h.btn1Text;
        if (h.btn1Link) heroBtn1.href = h.btn1Link;
      }
      const heroBtn2 = document.querySelector('#home .hero-cta-btn2');
      if (heroBtn2) {
        heroBtn2.textContent = h.btn2Text;
        if (h.btn2Link) heroBtn2.href = h.btn2Link;
      }

      if (h.bgImage) {
        const heroSec = document.querySelector('#home');
        if (heroSec) {
          heroSec.style.backgroundImage = `linear-gradient(135deg, rgba(23,42,58,0.92), rgba(8,126,139,0.85)), url('${h.bgImage}')`;
        }
      }

      const card1Title = document.querySelector('.hero-feature-card1 h4');
      const card1Desc = document.querySelector('.hero-feature-card1 p');
      if (card1Title && h.card1Title) card1Title.textContent = h.card1Title;
      if (card1Desc && h.card1Desc) card1Desc.textContent = h.card1Desc;

      const card2Title = document.querySelector('.hero-feature-card2 h4');
      const card2Desc = document.querySelector('.hero-feature-card2 p');
      if (card2Title && h.card2Title) card2Title.textContent = h.card2Title;
      if (card2Desc && h.card2Desc) card2Desc.textContent = h.card2Desc;
    }

    // 3. About Us Section
    if (data.about) {
      const a = data.about;
      const aboutHeading = document.querySelector('#about .section-title');
      if (aboutHeading) aboutHeading.textContent = a.heading;

      const aboutLead = document.querySelector('#about .about-lead-text');
      if (aboutLead) aboutLead.textContent = a.lead;

      const aboutP1 = document.querySelector('#about .about-p1');
      if (aboutP1) aboutP1.textContent = a.paragraph1;

      const aboutP2 = document.querySelector('#about .about-p2');
      if (aboutP2) aboutP2.textContent = a.paragraph2;

      const aboutImg = document.querySelector('#about .about-image-frame img');
      if (aboutImg && a.image) aboutImg.src = a.image;
    }

    // 4. Leadership (Director First, Principal Second)
    if (data.leadership) {
      const l = data.leadership;
      if (l.director) {
        const d = l.director;
        const dCard = document.querySelector('.leadership-card:nth-child(1)');
        if (dCard) {
          const img = dCard.querySelector('.portrait-circle img');
          if (img && d.image) img.src = d.image;
          const badge = dCard.querySelector('.leadership-role-badge');
          if (badge && d.badge) badge.textContent = d.badge;
          const name = dCard.querySelector('.leader-name');
          if (name) name.textContent = d.name;
          const title = dCard.querySelector('.leader-title-tag');
          if (title) title.textContent = d.title;
          const spec = dCard.querySelector('.leader-specialization');
          if (spec) spec.textContent = d.specialization;
          const desc = dCard.querySelector('.leader-desc');
          if (desc) desc.textContent = d.description;
        }
      }

      if (l.principal) {
        const p = l.principal;
        const pCard = document.querySelector('.leadership-card:nth-child(2)');
        if (pCard) {
          const img = pCard.querySelector('.portrait-circle img');
          if (img && p.image) img.src = p.image;
          const badge = pCard.querySelector('.leadership-role-badge');
          if (badge && p.badge) badge.textContent = p.badge;
          const name = pCard.querySelector('.leader-name');
          if (name) name.textContent = p.name;
          const title = pCard.querySelector('.leader-title-tag');
          if (title) title.textContent = p.title;
          const spec = pCard.querySelector('.leader-specialization');
          if (spec) spec.textContent = p.specialization;
          const desc = pCard.querySelector('.leader-desc');
          if (desc) desc.textContent = p.description;
        }
      }
    }

    // 5. Facilities Section
    if (data.facilities && Array.isArray(data.facilities) && data.facilities.length > 0) {
      const grid = document.querySelector('#facilities .facilities-grid');
      const iconMap = {
        classrooms: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zM7 10h2v7H7zm4-3h2v10h-2zm4 6h2v4h-2z"/></svg>',
        computer: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6z"/></svg>',
        science: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M7 2v2h1v6.2l-3.84 6.53C3.53 17.8 4.3 19 5.5 19h13c1.2 0 1.97-1.2 1.34-2.27L16 10.2V4h1V2H7zm4 2h2v6.7l2.53 4.3H8.47L11 10.7V4z"/></svg>',
        digital: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M21 3H3c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.1-.9-2-2-2zm0 14H3V5h18v12z"/></svg>',
        library: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 4h5v8l-2.5-1.5L6 12V4z"/></svg>',
        water: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c-5.33 4.55-8 8.48-8 11.8 0 4.98 3.8 8.2 8 8.2s8-3.22 8-8.2c0-3.32-2.67-7.25-8-11.8z"/></svg>',
        security: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z"/></svg>',
        sports: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>',
        arts: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3c-4.97 0-9 4.03-9 9 0 2.12.74 4.07 1.97 5.61L4.35 19.4c-.39.39-.39 1.02 0 1.41.39.39 1.02.39 1.41 0l1.9-1.9C9.22 19.64 10.57 20 12 20c4.97 0 9-4.03 9-9s-4.03-9-9-9z"/></svg>',
        guidance: '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>'
      };
      const catTagMap = { academic: 'Academic', tech: 'Labs & Tech', wellness: 'Well-being' };
      if (grid) {
        grid.innerHTML = data.facilities.map(fac => {
          const cleanTag = String(fac.vipTag || 'VIP Facility').replace(/^[^\w\s]+\s*/, '');
          const iconSvg = iconMap[fac.icon] || iconMap.guidance;
          const catChip = catTagMap[fac.category] || 'Campus';
          return `
          <div class="facility-card" data-cat="${fac.category}">
            <div class="facility-img-wrap">
              <img src="${fac.image}" alt="${fac.title}" loading="lazy">
              <span class="facility-img-badge">${catChip}</span>
              <span class="facility-icon-floating" aria-hidden="true">${iconSvg}</span>
            </div>
            <div class="facility-content">
              <h4>${fac.title}</h4>
              <p>${fac.description}</p>
              <div class="facility-footer">
                <span class="facility-vip-tag"><span class="facility-check-dot"></span>${cleanTag}</span>
              </div>
            </div>
          </div>
        `;
        }).join('');

        // Re-initialize filter pills
        if (typeof window.initFacilityFilter === 'function') {
          window.initFacilityFilter();
        }
      }
    }

    // 6. Academic Programs Section
    if (data.academics && Array.isArray(data.academics) && data.academics.length > 0) {
      const track = document.getElementById('programs-track');
      if (track) {
        track.innerHTML = data.academics.map(prog => `
          <div class="program-scroll-card">
            <div class="program-card-header">
              <div class="program-icon-box">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/></svg>
              </div>
              <div>
                <h3>${prog.title}</h3>
                <span class="program-grade-tag">${prog.grade}</span>
              </div>
            </div>
            <p>${prog.description}</p>
            <div class="program-card-footer">
              <button class="btn btn-sm btn-outline-teal btn-learn-program" 
                      data-title="${prog.title}" 
                      data-grade="${prog.grade}" 
                      data-desc="${prog.modalDesc || prog.description}">
                Learn More →
              </button>
            </div>
          </div>
        `).join('');

        // Re-attach modal listeners
        document.querySelectorAll('.btn-learn-program').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const title = e.currentTarget.getAttribute('data-title');
            const grade = e.currentTarget.getAttribute('data-grade');
            const desc = e.currentTarget.getAttribute('data-desc');
            const modalTitle = document.getElementById('program-modal-title');
            const modalGrade = document.getElementById('program-modal-grade');
            const modalDesc = document.getElementById('program-modal-desc');
            const modal = document.getElementById('program-modal');
            if (modalTitle) modalTitle.textContent = title;
            if (modalGrade) modalGrade.textContent = grade;
            if (modalDesc) modalDesc.textContent = desc;
            if (modal) modal.classList.add('active');
          });
        });
      }
    }

    // 7. Reviews / Testimonials Section
    if (data.reviews && Array.isArray(data.reviews) && data.reviews.length > 0) {
      const revTrack = document.getElementById('reviews-track');
      if (revTrack) {
        revTrack.innerHTML = data.reviews.map(rev => {
          const isParent = rev.type === 'parent';
          const pillClass = isParent ? 'parent-pill' : 'student-pill';
          const pillText = isParent ? 'Parent Endorsement' : 'Student Perspective';
          const avatarClass = isParent ? '' : 'student';
          const stars = '★'.repeat(rev.stars || 5);

          return `
            <div class="testimonial-scroll-card" data-type="${rev.type}">
              <span class="testimonial-type-pill ${pillClass}">${pillText}</span>
              <div class="star-rating">${stars}</div>
              <p class="testimonial-quote">"${rev.quote}"</p>
              <div class="testimonial-author">
                <div class="author-avatar ${avatarClass}">${rev.avatar || rev.name.substring(0, 2).toUpperCase()}</div>
                <div class="author-meta">
                  <h4>${rev.name}</h4>
                  <span>${rev.role}</span>
                </div>
              </div>
            </div>
          `;
        }).join('');

        // Re-bind testimonial filter tabs
        if (typeof window.initTestimonialTabs === 'function') {
          window.initTestimonialTabs();
        }
      }
    }

    // 8. Gallery Section (Delegated to Advanced Gallery Engine)
    if (data.gallery && Array.isArray(data.gallery) && data.gallery.length > 0) {
      if (typeof window.initAdvancedGallery === 'function') {
        window.initAdvancedGallery(data.gallery);
      }
    }

    // 9. Admissions Section
    if (data.admissions) {
      const adm = data.admissions;
      const heading = document.querySelector('#admissions h2');
      if (heading) heading.textContent = adm.heading;

      const desc = document.querySelector('#admissions .admissions-info p');
      if (desc) desc.textContent = adm.description;
    }
  }

  // Handle Form Submission for Admissions Inquiry
  function initAdmissionFormHandler() {
    const form = document.getElementById('admissions-inquiry-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const studentName = document.getElementById('student-name')?.value.trim();
      const parentName = document.getElementById('parent-name')?.value.trim();
      const grade = document.getElementById('applying-grade')?.value;
      const phone = document.getElementById('contact-phone')?.value.trim();
      const message = document.getElementById('inquiry-message')?.value.trim();

      if (!studentName || !parentName || !grade || !phone) {
        alert('Please fill in all required fields (Student Name, Parent Name, Class, Phone).');
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = 'Submitting... ⏳';

      try {
        let handledByServer = false;
        try {
          const res = await fetch('/api/inquiry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ studentName, parentName, grade, phone, message })
          });
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            handledByServer = true;
            const result = await res.json();
            if (result.success) {
              form.reset();
              showSuccessNotification('Inquiry Submitted!', 'Thank you! Your admission inquiry has been registered. Our admissions desk will call you shortly.');
            } else {
              alert('Submission error: ' + (result.error || 'Please try again.'));
            }
          }
        } catch (err) {}

        if (!handledByServer) {
          // Fallback for static/cloud hosting
          let list = [];
          try {
            const raw = localStorage.getItem('fes_inquiries');
            if (raw) list = JSON.parse(raw);
          } catch (e) {}
          list.unshift({
            id: 'inq-' + Date.now(),
            timestamp: new Date().toISOString(),
            studentName,
            parentName,
            grade,
            phone,
            message: message || '',
            status: 'new'
          });
          localStorage.setItem('fes_inquiries', JSON.stringify(list));
          form.reset();
          showSuccessNotification('Inquiry Submitted!', 'Thank you! Your admission inquiry has been registered. Our admissions desk will call you shortly.');
        }
      } catch (err) {
        alert('Could not submit inquiry. Please check your connection or contact us directly at +92 3XX-XXXXXXX.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
      }
    });
  }

  // Elegant notification modal/toast
  function showSuccessNotification(title, message) {
    let toast = document.getElementById('fes-success-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'fes-success-toast';
      toast.style.cssText = `
        position: fixed;
        bottom: 24px;
        right: 24px;
        background: #172A3A;
        color: #FFF;
        padding: 18px 24px;
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        border-left: 5px solid #087E8B;
        z-index: 10000;
        max-width: 420px;
        font-family: inherit;
        animation: slideInUp 0.35s ease;
      `;
      document.body.appendChild(toast);
    }

    toast.innerHTML = `
      <div style="display: flex; align-items: flex-start; gap: 12px;">
        <span style="font-size: 1.5rem; color: #F4B942;">✓</span>
        <div>
          <strong style="display: block; font-size: 1.05rem; margin-bottom: 4px; color: #F7F9FA;">${title}</strong>
          <p style="margin: 0; font-size: 0.88rem; color: rgba(255,255,255,0.85); line-height: 1.4;">${message}</p>
        </div>
      </div>
    `;

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.5s ease';
      setTimeout(() => toast.remove(), 500);
    }, 5500);
  }

  // Initialize on DOM Ready (form submission is handled cleanly by main.js)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      loadSiteContent();
    });
  } else {
    loadSiteContent();
  }

  // Expose global reload function
  window.reloadSiteContent = loadSiteContent;
})();
