/**
 * The New Me - Mobile Responsiveness Scripts
 * Handles: hamburger menu, mobile drawer, scroll lock, sticky header shadow
 */

(function () {
  'use strict';

  // Preserve exact scroll position across page refreshes
  const scrollKey = 'tnm_scroll_' + (window.location.pathname || '/');
  const saveScrollPos = () => {
    try {
      sessionStorage.setItem(scrollKey, String(window.scrollY || window.pageYOffset || 0));
    } catch (_) {}
  };
  window.addEventListener('pagehide', saveScrollPos);
  window.addEventListener('beforeunload', saveScrollPos);
  let saveTimer = null;
  window.addEventListener('scroll', () => {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveScrollPos();
    }, 200);
  }, { passive: true });
  window.addEventListener('load', () => {
    try {
      const saved = parseInt(sessionStorage.getItem(scrollKey) || '', 10);
      if (!isNaN(saved) && saved > 0) {
        requestAnimationFrame(() => {
          setTimeout(() => {
            window.scrollTo({ top: saved, left: 0, behavior: 'auto' });
          }, 80);
        });
      }
    } catch (_) {}
  });

  // Clone story video cards once for seamless infinite marquee loop
  const storyTrack = document.querySelector('.story-grid-desktop');
  if (storyTrack && !storyTrack.dataset.cloned) {
    storyTrack.dataset.cloned = 'true';
    Array.from(storyTrack.children).forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      storyTrack.appendChild(clone);
    });
  }

  // --- DOM references ---
  const hamburgerBtn = document.getElementById('hamburgerBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const drawerClose = document.getElementById('drawerClose');
  const header = document.querySelector('.header');

  // --- Mobile Drawer Initialization ---
  if (hamburgerBtn && mobileDrawer && drawerBackdrop && drawerClose) {
    let scrollPosition = 0;

    // Drawer open/close
    function openDrawer() {
      scrollPosition = window.pageYOffset;
      mobileDrawer.classList.add('open');
      drawerBackdrop.classList.add('open');
      hamburgerBtn.classList.add('active');
      hamburgerBtn.setAttribute('aria-expanded', 'true');
      
      // Lock body scroll
      document.body.classList.add('drawer-open');
      document.body.style.top = `-${scrollPosition}px`;
    }

    function closeDrawer() {
      mobileDrawer.classList.remove('open');
      drawerBackdrop.classList.remove('open');
      hamburgerBtn.classList.remove('active');
      hamburgerBtn.setAttribute('aria-expanded', 'false');
      
      // Restore body scroll
      document.body.classList.remove('drawer-open');
      document.body.style.top = '';
      window.scrollTo(0, scrollPosition);
    }

    // Event listeners
    hamburgerBtn.addEventListener('click', function () {
      if (mobileDrawer.classList.contains('open')) {
        closeDrawer();
      } else {
        openDrawer();
      }
    });

    drawerClose.addEventListener('click', closeDrawer);
    drawerBackdrop.addEventListener('click', closeDrawer);

    // Close drawer on Escape key
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && mobileDrawer.classList.contains('open')) {
        closeDrawer();
      }
    });

    // Close drawer when a nav link is clicked
    const drawerLinks = mobileDrawer.querySelectorAll('.drawer-link');
    drawerLinks.forEach(function (link) {
      link.addEventListener('click', closeDrawer);
    });

    // Close drawer on window resize to desktop
    let resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (window.innerWidth > 768 && mobileDrawer.classList.contains('open')) {
          closeDrawer();
        }
      }, 150);
    });
  }

  // --- Sticky header shadow on scroll ---
  if (header) {
    let ticking = false;
    function updateHeaderShadow() {
      if (window.pageYOffset > 10) {
        header.classList.add('is-scrolled');
      } else {
        header.classList.remove('is-scrolled');
      }
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        window.requestAnimationFrame(updateHeaderShadow);
        ticking = true;
      }
    }, { passive: true });

    // Initial check on load
    updateHeaderShadow();
  }

  // --- Video Modal Logic ---
  const modal = document.getElementById('video-modal');
  const modalClose = document.getElementById('modal-close');
  const videoContainer = document.getElementById('modal-video-container');
  const openButtons = document.querySelectorAll('.js-open-video');

  function openModal(url, type) {
    if (!modal) return;
    videoContainer.innerHTML = ''; // clear previous
    
    // Auto-configure YouTube embeds to enable autoplay
    let finalUrl = url;
    if (url.includes('youtube.com')) {
      finalUrl += (url.includes('?') ? '&' : '?') + 'autoplay=1';
    }
    
    const iframe = document.createElement('iframe');
    iframe.src = finalUrl;
    iframe.allowFullscreen = true;
    iframe.allow = "autoplay; encrypted-media; picture-in-picture";
    videoContainer.appendChild(iframe);
    
    // Set the modal class based on type (vertical or horizontal)
    const modalContent = modal.querySelector('.modal-content');
    modalContent.className = 'modal-content'; // reset
    if (type) modalContent.classList.add(`type-${type}`);
    else modalContent.classList.add('type-horizontal'); // default fallback
    
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // lock scroll
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.add('hidden');
    document.body.style.overflow = ''; // restore scroll
    
    // wipe iframe slightly after fade to prevent visual pop
    setTimeout(() => {
      videoContainer.innerHTML = '';
    }, 300);
  }

  if (modal && modalClose) {
    openButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const url = btn.getAttribute('data-url');
        const type = btn.getAttribute('data-type');
        if (url) openModal(url, type);
      });
    });

    modalClose.addEventListener('click', closeModal);
    
    // Close on backdrop click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    
    // Close on escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
        closeModal();
      }
    });
  }

  // --- Search Overlay Logic ---
  const searchOverlay = document.getElementById('searchOverlay');
  const searchClose = document.getElementById('searchClose');
  const searchInputDesktop = document.getElementById('searchInputDesktop');
  const openSearchBtns = document.querySelectorAll('.js-open-search');

  if (searchOverlay) {
    function openSearch() {
      searchOverlay.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
      setTimeout(() => {
        if (searchInputDesktop) searchInputDesktop.focus();
      }, 100);
    }

    function closeSearch() {
      searchOverlay.classList.add('hidden');
      document.body.style.overflow = '';
    }

    openSearchBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openSearch();
      });
    });

    if (searchClose) searchClose.addEventListener('click', closeSearch);

    searchOverlay.addEventListener('click', (e) => {
      if (e.target === searchOverlay) closeSearch();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !searchOverlay.classList.contains('hidden')) {
        closeSearch();
      }
    });
  }

  // ==========================================
  // MASTER ANIMATION ENGINE
  // ==========================================

  // 1. Scroll Progress Bar
  let progressBar = document.getElementById('scrollProgressBar');
  if (!progressBar) {
    progressBar = document.createElement('div');
    progressBar.id = 'scrollProgressBar';
    progressBar.className = 'scroll-progress-bar';
    document.body.appendChild(progressBar);
  }

  let scrollRafPending = false;
  function updateScrollProgress() {
    if (scrollRafPending) return;
    scrollRafPending = true;
    requestAnimationFrame(() => {
      scrollRafPending = false;
      const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const ratio = height > 0 ? Math.min(1, Math.max(0, winScroll / height)) : 0;
      if (progressBar) {
        progressBar.style.width = '100%';
        progressBar.style.transformOrigin = 'left center';
        progressBar.style.transform = `scaleX(${ratio})`;
      }
    });
  }

  window.addEventListener('scroll', updateScrollProgress, { passive: true });

  // Newsletter form handler
  document.querySelectorAll('form.newsletter-form').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = form.querySelector('input[type="email"]');
      const btn = form.querySelector('button[type="submit"]');
      if (!input || !input.checkValidity()) {
        if (input) input.reportValidity();
        return;
      }
      const fd = new FormData(form);
      fetch('/', { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
        .catch(() => {})
        .finally(() => {
          if (btn) btn.textContent = 'Subscribed';
          input.value = '';
          input.placeholder = 'Thank you for joining!';
        });
    });
  });

  // 2. IntersectionObserver for Scroll Reveal
  const observerOptions = {
    root: null,
    rootMargin: '0px 0px -40px 0px',
    threshold: 0.08
  };

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
      }
    });
  }, observerOptions);

  function initScrollAnimations() {
    // Select elements to auto-reveal across all pages
    const targetSelectors = [
      '.section-title',
      '.section-eyebrow',
      '.section-subtitle',
      '.quote-text',
      '.quote-dark-text',
      '.blog-card',
      '.feature-col',
      '.value-card',
      '.value-card-premium',
      '.mv-card-mission',
      '.mv-card-vision',
      '.about-inner',
      '.brand-story-inner',
      '.faq-card',
      '.contact-card',
      '.newsletter-inner',
      '.book-promo-inner',
      '.author-card-frame',
      '.featured-in',
      '.hero-glass-card',
      '.hero-book-showcase',
      '.video-thumb',
      '.featured-card',
      '.editorial-card',
      '.contact-hero-container',
      '.channels-col',
      '.contact-form-card',
      '.headquarters-section',
      '.contact-faq-section'
    ];

    targetSelectors.forEach((selector) => {
      const elements = document.querySelectorAll(selector);
      elements.forEach((el, index) => {
        if (
          !el.classList.contains('reveal') &&
          !el.classList.contains('reveal-up') &&
          !el.classList.contains('reveal-scale') &&
          !el.classList.contains('reveal-left') &&
          !el.classList.contains('reveal-right')
        ) {
          el.classList.add('reveal');
        }

        // Apply staggered delay if inside a grid
        const parent = el.parentElement;
        if (
          parent &&
          (parent.classList.contains('values-grid') ||
            parent.classList.contains('blog-grid') ||
            parent.classList.contains('mv-grid') ||
            parent.classList.contains('feature-grid') ||
            parent.classList.contains('faq-grid') ||
            parent.classList.contains('story-grid-desktop'))
        ) {
          const delayIndex = (index % 4) + 1;
          if (!el.classList.contains('reveal-d1') && !el.classList.contains('reveal-d2') && !el.classList.contains('reveal-d3') && !el.classList.contains('reveal-d4')) {
            el.classList.add(`reveal-d${delayIndex}`);
          }
        }
      });
    });

    // Observe all reveal targets
    const allReveals = document.querySelectorAll('.reveal, .reveal-up, .reveal-scale, .reveal-left, .reveal-right');
    allReveals.forEach((el) => {
      revealObserver.observe(el);
    });
  }

  // Initialize on page load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initScrollAnimations);
  } else {
    initScrollAnimations();
  }

  // --- Mobile story slider: JS-dragged track -------------------------------
  // The strip must NOT be a native overflow-x scroller. Horizontal native
  // scrollers axis-lock fast vertical flicks that start on them, so a phone
  // user swiping up with a finger over this strip would see the page stop
  // scrolling ("dead" swipe). Instead: the container clips, `touch-action:
  // pan-y` (set in CSS) hands vertical pans straight to the page, and
  // horizontal pans drag a translated inner track.
  function initStorySliderDrag() {
    const slider = document.querySelector('.story-slider-mobile');
    if (!slider || slider.dataset.dragInit) return;
    slider.dataset.dragInit = '1';
    if (typeof slider.setPointerCapture !== 'function') return;

    // Wrap the existing thumbs in a movable track (no markup change needed).
    const track = document.createElement('div');
    track.className = 'story-slider-track';
    while (slider.firstChild) track.appendChild(slider.firstChild);
    slider.appendChild(track);

    let startX = 0;
    let startOffset = 0;
    let offset = 0;
    let maxOffset = 0;
    let step = 1;
    let dragging = false;
    let moved = 0;

    const clamp = (v) => Math.max(0, Math.min(maxOffset, v));
    const apply = () => { track.style.transform = `translateX(${-offset}px)`; };

    function measure() {
      maxOffset = Math.max(0, track.scrollWidth - slider.clientWidth);
      const cards = track.children;
      if (cards.length >= 2) {
        step = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left;
      } else if (cards.length === 1) {
        step = cards[0].getBoundingClientRect().width;
      }
      offset = clamp(offset);
      apply();
    }
    measure();
    window.addEventListener('resize', measure, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

    slider.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return; // desktop pointers keep native behavior
      dragging = true;
      moved = 0;
      startX = e.clientX;
      startOffset = offset;
      track.classList.remove('is-settling');
      try { slider.setPointerCapture(e.pointerId); } catch (err) { /* released anyway */ }
    });

    slider.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      offset = clamp(startOffset - dx);
      apply();
    });

    function release() {
      if (!dragging) return;
      dragging = false;
      // Settle onto the nearest card edge (replaces the old scroll-snap feel).
      const idx = Math.round(offset / Math.max(1, step));
      offset = clamp(idx * step);
      track.classList.add('is-settling');
      apply();
    }
    slider.addEventListener('pointerup', release);
    slider.addEventListener('pointercancel', release);

    // A drag is not a tap: swallow the video-modal click after real movement.
    slider.addEventListener('click', (e) => {
      if (moved > 8) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStorySliderDrag);
  } else {
    initStorySliderDrag();
  }

  // --- Editorial Parallax (scroll image depth for standalone showcase media) ---
  function initEditorialParallax() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // 2. Scroll-linked depth parallax for standalone showcase imagery
    var mediaEls = Array.prototype.slice.call(document.querySelectorAll(
      '.book-image img, .protein-arrival-img, .hero-visual-frame img, .about-image img, #sensory .editorial-card img, #acquisition .product-showcase-box img'
    ));
    if (!mediaEls.length) return;
    var visibleSet = new Set();
    var pTicking = false;

    function updateMediaParallax() {
      pTicking = false;
      var vh = window.innerHeight || 800;
      visibleSet.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var center = r.top + r.height * 0.5;
        var norm = Math.max(-1, Math.min(1, (center / vh - 0.5) * 2));
        el.style.transform = 'translate3d(0, ' + (norm * -18).toFixed(1) + 'px, 0)';
      });
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) visibleSet.add(entry.target);
          else visibleSet.delete(entry.target);
        });
        if (visibleSet.size && !pTicking) {
          pTicking = true;
          requestAnimationFrame(updateMediaParallax);
        }
      }, { rootMargin: '80px 0px' });
      mediaEls.forEach(function (el) { io.observe(el); });
    } else {
      mediaEls.forEach(function (el) { visibleSet.add(el); });
    }

    window.addEventListener('scroll', function () {
      if (visibleSet.size && !pTicking) {
        pTicking = true;
        requestAnimationFrame(updateMediaParallax);
      }
    }, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEditorialParallax);
  } else {
    initEditorialParallax();
  }

  // --- Asset Protection (block right-click, long-press, drag-save, Ctrl/Cmd+S) ---
  function initAssetProtection() {
    var isEditable = function (el) {
      return !!(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]'));
    };

    document.addEventListener('contextmenu', function (e) {
      if (isEditable(e.target)) return;
      e.preventDefault();
    }, true);

    document.addEventListener('dragstart', function (e) {
      if (isEditable(e.target)) return;
      if (e.target && e.target.closest && e.target.closest('img, picture, video, canvas, svg, a')) {
        e.preventDefault();
      }
    }, true);

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        var key = (e.key || '').toLowerCase();
        if (key === 's' || key === 'u') {
          e.preventDefault();
        }
      }
    }, true);

    var lockMediaAttrs = function () {
      var media = document.querySelectorAll('img, video, canvas, svg');
      for (var i = 0; i < media.length; i++) {
        media[i].setAttribute('draggable', 'false');
      }
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', lockMediaAttrs);
    } else {
      lockMediaAttrs();
    }
  }

  initAssetProtection();

  // --- Global Cart Drawer (localStorage persisted), Local Search & Newsletter ---
  function initSiteUtilities() {
    var CART_KEY = 'tnm_cart_v1';
    var SITE_INDEX = [
      { title: 'Home — The New Me 2.0', url: 'index.html', tags: 'book aging healthspan gagan dhawan home' },
      { title: 'The New Me Plant Protein Powder', url: 'protein-powder.html', tags: 'protein powder pea rice pumpkin vanilla prebiotic vegan' },
      { title: 'About Us & Our Story', url: 'about.html', tags: 'about story mission vision gagan dhawan' },
      { title: 'Editorial Blog & Articles', url: 'blog.html', tags: 'blog articles stories wellness habits' },
      { title: 'Contact & FAQs', url: 'contact.html', tags: 'contact support faq location map' },
      { title: 'Gut-Brain Axis Guide', url: 'gut-brain-axis-guide.html', tags: 'gut brain microbiome digestion' },
      { title: 'Circadian Sleep Hygiene', url: 'circadian-sleep-hygiene.html', tags: 'sleep circadian light rest' },
      { title: 'Nervous System Regulation', url: 'nervous-system-regulation.html', tags: 'nervous system stress breathwork' },
      { title: 'Low-Impact Strength & Zone 2', url: 'low-impact-strength-zone2.html', tags: 'strength zone 2 cardio movement' },
      { title: 'Healthy Meal Prep', url: 'healthy-meal-prep.html', tags: 'meal prep nutrition protein food' },
      { title: 'Turmeric Chickpea Power Bowl', url: 'turmeric-chickpea-power-bowl.html', tags: 'recipe turmeric chickpea bowl' },
      { title: 'Join the 5AM Club', url: 'join-5am-club.html', tags: '5am morning routine habits' },
      { title: 'Health Benefits of a Morning Walk', url: 'health-benefits-morning-walk.html', tags: 'morning walk sunlight movement' },
      { title: 'Digital Detox Guide', url: 'digital-detox-guide.html', tags: 'digital detox focus screen' },
      { title: 'Ghrelin Hormone Guide', url: 'ghrelin-hormone-guide.html', tags: 'ghrelin hunger metabolism' },
      { title: 'Top 10 Leg Workouts', url: 'top-10-leg-workouts.html', tags: 'leg workouts strength training' },
      { title: 'Tips for Good Eyesight', url: 'tips-good-eyesight.html', tags: 'eyesight vision health' },
      { title: 'Weight Loss Tips', url: 'weight-loss-tips.html', tags: 'weight loss metabolism fat' },
      { title: 'Workout on a Tight Schedule', url: 'workout-tight-schedule.html', tags: 'workout busy schedule quick' },
      { title: 'Foods to Avoid for Irregular Periods', url: 'foods-avoid-irregular-periods.html', tags: 'periods hormones nutrition' },
      { title: 'The New Me 2.0: Reverse Ageing', url: 'the-new-me-2-reverse-ageing.html', tags: 'book reverse ageing longevity' }
    ];

    function loadCart() {
      try {
        var raw = localStorage.getItem(CART_KEY);
        var arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (e) { return []; }
    }
    function saveCart(items) {
      try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch (e) {}
    }
    function totalCount(items) {
      return items.reduce(function (acc, it) { return acc + (it.qty || 1); }, 0);
    }
    function syncBadges() {
      var count = totalCount(loadCart());
      document.querySelectorAll('.cart-badge').forEach(function (b) {
        b.textContent = String(count);
        b.setAttribute('data-count', String(count));
      });
    }

    // Build Cart Drawer DOM once
    var backdrop = document.createElement('div');
    backdrop.className = 'tnm-cart-backdrop';
    var drawer = document.createElement('aside');
    drawer.className = 'tnm-cart-drawer';
    drawer.setAttribute('aria-label', 'Shopping Bag');
    drawer.innerHTML =
      '<div class="tnm-cart-head"><h3>Your Bag</h3><button type="button" class="tnm-cart-close" aria-label="Close bag">&times;</button></div>' +
      '<div class="tnm-cart-body"></div>' +
      '<div class="tnm-cart-foot"><a href="protein-powder.html" class="btn btn-primary" style="width:100%;text-align:center;display:block;">Proceed to Reserve</a></div>';
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    function renderDrawer() {
      var body = drawer.querySelector('.tnm-cart-body');
      var items = loadCart();
      if (!items.length) {
        body.innerHTML = '<p class="tnm-cart-empty">Your bag is currently empty. Explore The New Me Plant Protein or The Book to add items.</p>';
        return;
      }
      body.innerHTML = items.map(function (it, idx) {
        return '<div class="tnm-cart-item"><div><div class="tnm-cart-item-title">' +
          it.title.replace(/</g, '&lt;') + '</div><div class="tnm-cart-item-meta">Reserve Protocol</div></div>' +
          '<div class="tnm-cart-qty"><button type="button" data-act="dec" data-idx="' + idx + '">-</button>' +
          '<span>' + it.qty + '</span><button type="button" data-act="inc" data-idx="' + idx + '">+</button></div></div>';
      }).join('');
    }

    function openCart() { renderDrawer(); backdrop.classList.add('open'); drawer.classList.add('open'); }
    function closeCart() { backdrop.classList.remove('open'); drawer.classList.remove('open'); }

    drawer.querySelector('.tnm-cart-close').addEventListener('click', closeCart);
    backdrop.addEventListener('click', closeCart);
    drawer.querySelector('.tnm-cart-body').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      if (!btn) return;
      var idx = parseInt(btn.getAttribute('data-idx'), 10);
      var items = loadCart();
      if (!items[idx]) return;
      if (btn.getAttribute('data-act') === 'inc') items[idx].qty += 1;
      else items[idx].qty -= 1;
      if (items[idx].qty <= 0) items.splice(idx, 1);
      saveCart(items);
      syncBadges();
      renderDrawer();
    });

    document.querySelectorAll('.cart-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.preventDefault(); openCart(); });
    });

    window.tnmCartAdd = function (title) {
      var items = loadCart();
      var name = title || 'Single Reserve Pouch (500g)';
      var found = items.find(function (it) { return it.title === name; });
      if (found) found.qty += 1;
      else items.push({ title: name, qty: 1 });
      saveCart(items);
      syncBadges();
      renderDrawer();
    };
    syncBadges();

    // Local Search Results inside Search Overlay + intercept external ilovenewme.com submit
    var searchForm = document.querySelector('#searchOverlay form, .search-modal-form');
    var searchInput = document.getElementById('searchInputDesktop');
    if (searchForm && searchInput) {
      var resultsBox = document.createElement('div');
      resultsBox.className = 'tnm-search-results';
      searchForm.parentNode.insertBefore(resultsBox, searchForm.nextSibling);

      function updateSearchResults(q) {
        var term = (q || '').trim().toLowerCase();
        if (!term) { resultsBox.innerHTML = ''; return; }
        var hits = SITE_INDEX.filter(function (entry) {
          return entry.title.toLowerCase().indexOf(term) !== -1 || entry.tags.indexOf(term) !== -1;
        }).slice(0, 6);
        resultsBox.innerHTML = hits.length
          ? hits.map(function (h) {
              return '<a class="tnm-search-hit" href="' + h.url + '">' + h.title + '<small>' + h.url + '</small></a>';
            }).join('')
          : '<div class="tnm-search-hit">No matching articles found. Try "protein", "book", or "sleep".</div>';
      }

      searchInput.addEventListener('input', function () { updateSearchResults(searchInput.value); });
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        updateSearchResults(searchInput.value);
        var firstHit = resultsBox.querySelector('a.tnm-search-hit');
        if (firstHit) window.location.href = firstHit.getAttribute('href');
      });
    }

    document.querySelectorAll('.drawer-search-form').forEach(function (df) {
      df.addEventListener('submit', function (e) {
        e.preventDefault();
        var inp = df.querySelector('input[type="search"], input[type="text"]');
        var term = (inp ? inp.value : '').trim().toLowerCase();
        var hit = SITE_INDEX.find(function (entry) {
          return term && (entry.title.toLowerCase().indexOf(term) !== -1 || entry.tags.indexOf(term) !== -1);
        });
        window.location.href = hit ? hit.url : ('blog.html' + (term ? '?q=' + encodeURIComponent(term) : ''));
      });
    });

    // Newsletter subscription feedback
    document.querySelectorAll('.newsletter-form').forEach(function (nf) {
      var btn = nf.querySelector('button');
      var inp = nf.querySelector('input[type="email"]');
      if (!btn || !inp) return;
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var val = (inp.value || '').trim();
        var msg = nf.parentNode.querySelector('.tnm-newsletter-msg');
        if (!msg) {
          msg = document.createElement('p');
          msg.className = 'tnm-newsletter-msg';
          nf.parentNode.appendChild(msg);
        }
        if (!val || val.indexOf('@') === -1 || val.indexOf('.') === -1) {
          msg.textContent = 'Please enter a valid email address.';
          return;
        }
        inp.value = '';
        msg.textContent = "You're subscribed. Welcome to The New Me.";
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSiteUtilities);
  } else {
    initSiteUtilities();
  }

})();

