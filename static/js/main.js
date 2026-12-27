(function () {
  const DATA = window.PORTFOLIO_DATA;
  const html = document.documentElement;

  let currentLang = html.getAttribute('lang') === 'en' ? 'en' : 'fa';
  let currentFilter = 'all';
  let themePref = localStorage.getItem('asg-theme') || 'system';
  let projectsList = [...DATA.projects];
  let syncSource = 'local'; // 'github-live' | 'cache' | 'local'
  let activeSlide = 0;
  let autoSlideTimer = null;
  let userPausedAuto = false;
  let resumeAfterIdleTimer = null;
  const SLIDE_INTERVAL_MS = 5000;
  const mqDark = window.matchMedia('(prefers-color-scheme: dark)');

  /* =========================================================
     Theme handling (default: system)
     ========================================================= */
  const THEME_ICONS = {
    system: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    light: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    dark: '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'
  };

  function resolveTheme(pref) {
    if (pref === 'system') return mqDark.matches ? 'dark' : 'light';
    return pref;
  }

  function applyTheme(pref) {
    themePref = pref;
    const resolved = resolveTheme(pref);
    html.setAttribute('data-theme', resolved);
    html.setAttribute('data-theme-pref', pref);
    const iconEl = document.getElementById('themeIcon');
    const btn = document.getElementById('themeToggle');
    if (iconEl) iconEl.innerHTML = THEME_ICONS[pref] || THEME_ICONS.system;
    if (btn) {
      const label = DATA.i18n[currentLang][`theme.${pref}`] || pref;
      btn.setAttribute('title', label);
      btn.setAttribute('aria-label', label);
    }
  }

  mqDark.addEventListener('change', () => {
    if (themePref === 'system') applyTheme('system');
  });

  document.getElementById('themeToggle').addEventListener('click', () => {
    const order = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(themePref) + 1) % order.length];
    try { localStorage.setItem('asg-theme', next); } catch (e) {}
    applyTheme(next);
  });

  /* =========================================================
     Language handling (fa RTL / en LTR)
     ========================================================= */
  function t(key) {
    return (DATA.i18n[currentLang] && DATA.i18n[currentLang][key]) || key;
  }

  function applyStaticI18n() {
    html.setAttribute('lang', currentLang);
    html.setAttribute('dir', currentLang === 'fa' ? 'rtl' : 'ltr');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (DATA.i18n[currentLang][key] !== undefined) {
        el.textContent = DATA.i18n[currentLang][key];
      }
    });

    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      if (DATA.i18n[currentLang][key] !== undefined) {
        el.setAttribute('aria-label', DATA.i18n[currentLang][key]);
      }
    });

    const langLabel = document.getElementById('langLabel');
    if (langLabel) langLabel.textContent = currentLang === 'fa' ? 'EN' : 'FA';

    document.title = currentLang === 'fa'
      ? 'امیرسعید گل بازی | مهندس نرم‌افزار و توسعه‌دهنده Full-Stack'
      : 'Amir Saeed Golbazi | Software Engineer & Full-Stack Developer';

    applyTheme(themePref);
  }

  function renderStats() {
    const container = document.getElementById('statsGrid');
    container.innerHTML = DATA.stats.map((s) => `
      <div class="stat-item">
        <div class="stat-value ltr-text">${s.value}</div>
        <div class="stat-label">${s.label[currentLang]}</div>
      </div>
    `).join('');
  }

  function renderPillars() {
    const container = document.getElementById('pillarsGrid');
    container.innerHTML = DATA.pillars.map((p) => `
      <div class="pillar-card card">
        <div class="pillar-icon" aria-hidden="true">${p.icon}</div>
        <h3 class="pillar-title">${p.title[currentLang]}</h3>
        <p class="pillar-desc">${p.desc[currentLang]}</p>
      </div>
    `).join('');
  }

  function renderSkills() {
    const container = document.getElementById('skillsGrid');
    container.innerHTML = DATA.skillGroups.map((g) => `
      <div class="skill-card card reveal">
        <div class="skill-card-head">
          <div class="skill-icon" aria-hidden="true">${g.icon}</div>
          <h3 class="skill-title">${g.title[currentLang]}</h3>
        </div>
        <div class="tag-list">
          ${g.items.map((item) => `<span class="tag">${item}</span>`).join('')}
        </div>
      </div>
    `).join('');
  }

  function renderFilters() {
    const bar = document.getElementById('filterBar');
    bar.innerHTML = DATA.filters.map((f) => `
      <button type="button" role="tab" aria-selected="${f.id === currentFilter}"
        class="filter-btn ${f.id === currentFilter ? 'active' : ''}"
        data-filter="${f.id}">
        ${f.label[currentLang]}
      </button>
    `).join('');

    bar.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentFilter = btn.getAttribute('data-filter');
        renderFilters();
        renderProjects();
        observeReveals();
      });
    });
  }

  function renderBackendPoints() {
    const el = document.getElementById('backendPoints');
    if (!el || !DATA.backendPoints) return;
    el.innerHTML = DATA.backendPoints.map((pt) => `
      <div class="backend-point">
        <span class="backend-point-icon" aria-hidden="true">${pt.icon}</span>
        <div>
          <strong>${pt.title[currentLang]}</strong>
          <span>${pt.desc[currentLang]}</span>
        </div>
      </div>
    `).join('');
  }

  function getFilteredProjects() {
    return currentFilter === 'all'
      ? projectsList
      : projectsList.filter((p) => (p.categories || []).includes(currentFilter));
  }

  function updateSyncBadge() {
    const badge = document.getElementById('syncStatus');
    const text = document.getElementById('syncText');
    if (!badge || !text) return;
    if (syncSource === 'github-live') {
      badge.classList.add('live');
      text.textContent = t('projects.syncLive');
    } else if (syncSource === 'cache' || syncSource === 'stale-cache') {
      badge.classList.add('live');
      text.textContent = t('projects.syncCache');
    } else {
      badge.classList.remove('live');
      text.textContent = t('projects.syncLocal');
    }
  }

  function mergeLiveGithubRepos(apiRepos) {
    const curatedByRepo = new Map();
    DATA.projects.forEach((p) => {
      if (p.github) {
        const repoName = p.github.replace(/\/+$/, '').split('/').pop().toLowerCase();
        curatedByRepo.set(repoName, p);
      }
    });

    const merged = [];
    const seenIds = new Set();

    apiRepos.forEach((repo) => {
      const key = (repo.name || '').toLowerCase();
      const curated = curatedByRepo.get(key);
      if (curated) {
        seenIds.add(curated.id);
        merged.push({
          ...curated,
          language: repo.language || curated.language,
          stars: repo.stars || 0,
          forks: repo.forks || 0,
          pushedAt: repo.pushed_at || ''
        });
      } else {
        // Automatically show brand-new GitHub repos with zero frontend edits!
        const id = `gh-${key}`;
        seenIds.add(id);
        const lang = repo.language || 'Code';
        const desc = repo.description || `Open-source repository on GitHub (${repo.name}).`;
        merged.push({
          id,
          icon: '📦',
          featured: true,
          isNewGithub: true,
          categories: ['fullstack'],
          language: lang,
          title: { fa: repo.name, en: repo.name },
          summary: { fa: desc, en: desc },
          highlights: {
            fa: [`مخزن زنده دریافت‌شده از GitHub (${repo.full_name || repo.name})`, `زبان اصلی: ${lang}`],
            en: [`Live repository synced from GitHub (${repo.full_name || repo.name})`, `Primary language: ${lang}`]
          },
          tech: [lang, ...(repo.topics || []).slice(0, 4)],
          github: repo.html_url,
          stars: repo.stars || 0,
          forks: repo.forks || 0
        });
      }
    });

    // Keep curated non-GitHub projects (e.g. Loan Calculator API) at the end
    DATA.projects.forEach((p) => {
      if (!seenIds.has(p.id)) merged.push(p);
    });

    projectsList = merged;
  }

  async function syncProjectsFromBackend() {
    try {
      const res = await fetch('/api/projects/', { headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.repos) && data.repos.length > 0) {
        syncSource = data.source || 'cache';
        mergeLiveGithubRepos(data.repos);
        updateSyncBadge();
        renderProjects();
        observeReveals();
      }
    } catch (e) {
      // Static file mode fallback — keep curated DATA.projects
      syncSource = 'local';
      updateSyncBadge();
    }
  }

  function renderProjectsMarquee() {
    // Replaced by full 5-second auto-sliding carousel in renderProjects()
  }

  function restartProgressBar() {
    const fill = document.getElementById('carouselProgressFill');
    if (!fill) return;
    fill.classList.remove('running');
    void fill.offsetWidth;
    if (!userPausedAuto) fill.classList.add('running');
  }

  function stopAutoSlide() {
    clearInterval(autoSlideTimer);
    autoSlideTimer = null;
    const fill = document.getElementById('carouselProgressFill');
    if (fill) fill.classList.remove('running');
  }

  function applySlidePosition() {
    const track = document.getElementById('spotlightTrack');
    if (!track) return;
    const isRtl = html.getAttribute('dir') === 'rtl';
    const offset = isRtl ? activeSlide * 100 : -activeSlide * 100;
    track.style.transform = `translate3d(${offset}%, 0, 0)`;
  }

  function goToSlide(index) {
    const deck = document.getElementById('projectsCarousel');
    if (!deck) return;
    const slides = deck.querySelectorAll('.spotlight-slide');
    if (!slides.length) return;
    activeSlide = ((index % slides.length) + slides.length) % slides.length;
    applySlidePosition();
    updateDots();
    if (!userPausedAuto) restartProgressBar();
  }

  function updateDots() {
    document.querySelectorAll('.carousel-dot').forEach((dot, idx) => {
      dot.classList.toggle('active', idx === activeSlide);
      dot.setAttribute('aria-selected', String(idx === activeSlide));
    });
  }

  function startAutoSlide() {
    stopAutoSlide();
    if (userPausedAuto) return;
    const deck = document.getElementById('projectsCarousel');
    if (!deck || deck.querySelectorAll('.spotlight-slide').length <= 1) return;
    restartProgressBar();
    autoSlideTimer = setInterval(() => {
      if (userPausedAuto || document.hidden) return;
      goToSlide(activeSlide + 1);
    }, SLIDE_INTERVAL_MS);
  }

  function pauseAutoTemporarily(ms = 10000) {
    userPausedAuto = true;
    stopAutoSlide();
    clearTimeout(resumeAfterIdleTimer);
    resumeAfterIdleTimer = setTimeout(() => {
      userPausedAuto = false;
      startAutoSlide();
    }, ms);
  }

  function renderProjects() {
    const deck = document.getElementById('projectsCarousel');
    const dotsEl = document.getElementById('carouselDots');
    if (!deck || !dotsEl) return;

    const items = getFilteredProjects();
    activeSlide = 0;

    deck.innerHTML = `<div class="spotlight-track" id="spotlightTrack">${items.map((p, idx) => {
      const highlights = (p.highlights && p.highlights[currentLang]) || [];
      return `
      <article class="spotlight-slide" data-slide-index="${idx}">
        <div>
          <div class="project-top">
            <div class="project-icon" aria-hidden="true">${p.icon}</div>
            <div class="project-badges">
              ${p.isNewGithub ? `<span class="badge-featured">${t('projects.newFromGithub')}</span>` : (p.featured ? `<span class="badge-featured">${t('projects.featured')}</span>` : '')}
              <span class="badge-lang">${p.language}</span>
            </div>
          </div>
          <h3 class="project-title">${p.title[currentLang]}</h3>
          <p class="project-desc">${p.summary[currentLang]}</p>
          ${highlights.length ? `
            <ul class="spotlight-highlights">
              ${highlights.slice(0, 4).map((h) => `<li>${h}</li>`).join('')}
            </ul>
          ` : ''}
          <div class="project-tech">
            ${p.tech.slice(0, 6).map((tech) => `<span class="tag">${tech}</span>`).join('')}
          </div>
        </div>
        <div class="project-footer">
          <button type="button" class="project-link-btn" data-open-project="${p.id}">
            <span>${t('projects.details')}</span>
            <svg class="icon-sm arrow-dir" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14"></path>
              <path d="m12 5 7 7-7 7"></path>
            </svg>
          </button>
          ${p.github ? `
            <a href="${p.github}" target="_blank" rel="noopener noreferrer" class="project-ext-link">
              <svg class="icon-sm" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.17 1.18a10.97 10.97 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>
              <span>GitHub</span>
            </a>
          ` : `
            <a href="${p.mrpyweb}" target="_blank" rel="noopener noreferrer" class="project-ext-link">
              <span>MrPyWeb ↗</span>
            </a>
          `}
        </div>
      </article>
    `;
    }).join('')}</div>`;

    dotsEl.innerHTML = items.map((_, idx) => `
      <button type="button" class="carousel-dot ${idx === 0 ? 'active' : ''}" role="tab" aria-selected="${idx === 0}" aria-label="Slide ${idx + 1}" data-slide="${idx}"></button>
    `).join('');

    // Clicking a peeking slide brings it to front
    deck.querySelectorAll('.spotlight-slide').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button, a')) return;
        const idx = Number(card.getAttribute('data-slide-index'));
        if (idx !== activeSlide) {
          pauseAutoTemporarily();
          goToSlide(idx);
        }
      });
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    });

    deck.querySelectorAll('[data-open-project]').forEach((btn) => {
      btn.addEventListener('click', () => openProjectModal(btn.getAttribute('data-open-project')));
    });

    dotsEl.querySelectorAll('[data-slide]').forEach((dot) => {
      dot.addEventListener('click', () => {
        pauseAutoTemporarily();
        goToSlide(Number(dot.getAttribute('data-slide')));
      });
    });

    applySlidePosition();
    updateSyncBadge();
    startAutoSlide();
  }

  function renderCredentials() {
    const expEl = document.getElementById('experienceList');
    expEl.innerHTML = DATA.experience.map((e) => `
      <div class="timeline-card card">
        <div class="timeline-header">
          <div class="timeline-role">${e.role[currentLang]}</div>
          <span class="timeline-period">${e.period[currentLang]}</span>
        </div>
        <div class="timeline-org">${e.org[currentLang]}</div>
        <p class="timeline-desc">${e.desc[currentLang]}</p>
      </div>
    `).join('');

    const certEl = document.getElementById('certList');
    certEl.innerHTML = DATA.certificates.map((c) => `
      <div class="cert-card card">
        <div class="cert-main">
          <div class="cert-badge" aria-hidden="true">${c.icon}</div>
          <div>
            <div class="cert-title">${c.title[currentLang]}</div>
            <div class="cert-issuer">${c.issuer[currentLang]}</div>
          </div>
        </div>
        <span class="cert-verified">✓ ${t('cred.verified')}</span>
      </div>
    `).join('');
  }

  function renderAll() {
    applyStaticI18n();
    renderStats();
    renderPillars();
    renderSkills();
    renderBackendPoints();
    renderProjectsMarquee();
    renderFilters();
    renderProjects();
    renderCredentials();
    observeReveals();
  }

  document.getElementById('langToggle').addEventListener('click', () => {
    currentLang = currentLang === 'fa' ? 'en' : 'fa';
    try { localStorage.setItem('asg-lang', currentLang); } catch (e) {}
    renderAll();
    applySlidePosition();
  });

  /* =========================================================
     Project Modal
     ========================================================= */
  const modal = document.getElementById('projectModal');
  const modalBody = document.getElementById('modalBody');
  const modalClose = document.getElementById('modalClose');

  function openProjectModal(id) {
    const p = projectsList.find((item) => item.id === id) || DATA.projects.find((item) => item.id === id);
    if (!p) return;

    modalBody.innerHTML = `
      <h3 class="modal-title" id="modalTitle">${p.icon} ${p.title[currentLang]}</h3>
      <div class="modal-meta">
        <span class="badge-lang">${p.language}</span>
        ${p.featured ? `<span class="badge-featured">${t('projects.featured')}</span>` : ''}
      </div>
      <p class="modal-desc">${p.summary[currentLang]}</p>
      <h4 class="modal-list-title">${t('projects.highlights')}</h4>
      <ul class="modal-list">
        ${p.highlights[currentLang].map((h) => `<li>${h}</li>`).join('')}
      </ul>
      <div class="tag-list">
        ${p.tech.map((tech) => `<span class="tag">${tech}</span>`).join('')}
      </div>
      <div class="modal-actions">
        ${p.github ? `
          <a href="${p.github}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
            <span>${t('projects.source')} (GitHub)</span>
          </a>
        ` : ''}
        ${p.mrpyweb ? `
          <a href="${p.mrpyweb}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
            <span>MrPyWeb Profile ↗</span>
          </a>
        ` : ''}
      </div>
    `;

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeProjectModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  modalClose.addEventListener('click', closeProjectModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeProjectModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeProjectModal();
  });

  /* =========================================================
     Mobile Drawer
     ========================================================= */
  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');

  menuToggle.addEventListener('click', () => {
    const isHidden = mobileDrawer.hidden;
    mobileDrawer.hidden = !isHidden;
    menuToggle.setAttribute('aria-expanded', String(isHidden));
  });

  mobileDrawer.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      mobileDrawer.hidden = true;
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });

  /* =========================================================
     Copy to clipboard + Toast
     ========================================================= */
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const value = btn.getAttribute('data-copy');
      try {
        await navigator.clipboard.writeText(value);
      } catch (err) {
        const tmp = document.createElement('textarea');
        tmp.value = value;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        document.body.removeChild(tmp);
      }
      showToast(`${t('toast.copied')} ${value}`);
    });
  });

  /* =========================================================
     Scroll Reveal & Active Nav Link
     ========================================================= */
  let revealObserver = null;

  function observeReveals() {
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('visible'));
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -24px 0px' });
    }

    document.querySelectorAll('.reveal:not(.visible)').forEach((el) => revealObserver.observe(el));
  }

  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const sections = navLinks.map((l) => document.querySelector(l.getAttribute('href'))).filter(Boolean);

  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = `#${entry.target.id}`;
          navLinks.forEach((l) => l.classList.toggle('active', l.getAttribute('href') === id));
        }
      });
    }, { rootMargin: '-40% 0px -50% 0px' });

    sections.forEach((s) => spy.observe(s));
  }

  // Scroll progress bar & subtle background parallax
  const scrollProgress = document.getElementById('scrollProgress');
  let scrollTicking = false;

  function updateScrollEffects() {
    const y = window.scrollY || 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollProgress && max > 0) {
      scrollProgress.style.width = `${Math.min(100, (y / max) * 100)}%`;
    }
    html.style.setProperty('--scroll-y', `${y}px`);
    scrollTicking = false;
  }

  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      requestAnimationFrame(updateScrollEffects);
      scrollTicking = true;
    }
  }, { passive: true });
  updateScrollEffects();

  // Wire carousel controls & pause-on-interaction
  const carouselWrapper = document.getElementById('carouselWrapper');
  const carouselViewport = document.getElementById('projectsCarousel');
  const carouselPrev = document.getElementById('carouselPrev');
  const carouselNext = document.getElementById('carouselNext');

  if (carouselPrev) {
    carouselPrev.addEventListener('click', () => {
      pauseAutoTemporarily();
      goToSlide(activeSlide - 1);
    });
  }
  if (carouselNext) {
    carouselNext.addEventListener('click', () => {
      pauseAutoTemporarily();
      goToSlide(activeSlide + 1);
    });
  }
  if (carouselWrapper) {
    carouselWrapper.addEventListener('mouseenter', () => stopAutoSlide());
    carouselWrapper.addEventListener('mouseleave', () => {
      if (!userPausedAuto) startAutoSlide();
    });
  }
  if (carouselViewport) {
    let swipeStartX = null;
    carouselViewport.addEventListener('touchstart', (e) => {
      swipeStartX = e.touches[0].clientX;
      pauseAutoTemporarily();
    }, { passive: true });
    carouselViewport.addEventListener('touchend', (e) => {
      if (swipeStartX === null) return;
      const dx = e.changedTouches[0].clientX - swipeStartX;
      swipeStartX = null;
      if (Math.abs(dx) > 45) {
        const isRtl = html.getAttribute('dir') === 'rtl';
        const step = (dx < 0) ? (isRtl ? -1 : 1) : (isRtl ? 1 : -1);
        goToSlide(activeSlide + step);
      }
    }, { passive: true });
    carouselViewport.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 20) {
        pauseAutoTemporarily();
        goToSlide(activeSlide + (e.deltaX > 0 ? 1 : -1));
      }
    }, { passive: true });
    carouselViewport.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        pauseAutoTemporarily();
        const isRtl = html.getAttribute('dir') === 'rtl';
        const next = e.key === 'ArrowRight' ? (isRtl ? -1 : 1) : (isRtl ? 1 : -1);
        goToSlide(activeSlide + next);
      }
    });
  }

  // Initial render + live backend GitHub sync
  renderAll();
  syncProjectsFromBackend();
})();
