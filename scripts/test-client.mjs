import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const mainJs = fs.readFileSync(path.join(root, 'assets', 'js', 'main.js'), 'utf8');

function createEl(tag, opts = {}) {
  const listeners = new Map();
  const classes = new Set(opts.classes || []);
  const attrs = new Map(Object.entries(opts.attrs || {}));
  const el = {
    tagName: tag.toUpperCase(),
    dataset: { ...(opts.dataset || {}) },
    value: opts.value ?? '',
    href: opts.href ?? '',
    src: opts.src ?? '',
    hidden: opts.hidden ?? false,
    disabled: false,
    innerHTML: '',
    textContent: '',
    min: '',
    options: opts.options || [],
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c) => (classes.has(c) ? (classes.delete(c), false) : (classes.add(c), true)),
      contains: (c) => classes.has(c),
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    addEventListener: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    dispatch: async (ev, eventObj = {}) => {
      const fns = listeners.get(ev) || [];
      for (const fn of fns) await fn({ preventDefault() {}, stopPropagation() {}, ...eventObj });
    },
    querySelector: (sel) => (opts.children && opts.children[sel]) || null,
    querySelectorAll: (sel) => (opts.childrenAll && opts.childrenAll[sel]) || [],
    contains: (target) => target === el,
    focus() {},
    scrollIntoView() {},
    reset() { el._resetCalled = true; },
  };
  return el;
}

function runMain({ availPayload, fetchImpl, search = '' } = {}) {
  const docListeners = new Map();
  const navLink = createEl('a', { href: '/#stays' });
  const menuBtn = createEl('button', { attrs: { 'aria-expanded': 'false' } });
  const navEl = createEl('nav', { childrenAll: { a: [navLink] } });

  const checkinInput = createEl('input', { value: '' });
  const checkoutInput = createEl('input', { value: '' });
  const adultsSelect = createEl('select', { value: '2' });
  const citySelect = createEl('select', { value: 'all' });
  const pillForm = createEl('form', { dataset: { base: '' } });
  pillForm.checkin = checkinInput;
  pillForm.checkout = checkoutInput;
  pillForm.adults = adultsSelect;
  pillForm.city = citySelect;

  const makeCard = (city, market, defaultHref, bookable = 'true', beds = '2') => {
    const img = createEl('img', { src: `/assets/images/${city}.webp` });
    const price = createEl('div');
    return createEl('a', {
      href: defaultHref,
      dataset: { city, market, defaultHref, img: `/assets/images/${city}.webp`, bookable, beds },
      children: { 'figure img': img, '.l-price': price },
    });
  };

  const cpCard = makeCard('college-park', 'College Park, GA', '/availability-georgia/', 'true', '4');
  const cvCard = makeCard('cartersville', 'Cartersville, GA', '/property/cartersville-cassville-rd/', 'true', '2');
  const inqCard = makeCard('savannah', 'Savannah, GA', '/property/savannah/', 'false', '2');
  const countEl = createEl('p');

  const formStatus = createEl('div', { hidden: true });
  const submitBtn = createEl('button');
  const contactForm = createEl('form', {
    attrs: { action: '/contact-submit.php' },
    children: { 'button[type="submit"]': submitBtn },
  });
  contactForm.market = createEl('select', { options: [{ value: 'Cartersville, GA', text: 'Cartersville, GA' }] });
  contactForm.dates = createEl('input');
  contactForm.message = createEl('textarea');

  const locationObj = { href: 'http://127.0.0.1:8081/', search };
  const doc = {
    getElementById: (id) => ({
      nav: navEl,
      'pill-search': pillForm,
      'inquiry-form': contactForm,
      'form-status': formStatus,
    }[id] || null),
    querySelector: (sel) => ({ '.menu-toggle': menuBtn, '.count': countEl }[sel] || null),
    querySelectorAll: (sel) => ({
      '.hero-slide': [],
      '.hero-dot': [],
      '.cat[data-filter]': [],
      '.loc-cards .listing[data-city]': [cpCard, cvCard, inqCard],
      '.gallery img': [],
    }[sel] || []),
    addEventListener: (ev, fn) => {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    },
    dispatchDoc: (ev, eventObj = {}) => {
      for (const fn of (docListeners.get(ev) || [])) fn(eventObj);
    },
  };

  class MockFormData {
    constructor() {
      this._m = new Map([
        ['name', 'Alex'],
        ['email', 'alex@example.com'],
        ['stay_type', 'Corporate housing'],
        ['market', 'Cartersville, GA'],
        ['message', 'Need a 30-day stay.'],
      ]);
    }
    get(k) { return this._m.get(k) || ''; }
  }

  const defaultFetch = async (url) => {
    if (String(url).includes('availability.json')) {
      if (availPayload === null) throw new Error('network error');
      return { ok: true, json: async () => availPayload };
    }
    return fetchImpl ? fetchImpl(url) : { ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ ok: true }) };
  };

  const ctx = vm.createContext({
    document: doc,
    window: { location: locationObj },
    location: locationObj,
    URLSearchParams,
    FormData: MockFormData,
    fetch: defaultFetch,
    setInterval: () => 1,
    clearInterval: () => {},
    console,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
  });

  vm.runInContext(mainJs, ctx);
  return { doc, menuBtn, navEl, navLink, pillForm, cpCard, cvCard, inqCard, contactForm, formStatus, locationObj };
}

test('mobile nav opens on toggle and closes on Escape or link click', async () => {
  const { doc, menuBtn, navEl, navLink } = runMain({ availPayload: null });
  await menuBtn.dispatch('click');
  assert.equal(navEl.classList.contains('open'), true);
  assert.equal(menuBtn.getAttribute('aria-expanded'), 'true');

  doc.dispatchDoc('keydown', { key: 'Escape' });
  assert.equal(navEl.classList.contains('open'), false);
  assert.equal(menuBtn.getAttribute('aria-expanded'), 'false');

  await menuBtn.dispatch('click');
  await navLink.dispatch('click');
  assert.equal(navEl.classList.contains('open'), false);
});

test('renderLocations handles available, min_stay, capacity, past-window, stale, and inquiry-only cards', async () => {
  const nowIso = new Date().toISOString();
  const availPayload = {
    updatedAt: nowIso,
    window: ['2026-12-17', '2027-06-15'],
    units: [
      { slug: 'cp-3a', city: 'college-park', beds: 2, maxGuests: 6, minStay: 3, photo: '/assets/images/cp-3a.webp' },
      { slug: 'cv-1', city: 'cartersville', beds: 2, maxGuests: 6, minStay: 1, photo: '/assets/images/cv-1.webp' },
    ],
    blocked: { 'cp-3a': [], 'cv-1': [] },
  };
  const { pillForm, cpCard, cvCard, inqCard } = runMain({ availPayload });
  await new Promise((r) => setTimeout(r, 15));

  // 2-night stay: College Park hits min_stay=3, Cartersville is available, inquiry-only uses its own data-market
  pillForm.checkin.value = '2027-02-01';
  pillForm.checkout.value = '2027-02-03';
  pillForm.adults.value = '2';
  await pillForm.checkin.dispatch('change');

  assert.match(cpCard.querySelector('.l-price').innerHTML, /Minimum stay 3 nights/);
  assert.match(cvCard.querySelector('.l-price').innerHTML, /Available for your dates/);
  assert.match(cvCard.href, /\/property\/cv-1\//);
  assert.match(inqCard.href, /market=Savannah%2C\+GA/);

  // 8 guests exceeds maxGuests=6 -> capacity reason
  pillForm.adults.value = '8';
  await pillForm.adults.dispatch('change');
  assert.match(cvCard.querySelector('.l-price').innerHTML, /Not big enough for 8 guests/);

  // Checkout past 180-day window -> safe fallback
  pillForm.adults.value = '2';
  pillForm.checkin.value = '2027-07-01';
  pillForm.checkout.value = '2027-07-05';
  await pillForm.checkout.dispatch('change');
  assert.match(cvCard.querySelector('.l-price').innerHTML, /Check dates on the availability page/);
});

test('contact form handles PHP JSON success, 400 validation error, and mailto fallback', async () => {
  // 1. Success
  const s1 = runMain({
    availPayload: null,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ ok: true }),
    }),
  });
  await s1.contactForm.dispatch('submit');
  assert.match(s1.formStatus.textContent, /your inquiry has been sent/i);
  assert.equal(s1.formStatus.classList.contains('is-error'), false);
  assert.equal(s1.contactForm._resetCalled, true);

  // 2. 400 validation error
  const s2 = runMain({
    availPayload: null,
    fetchImpl: async () => ({
      ok: false,
      status: 400,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ ok: false, error: 'Please enter a valid email.' }),
    }),
  });
  await s2.contactForm.dispatch('submit');
  assert.equal(s2.formStatus.textContent, 'Please enter a valid email.');
  assert.equal(s2.formStatus.classList.contains('is-error'), true);

  // 3. Static host without PHP -> mailto fallback
  const s3 = runMain({
    availPayload: null,
    fetchImpl: async () => ({
      ok: false,
      status: 405,
      headers: new Headers({ 'content-type': 'text/html' }),
    }),
  });
  await s3.contactForm.dispatch('submit');
  assert.match(s3.locationObj.href, /^mailto:info@rtjrentals\.com\?/);
});
