import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname);
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'site.json'), 'utf8'));
const dist = path.join(root, 'dist');
const BASE = (process.env.BASE_PATH || '').replace(/\/+$/, '');
const url = (p) => `${BASE}${p.startsWith('/') ? p : '/' + p}`;

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
fs.writeFileSync(path.join(dist, '.nojekyll'), '', 'utf8');

const esc = (s = '') =>
  String(s)
    .replace(/&amp;/g, '&')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const writePage = (relPath, html) => {
  const full = path.join(dist, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html, 'utf8');
};

const { brand, properties, reviews } = data;
const gaCount = properties.filter((p) => p.marketKey === 'ga').length;
const scCount = properties.filter((p) => p.marketKey === 'sc').length;
const groupCount = properties.filter((p) => p.beds >= 4).length;

const layout = ({ title, description, activeNav = '', headExtra = '', bodyClass = '', body }) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)} | ${esc(brand.name)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230F766E'/%3E%3Ctext x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' font-family='Georgia,serif' font-size='30' font-weight='600' fill='%23FFFFFF'%3ERTJ%3C/text%3E%3C/svg%3E" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/assets/css/styles.css" />
  ${headExtra}
</head>
<body class="${bodyClass}">
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        ${brand.logo ? `<img src="${brand.logo}" alt="${esc(brand.name)}" />` : `<span>${esc(brand.name)}</span>`}
      </a>
      <nav class="nav-links" aria-label="Primary">
        <a href="/#properties" class="${activeNav === 'properties' ? 'active' : ''}">Homes</a>
        <a href="/availability/" class="${activeNav === 'availability' ? 'active' : ''}">Availability</a>
        <a href="/solutions/" class="${activeNav === 'solutions' ? 'active' : ''}">Corporate &amp; Insurance</a>
        <a href="/reviews/" class="${activeNav === 'reviews' ? 'active' : ''}">Reviews</a>
        <a href="/about/" class="${activeNav === 'about' ? 'active' : ''}">About</a>
        <a href="/contact/" class="${activeNav === 'contact' ? 'active' : ''}">Contact</a>
      </nav>
      <div class="header-actions">
        <a class="header-phone" href="${brand.phoneHref}">${esc(brand.phone)}</a>
        <a class="btn btn-primary" href="/availability/">Check Dates</a>
        <button class="nav-toggle" type="button" aria-label="Toggle menu" aria-expanded="false">&#9776;</button>
      </div>
    </div>
  </header>

  <main>${body}</main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <strong class="serif" style="color:#fff;font-size:1.3rem;display:block;margin-bottom:0.55rem;">${esc(brand.name)}</strong>
          <p style="margin:0 0 0.85rem;font-size:0.9rem;">${esc(brand.tagline)}. Furnished corporate housing, insurance stays, and extended-stay homes in Atlanta (GA) and Rock Hill / Charlotte (SC).</p>
          <p style="margin:0;font-size:0.9rem;color:#fff;">
            <a href="${brand.phoneHref}">${esc(brand.phone)}</a> &middot;
            <a href="mailto:${esc(brand.email)}">${esc(brand.email)}</a>
          </p>
        </div>
        <div>
          <h4>Explore</h4>
          <ul>
            <li><a href="/#properties">All ${properties.length} Homes</a></li>
            <li><a href="/availability/">Search All Availability</a></li>
            <li><a href="/availability-georgia/">Atlanta Airport, GA</a></li>
            <li><a href="/availability-south-carolina/">Rock Hill / Charlotte, SC</a></li>
          </ul>
        </div>
        <div>
          <h4>Stay Solutions</h4>
          <ul>
            <li><a href="/solutions/#corporate">Corporate Housing</a></li>
            <li><a href="/solutions/#insurance">Insurance Housing (ALE)</a></li>
            <li><a href="/solutions/#relocation">Relocation Stays</a></li>
            <li><a href="/solutions/#leisure">Extended Leisure</a></li>
          </ul>
        </div>
        <div>
          <h4>Company</h4>
          <ul>
            <li><a href="/about/">About Us</a></li>
            <li><a href="/reviews/">5-Star Guest Reviews</a></li>
            <li><a href="/contact/">Request a Custom Quote</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; ${brand.copyrightYear} RTJ Rentals LLC. All rights reserved.</span>
        <span>
          <a href="/privacy/">Privacy Policy</a> &middot;
          <a href="/terms/">Terms &amp; Conditions</a> &middot;
          Book direct &amp; save on third-party service fees.
        </span>
      </div>
    </div>
  </footer>
  <script src="/assets/js/main.js" defer></script>
</body>
</html>`;

const mpsScript = `<script src="https://hospitable.b-cdn.net/direct-property-search-widget/hospitable-search-widget.prod.js"></script>`;

const formatTime = (t = '') => {
  const [hStr, mStr = '00'] = String(t).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return t;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr} ${suffix}`;
};

const formatBedType = (type = '') =>
  String(type)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const propertyCardHtml = (p) => `
  <article class="property-card" data-market="${p.marketKey}" data-beds="${p.beds}">
    <a href="/property/${p.slug}/" class="card-media">
      <img src="${p.photos[0] || ''}" alt="${esc(p.title)}" loading="lazy" />
      <span class="guest-fav-pill">${esc(p.city)}, ${p.marketKey === 'sc' ? 'SC' : 'GA'}</span>
    </a>
    <a href="/property/${p.slug}/">
      <div class="card-row-top">
        <div class="card-title">${esc(p.title)}</div>
        ${p.rating ? `<div class="card-rating">&#9733; ${Number(p.rating).toFixed(2).replace(/\.00$/, '.0')}</div>` : ''}
      </div>
      <div class="card-meta">${p.beds} bed${p.beds === 1 ? '' : 's'} &middot; ${p.baths} bath${p.baths === 1 ? '' : 's'}${p.maxGuests ? ` &middot; Sleeps ${p.maxGuests}` : ''}</div>
      <div class="card-cta-line">Check direct rates &rarr;</div>
    </a>
  </article>`;

const reviewCardHtml = (r) => `
  <article class="review-card">
    <div>
      <div class="review-author">
        <div class="avatar" aria-hidden="true">${esc((r.user || 'G')[0].toUpperCase())}</div>
        <div>
          <strong>${esc(r.user)}</strong>
          <span>Verified ${esc(r.source)} Guest${r.date ? ` &middot; ${esc(r.date.slice(0, 7))}` : ''}</span>
        </div>
      </div>
      <div class="stars" aria-label="5 out of 5 stars">&#9733;&#9733;&#9733;&#9733;&#9733;</div>
      <blockquote>&ldquo;${esc(r.text)}&rdquo;</blockquote>
    </div>
  </article>`;

// 1. HOMEPAGE
const heroSlugs = [
  'suite-14-4-bed-2-bath-condo-suite',
  'monthly-stays-pine-ln-extended-stay',
  '4-bedrooms-near-the-atlanta-airport',
  'cute-condo-in-rock-hill-57',
  'suite-15-4-bed-2-bath-cute-condo',
];
const heroSlides = heroSlugs
  .map((s) => properties.find((p) => p.slug === s)?.photos[0])
  .filter(Boolean);
const storyImg = properties.find((p) => p.slug === 'monthly-stays-pine-ln-extended-stay')?.photos[0] || properties[1]?.photos[0] || '';

writePage('index.html', layout({
  title: 'Furnished Corporate & Extended-Stay Homes',
  description: 'Book direct with RTJ Rentals for furnished corporate housing, insurance stays, and extended-stay apartments near Atlanta Airport (GA) and Rock Hill / Charlotte (SC).',
  activeNav: 'properties',
  headExtra: mpsScript,
  body: `
    <section class="hero">
      <div class="hero-slides" aria-hidden="true">
        ${heroSlides.map((src, i) => `<div class="hero-slide ${i === 0 ? 'active' : ''}" style="background-image:url('${src}')"></div>`).join('')}
      </div>
      <div class="container hero-inner">
        <div class="hero-copy">
          <span class="hero-pill">Atlanta, GA &middot; Rock Hill / Charlotte, SC &middot; Book Direct</span>
          <h1>Where Every Stay Feels Like Home.</h1>
          <p>Thoughtfully furnished corporate apartments, extended-stay condos, and 4-bedroom suites. Book direct to skip third-party service fees.</p>
        </div>
        <div class="hero-search-card">
          <div class="hero-search-label">
            <strong>Search Live Direct Availability</strong>
            <span>Instant confirmation &middot; No OTA guest service fees</span>
          </div>
          <hospitable-direct-mps identifier="${brand.hospitable.searchAllId}" type="custom" results-url="/availability/"></hospitable-direct-mps>
        </div>
      </div>
      <div class="hero-dots" aria-label="Hero photo controls">
        ${heroSlides.map((_, i) => `<button class="hero-dot ${i === 0 ? 'active' : ''}" type="button" aria-label="Show hero photo ${i + 1}"></button>`).join('')}
      </div>
    </section>

    <div class="category-bar" id="properties">
      <div class="container category-bar-inner">
        <div class="category-tabs" role="tablist" aria-label="Browse homes by category">
          <button class="cat-tab active" data-filter="all" role="tab" aria-selected="true">
            <svg viewBox="0 0 24 24"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>
            <span>All Homes (${properties.length})</span>
          </button>
          <button class="cat-tab" data-filter="ga" role="tab" aria-selected="false">
            <svg viewBox="0 0 24 24"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>
            <span>Atlanta Airport, GA (${gaCount})</span>
          </button>
          <button class="cat-tab" data-filter="sc" role="tab" aria-selected="false">
            <svg viewBox="0 0 24 24"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/></svg>
            <span>Rock Hill / Charlotte (${scCount})</span>
          </button>
          <button class="cat-tab" data-filter="group" role="tab" aria-selected="false">
            <svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <span>4-Bed Group Suites (${groupCount})</span>
          </button>
          <button class="cat-tab" data-filter="monthly" role="tab" aria-selected="false">
            <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
            <span>30+ Day Stays (${properties.length})</span>
          </button>
        </div>
        <div id="category-count" class="category-count">Showing ${properties.length} of ${properties.length} homes</div>
      </div>
    </div>

    <section class="section" style="padding-top:2.25rem;">
      <div class="container">
        <div class="property-grid">
          ${properties.map(propertyCardHtml).join('')}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Why Guests Book Direct</span>
          <h2>Same 5-Star Homes, Without the Platform Markup</h2>
        </div>
        <div class="trust-grid">
          <div class="trust-item">
            <strong>Zero OTA Guest Fees</strong>
            <span>Save 10&ndash;15% automatically compared to booking the same home on Airbnb or Vrbo.</span>
          </div>
          <div class="trust-item">
            <strong>Self Check-In Smart Locks</strong>
            <span>Arrive on your schedule with personalized keypad codes sent before check-in.</span>
          </div>
          <div class="trust-item">
            <strong>Corporate &amp; Insurance Ready</strong>
            <span>30+ day discounts, direct invoicing, W-9s, and flexible extensions for adjusters &amp; HR.</span>
          </div>
          <div class="trust-item">
            <strong>Direct Owner Support</strong>
            <span>Message or call our team directly at ${esc(brand.phone)}—no call centers.</span>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="rating-banner">
          <div class="rating-big">
            <div class="rating-score">${brand.reviewSummary?.averageRating || '4.8'}</div>
            <div>
              <strong style="display:block;font-size:1.1rem;">&#9733; Verified Guest Reviews${brand.reviewSummary?.totalReviews ? ` (${brand.reviewSummary.totalReviews}+ stays)` : ''}</strong>
              <span style="color:var(--ink-muted);font-size:0.9rem;">Real 5-star reviews synced from Airbnb, Vrbo, and Booking.com</span>
            </div>
          </div>
          <a class="btn btn-outline" href="/reviews/">Read All 5-Star Reviews</a>
        </div>
        <div class="reviews-grid">
          ${reviews.slice(0, 3).map(reviewCardHtml).join('')}
        </div>
      </div>
    </section>

    <section class="section" style="padding-top:0;">
      <div class="container">
        <div class="insurance-band">
          <div>
            <span class="eyebrow">Insurance &amp; ALE Housing</span>
            <h2>Displaced by Home Damage? We Make Temporary Housing Simple.</h2>
            <p>We work directly with families, insurance adjusters, and housing coordinators so you can move into a calm, fully stocked home fast—with zero guesswork.</p>
            <div style="display:flex;gap:0.75rem;flex-wrap:wrap;">
              <a class="btn btn-primary" href="/contact/">Request Insurance Placement</a>
              <a class="btn" style="background:rgba(255,255,255,0.14);color:#fff;border-color:rgba(255,255,255,0.35);" href="${brand.phoneHref}">Call ${esc(brand.phone)}</a>
            </div>
          </div>
          <div class="steps-grid">
            <div class="step-card">
              <div class="step-num">1</div>
              <div><strong>Share Your Dates &amp; Family Size</strong><span>Call ${esc(brand.phone)} or message us with your preferred area and bedroom needs.</span></div>
            </div>
            <div class="step-card">
              <div class="step-num">2</div>
              <div><strong>Fast Paperwork &amp; Direct Billing</strong><span>We match an available home, provide W-9s and invoices, and coordinate with your adjuster.</span></div>
            </div>
            <div class="step-card">
              <div class="step-num">3</div>
              <div><strong>Move In &amp; Extend Easily</strong><span>Utilities, Wi-Fi, laundry, and full kitchens included—extend month-to-month if needed.</span></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-head">
          <span class="eyebrow">Tailored Stay Solutions</span>
          <h2>Built for Corporate Travel, Relocations &amp; Insurance Stays</h2>
        </div>
        <div class="solutions-grid">
          <div class="solution-card">
            <h3>Corporate Housing</h3>
            <p>Move-in-ready homes with fast Wi-Fi and workspaces minutes from ATL Airport and I-77.</p>
            <ul><li>30+ day corporate rates</li><li>Direct billing &amp; W-9s</li><li>Free on-site parking</li></ul>
          </div>
          <div class="solution-card">
            <h3>Insurance Housing (ALE)</h3>
            <p>Warm, fully stocked homes for displaced families during home repairs or recovery.</p>
            <ul><li>Fast move-in &amp; extensions</li><li>Adjuster-friendly paperwork</li><li>Full kitchens &amp; laundry</li></ul>
          </div>
          <div class="solution-card">
            <h3>Relocation Stays</h3>
            <p>Land comfortably in Atlanta or Charlotte/Rock Hill while finalizing your permanent home.</p>
            <ul><li>All utilities included</li><li>Quiet neighborhoods</li><li>Flexible checkout dates</li></ul>
          </div>
          <div class="solution-card">
            <h3>Extended Leisure</h3>
            <p>Spacious 2-bed condos and 4-bed suites for family visits, Carowinds, and group trips.</p>
            <ul><li>Sleeps up to large groups</li><li>Smart TVs &amp; streaming</li><li>Best rate guaranteed direct</li></ul>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container split">
        <div>
          <span class="eyebrow">Meet Your Hosts</span>
          <h2 style="font-size:clamp(1.7rem,2.8vw,2.25rem);margin-bottom:0.85rem;">Personally Hosted by RTJ Rentals</h2>
          <p style="color:var(--ink-muted);margin:0 0 1rem;">RTJ Rentals started with a simple belief: temporary living should never mean compromising on comfort. We personally maintain every home so corporate travelers, relocating families, and displaced insurance policyholders feel settled from day one.</p>
          <div style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-top:1.4rem;">
            <a class="btn btn-outline" href="/about/">Our Story</a>
            <a class="btn btn-primary" href="/contact/">Request a Custom Quote</a>
          </div>
        </div>
        <div class="split-img">
          <img src="${storyImg}" alt="Furnished living room at RTJ Rentals" loading="lazy" />
        </div>
      </div>
    </section>
  `,
}));

// 2. INDIVIDUAL PROPERTY PAGES (ALL 11 — Airbnb-style layout)
for (const p of properties) {
  const gallery = p.photos.slice(0, 5);
  const paragraphs = p.description.split(/\n+/).filter(Boolean);
  const bookingWidget = `<script src="https://cdn.hsptb.com/direct-booking-widget/widget-loader.prod.js" data-site-uuid="${brand.hospitable.bookingSiteUuid}" data-property-id="${p.hospitableId}" data-theme="${brand.hospitable.bookingTheme}"></script>`;
  const initialAmenities = 10;

  // Build "Where you'll sleep" cards from real Hospitable roomDetails
  const bedrooms = (p.roomDetails || []).filter((r) => Array.isArray(r.beds) && r.beds.length > 0);
  const sleepCards = bedrooms.length
    ? bedrooms.map((r, i) => {
        const roomLabel = r.type === 'bedroom' ? `Bedroom ${i + 1}` : formatBedType(r.type || `Space ${i + 1}`);
        const bedList = r.beds.map((b) => `${b.quantity} ${formatBedType(b.type)}`).join(', ');
        return `<div class="sleep-card"><strong>${esc(roomLabel)}</strong><span>${esc(bedList)}</span></div>`;
      })
    : Array.from({ length: p.beds }, (_, i) => `<div class="sleep-card"><strong>Bedroom ${i + 1}</strong><span>Furnished bedroom with fresh linens</span></div>`);

  const rules = p.houseRules || {};
  const checkinText = formatTime(p.checkin || '16:00');
  const checkoutText = formatTime(p.checkout || '11:00');
  const petsText = rules.pets_allowed === true ? 'Pets allowed (confirm with host)' : 'No pets';
  const smokingText = rules.smoking_allowed === true ? 'Smoking allowed' : 'No smoking indoors';
  const eventsText = rules.events_allowed === true ? 'Events allowed with approval' : 'No parties or events';

  writePage(`property/${p.slug}/index.html`, layout({
    title: p.title,
    description: `${p.beds} Bed, ${p.baths} Bath furnished rental in ${p.market}. Book direct with RTJ Rentals.`,
    activeNav: 'properties',
    bodyClass: 'has-mobile-bar',
    body: `
      <section class="section" style="padding-top:1.75rem;">
        <div class="container">
          <nav class="breadcrumb" aria-label="Breadcrumb">
            <a href="/">Homes</a> <span>/</span>
            <a href="/availability-${p.marketKey === 'sc' ? 'south-carolina' : 'georgia'}/">${esc(p.market)}</a> <span>/</span>
            <span>${esc(p.title)}</span>
          </nav>

          <div class="prop-header">
            <h1>${esc(p.title)}</h1>
            <div class="prop-sub">
              ${p.rating ? `<span><strong>&#9733; ${Number(p.rating).toFixed(2).replace(/\.00$/, '.0')}</strong> (${p.reviewCount} review${p.reviewCount === 1 ? '' : 's'})</span><span>&middot;</span>` : ''}
              <span>${esc(p.market)}</span>
              <span>&middot;</span>
              <span>${p.beds} bedroom${p.beds === 1 ? '' : 's'} &middot; ${p.baths} bath${p.baths === 1 ? '' : 's'}${p.maxGuests ? ` &middot; Sleeps ${p.maxGuests}` : ''}</span>
            </div>
          </div>

          <div class="gallery-wrap">
            <div class="gallery-grid">
              ${gallery.map((src, i) => `
                <div class="gallery-item ${i === 0 ? 'main' : ''}">
                  <img src="${src}" alt="${esc(p.title)} photo ${i + 1}" loading="${i === 0 ? 'eager' : 'lazy'}" />
                </div>`).join('')}
            </div>
            <button id="show-all-photos" class="show-all-photos" type="button">Show all ${p.photos.length} photos</button>
          </div>

          <div class="prop-layout">
            <div class="prop-content">
              <div class="guest-fav-box">
                <div>
                  <strong>Book direct &amp; skip platform service fees</strong>
                  <span>Reserve directly with RTJ Rentals for instant confirmation and the lowest total price.</span>
                </div>
                ${p.rating ? `<strong style="font-size:1.25rem;flex-shrink:0;">&#9733; ${Number(p.rating).toFixed(2).replace(/\.00$/, '.0')}</strong>` : ''}
              </div>

              <div class="highlights-list">
                <div class="highlight-row">
                  <div class="highlight-icon" aria-hidden="true">&#128273;</div>
                  <div><strong>Self check-in</strong><span>Check yourself in smoothly with the smart lock keypad.</span></div>
                </div>
                <div class="highlight-row">
                  <div class="highlight-icon" aria-hidden="true">&#127968;</div>
                  <div><strong>Hosted by RTJ Rentals</strong><span>Responsive, hands-on local hosts dedicated to comfortable stays.</span></div>
                </div>
                <div class="highlight-row">
                  <div class="highlight-icon" aria-hidden="true">&#128188;</div>
                  <div><strong>Extended-stay &amp; corporate ready</strong><span>Fast Wi-Fi, full kitchen, free parking &amp; 30+ day billing available.</span></div>
                </div>
              </div>

              <hr class="prop-divider" />

              <h2>About this space</h2>
              ${paragraphs.map((para) => `<p>${esc(para)}</p>`).join('')}

              <hr class="prop-divider" />
              <h2>Where you&rsquo;ll sleep</h2>
              <div class="sleep-grid">
                ${sleepCards.join('')}
              </div>

              ${p.features.length ? `
                <hr class="prop-divider" />
                <h2>What this place offers</h2>
                <ul class="amenities-grid">
                  ${p.features.map((f, idx) => `<li class="${idx >= initialAmenities ? 'extra-amenity collapsed' : ''}">${esc(f)}</li>`).join('')}
                </ul>
                ${p.features.length > initialAmenities ? `<button id="toggle-amenities" class="btn btn-outline" type="button" data-expanded="false" data-label-show="Show all ${p.features.length} amenities">Show all ${p.features.length} amenities</button>` : ''}
              ` : ''}

              <hr class="prop-divider" />
              <h2>Things to know</h2>
              <div class="things-grid">
                <div class="things-col">
                  <h3>House rules</h3>
                  <ul>
                    <li>Check-in after ${esc(checkinText)}</li>
                    <li>Checkout before ${esc(checkoutText)}</li>
                    ${p.maxGuests ? `<li>${p.maxGuests} guests maximum</li>` : ''}
                    <li>${esc(petsText)} &middot; ${esc(smokingText)}</li>
                    <li>${esc(eventsText)}</li>
                  </ul>
                </div>
                <div class="things-col">
                  <h3>Safety &amp; property</h3>
                  <ul>
                    <li>Smoke &amp; carbon monoxide alarms</li>
                    <li>Exterior security cameras on property</li>
                    <li>Smart lock self check-in</li>
                    <li>Fire extinguisher on site</li>
                  </ul>
                </div>
                <div class="things-col">
                  <h3>Direct booking policy</h3>
                  <ul>
                    <li>Exact cancellation terms shown before checkout</li>
                    <li>Direct owner support at ${esc(brand.phone)}</li>
                    <li>30+ day corporate &amp; ALE extensions available</li>
                  </ul>
                </div>
              </div>

              <hr class="prop-divider" />
              <div style="padding:1.4rem;border-radius:var(--radius);background:var(--bg-soft);border:1px solid var(--border);">
                <strong style="display:block;margin-bottom:0.3rem;">Booking for 30+ days, a corporate team, or an insurance placement?</strong>
                <p style="margin:0 0 1rem;font-size:0.9rem;color:var(--ink-muted);">Call ${esc(brand.phone)} or request a custom monthly quote with direct invoicing.</p>
                <a class="btn btn-teal" href="/contact/">Request Extended-Stay Quote</a>
              </div>
            </div>

            <aside id="book-direct" class="booking-card" aria-label="Book this property">
              <div class="booking-card-head">
                <strong>Check dates &amp; reserve</strong>
                <span class="direct-badge">Best Rate Direct</span>
              </div>
              ${bookingWidget}
            </aside>
          </div>
        </div>
      </section>

      <div class="mobile-reserve-bar">
        <div>
          <strong style="display:block;font-size:0.95rem;">Best Rate Direct</strong>
          <span style="font-size:0.8rem;color:var(--ink-muted);">No OTA service fees</span>
        </div>
        <a class="btn btn-primary" href="#book-direct">Check Dates</a>
      </div>

      <div id="lightbox" class="lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer">
        <button class="lightbox-btn lightbox-close" type="button" aria-label="Close">&times;</button>
        <button class="lightbox-btn lightbox-prev" type="button" aria-label="Previous">&#8249;</button>
        <img src="" alt="" />
        <button class="lightbox-btn lightbox-next" type="button" aria-label="Next">&#8250;</button>
      </div>
    `,
  }));
}

// 3. AVAILABILITY PAGES
const availabilityPage = (slug, heading, sub, widgetId, activeTab) => {
  writePage(`${slug}/index.html`, layout({
    title: heading,
    description: sub,
    activeNav: 'availability',
    headExtra: mpsScript,
    body: `
      <section class="page-hero">
        <div class="container">
          <span class="eyebrow">Live Availability</span>
          <h1>${esc(heading)}</h1>
          <p>${esc(sub)}</p>
          <div class="filter-pills" style="margin-top:1.35rem;">
            <a class="filter-pill ${activeTab === 'all' ? 'active' : ''}" href="/availability/">All Locations (${properties.length})</a>
            <a class="filter-pill ${activeTab === 'ga' ? 'active' : ''}" href="/availability-georgia/">Atlanta Airport, GA (${gaCount})</a>
            <a class="filter-pill ${activeTab === 'sc' ? 'active' : ''}" href="/availability-south-carolina/">Rock Hill / Charlotte, SC (${scCount})</a>
          </div>
        </div>
      </section>
      <section class="section">
        <div class="container">
          <div class="form-card" style="padding:1.5rem;">
            <hospitable-direct-mps identifier="${widgetId}" type="custom"></hospitable-direct-mps>
          </div>
        </div>
      </section>
    `,
  }));
};

availabilityPage('availability', 'Check Availability — All Locations', 'Search live dates and direct rates across all RTJ Rentals homes in Georgia and South Carolina.', brand.hospitable.searchAllId, 'all');
availabilityPage('availability-georgia', 'Availability — Atlanta Airport, Georgia', 'Furnished 2-bed, 3-bed, and 4-bed stays minutes from Hartsfield-Jackson Atlanta International Airport.', brand.hospitable.searchGaId, 'ga');
availabilityPage('availability-south-carolina', 'Availability — Rock Hill / Charlotte, South Carolina', 'Modern 2-bed condos and 4-bed group suites half a mile from I-77 and 20 minutes from downtown Charlotte.', brand.hospitable.searchScId, 'sc');

// 4. SOLUTIONS PAGE
writePage('solutions/index.html', layout({
  title: 'Corporate & Insurance Housing Solutions',
  description: 'Corporate housing, insurance ALE stays, relocation housing, and extended leisure rentals in Atlanta, GA and Rock Hill, SC.',
  activeNav: 'solutions',
  body: `
    <section class="page-hero">
      <div class="container">
        <span class="eyebrow">Stay Solutions</span>
        <h1>Tailored Furnished Housing for Every Chapter</h1>
        <p>Utilities, high-speed Wi-Fi, full kitchens, smart locks, and direct owner support—built for 5-day trips or 6-month stays.</p>
      </div>
    </section>
    <section class="section">
      <div class="container" style="display:grid;gap:1.4rem;">
        <article id="corporate" class="form-card"><span class="eyebrow">Business Travel</span><h2 style="font-size:1.5rem;margin-bottom:0.5rem;">Corporate Housing</h2><p style="color:var(--ink-muted);margin:0;">Quiet workspaces, full kitchens, free parking, and streamlined corporate invoicing near ATL Airport and the Charlotte / Rock Hill I-77 corridor.</p></article>
        <article id="insurance" class="form-card"><span class="eyebrow">Displaced Policyholders</span><h2 style="font-size:1.5rem;margin-bottom:0.5rem;">Insurance Housing (ALE)</h2><p style="color:var(--ink-muted);margin:0;">Fast move-ins, flexible month-to-month extensions, and clean documentation for policyholders and insurance housing coordinators.</p></article>
        <article id="relocation" class="form-card"><span class="eyebrow">Moving to GA or SC</span><h2 style="font-size:1.5rem;margin-bottom:0.5rem;">Relocation Stays</h2><p style="color:var(--ink-muted);margin:0;">Settle into a fully stocked home on day one while you explore neighborhoods and close on your permanent home.</p></article>
        <article id="leisure" class="form-card"><span class="eyebrow">Family &amp; Group Travel</span><h2 style="font-size:1.5rem;margin-bottom:0.5rem;">Extended Leisure</h2><p style="color:var(--ink-muted);margin:0;">Spacious 2-bed condos and 4-bed suites close to Carowinds, Winthrop University, downtown Charlotte, and Atlanta attractions.</p></article>
        <div><a class="btn btn-primary" href="/contact/">Request a Custom Corporate or Insurance Quote</a></div>
      </div>
    </section>
  `,
}));

// 5. REVIEWS PAGE
writePage('reviews/index.html', layout({
  title: '5-Star Guest Reviews',
  description: 'Read verified 5-star reviews from corporate, extended-stay, and family guests at RTJ Rentals.',
  activeNav: 'reviews',
  body: `
    <section class="page-hero">
      <div class="container">
        <span class="eyebrow">Verified 5-Star Reviews</span>
        <h1>Loved by Guests Across Airbnb, Vrbo &amp; Booking.com</h1>
        <p>Handpicked 5-star stays from real corporate, extended-stay, and family guests.</p>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="reviews-grid">${reviews.map(reviewCardHtml).join('')}</div>
      </div>
    </section>
  `,
}));

// 6. ABOUT PAGE
writePage('about/index.html', layout({
  title: 'About Us',
  description: 'Meet Rodlyn and Tanya, co-founders of RTJ Rentals — crafting comfort and building connections across Georgia and South Carolina.',
  activeNav: 'about',
  body: `
    <section class="page-hero">
      <div class="container">
        <span class="eyebrow">Our Story</span>
        <h1>Crafting Comfort, Building Connections</h1>
        <p>Co-founded by Rodlyn and Tanya to offer families, corporations, and displaced policyholders a true home away from home.</p>
      </div>
    </section>
    <section class="section">
      <div class="container split">
        <div>
          <h2 style="font-size:1.7rem;margin-bottom:0.85rem;">Temporary Living Without Compromise</h2>
          <p style="color:var(--ink-muted);">At the heart of RTJ Rentals is a commitment to making every stay—whether for a week, a month, or a season—defined by comfort, cleanliness, and personal care.</p>
          <p style="color:var(--ink-muted);">We personally oversee our ${properties.length} properties near Atlanta's Hartsfield-Jackson Airport and in Rock Hill / greater Charlotte, ensuring fast Wi-Fi, well-equipped kitchens, smooth self check-in, and responsive owner support.</p>
          <div style="margin-top:1.4rem;display:flex;gap:0.75rem;flex-wrap:wrap;">
            <a class="btn btn-primary" href="/availability/">Check Availability</a>
            <a class="btn btn-outline" href="/contact/">Get in Touch</a>
          </div>
        </div>
        <div class="split-img"><img src="${storyImg}" alt="RTJ Rentals furnished living space" /></div>
      </div>
    </section>
  `,
}));

// 7. CONTACT PAGE
writePage('contact/index.html', layout({
  title: 'Contact Us',
  description: 'Call 770-990-7672 or email info@rtjrentals.com for direct bookings, corporate housing, and insurance stays.',
  activeNav: 'contact',
  body: `
    <section class="page-hero">
      <div class="container">
        <span class="eyebrow">Contact RTJ Rentals</span>
        <h1>We're Here to Help You Find the Right Stay</h1>
        <p>Ready to book, need a 30+ day corporate or insurance housing quote, or have a question about a home? Reach out directly.</p>
      </div>
    </section>
    <section class="section">
      <div class="container split" style="align-items:start;">
        <form id="inquiry-form" class="form-card">
          <h2 style="font-size:1.45rem;margin-bottom:1.2rem;">Send Us a Message</h2>
          <div class="form-grid">
            <div class="form-field"><label for="name">Full Name</label><input id="name" name="name" required placeholder="Your name" /></div>
            <div class="form-field"><label for="email">Email</label><input id="email" name="email" type="email" required placeholder="you@company.com" /></div>
          </div>
          <div class="form-grid">
            <div class="form-field"><label for="phone">Phone (Optional)</label><input id="phone" name="phone" type="tel" placeholder="555-123-4567" /></div>
            <div class="form-field"><label for="stay_type">Stay Type</label><select id="stay_type" name="stay_type"><option>Corporate Housing</option><option>Insurance Housing (ALE)</option><option>Relocation Stay</option><option>Leisure / Short-Term Stay</option><option>Multi-Unit / Group Booking</option></select></div>
          </div>
          <div class="form-grid">
            <div class="form-field"><label for="market">Preferred Market</label><select id="market" name="market"><option>Atlanta Airport, GA</option><option>Rock Hill / Charlotte, SC</option><option>Either / Not Sure</option></select></div>
            <div class="form-field"><label for="dates">Target Dates &amp; Guests</label><input id="dates" name="dates" placeholder="e.g., Jan 15 - Mar 15, 2 guests" /></div>
          </div>
          <div class="form-field"><label for="message">How can we help?</label><textarea id="message" name="message" rows="4" required placeholder="Tell us about your stay, unit preferences, or billing needs..."></textarea></div>
          <button class="btn btn-primary" type="submit">Send Inquiry</button>
          <div id="form-status" class="form-status" role="status"></div>
        </form>
        <div style="display:grid;gap:1.2rem;">
          <div class="form-card"><span class="eyebrow">Call or Text</span><h3 style="font-size:1.3rem;margin-bottom:0.35rem;"><a href="${brand.phoneHref}">${esc(brand.phone)}</a></h3><p style="margin:0;color:var(--ink-muted);font-size:0.9rem;">Speak directly with the RTJ Rentals team to book over the phone or arrange corporate/insurance stays.</p></div>
          <div class="form-card"><span class="eyebrow">Email</span><h3 style="font-size:1.3rem;margin-bottom:0.35rem;"><a href="mailto:${esc(brand.email)}">${esc(brand.email)}</a></h3><p style="margin:0;color:var(--ink-muted);font-size:0.9rem;">Quick responses for all booking questions, quote requests, and insurance housing inquiries.</p></div>
        </div>
      </div>
    </section>
  `,
}));

// 8. PRIVACY & TERMS PAGES
writePage('privacy/index.html', layout({
  title: 'Privacy Policy',
  description: 'Privacy Policy for RTJ Rentals LLC.',
  body: `
    <section class="page-hero">
      <div class="container">
        <span class="eyebrow">Legal</span>
        <h1>Privacy Policy</h1>
        <p>Effective ${brand.copyrightYear} &middot; RTJ Rentals LLC</p>
      </div>
    </section>
    <section class="section">
      <div class="container" style="max-width:780px;">
        <p>RTJ Rentals LLC respects your privacy. When you inquire about a property or complete a direct booking through our Hospitable booking checkout, we collect only the contact, stay, and payment information needed to confirm your reservation, provide check-in instructions, and support your stay.</p>
        <p>Direct booking payments and guest verification are processed securely by Hospitable and its payment partners. RTJ Rentals LLC does not sell or rent your personal information to third parties.</p>
        <p>If you have questions about your data or would like us to update or delete your inquiry details, contact us at <a href="mailto:${esc(brand.email)}" style="text-decoration:underline;">${esc(brand.email)}</a> or call <a href="${brand.phoneHref}" style="text-decoration:underline;">${esc(brand.phone)}</a>.</p>
      </div>
    </section>
  `,
}));

writePage('terms/index.html', layout({
  title: 'Terms & Conditions',
  description: 'Booking Terms and Conditions for RTJ Rentals LLC.',
  body: `
    <section class="page-hero">
      <div class="container">
        <span class="eyebrow">Legal</span>
        <h1>Terms &amp; Conditions</h1>
        <p>Effective ${brand.copyrightYear} &middot; RTJ Rentals LLC</p>
      </div>
    </section>
    <section class="section">
      <div class="container" style="max-width:780px;">
        <p>All direct reservations at RTJ Rentals LLC properties are subject to the house rules, occupancy limits, and cancellation policy displayed prior to checkout in the Hospitable booking flow.</p>
        <p>Guests agree to respect quiet hours, refrain from indoor smoking or unauthorized parties/events, and follow the posted maximum guest count for each home. For corporate, insurance (ALE), or 30+ day stays, any written lease or housing agreement supersedes standard short-term checkout terms.</p>
        <p>Questions before booking? Reach the RTJ Rentals team at <a href="mailto:${esc(brand.email)}" style="text-decoration:underline;">${esc(brand.email)}</a> or <a href="${brand.phoneHref}" style="text-decoration:underline;">${esc(brand.phone)}</a>.</p>
      </div>
    </section>
  `,
}));

// 9. REDIRECTS (_redirects + GitHub Pages HTML redirect stubs)
const redirectPairs = [
  ['/about-us/', '/about/'],
  ['/contact-us/', '/contact/'],
  ['/our-reviews/', '/reviews/'],
  ['/our-properties/', '/#properties'],
  ['/terms-and-conditions/', '/terms/'],
  ['/corporate-housing/', '/solutions/#corporate'],
  ['/insurance-housing/', '/solutions/#insurance'],
  ['/relocation/', '/solutions/#relocation'],
  ['/leisure/', '/solutions/#leisure'],
  ['/property/cute-apt-near-the-airport-3a/', '/property/adams-apts-5-mins-to-atl-unit-3a/'],
  ['/property/cute-apt-near-the-airport-9a/', '/property/mins-to-airport-extended-stay-9a/'],
  ['/property/cute-apt-near-the-airport-3b/', '/property/mins-to-airport-extended-stay-3b/'],
  ['/property/the-happy-place-3br-home-on-quiet-street/', '/property/monthly-stays-pine-ln-extended-stay/'],
  ['/property/cute-condo-in-rock-hill-45/', '/property/extended-stay-furnished-condo-rock-hill-sc-45/'],
];

const redirects = redirectPairs.map(([from, to]) => `${from} ${to} 301`).join('\n') + '\n';
fs.writeFileSync(path.join(dist, '_redirects'), redirects, 'utf8');

for (const [from, to] of redirectPairs) {
  const rel = from.replace(/^\/+/, '').replace(/\/+$/, '') + '/index.html';
  writePage(rel, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${to}"><link rel="canonical" href="${to}"><title>Redirecting…</title></head><body><p>Redirecting to <a href="${to}">${to}</a>…</p></body></html>`);
}

// Prefix root-relative links/assets when BASE_PATH is set (for GitHub Pages project preview URLs)
if (BASE) {
  const walkHtml = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkHtml(full);
      else if (entry.name.endsWith('.html')) {
        let html = fs.readFileSync(full, 'utf8');
        html = html
          .replace(/(href|src|results-url)="\/(?!\/)/g, `$1="${BASE}/`)
          .replace(/content="0; url=\/(?!\/)/g, `content="0; url=${BASE}/`)
          .replace(/url\('\/(?!\/)/g, `url('${BASE}/`);
        fs.writeFileSync(full, html, 'utf8');
      }
    }
  };
  walkHtml(dist);
}

console.log(`Built Airbnb-inspired RTJ Rentals redesign -> ${dist} (${properties.length} property pages + 10 core pages + ${redirectPairs.length} redirect stubs${BASE ? `, BASE_PATH=${BASE}` : ''}).`);
