// Moving hero slideshow (Ken Burns zoom + crossfade)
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
  heroDots.forEach((dot, i) => dot.addEventListener('click', () => { go(i); start(); }));
  start();
}

// Mobile menu toggle
const menuBtn = document.querySelector('.menu-toggle');
const navEl = document.getElementById('nav');
if (menuBtn && navEl) {
  menuBtn.addEventListener('click', () => {
    const open = navEl.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
}

// Category filter row
const catBtns = Array.from(document.querySelectorAll('.cat[data-filter]'));
const listings = Array.from(document.querySelectorAll('.listing[data-city]'));
const countEl = document.querySelector('.count');

function applyFilter(filter) {
  let shown = 0;
  listings.forEach((el) => {
    let match = true;
    if (filter.startsWith('city:')) {
      match = el.dataset.city === filter.slice(5);
    } else if (filter.startsWith('beds:')) {
      match = Number(el.dataset.beds) >= Number(filter.slice(5));
    }
    el.hidden = !match;
    if (match) shown++;
  });
  catBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  if (countEl) countEl.textContent = `Showing ${shown} of ${listings.length} locations`;
}

if (catBtns.length && listings.length) {
  catBtns.forEach((btn) => btn.addEventListener('click', () => applyFilter(btn.dataset.filter)));
  const urlCity = new URLSearchParams(window.location.search).get('city');
  applyFilter(urlCity ? `city:${urlCity}` : 'all');
}

// Segmented pill search bar -> submits dates to live Hospitable /availability/ or filters inline if no dates picked
const pillForm = document.getElementById('pill-search');
if (pillForm) {
  pillForm.addEventListener('submit', (e) => {
    const city = pillForm.city.value;
    const checkin = pillForm.checkin.value;
    const checkout = pillForm.checkout.value;
    const adults = pillForm.adults.value || '2';
    const base = pillForm.dataset.base || '';
    if (checkin && checkout) {
      e.preventDefault();
      const params = new URLSearchParams({ checkin, checkout, adults });
      if (city && city !== 'all') params.set('location', city);
      window.location.href = `${base}/availability/?${params.toString()}`;
      return;
    }
    // If no dates entered, filter the stays grid right below smoothly
    e.preventDefault();
    const mapCity = {
      Atlanta: 'city:college-park',
      'College Park': 'city:college-park',
      Douglasville: 'city:douglasville',
      'Rock Hill': 'city:rock-hill',
      all: 'all',
    };
    applyFilter(mapCity[city] || 'all');
    document.getElementById('stays')?.scrollIntoView({ behavior: 'smooth' });
  });
}

// Property photo dialog
const photoDialog = document.getElementById('photos-dialog');
const showAllBtn = document.getElementById('show-all-photos');
if (photoDialog) {
  if (showAllBtn) showAllBtn.addEventListener('click', () => photoDialog.showModal());
  document.querySelectorAll('.gallery img').forEach((img) => {
    img.addEventListener('click', () => photoDialog.showModal());
  });
}

// Expandable amenities
const amenitiesBtn = document.getElementById('toggle-amenities');
if (amenitiesBtn) {
  const extras = document.querySelectorAll('.extra-amenity');
  amenitiesBtn.addEventListener('click', () => {
    const expanded = amenitiesBtn.dataset.expanded === 'true';
    extras.forEach((li) => { li.hidden = expanded; });
    amenitiesBtn.dataset.expanded = String(!expanded);
    amenitiesBtn.textContent = expanded ? amenitiesBtn.dataset.labelShow : 'Show fewer amenities';
  });
}

// Contact form mailto handler
const contactForm = document.getElementById('inquiry-form');
if (contactForm) {
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(contactForm);
    const subject = encodeURIComponent(`RTJ Rentals Inquiry — ${d.get('stay_type') || 'General'}`);
    const body = encodeURIComponent(
      `Name: ${d.get('name')}\nEmail: ${d.get('email')}\nPhone: ${d.get('phone') || 'N/A'}\n` +
      `Stay Type: ${d.get('stay_type')}\nMarket: ${d.get('market')}\nDates / Guests: ${d.get('dates') || 'Flexible'}\n\n` +
      `Message:\n${d.get('message')}`
    );
    const st = document.getElementById('form-status');
    if (st) {
      st.hidden = false;
      st.textContent = 'Opening your email app with your pre-filled inquiry to info@rtjrentals.com (or call 770-990-7672).';
    }
    window.location.href = `mailto:info@rtjrentals.com?subject=${subject}&body=${body}`;
  });
}
