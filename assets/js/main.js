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

// Mobile menu toggle (with Escape, outside-click, and link-click dismissal)
const menuBtn = document.querySelector('.menu-toggle');
const navEl = document.getElementById('nav');
if (menuBtn && navEl) {
  const closeMenu = () => {
    navEl.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  };
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = navEl.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  navEl.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navEl.classList.contains('open')) closeMenu();
  });
  document.addEventListener('click', (e) => {
    if (navEl.classList.contains('open') && !navEl.contains(e.target) && !menuBtn.contains(e.target)) {
      closeMenu();
    }
  });
}

// Date-first location availability matching (reads real Hospitable availability.json)
const pillForm = document.getElementById('pill-search');
const catBtns = Array.from(document.querySelectorAll('.cat[data-filter]'));
const locCards = Array.from(document.querySelectorAll('.loc-cards .listing[data-city]'));
const countEl = document.querySelector('.count');

let availData = null;
let availLoaded = false; // Must-fix #1: never claim "available" if fetch failed
let activeFilter = 'all';

function nextDayIso(iso) {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString('en-CA');
}

function nightsBetween(checkin, checkout) {
  const ms = new Date(`${checkout}T00:00:00Z`) - new Date(`${checkin}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

function isUnitFree(slug, checkin, checkout) {
  const ranges = (availData?.blocked && availData.blocked[slug]) || [];
  // Overlap test with half-open intervals [start, end)
  return !ranges.some(([bStart, bEnd]) => checkin < bEnd && checkout > bStart);
}

function matchLocationUnit(city, checkin, checkout, guests) {
  const nights = nightsBetween(checkin, checkout);
  const cityUnits = (availData?.units || []).filter((u) => u.bookable !== false && u.city === city);
  const fitsGroup = cityUnits
    .filter((u) => u.maxGuests >= guests)
    .sort((a, b) => a.maxGuests - b.maxGuests || a.beds - b.beds);
  if (!fitsGroup.length) return { unit: null, reason: 'capacity', cityUnits };

  const freeForDates = fitsGroup.filter((u) => isUnitFree(u.slug, checkin, checkout));
  if (!freeForDates.length) return { unit: null, reason: 'booked', cityUnits };

  const unit = freeForDates.find((u) => nights >= (u.minStay || 1)) || null;
  if (!unit) {
    const shortestMin = Math.min(...freeForDates.map((u) => u.minStay || 1));
    return { unit: null, reason: 'min_stay', minStayRequired: shortestMin, cityUnits };
  }
  return { unit, reason: 'available', cityUnits };
}

function renderLocations() {
  if (!locCards.length) return;
  const base = pillForm?.dataset.base || '';
  const checkin = pillForm?.checkin?.value || '';
  const checkout = pillForm?.checkout?.value || '';
  const adults = Number(pillForm?.adults?.value || 2);
  const dated = Boolean(checkin && checkout && checkout > checkin);

  let shown = 0;
  locCards.forEach((card) => {
    const city = card.dataset.city;
    const maxBeds = Number(card.dataset.beds || 2);
    let match = true;
    if (activeFilter.startsWith('city:')) match = city === activeFilter.slice(5);
    else if (activeFilter.startsWith('beds:')) match = maxBeds >= Number(activeFilter.slice(5));
    card.hidden = !match;
    if (match) shown++;

    const img = card.querySelector('figure img');
    const statusEl = card.querySelector('.l-price');
    const defaultImg = card.dataset.img;
    const defaultHref = card.dataset.defaultHref;

    card.classList.remove('available', 'booked');

    // Inquiry-only locations (bookable: false) — NEVER show "Available" or "Booked"
    if (card.dataset.bookable === 'false') {
      if (img && defaultImg) img.src = defaultImg;
      card.dataset.needsDates = 'false';
      if (dated) {
        const params = new URLSearchParams({
          market: card.dataset.market || 'Not sure yet',
          checkin,
          checkout,
          adults: String(adults),
        });
        card.href = `${base}/contact/?${params.toString()}`;
        if (statusEl) statusEl.innerHTML = '<u>Request these dates &rarr;</u>';
      } else {
        card.href = defaultHref;
        if (statusEl) statusEl.innerHTML = 'New home &middot; <u>request dates &rarr;</u>';
      }
      return;
    }

    if (!dated) {
      // Nice-to-have #4: reset card photo when dates are cleared
      if (img && defaultImg) img.src = defaultImg;
      card.href = defaultHref || '#pill-search';
      card.dataset.needsDates = 'true';
      if (statusEl) statusEl.innerHTML = 'Choose dates to check availability';
      return;
    }

    card.dataset.needsDates = 'false';

    // Must-fix #1, #3, #5: don't claim "available" if data failed to load, is >24h stale, or checkout is past the 180-day window
    const isStale = !availData?.updatedAt || (Date.now() - Date.parse(availData.updatedAt) > 864e5);
    const pastWindow = Boolean(availData?.window?.[1] && checkout > availData.window[1]);

    if (!availLoaded || isStale || pastWindow) {
      if (img && defaultImg) img.src = defaultImg;
      const params = new URLSearchParams({ checkin, checkout, adults: String(adults) });
      card.href = `${defaultHref}?${params.toString()}`;
      if (statusEl) statusEl.innerHTML = 'Check dates on the availability page &rarr;';
      return;
    }

    const result = matchLocationUnit(city, checkin, checkout, adults);

    if (result.unit) {
      card.classList.add('available');
      const params = new URLSearchParams({ checkin, checkout, adults: String(adults) });
      card.href = `${base}/property/${result.unit.slug}/?${params.toString()}`;
      if (result.unit.photo && img) img.src = `${base}${result.unit.photo}`;
      if (statusEl) statusEl.innerHTML = 'Available for your dates &middot; <u>book now &rarr;</u>';
    } else if (result.reason === 'capacity') {
      card.classList.add('booked');
      if (img && defaultImg) img.src = defaultImg;
      const maxCap = Math.max(0, ...result.cityUnits.map((u) => u.maxGuests));
      card.href = `${base}/contact/`;
      if (statusEl) statusEl.innerHTML = `Not big enough for ${adults} guests (sleeps up to ${maxCap}) &middot; <u>contact us</u>`;
    } else if (result.reason === 'min_stay') {
      card.classList.add('booked');
      if (img && defaultImg) img.src = defaultImg;
      card.href = `${base}/contact/`;
      if (statusEl) statusEl.innerHTML = `Minimum stay ${result.minStayRequired} nights here &middot; <u>contact us</u>`;
    } else {
      card.classList.add('booked');
      if (img && defaultImg) img.src = defaultImg;
      card.href = `${base}/contact/`;
      if (statusEl) statusEl.innerHTML = 'Booked for these dates &middot; <u>contact us</u>';
    }
  });

  catBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === activeFilter)));
  if (countEl) {
    countEl.textContent = dated
      ? `Showing ${shown} of ${locCards.length} locations for ${checkin} to ${checkout} (${adults} guests)`
      : `Showing ${shown} of ${locCards.length} locations`;
  }
}

if (pillForm && locCards.length) {
  // Should-fix #2: set min date dynamically in browser on load
  const today = new Date().toLocaleDateString('en-CA');
  pillForm.checkin.min = today;
  pillForm.checkout.min = nextDayIso(today);

  const syncDates = () => {
    const ci = pillForm.checkin.value;
    if (ci) {
      const next = nextDayIso(ci);
      pillForm.checkout.min = next;
      // Nice-to-have #5: clear checkout if on or before checkin
      if (pillForm.checkout.value && pillForm.checkout.value <= ci) {
        pillForm.checkout.value = '';
      }
    }
    renderLocations();
  };

  pillForm.checkin.addEventListener('change', syncDates);
  pillForm.checkout.addEventListener('change', renderLocations);
  pillForm.adults.addEventListener('change', renderLocations);
  pillForm.city.addEventListener('change', () => {
    const val = pillForm.city.value;
    const mapCity = {
      'College Park': 'city:college-park',
      Douglasville: 'city:douglasville',
      Cartersville: 'city:cartersville',
      'Rock Hill': 'city:rock-hill',
      all: 'all',
    };
    activeFilter = mapCity[val] || 'all';
    renderLocations();
  });

  pillForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = pillForm.city.value;
    const mapCity = {
      'College Park': 'city:college-park',
      Douglasville: 'city:douglasville',
      Cartersville: 'city:cartersville',
      'Rock Hill': 'city:rock-hill',
      all: 'all',
    };
    activeFilter = mapCity[val] || 'all';
    renderLocations();
    document.getElementById('stays')?.scrollIntoView({ behavior: 'smooth' });
  });

  // Clicking a card before picking dates smoothly opens/focuses the check-in date picker
  locCards.forEach((card) => {
    card.addEventListener('click', (e) => {
      if (card.dataset.needsDates === 'true') {
        e.preventDefault();
        pillForm.checkin.focus();
        if (typeof pillForm.checkin.showPicker === 'function') {
          try { pillForm.checkin.showPicker(); } catch {}
        }
        pillForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  });

  catBtns.forEach((btn) => btn.addEventListener('click', () => {
    activeFilter = btn.dataset.filter;
    renderLocations();
  }));

  const urlCity = new URLSearchParams(window.location.search).get('city');
  if (urlCity) activeFilter = `city:${urlCity}`;
  renderLocations();

  // Fetch local availability.json (self-contained on Bluehost, refreshed by cPanel cron)
  const base = pillForm.dataset.base || '';
  fetch(`${base}/availability.json`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((json) => {
      if (json && json.blocked && Array.isArray(json.units)) {
        availData = json;
        availLoaded = true;
      }
      renderLocations();
    })
    .catch(() => {
      availLoaded = false;
      renderLocations();
    });
}

// Property photo dialog (with keyboard access on thumbnails and backdrop click dismissal)
const photoDialog = document.getElementById('photos-dialog');
const showAllBtn = document.getElementById('show-all-photos');
if (photoDialog) {
  if (showAllBtn) showAllBtn.addEventListener('click', () => photoDialog.showModal());
  document.querySelectorAll('.gallery img').forEach((img) => {
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.addEventListener('click', () => photoDialog.showModal());
    img.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        photoDialog.showModal();
      }
    });
  });
  photoDialog.addEventListener('click', (e) => {
    if (e.target === photoDialog) photoDialog.close();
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

// Contact form: pre-fill from URL params (?market=...&checkin=...&checkout=...&adults=...&property=...) + mailto handler
const contactForm = document.getElementById('inquiry-form');
if (contactForm) {
  const qp = new URLSearchParams(window.location.search);
  const marketParam = qp.get('market');
  if (marketParam && contactForm.market) {
    const opt = Array.from(contactForm.market.options).find(
      (o) => o.value.toLowerCase().includes(marketParam.toLowerCase()) || o.text.toLowerCase().includes(marketParam.toLowerCase())
    );
    if (opt) contactForm.market.value = opt.value;
  }
  const ci = qp.get('checkin');
  const co = qp.get('checkout');
  const ad = qp.get('adults');
  if ((ci || co || ad) && contactForm.dates) {
    const parts = [];
    if (ci && co) parts.push(`${ci} to ${co}`);
    else if (ci) parts.push(`Check-in ${ci}`);
    if (ad) parts.push(`${ad} guest${Number(ad) === 1 ? '' : 's'}`);
    contactForm.dates.value = parts.join(', ');
  }
  const propParam = qp.get('property');
  if (propParam && contactForm.message && !contactForm.message.value) {
    contactForm.message.value = `I'm interested in booking ${propParam}.`;
  }

  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = new FormData(contactForm);
    const st = document.getElementById('form-status');
    const submitBtn = contactForm.querySelector('button[type="submit"]');
    const endpoint = contactForm.getAttribute('action') || '/contact-submit.php';

    if (submitBtn) submitBtn.disabled = true;
    if (st) {
      st.hidden = false;
      st.classList.remove('is-error');
      st.textContent = 'Sending your inquiry…';
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        body: d,
        headers: { Accept: 'application/json' },
      });
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = await res.json();
        if (res.ok && json.ok) {
          if (st) {
            st.classList.remove('is-error');
            st.textContent = 'Thank you — your inquiry has been sent to info@rtjrentals.com. We will reply promptly (or call 770-990-7672).';
          }
          contactForm.reset();
          return;
        }
        if (res.status >= 400 && res.status < 500 && json.error) {
          if (st) {
            st.classList.add('is-error');
            st.textContent = json.error;
          }
          return;
        }
      }
      throw new Error('Endpoint unavailable');
    } catch {
      const subject = encodeURIComponent(`RTJ Rentals Inquiry — ${d.get('stay_type') || 'General'}`);
      const body = encodeURIComponent(
        `Name: ${d.get('name')}\nEmail: ${d.get('email')}\nPhone: ${d.get('phone') || 'N/A'}\n` +
        `Stay Type: ${d.get('stay_type')}\nMarket: ${d.get('market')}\nDates / Guests: ${d.get('dates') || 'Flexible'}\n\n` +
        `Message:\n${d.get('message')}`
      );
      if (st) {
        st.hidden = false;
        st.textContent = 'Opening your email app with your pre-filled inquiry to info@rtjrentals.com (or call 770-990-7672).';
      }
      window.location.href = `mailto:info@rtjrentals.com?subject=${subject}&body=${body}`;
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
