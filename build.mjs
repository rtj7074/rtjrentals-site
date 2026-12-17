import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname);
const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'site.json'), 'utf8'));
const dist = path.join(root, 'dist');
const BASE = (process.env.BASE_PATH || '').replace(/\/+$/, '');
const ASSET_V = Date.now().toString(36);

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });
const availSrc = path.join(root, 'data', 'availability.json');
if (fs.existsSync(availSrc)) {
  fs.copyFileSync(availSrc, path.join(dist, 'availability.json'));
}
fs.writeFileSync(path.join(dist, '.nojekyll'), '', 'utf8');

const esc = (s = '') =>
  String(s)
    .replace(/&amp;/g, '&')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const sitemapPaths = [];

const writePage = (relPath, html, { includeInSitemap = true } = {}) => {
  const full = path.join(dist, relPath);
  const canonicalPath = relPath === 'index.html' ? '/' : '/' + relPath.replace(/\/index\.html$/, '/');
  let outHtml = html;
  if (!BASE && includeInSitemap) {
    sitemapPaths.push(canonicalPath);
    if (!outHtml.includes('rel="canonical"')) {
      outHtml = outHtml.replace('</head>', `<link rel="canonical" href="https://rtjrentals.com${canonicalPath}">\n</head>`);
    }
  }
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, outHtml, 'utf8');
};

const formatTime = (t = '') => {
  const [hStr, mStr = '00'] = String(t).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return t;
  return `${h % 12 || 12}:${mStr} ${h >= 12 ? 'PM' : 'AM'}`;
};

const formatBedType = (type = '') =>
  String(type).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const cityKey = (p) => {
  const c = (p.city || '').toLowerCase();
  if (c.includes('cartersville')) return 'cartersville';
  if (c.includes('douglasville')) return 'douglasville';
  if (c.includes('rock hill') || p.marketKey === 'sc') return 'rock-hill';
  return 'college-park';
};

const { brand, properties, reviews } = data;
const avgRating = brand.reviewSummary?.averageRating || '4.7';
const totalReviews = brand.reviewSummary?.totalReviews || reviews.length;

const layout = ({ title, description, canonicalPath = '', activeNav = '', headExtra = '', bodyClass = '', body }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${esc(brand.name)}</title>
<meta name="description" content="${esc(description)}">
${BASE ? '<meta name="robots" content="noindex, nofollow">' : (canonicalPath ? `<link rel="canonical" href="https://rtjrentals.com${canonicalPath}">` : '')}
<link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/styles.css?v=${ASSET_V}">
${headExtra}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap">
    <a class="logo" href="/" aria-label="RTJ Rentals"><img src="/assets/images/rtj-logo-color.svg" alt="RTJ Rentals" width="99" height="40"></a>
    <nav class="nav" id="nav" aria-label="Main">
      <a href="/#stays"${activeNav === 'stays' ? ' aria-current="page"' : ''}>Stays</a>
      <a href="/solutions/#corporate"${activeNav === 'corporate' ? ' aria-current="page"' : ''}>Corporate</a>
      <a href="/solutions/#insurance"${activeNav === 'insurance' ? ' aria-current="page"' : ''}>Insurance</a>
      <a href="/solutions/#relocation"${activeNav === 'relocation' ? ' aria-current="page"' : ''}>Relocation</a>
      <a href="/about/"${activeNav === 'about' ? ' aria-current="page"' : ''}>About</a>
      <a href="/reviews/"${activeNav === 'reviews' ? ' aria-current="page"' : ''}>Reviews</a>
      <a href="/contact/"${activeNav === 'contact' ? ' aria-current="page"' : ''}>Contact</a>
      <a class="nav-mobile-only" href="${brand.phoneHref}">Call ${esc(brand.phone)}</a>
      <a class="nav-mobile-only nav-mobile-cta btn btn-primary" href="/availability/">Check availability</a>
    </nav>
    <div class="header-cta">
      <a class="phone" href="${brand.phoneHref}">${esc(brand.phone)}</a>
      <a class="btn btn-primary" href="/availability/">Check availability</a>
      <button class="menu-toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="nav">&#9776;</button>
    </div>
  </div>
</header>
<main id="main">
${body}
</main>
<footer>
  <div class="wrap">
    <div class="cols">
      <div>
        <a class="logo" href="/" aria-label="RTJ Rentals"><img src="/assets/images/rtj-logo-white.svg" alt="RTJ Rentals" width="99" height="40"></a>
        <p style="margin-top:12px;">Furnished homes for corporate, relocation, insurance and extended stays in College Park, Douglasville, Cartersville and Rock Hill.</p>
        <p class="foot-rating">&#9733; ${avgRating} &middot; ${totalReviews} verified guest reviews</p>
      </div>
      <div><h4>Stays</h4><ul>
        <li><a href="/availability-georgia/">Atlanta &amp; College Park, GA</a></li>
        <li><a href="/?city=douglasville#stays">Douglasville, GA</a></li>
        <li><a href="/?city=cartersville#stays">Cartersville, GA</a></li>
        <li><a href="/availability-south-carolina/">Rock Hill, SC</a></li>
        <li><a href="/availability/">Search all availability</a></li></ul></div>
      <div><h4>Services</h4><ul>
        <li><a href="/solutions/#corporate">Corporate housing</a></li>
        <li><a href="/solutions/#relocation">Relocation</a></li>
        <li><a href="/solutions/#insurance">Insurance housing</a></li>
        <li><a href="/solutions/#leisure">Extended getaways</a></li></ul></div>
      <div><h4>Contact</h4><ul>
        <li><a href="${brand.phoneHref}">${esc(brand.phone)}</a></li>
        <li><a href="mailto:${esc(brand.email)}">${esc(brand.email)}</a></li>
        <li><a href="/about/">About us</a></li>
        <li><a href="/contact/">Send a message</a></li></ul></div>
    </div>
    <div class="legal"><span>&copy; ${brand.copyrightYear} RTJ Rentals LLC</span><span><a href="/privacy/">Privacy</a> &middot; <a href="/terms/">Terms</a></span></div>
  </div>
</footer>
<script src="/assets/js/main.js?v=${ASSET_V}" defer></script>
</body>
</html>`;

const mpsScript = `<script src="https://hospitable.b-cdn.net/direct-property-search-widget/hospitable-search-widget.prod.js"></script>`;

const listingCardHtml = (p) => {
  const ck = cityKey(p);
  const stAbbr = p.marketKey === 'sc' ? 'SC' : 'GA';
  const typeLabel = p.type || 'Home';
  const badge = p.bookable === false
    ? '<span class="badge">New home &middot; By request</span>'
    : (p.isMultiUnit ? '<span class="badge">2 connected units</span>' : (p.beds >= 4 ? '<span class="badge">Family size</span>' : ''));
  const ratingHtml = p.rating ? `<span class="rating">&#9733; ${Number(p.rating).toFixed(2).replace(/\.00$/, '.0')}</span>` : '';
  const priceLine = p.bookable === false
    ? 'Booking by request &middot; <u>request dates</u>'
    : 'Nightly &amp; monthly rates &middot; <u>see dates</u>';
  return `
        <a class="listing" href="/property/${p.slug}/" data-city="${ck}" data-beds="${p.beds}">
          <figure><img src="${p.photos[0] || ''}" alt="${esc(p.title)}" loading="lazy">${badge}</figure>
          <div class="l-top"><h3>${esc(typeLabel)} in ${esc(p.city)}, ${stAbbr}</h3>${ratingHtml}</div>
          <div class="l-sub">${esc(p.title)}</div>
          <div class="l-sub">${p.beds} bedroom${p.beds === 1 ? '' : 's'} &middot; ${p.baths} bath${p.baths === 1 ? '' : 's'}${p.maxGuests ? ` &middot; Sleeps ${p.maxGuests}` : ''}${p.isMultiUnit ? ' &middot; 2 units' : ''}</div>
          <div class="l-price">${priceLine}</div>
        </a>`;
};

const reviewFigureHtml = (r) => `
        <figure class="review">
          <div class="r-source">Posted on ${esc(r.source)}${r.date ? ` &middot; ${esc(r.date.slice(0, 7))}` : ''}</div>
          <blockquote>${esc(r.text)}</blockquote>
          <figcaption><span class="r-avatar" aria-hidden="true">${esc((r.user || 'G')[0].toUpperCase())}</span><b>${esc(r.user)}</b><span>${esc(r.source)} guest</span></figcaption>
        </figure>`;

// 1. HOMEPAGE (exact redesign-concept structure + moving hero slideshow + real data)
const heroSlugs = [
  '4-bedrooms-near-the-atlanta-airport',
  'suite-14-4-bed-2-bath-condo-suite',
  'monthly-stays-pine-ln-extended-stay',
  'cute-condo-in-rock-hill-57',
  'suite-15-4-bed-2-bath-cute-condo',
];
const heroSlides = heroSlugs
  .map((s) => properties.find((p) => p.slug === s)?.photos[0])
  .filter(Boolean);
const storyImg = properties.find((p) => p.slug === 'monthly-stays-pine-ln-extended-stay')?.photos[0] || properties[0]?.photos[0] || '';

// Sort properties so GA airport + Douglasville + Cartersville + Rock Hill read cleanly
const orderedProps = [
  ...properties.filter((p) => cityKey(p) === 'college-park').sort((a, b) => b.beds - a.beds),
  ...properties.filter((p) => cityKey(p) === 'douglasville'),
  ...properties.filter((p) => cityKey(p) === 'cartersville'),
  ...properties.filter((p) => cityKey(p) === 'rock-hill').sort((a, b) => b.beds - a.beds),
];

// Centered Location cards (date-first: picks smallest free home for chosen dates & guests, no unit counts shown)
const locationCards = [
  {
    cityKey: 'college-park',
    maxBeds: 4,
    href: '/availability-georgia/',
    photo: properties.find((p) => p.slug === '4-bedrooms-near-the-atlanta-airport')?.photos[0] || '',
    badge: 'Near ATL Airport',
    title: 'Near the Atlanta airport',
    sub: 'College Park, GA',
    specs: 'Furnished 2-bed apartments & 4-bed suites',
    rating: '4.68',
  },
  {
    cityKey: 'rock-hill',
    maxBeds: 4,
    href: '/availability-south-carolina/',
    photo: properties.find((p) => p.slug === 'suite-14-4-bed-2-bath-condo-suite')?.photos[0] || '',
    badge: 'Charlotte Metro',
    title: 'Rock Hill, SC',
    sub: 'Half a mile from I-77',
    specs: 'Furnished 2-bed condos & 4-bed suites',
    rating: '4.72',
  },
  {
    cityKey: 'douglasville',
    maxBeds: 3,
    href: '/property/monthly-stays-pine-ln-extended-stay/',
    photo: properties.find((p) => p.slug === 'monthly-stays-pine-ln-extended-stay')?.photos[0] || '',
    badge: 'Private home',
    title: 'Douglasville, GA',
    sub: 'Quiet residential neighborhood',
    specs: '3 bedrooms · 2 baths · Extended-stay ready',
    rating: '5.0',
  },
  {
    cityKey: 'cartersville',
    maxBeds: 2,
    href: '/property/cartersville-cassville-rd/',
    photo: properties.find((p) => p.slug === 'cartersville-cassville-rd')?.photos[0] || '',
    badge: 'New home',
    title: 'Cartersville, GA',
    sub: 'Northwest Georgia · Near I-75',
    specs: '2 bedrooms · 2.5 baths · Dedicated workspace',
    rating: null,
  },
];

const locationCardHtml = (loc) => `
        <a class="listing" href="${loc.href}" data-default-href="${loc.href}" data-img="${loc.photo}" data-city="${loc.cityKey}" data-market="${esc(loc.title)}" data-beds="${loc.maxBeds}" data-bookable="${loc.bookable === false ? 'false' : 'true'}">
          <figure><img src="${loc.photo}" alt="${esc(loc.title)}" loading="lazy"><span class="badge">${esc(loc.badge)}</span></figure>
          <div class="l-top"><h3>${esc(loc.title)}</h3>${loc.rating ? `<span class="rating">&#9733; ${loc.rating}</span>` : ''}</div>
          <div class="l-sub">${esc(loc.sub)}</div>
          <div class="l-sub">${esc(loc.specs)}</div>
          <div class="l-price">${loc.bookable === false ? 'New home &middot; <u>request dates &rarr;</u>' : 'Choose dates to check availability'}</div>
        </a>`;

writePage('index.html', layout({
  title: 'Furnished stays in Atlanta & Rock Hill',
  description: 'Furnished homes near the Atlanta airport and in Rock Hill, SC for corporate, relocation, insurance and extended stays. Book direct with RTJ Rentals.',
  activeNav: 'stays',
  body: `
  <section class="hero hero-slim">
    <div class="hero-slides" aria-hidden="true">
      ${heroSlides.map((src, i) => `<div class="hero-slide ${i === 0 ? 'active' : ''}" style="background-image:url('${src}')"></div>`).join('')}
    </div>
    <div class="wrap">
      <h1>Furnished homes for stays <br>longer than a hotel night.</h1>
      <p class="lead">Near the Atlanta airport and in Rock Hill, SC. Ready for work, stocked like home, and booked direct with RTJ Rentals.</p>
      <form class="pill-search" id="pill-search" data-base="${BASE}" action="/availability/">
        <label class="seg"><span>Where</span>
          <select name="city" aria-label="Where">
            <option value="all">Any location</option>
            <option value="College Park">College Park, GA &middot; near ATL</option>
            <option value="Douglasville">Douglasville, GA</option>
            <option value="Cartersville">Cartersville, GA</option>
            <option value="Rock Hill">Rock Hill, SC</option>
          </select>
        </label>
        <label class="seg"><span>Check in</span><input type="date" name="checkin" aria-label="Check in"></label>
        <label class="seg"><span>Check out</span><input type="date" name="checkout" aria-label="Check out"></label>
        <label class="seg"><span>Who</span>
          <select name="adults" aria-label="Guests">
            ${Array.from({ length: 12 }, (_, i) => {
    const n = i + 1;
    return `<option value="${n}"${n === 2 ? ' selected' : ''}>${n} guest${n === 1 ? '' : 's'}</option>`;
  }).join('')}
          </select>
        </label>
        <button class="search-go" type="submit" aria-label="Search">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M16.5 16.5L21 21" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
          <span>Search</span>
        </button>
      </form>
      <p class="hero-rating">&#9733; ${avgRating} from ${totalReviews} verified reviews &middot; <a href="/reviews/">read them</a></p>
    </div>
    <div class="hero-dots" aria-label="Hero photo controls">
      ${heroSlides.map((_, i) => `<button class="hero-dot ${i === 0 ? 'active' : ''}" type="button" aria-label="Show hero photo ${i + 1}"></button>`).join('')}
    </div>
  </section>

  <section id="stays" class="stays">
    <div class="wrap">
      <nav class="cats" aria-label="Browse by type">
        <button class="cat" type="button" aria-pressed="true" data-filter="all"><span aria-hidden="true">&#127968;</span>All locations</button>
        <button class="cat" type="button" aria-pressed="false" data-filter="city:college-park"><span aria-hidden="true">&#9992;&#65039;</span>Near ATL airport</button>
        <button class="cat" type="button" aria-pressed="false" data-filter="city:rock-hill"><span aria-hidden="true">&#127795;</span>Rock Hill, SC</button>
        <button class="cat" type="button" aria-pressed="false" data-filter="city:douglasville"><span aria-hidden="true">&#127969;</span>Douglasville, GA</button>
        <button class="cat" type="button" aria-pressed="false" data-filter="city:cartersville"><span aria-hidden="true">&#127968;</span>Cartersville, GA</button>
        <a class="cat" href="/solutions/#insurance"><span aria-hidden="true">&#128737;&#65039;</span>Insurance stays</a>
        <a class="cat" href="/solutions/#corporate"><span aria-hidden="true">&#128188;</span>Corporate</a>
      </nav>
      <div class="loc-cards">
        ${locationCards.map(locationCardHtml).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-top:24px;">
        <p class="count" aria-live="polite" style="margin:0;">Showing ${locationCards.length} of ${locationCards.length} locations</p>
        <a class="link-btn" href="/availability/#browse-all">Or browse all individual homes &rarr;</a>
      </div>
    </div>
  </section>

  <section id="who" class="alt">
    <div class="wrap">
      <div class="eyebrow">Who we serve</div>
      <h2>Built for stays longer than a hotel night</h2>
      <p class="lead">Whatever brings you here, you get a real home: a full kitchen, in-unit laundry, space to work and room for the whole family.</p>
      <div class="grid-4">
        <a class="card" href="/solutions/#corporate"><div class="icon" aria-hidden="true">&#128188;</div><h3>Corporate housing</h3><p>Furnished apartments for project teams and business travelers, with invoicing that works for your company.</p><span class="more">Plan a corporate stay &rarr;</span></a>
        <a class="card" href="/solutions/#relocation"><div class="icon" aria-hidden="true">&#128230;</div><h3>Relocation</h3><p>A calm base while you or your new hire find a permanent home. Long-term stays welcome.</p><span class="more">Talk relocation &rarr;</span></a>
        <a class="card" href="/solutions/#insurance"><div class="icon" aria-hidden="true">&#128737;&#65039;</div><h3>Insurance housing</h3><p>Furnished homes for displaced policyholders. We work directly with your insurer.</p><span class="more">How it works &rarr;</span></a>
        <a class="card" href="/solutions/#leisure"><div class="icon" aria-hidden="true">&#127807;</div><h3>Extended getaways</h3><p>Visiting family or taking a long break? Settle in with weekly and monthly rates.</p><span class="more">Browse stays &rarr;</span></a>
      </div>
    </div>
  </section>

  <section id="insurance">
    <div class="wrap">
      <div class="band">
        <div>
          <div class="eyebrow">Insurance housing</div>
          <h2>Displaced from home? We'll get you settled quickly.</h2>
          <p>When a fire, flood or repair puts you out of your home, the last thing you need is a hunt for somewhere to stay. We work with you and your insurer so you can focus on getting back home.</p>
          <a class="btn btn-primary" href="/contact/">Request housing</a>
        </div>
        <div class="steps">
          <div class="step"><b>1</b><div>Tell us your dates, household size and location needs.</div></div>
          <div class="step"><b>2</b><div>We match you to a furnished home and send the details to your adjuster.</div></div>
          <div class="step"><b>3</b><div>Move in. We handle billing with the insurer and extend as repairs run.</div></div>
        </div>
      </div>
    </div>
  </section>

  <section style="padding-top: 0;">
    <div class="wrap split">
      <img src="${storyImg}" alt="Furnished interior in an RTJ Rentals home" loading="lazy">
      <div>
        <div class="eyebrow">About RTJ Rentals</div>
        <h2>Owner-run, so someone always picks up.</h2>
        <p class="lead">RTJ Rentals is a small, owner-run business. We furnish and look after every property ourselves, so temporary living feels like home.</p>
        <ul class="checklist">
          <li>Personal help from booking to check-out</li>
          <li>Everyday essentials stocked, so you don't need a first-night store run</li>
          <li>No booking-site service fees when you book direct</li>
        </ul>
        <a class="btn btn-dark" href="/about/">Our story</a>
      </div>
    </div>
  </section>

  <section class="alt">
    <div class="wrap">
      <div class="reviews-head">
        <div>
          <div class="eyebrow">Guest reviews</div>
          <h2>&#9733; ${avgRating} &middot; ${totalReviews} verified reviews</h2>
          <p class="muted" style="margin:6px 0 0;">Recent 5-star highlights from Airbnb, Vrbo, and Booking.com</p>
        </div>
        <a class="btn btn-outline" href="/reviews/">Read all reviews</a>
      </div>
      <div class="reviews">
        ${reviews.slice(0, 3).map(reviewFigureHtml).join('')}
      </div>
    </div>
  </section>

  <section>
    <div class="wrap">
      <div class="eyebrow">Why book direct</div>
      <h2>Same homes, better deal</h2>
      <div class="direct">
        <div class="card"><div class="icon" aria-hidden="true">$</div><h3>No platform fees</h3><p>Skip the service charges added by booking sites.</p></div>
        <div class="card"><div class="icon" aria-hidden="true">&#9742;</div><h3>Talk to our team</h3><p>Questions, special requests and extensions handled directly.</p></div>
        <div class="card"><div class="icon" aria-hidden="true">&#128197;</div><h3>Flexible long stays</h3><p>Weekly and monthly rates, invoices for companies and insurers.</p></div>
      </div>
    </div>
  </section>

  <section class="cta" style="background: var(--tint);">
    <div class="wrap">
      <div class="eyebrow">Contact</div>
      <h2>Tell us about your stay</h2>
      <p class="lead">Call, text or email with your dates and who's coming, and we'll come back with what's available.</p>
      <div class="actions">
        <a class="btn btn-primary" href="${brand.phoneHref}">Call ${esc(brand.phone)}</a>
        <a class="btn btn-dark" href="/contact/">Send a message</a>
      </div>
    </div>
  </section>
`,
}));

// 2. INDIVIDUAL PROPERTY PAGES (live Hospitable widget for bookable homes; inquiry-only card for bookable: false)
for (const p of properties) {
  const gallery = p.photos.slice(0, 5);
  const stAbbr = p.marketKey === 'sc' ? 'SC' : 'GA';
  const paragraphs = p.description.split(/\n+/).filter(Boolean);
  const isBookable = p.bookable !== false;
  const contactHref = `/contact/?market=${encodeURIComponent(p.market || `${p.city}, ${stAbbr}`)}&property=${encodeURIComponent(p.title)}`;
  const bookingWidget = isBookable
    ? `<script src="https://cdn.hsptb.com/direct-booking-widget/widget-loader.prod.js" data-site-uuid="${brand.hospitable.bookingSiteUuid}" data-property-id="${p.hospitableId}" data-theme="${brand.hospitable.bookingTheme}"></script>`
    : '';
  const initialAmenities = 10;

  const bedrooms = (p.roomDetails || []).filter((r) => Array.isArray(r.beds) && r.beds.length > 0);
  const sleepSectionHtml = bedrooms.length
    ? `
        <div class="block">
          <h2>Where you'll sleep</h2>
          <div class="sleep">${bedrooms.map((r, i) => {
      const roomLabel = r.type === 'bedroom' ? `Bedroom ${i + 1}` : formatBedType(r.type || `Space ${i + 1}`);
      const bedList = r.beds.map((b) => `${b.quantity} ${formatBedType(b.type)}`).join(', ');
      return `<figure><div class="ph">${esc(roomLabel)}</div><figcaption><b>${esc(roomLabel)}</b><span>${esc(bedList)}</span></figcaption></figure>`;
    }).join('')}</div>
        </div>`
    : '';

  const rules = p.houseRules || {};
  const checkinText = formatTime(p.checkin || '16:00');
  const checkoutText = formatTime(p.checkout || '11:00');
  const petsText = rules.pets_allowed === true ? 'Pets allowed (confirm with host)' : 'No pets';
  const smokingText = rules.smoking_allowed === true ? 'Smoking allowed' : 'No smoking indoors';

  writePage(`property/${p.slug}/index.html`, layout({
    title: p.title,
    description: `${p.beds} bed, ${p.baths} bath furnished rental in ${p.city}, ${stAbbr}. Book direct with RTJ Rentals.`,
    activeNav: 'stays',
    bodyClass: 'has-bookbar',
    body: `
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb">
      <a href="/">Stays</a> &rsaquo;
      <a href="/?city=${cityKey(p)}#stays">${esc(p.city)}, ${stAbbr}</a> &rsaquo;
      <span>${esc(p.title)}</span>
    </nav>
    <h1 class="p-title">${esc(p.title)}</h1>
    <div class="p-sub">
      ${p.rating ? `<span>&#9733; ${Number(p.rating).toFixed(2).replace(/\.00$/, '.0')} (${p.reviewCount} review${p.reviewCount === 1 ? '' : 's'})</span>` : ''}
      <span>${esc(p.city)}, ${stAbbr}</span>
      <span>${p.beds} bedroom${p.beds === 1 ? '' : 's'} &middot; ${p.baths} bath${p.baths === 1 ? '' : 's'}${p.maxGuests ? ` &middot; Sleeps ${p.maxGuests}` : ''}</span>
    </div>

    <div class="gallery">
      ${gallery.map((src, i) => `<img src="${src}" alt="${esc(p.title)} photo ${i + 1}" loading="${i === 0 ? 'eager' : 'lazy'}">`).join('')}
      <button id="show-all-photos" class="show-all" type="button">Show all ${p.photos.length} photos</button>
    </div>

    <div class="prop">
      <div>
        <div class="p-head">
          <h2>Entire ${esc((p.type || 'home').toLowerCase())} in ${esc(p.city)}, ${stAbbr}</h2>
          <p>${p.maxGuests ? `Up to ${p.maxGuests} guests &middot; ` : ''}${p.beds} bedroom${p.beds === 1 ? '' : 's'} &middot; ${p.baths} bath${p.baths === 1 ? '' : 's'}</p>
        </div>

        <div class="host">
          <div class="avatar" aria-hidden="true">RTJ</div>
          <div>
            <b>Hosted by RTJ Rentals</b><br>
            <span>Owner-run &middot; Book direct with no platform service fees</span>
          </div>
        </div>

        ${isBookable ? `
        <ul class="highlights">
          <li><span aria-hidden="true">&#128273;</span><div><b>Self check-in</b><p>Check yourself in with the smart lock keypad.</p></div></li>
          <li><span aria-hidden="true">&#128188;</span><div><b>Ready for extended &amp; corporate stays</b><p>Fast Wi-Fi, full kitchen, free parking and monthly invoicing available.</p></div></li>
          <li><span aria-hidden="true">&#9742;&#65039;</span><div><b>Direct local support</b><p>Call or text ${esc(brand.phone)} anytime during your stay.</p></div></li>
        </ul>` : `
        <ul class="highlights">
          <li><span aria-hidden="true">&#128188;</span><div><b>Dedicated workspace</b><p>Desk nook set up for remote work and longer stays.</p></div></li>
          <li><span aria-hidden="true">&#127969;</span><div><b>Full kitchen &amp; in-unit laundry</b><p>Granite counters, stainless appliances, and free washer and dryer.</p></div></li>
          <li><span aria-hidden="true">&#9742;&#65039;</span><div><b>Direct local support</b><p>Call or text ${esc(brand.phone)} with your dates and questions.</p></div></li>
        </ul>`}

        <div class="block">
          <h2>About this space</h2>
          ${paragraphs.map((para) => `<p>${esc(para)}</p>`).join('')}
        </div>

        ${sleepSectionHtml}

        ${p.features.length ? `
        <div class="block">
          <h2>What this place offers</h2>
          <ul class="amenities">
            ${p.features.map((f, idx) => `<li class="${idx >= initialAmenities ? 'extra-amenity' : ''}"${idx >= initialAmenities ? ' hidden' : ''}><span aria-hidden="true">&#10003;</span>${esc(f)}</li>`).join('')}
          </ul>
          ${p.features.length > initialAmenities ? `<button id="toggle-amenities" class="btn btn-outline" type="button" data-expanded="false" data-label-show="Show all ${p.features.length} amenities">Show all ${p.features.length} amenities</button>` : ''}
        </div>` : ''}

        ${isBookable ? `
        <div class="block" style="border-bottom:0;">
          <h2>Things to know</h2>
          <div class="know">
            <div>
              <b>House rules</b>
              <p>Check-in after ${esc(checkinText)}<br>Checkout before ${esc(checkoutText)}<br>${esc(petsText)} &middot; ${esc(smokingText)}</p>
            </div>
            <div>
              <b>Safety &amp; property</b>
              <p>Smoke &amp; carbon monoxide alarms<br>Exterior security cameras<br>Smart lock self check-in</p>
            </div>
            <div>
              <b>Cancellation &amp; long stays</b>
              <p>Exact cancellation terms shown before checkout. Call ${esc(brand.phone)} for 30+ day or insurance billing.</p>
            </div>
          </div>
        </div>` : ''}
      </div>

      ${isBookable ? `
      <aside class="book" id="book-direct" aria-label="Book this property">
        <div class="book-price"><b>Check dates &amp; reserve</b><br><span>Direct rate &middot; no platform fees</span></div>
        <div style="margin-top:16px;">${bookingWidget}</div>
        <small>Instant confirmation via Hospitable Direct</small>
        <p class="widget-fallback">Calendar not loading? Call <a href="${brand.phoneHref}">${esc(brand.phone)}</a> or <a href="${contactHref}">send an inquiry</a>.</p>
      </aside>` : `
      <aside class="book" id="book-direct" aria-label="Request dates for this property">
        <div class="book-price"><b>Booking by request</b><br><span>New home &middot; direct inquiry</span></div>
        <p style="margin:14px 0 18px;color:var(--muted);font-size:15px;line-height:1.5;">New home, booking by request: send us your dates and we'll follow up with availability and rates.</p>
        <a class="btn btn-primary" style="width:100%;text-align:center;" href="${contactHref}">Request these dates &rarr;</a>
        <small>Or call/text <a href="${brand.phoneHref}">${esc(brand.phone)}</a></small>
      </aside>`}
    </div>

    ${(() => {
        const others = orderedProps.filter((o) => o.slug !== p.slug && o.marketKey === p.marketKey).slice(0, 4);
        if (!others.length) return '';
        return `
    <div class="more-stays">
      <h2>More stays in ${p.marketKey === 'sc' ? 'Rock Hill, SC' : 'Georgia'}</h2>
      <div class="listing-stack">
        ${others.map((o) => `
          <a class="listing-row" href="/property/${o.slug}/">
            <img class="listing-thumb" src="${o.photos[0] || ''}" alt="${esc(o.title)}" loading="lazy">
            <div class="listing-info">
              <span class="listing-name">${esc(o.title)}</span>
              <span class="listing-location">${esc(o.city)}, ${o.marketKey === 'sc' ? 'SC' : 'GA'} &middot; ${o.beds} bed${o.beds === 1 ? '' : 's'} &middot; ${o.baths} bath${o.baths === 1 ? '' : 's'}${o.maxGuests ? ` &middot; Sleeps ${o.maxGuests}` : ''}</span>
            </div>
          </a>`).join('')}
      </div>
    </div>`;
      })()}
  </div>

  <div class="bookbar">
    ${isBookable
        ? `<div><b>Direct rate</b><br><span>No platform fees</span></div><a class="btn btn-primary" href="#book-direct">Check dates</a>`
        : `<div><b>Booking by request</b><br><span>New home</span></div><a class="btn btn-primary" href="${contactHref}">Request dates</a>`}
  </div>

  <dialog id="photos-dialog" class="photos">
    <form method="dialog"><button class="btn btn-outline" type="submit">Close</button></form>
    <div class="photo-list">
      ${p.photos.map((src, i) => `<img src="${src}" alt="${esc(p.title)} photo ${i + 1}" loading="lazy">`).join('')}
    </div>
  </dialog>
`,
  }));
}

// 3. AVAILABILITY PAGES (live Hospitable multi-property search)
const gaCount = properties.filter((p) => p.marketKey === 'ga').length;
const scCount = properties.filter((p) => p.marketKey === 'sc').length;

const availabilityPage = (slug, heading, sub, widgetId, activeTab) => {
  const filtered =
    activeTab === 'ga'
      ? orderedProps.filter((p) => p.marketKey === 'ga')
      : activeTab === 'sc'
        ? orderedProps.filter((p) => p.marketKey === 'sc')
        : orderedProps;

  writePage(`${slug}/index.html`, layout({
    title: heading,
    description: sub,
    activeNav: 'stays',
    headExtra: mpsScript,
    body: `
  <section class="page-hero slim">
    <div class="wrap">
      <div class="eyebrow">Live availability</div>
      <h1>${esc(heading)}</h1>
      <p class="lead">${esc(sub)}</p>
      <div class="market-pills" role="navigation" aria-label="Filter by market">
        <a class="market-pill ${activeTab === 'all' ? 'active' : ''}" href="/availability/">All locations (${properties.length})</a>
        <a class="market-pill ${activeTab === 'ga' ? 'active' : ''}" href="/availability-georgia/">Georgia (${gaCount})</a>
        <a class="market-pill ${activeTab === 'sc' ? 'active' : ''}" href="/availability-south-carolina/">Rock Hill, SC (${scCount})</a>
      </div>
    </div>
  </section>
  <section class="mps-section">
    <div class="wrap">
      <p class="mps-hint">Pick your check-in and check-out dates below and click <strong>Search</strong> for instant live availability and direct pricing.</p>
      <div class="mps-host">
        <hospitable-direct-mps identifier="${widgetId}" type="custom" full-screen-mode="false"></hospitable-direct-mps>
        <p class="widget-fallback">Search widget not loading? Browse all homes below, call <a href="${brand.phoneHref}">${esc(brand.phone)}</a>, or <a href="/contact/">contact us</a>.</p>
      </div>
    </div>
  </section>
  <section id="browse-all" class="alt">
    <div class="wrap">
      <div class="eyebrow">Or browse directly</div>
      <h2>${activeTab === 'ga' ? 'Our Georgia homes' : activeTab === 'sc' ? 'Our Rock Hill, SC homes' : `All ${properties.length} RTJ Rentals homes`}</h2>
      <div class="listings">
        ${filtered.map(listingCardHtml).join('')}
      </div>
    </div>
  </section>
`,
  }));
};

availabilityPage('availability', 'Check availability', 'Search live dates and direct rates across all RTJ Rentals homes in Georgia and South Carolina.', brand.hospitable.searchAllId, 'all');
availabilityPage('availability-georgia', 'Availability in Georgia', 'Furnished 2-bed, 3-bed, and 4-bed stays in College Park (near ATL Airport), Douglasville, and Cartersville, GA.', brand.hospitable.searchGaId, 'ga');
availabilityPage('availability-south-carolina', 'Availability in Rock Hill, SC', 'Modern 2-bed condos and 4-bed group suites half a mile from I-77 and 20 minutes from Charlotte.', brand.hospitable.searchScId, 'sc');

// 4. SOLUTIONS PAGE
writePage('solutions/index.html', layout({
  title: 'Corporate, Insurance & Relocation Housing',
  description: 'Corporate housing, insurance ALE stays, relocation housing, and extended leisure rentals in Atlanta, GA and Rock Hill, SC.',
  activeNav: 'solutions',
  body: `
  <section class="page-hero slim">
    <div class="wrap">
      <div class="eyebrow">Who we serve</div>
      <h1>Tailored furnished housing for stays longer than a hotel night</h1>
      <p class="lead">Utilities, fast Wi-Fi, full kitchens, smart locks and direct support—built for 5-day business trips or 6-month placements.</p>
    </div>
  </section>
  <section style="padding-top:24px;">
    <div class="wrap" style="display:grid;gap:20px;">
      <article id="corporate" class="card"><div class="eyebrow">Business travel</div><h2>Corporate housing</h2><p class="muted">Quiet workspaces, full kitchens, free parking, and streamlined corporate invoicing near ATL Airport and the Charlotte / Rock Hill I-77 corridor.</p></article>
      <article id="insurance" class="card"><div class="eyebrow">Displaced policyholders</div><h2>Insurance housing (ALE)</h2><p class="muted">Fast move-ins, flexible month-to-month extensions, W-9s and direct invoicing for families and insurance housing coordinators.</p></article>
      <article id="relocation" class="card"><div class="eyebrow">Moving to GA or SC</div><h2>Relocation stays</h2><p class="muted">Settle into a fully stocked home on day one while you explore neighborhoods and close on your permanent home.</p></article>
      <article id="leisure" class="card"><div class="eyebrow">Family &amp; group travel</div><h2>Extended getaways</h2><p class="muted">Spacious 2-bed condos and 4-bed suites close to Carowinds, Winthrop University, downtown Charlotte, and Atlanta attractions.</p></article>
      <div><a class="btn btn-primary" href="/contact/">Request a custom quote</a></div>
    </div>
  </section>
`,
}));

// 5. REVIEWS PAGE
writePage('reviews/index.html', layout({
  title: 'Verified Guest Reviews',
  description: 'Read verified 5-star reviews from Airbnb, Vrbo, and Booking.com guests at RTJ Rentals.',
  activeNav: 'reviews',
  body: `
  <section class="page-hero slim">
    <div class="wrap">
      <div class="eyebrow">Guest reviews</div>
      <h1>&#9733; ${avgRating} from ${totalReviews} verified stays</h1>
      <p class="lead">Recent 5-star reviews synced automatically from Airbnb, Vrbo, and Booking.com.</p>
    </div>
  </section>
  <section style="padding-top:24px;">
    <div class="wrap">
      <div class="reviews">${reviews.map(reviewFigureHtml).join('')}</div>
    </div>
  </section>
`,
}));

// 6. ABOUT PAGE (ONLY page with founder names Rodlyn & Tanya)
writePage('about/index.html', layout({
  title: 'About Us',
  description: 'Meet Rodlyn and Tanya, co-founders of RTJ Rentals — owner-run furnished homes in Georgia and South Carolina.',
  activeNav: 'about',
  body: `
  <section class="page-hero slim">
    <div class="wrap">
      <div class="eyebrow">Our story</div>
      <h1>Crafting comfort, building connections</h1>
      <p class="lead">Co-founded by Rodlyn and Tanya to offer families, corporations, and displaced policyholders a true home away from home.</p>
    </div>
  </section>
  <section style="padding-top:24px;">
    <div class="wrap split">
      <div>
        <h2>Temporary living without compromise</h2>
        <p>At the heart of RTJ Rentals is a commitment to making every stay—whether for a week, a month, or a season—defined by comfort, cleanliness, and personal care.</p>
        <p>We personally oversee our ${properties.length} properties near Atlanta's Hartsfield-Jackson Airport, in Douglasville, in Cartersville, and in Rock Hill / greater Charlotte, ensuring fast Wi-Fi, well-equipped kitchens, smooth self check-in, and responsive support.</p>
        <div class="actions-row">
          <a class="btn btn-primary" href="/availability/">Check availability</a>
          <a class="btn btn-dark" href="/contact/">Get in touch</a>
        </div>
      </div>
      <img class="rounded" src="${storyImg}" alt="RTJ Rentals furnished living space">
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
  <section class="page-hero slim">
    <div class="wrap">
      <div class="eyebrow">Contact</div>
      <h1>Tell us about your stay</h1>
      <p class="lead">Call, text or send a message with your dates and needs, and our team will reply promptly.</p>
    </div>
  </section>
  <section style="padding-top:24px;">
    <div class="wrap contact-grid">
      <form id="inquiry-form" class="contact-form" action="/contact-submit.php" method="post">
        <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
        <div class="two-col">
          <label>Full name<input name="name" required placeholder="Your name"></label>
          <label>Email<input name="email" type="email" required placeholder="you@company.com"></label>
        </div>
        <div class="two-col">
          <label>Phone (optional)<input name="phone" type="tel" placeholder="555-123-4567"></label>
          <label>Stay type<select name="stay_type"><option>Corporate housing</option><option>Insurance housing (ALE)</option><option>Relocation stay</option><option>Extended getaway</option><option>Multi-unit booking</option></select></label>
        </div>
        <div class="two-col">
          <label>Preferred area<select name="market"><option>College Park / ATL Airport, GA</option><option>Douglasville, GA</option><option>Cartersville, GA</option><option>Rock Hill / Charlotte, SC</option><option>Not sure yet</option></select></label>
          <label>Dates &amp; guests<input name="dates" placeholder="e.g., Jan 15 – Mar 15, 2 guests"></label>
        </div>
        <label>How can we help?<textarea name="message" rows="4" required placeholder="Tell us about your dates, bedroom needs, or billing requirements..."></textarea></label>
        <button class="btn btn-primary" type="submit">Send inquiry</button>
        <div id="form-status" class="form-status" hidden role="status"></div>
      </form>
      <div class="contact-side">
        <div class="card"><div class="eyebrow">Call or text</div><h3><a href="${brand.phoneHref}">${esc(brand.phone)}</a></h3><p class="muted">Speak directly with the RTJ Rentals team for bookings, corporate rates, or insurance placements.</p></div>
        <div class="card"><div class="eyebrow">Email</div><h3><a href="mailto:${esc(brand.email)}">${esc(brand.email)}</a></h3><p class="muted">Quick responses for all booking questions, quote requests, and W-9 / invoicing needs.</p></div>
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
  <section class="page-hero slim"><div class="wrap"><div class="eyebrow">Legal</div><h1>Privacy Policy</h1><p class="lead">Effective ${brand.copyrightYear} &middot; RTJ Rentals LLC</p></div></section>
  <section style="padding-top:24px;"><div class="wrap narrow-text">
    <p>RTJ Rentals LLC respects your privacy. When you inquire about a property or complete a direct booking through our Hospitable booking checkout, we collect only the contact, stay, and payment information needed to confirm your reservation, provide check-in instructions, and support your stay.</p>
    <p>Direct booking search, calendars, payments, and guest verification are provided via embedded Hospitable Direct widgets, which may set functional cookies or record booking analytics in accordance with Hospitable's privacy policy. RTJ Rentals LLC does not sell or rent your personal information to third parties.</p>
    <p>Questions? Contact us at <a href="mailto:${esc(brand.email)}">${esc(brand.email)}</a> or <a href="${brand.phoneHref}">${esc(brand.phone)}</a>.</p>
  </div></section>
`,
}));

writePage('terms/index.html', layout({
  title: 'Terms & Conditions',
  description: 'Booking Terms and Conditions for RTJ Rentals LLC.',
  body: `
  <section class="page-hero slim"><div class="wrap"><div class="eyebrow">Legal</div><h1>Terms &amp; Conditions</h1><p class="lead">Effective ${brand.copyrightYear} &middot; RTJ Rentals LLC</p></div></section>
  <section style="padding-top:24px;"><div class="wrap narrow-text">
    <p>All direct reservations at RTJ Rentals LLC properties are subject to the house rules, occupancy limits, and cancellation policy displayed prior to checkout in the Hospitable booking flow.</p>
    <p>Guests agree to respect quiet hours, refrain from indoor smoking or unauthorized parties/events, and follow the posted maximum guest count for each home. For corporate, insurance (ALE), or 30+ day stays, any written lease or housing agreement supersedes standard short-term checkout terms.</p>
    <p>Questions before booking? Reach the RTJ Rentals team at <a href="mailto:${esc(brand.email)}">${esc(brand.email)}</a> or <a href="${brand.phoneHref}">${esc(brand.phone)}</a>.</p>
  </div></section>
`,
}));

// 9. REDIRECTS (_redirects + GitHub Pages HTML redirect stubs)
const redirectPairs = [
  ['/about-us/', '/about/'],
  ['/contact-us/', '/contact/'],
  ['/our-reviews/', '/reviews/'],
  ['/our-properties/', '/#stays'],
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

fs.writeFileSync(path.join(dist, '_redirects'), redirectPairs.map(([f, t]) => `${f} ${t} 301`).join('\n') + '\n', 'utf8');

// Apache .htaccess, PHP contact endpoint, sitemap.xml & robots.txt for Bluehost production
if (!BASE) {
  const contactPhpSrc = path.join(root, 'contact-submit.php');
  if (fs.existsSync(contactPhpSrc)) {
    fs.copyFileSync(contactPhpSrc, path.join(dist, 'contact-submit.php'));
  }

  const htaccess = [
    'RewriteEngine On',
    '',
    '# Leave separate /CollegePark/ WordPress site and SSL verification untouched',
    'RewriteRule ^CollegePark(/.*)?$ - [L]',
    'RewriteRule ^\\.well-known(/.*)?$ - [L]',
    '',
    '# Force HTTPS on rtjrentals.com',
    'RewriteCond %{HTTPS} !=on',
    'RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]',
    '',
    '# 301 redirects from old WordPress URLs & renamed property slugs',
    ...redirectPairs.map(([from, to]) => {
      const pattern = from.replace(/^\/+/, '').replace(/\/+$/, '');
      return `RewriteRule ^${pattern}/?$ ${to} [L,R=301,NE]`;
    }),
    '',
    '# Baseline security headers',
    '<IfModule mod_headers.c>',
    '  Header always set X-Content-Type-Options "nosniff"',
    '  Header always set Referrer-Policy "strict-origin-when-cross-origin"',
    '  Header always set Permissions-Policy "geolocation=(), microphone=(), camera=()"',
    '</IfModule>',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(dist, '.htaccess'), htaccess, 'utf8');

  const todayIso = new Date().toISOString().slice(0, 10);
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapPaths.map((p) => `  <url><loc>https://rtjrentals.com${p}</loc><lastmod>${todayIso}</lastmod></url>`),
    '</urlset>',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemapXml, 'utf8');

  const robotsTxt = [
    'User-agent: *',
    'Allow: /',
    'Sitemap: https://rtjrentals.com/sitemap.xml',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(dist, 'robots.txt'), robotsTxt, 'utf8');
}

for (const [from, to] of redirectPairs) {
  const rel = from.replace(/^\/+/, '').replace(/\/+$/, '') + '/index.html';
  writePage(rel, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${to}"><link rel="canonical" href="${to}"><title>Redirecting…</title></head><body><p>Redirecting to <a href="${to}">${to}</a>…</p></body></html>`, { includeInSitemap: false });
}

if (BASE) {
  const walkHtml = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkHtml(full);
      else if (entry.name.endsWith('.html')) {
        let html = fs.readFileSync(full, 'utf8');
        html = html
          .replace(/(href|src|action|results-url|data-default-href|data-img)="\/(?!\/)/g, `$1="${BASE}/`)
          .replace(/content="0; url=\/(?!\/)/g, `content="0; url=${BASE}/`)
          .replace(/url\('\/(?!\/)/g, `url('${BASE}/`);
        fs.writeFileSync(full, html, 'utf8');
      }
    }
  };
  walkHtml(dist);
}

// Keep bluehost-cron/units.json in sync with data/site.json (single source of truth for bookable units)
const bluehostUnitsPath = path.join(root, 'bluehost-cron', 'units.json');
if (fs.existsSync(path.dirname(bluehostUnitsPath))) {
  const existingNicknames = new Map();
  if (fs.existsSync(bluehostUnitsPath)) {
    try {
      for (const u of JSON.parse(fs.readFileSync(bluehostUnitsPath, 'utf8'))) {
        if (u.slug && u.nickname) existingNicknames.set(u.slug, u.nickname);
      }
    } catch { }
  }
  const syncedUnits = properties
    .filter((p) => p.bookable !== false)
    .map((p) => ({
      slug: p.slug,
      title: p.title,
      nickname: p.hospitableNickname || existingNicknames.get(p.slug) || p.title,
      city: cityKey(p),
      beds: Number(p.beds) || 2,
      maxGuests: Number(p.maxGuests) || (Number(p.beds) || 2) * 2,
      photo: (p.photos && p.photos[0]) || '',
    }));
  fs.writeFileSync(bluehostUnitsPath, JSON.stringify(syncedUnits, null, 2) + '\n', 'utf8');
}

console.log(`Built RTJ Rentals (Claude concept design + live Hospitable engine) -> ${dist} (${properties.length} property pages + 10 core pages + ${redirectPairs.length} redirects${BASE ? `, BASE_PATH=${BASE}` : ''}).`);
