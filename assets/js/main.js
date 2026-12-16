// Hero moving slideshow (Ken Burns zoom + crossfade)
const heroSlides = Array.from(document.querySelectorAll('.hero-slide'));
const heroDots = Array.from(document.querySelectorAll('.hero-dot'));
if (heroSlides.length > 1) {
  let idx = 0;
  let timer = null;
  const go = (next) => {
    heroSlides[idx].classList.remove('active');
    if (heroDots[idx]) heroDots[idx].classList.remove('active');
    idx = (next + heroSlides.length) % heroSlides.length;
    heroSlides[idx].classList.add('active');
    if (heroDots[idx]) heroDots[idx].classList.add('active');
  };
  const start = () => {
    clearInterval(timer);
    timer = setInterval(() => go(idx + 1), 6000);
  };
  heroDots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      go(i);
      start();
    });
  });
  start();
}

// Mobile navigation toggle
const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');
if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(open));
  });
}

// Airbnb-style horizontal icon category filter bar + live count
const tabs = document.querySelectorAll('.cat-tab');
const cards = document.querySelectorAll('.property-card[data-market]');
const countEl = document.getElementById('category-count');
if (tabs.length && cards.length) {
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((t) => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      const filter = tab.dataset.filter;
      let visible = 0;
      cards.forEach((card) => {
        const match =
          filter === 'all' ||
          filter === 'monthly' ||
          card.dataset.market === filter ||
          (filter === 'group' && Number(card.dataset.beds) >= 4);
        card.classList.toggle('hidden', !match);
        if (match) visible++;
      });
      if (countEl) countEl.textContent = `Showing ${visible} of ${cards.length} homes`;
    });
  });
}

// Property photo gallery lightbox + "Show all photos" button
const galleryImgs = Array.from(document.querySelectorAll('.gallery-item img'));
const lightbox = document.getElementById('lightbox');
if (galleryImgs.length && lightbox) {
  const lbImg = lightbox.querySelector('img');
  let current = 0;
  const show = (i) => {
    current = (i + galleryImgs.length) % galleryImgs.length;
    lbImg.src = galleryImgs[current].src;
    lbImg.alt = galleryImgs[current].alt;
    lightbox.classList.add('open');
  };
  galleryImgs.forEach((img, idx) => img.parentElement.addEventListener('click', () => show(idx)));
  const showAllBtn = document.getElementById('show-all-photos');
  if (showAllBtn) showAllBtn.addEventListener('click', () => show(0));
  lightbox.querySelector('.lightbox-close').addEventListener('click', () => lightbox.classList.remove('open'));
  lightbox.querySelector('.lightbox-prev').addEventListener('click', () => show(current - 1));
  lightbox.querySelector('.lightbox-next').addEventListener('click', () => show(current + 1));
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.classList.remove('open'); });
  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') lightbox.classList.remove('open');
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });
}

// Airbnb-style "Show all X amenities" expand toggle
const amenitiesBtn = document.getElementById('toggle-amenities');
if (amenitiesBtn) {
  const extras = document.querySelectorAll('.extra-amenity');
  amenitiesBtn.addEventListener('click', () => {
    const expanded = amenitiesBtn.dataset.expanded === 'true';
    extras.forEach((li) => li.classList.toggle('collapsed', expanded));
    amenitiesBtn.dataset.expanded = String(!expanded);
    amenitiesBtn.textContent = expanded
      ? amenitiesBtn.dataset.labelShow
      : 'Show fewer amenities';
  });
}

// Inquiry / Quote form
const inquiryForm = document.getElementById('inquiry-form');
if (inquiryForm) {
  inquiryForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(inquiryForm);
    const subject = encodeURIComponent(`RTJ Rentals Inquiry — ${data.get('stay_type') || 'General'}`);
    const body = encodeURIComponent(
      `Name: ${data.get('name')}\nEmail: ${data.get('email')}\nPhone: ${data.get('phone') || 'N/A'}\n` +
      `Stay Type: ${data.get('stay_type')}\nMarket: ${data.get('market')}\nDates / Guests: ${data.get('dates') || 'Flexible'}\n\n` +
      `Message:\n${data.get('message')}`
    );
    const status = document.getElementById('form-status');
    if (status) {
      status.style.display = 'block';
      status.textContent = 'Opening your email app with your pre-filled inquiry to info@rtjrentals.com (or call us at 770-990-7672).';
    }
    window.location.href = `mailto:info@rtjrentals.com?subject=${subject}&body=${body}`;
  });
}
