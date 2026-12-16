/**
 * Syncs ONLY glowing 5-star / 9+ reviews AND real per-property ratings,
 * room/sleeping details, and check-in/house rules from Hospitable Public API v2
 * into redesign/data/site.json, then rebuilds dist/.
 *
 * Reads HOSPITABLE_API_TOKEN from process.env or redesign/.env.local (gitignored).
 * Usage:
 *   node redesign/scripts/sync-reviews.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const siteJsonPath = path.join(root, 'data', 'site.json');
const blocklistPath = path.join(root, 'data', 'review-blocklist.json');
const envLocalPath = path.join(root, '.env.local');

if (!process.env.HOSPITABLE_API_TOKEN && fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*HOSPITABLE_API_TOKEN\s*=\s*(.+?)\s*$/);
    if (m) process.env.HOSPITABLE_API_TOKEN = m[1].replace(/^["']|["']$/g, '');
  }
}

const token = process.env.HOSPITABLE_API_TOKEN?.trim();
if (!token) {
  console.error('Missing HOSPITABLE_API_TOKEN. Set it in redesign/.env.local or as an environment variable.');
  process.exit(1);
}

const API_BASE = 'https://public.api.hospitable.com/v2';
const HEADERS = {
  Authorization: `Bearer ${token}`,
  Accept: 'application/json',
};

const NEGATIVE_PATTERN = /\b(dirty|filthy|stain|stains|mold|smell|smelled|odor|roach|cockroach|bug|bugs|ant|ants|noise|noisy|loud|broken|didn'?t work|not working|refund|unfortunately|however|disappoint\w*|rude|unresponsive|never again|would not stay|wouldn'?t stay|avoid|unsafe|sketchy|issue|issues|problem|problems|complaint|terrible|horrible|worst|overpriced|only thing|wish there|could be better|needs? (?:some|a little|updating))\b/i;
// Keep owner first names strictly on the About page
const OWNER_NAME_PATTERN = /\b(tanya|rodlyn|rod)\b/i;
const GLOWING_WORDS = /\b(wonderful|amazing|awesome|fantastic|excellent|spotless|immaculate|clean|comfortable|cozy|home|responsive|welcoming|gracious|recommend|definitely|loved|peaceful|spacious|perfect|great host|super host|above and beyond|felt like home)\b/gi;

const MIN_LENGTH = 85;
const MAX_REVIEWS = 18;

const PLATFORM_LABELS = {
  airbnb: 'Airbnb',
  vrbo: 'Vrbo',
  homeaway: 'Vrbo',
  booking: 'Booking.com',
  'booking.com': 'Booking.com',
  direct: 'Direct Booking',
};

async function apiGet(endpoint, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(`${API_BASE}${endpoint}`, { headers: HEADERS });
    if (res.ok) return res.json();
    if (res.status >= 500 && attempt < retries) {
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      continue;
    }
    const body = await res.text().catch(() => '');
    throw new Error(`Hospitable API ${res.status} on ${endpoint}: ${body.slice(0, 200)}`);
  }
}

function isGlowingReview(review, blocklist) {
  const id = String(review.id || '');
  if (id && blocklist.has(id)) return false;

  const platform = String(review.platform || '').toLowerCase();
  const rating = Number(review.public?.rating ?? review.rating ?? 0);
  const origRating = Number(review.public?.rating_platform_original ?? 0);
  const text = String(review.public?.review ?? review.public_review ?? review.comment ?? '').trim();

  const isTopRating = platform.includes('booking')
    ? (origRating >= 9.0 || rating >= 4.8)
    : rating >= 5.0;

  if (!isTopRating) return false;
  if (text.length < MIN_LENGTH) return false;
  if (NEGATIVE_PATTERN.test(text)) return false;
  if (OWNER_NAME_PATTERN.test(text)) return false;

  return true;
}

function scoreReview(r) {
  const praiseHits = (r.text.match(GLOWING_WORDS) || []).length;
  const year = Number((r.date || '2020').slice(0, 4)) || 2020;
  const recencyBonus = Math.max(0, year - 2022) * 2.5;
  const lengthBonus = Math.min(r.text.length, 320) / 80;
  return praiseHits * 2 + recencyBonus + lengthBonus;
}

function normalizeReview(review, propertyName) {
  const rawPlatform = String(review.platform || 'verified').toLowerCase();
  const source = PLATFORM_LABELS[rawPlatform] || 'Verified Guest';
  const rawDate = review.reviewed_at || review.created_at || review.date || '';
  const date = rawDate ? String(rawDate).slice(0, 10) : '';
  const firstName = review.guest?.first_name?.trim();
  const user = firstName || 'Verified Guest';
  const text = String(review.public?.review ?? review.public_review ?? review.comment ?? '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    id: String(review.id || `${source}-${date}-${user}`),
    source,
    user,
    rating: 5,
    date,
    property: propertyName || '',
    text,
  };
}

function normalizeName(s = '') {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

async function fetchAllProperties() {
  const properties = [];
  let page = 1;
  while (true) {
    const json = await apiGet(`/properties?per_page=50&page=${page}`);
    const batch = json.data || [];
    properties.push(...batch);
    const lastPage = json.meta?.last_page || 1;
    if (page >= lastPage || batch.length === 0) break;
    page++;
  }
  return properties;
}

async function fetchPropertyReviews(propertyUuid) {
  const reviews = [];
  let page = 1;
  while (page <= 6) {
    const json = await apiGet(`/properties/${propertyUuid}/reviews?per_page=50&page=${page}&include=guest`);
    const batch = json.data || [];
    reviews.push(...batch);
    const lastPage = json.meta?.last_page || 1;
    if (page >= lastPage || batch.length === 0) break;
    page++;
  }
  return reviews;
}

async function main() {
  const blocklist = new Set(
    fs.existsSync(blocklistPath)
      ? JSON.parse(fs.readFileSync(blocklistPath, 'utf8'))
      : []
  );

  const siteData = JSON.parse(fs.readFileSync(siteJsonPath, 'utf8'));

  console.log('Fetching properties from Hospitable Public API v2...');
  const apiProps = await fetchAllProperties();
  console.log(`Found ${apiProps.length} properties. Pulling reviews & metadata...`);

  const glowing = [];
  const seenText = new Set();
  let totalRatingSum = 0;
  let totalRatedCount = 0;

  // Map API properties by normalized public_name / name so we can enrich siteData.properties
  const statsByNormName = new Map();

  for (const prop of apiProps) {
    try {
      const propReviews = await fetchPropertyReviews(prop.id);
      let sum = 0;
      let cnt = 0;
      for (const r of propReviews) {
        const rating = Number(r.public?.rating ?? 0);
        if (rating > 0 && rating <= 5) {
          sum += rating;
          cnt++;
          totalRatingSum += rating;
          totalRatedCount++;
        }
        if (!isGlowingReview(r, blocklist)) continue;
        const normalized = normalizeReview(r, prop.public_name || prop.name);
        const key = normalized.text.toLowerCase().slice(0, 80);
        if (seenText.has(key)) continue;
        seenText.add(key);
        glowing.push(normalized);
      }

      const stat = {
        rating: cnt > 0 ? Number((sum / cnt).toFixed(2)) : null,
        reviewCount: cnt,
        maxGuests: prop.capacity?.max ?? null,
        totalBeds: prop.capacity?.beds ?? null,
        checkin: prop.checkin || '16:00',
        checkout: prop.checkout || '11:00',
        houseRules: prop.house_rules || null,
        roomDetails: Array.isArray(prop.room_details) ? prop.room_details : [],
      };
      if (prop.public_name) statsByNormName.set(normalizeName(prop.public_name), stat);
      if (prop.name) statsByNormName.set(normalizeName(prop.name), stat);
    } catch (err) {
      console.warn(`Skipping ${prop.name || prop.id}: ${err.message}`);
    }
  }

  // Enrich each local property with real Hospitable ratings, guest capacity, rooms, and rules
  for (const p of siteData.properties) {
    const match =
      statsByNormName.get(normalizeName(p.title)) ||
      (p.slug === 'extended-stay-furnished-condo-rock-hill-sc-45' && statsByNormName.get(normalizeName('1445RV'))) ||
      (p.slug === 'cute-condo-in-rock-hill-49' && statsByNormName.get(normalizeName('1449RV'))) ||
      (p.slug === 'cute-condo-in-rock-hill-53' && statsByNormName.get(normalizeName('1453RW'))) ||
      (p.slug === 'cute-condo-in-rock-hill-57' && statsByNormName.get(normalizeName('1457RW'))) ||
      (p.slug === 'adams-apts-5-mins-to-atl-unit-3a' && statsByNormName.get(normalizeName('3553A'))) ||
      (p.slug === 'mins-to-airport-extended-stay-3b' && statsByNormName.get(normalizeName('3553B'))) ||
      (p.slug === 'mins-to-airport-extended-stay-9a' && statsByNormName.get(normalizeName('3559A'))) ||
      (p.slug === 'extended-stay-furnished-apt-atl-airport-9b' && statsByNormName.get(normalizeName('3559B'))) ||
      (p.slug === '4-bedrooms-near-the-atlanta-airport' && statsByNormName.get(normalizeName('3553x'))) ||
      (p.slug === 'suite-14-4-bed-2-bath-condo-suite' && statsByNormName.get(normalizeName('144XRV'))) ||
      (p.slug === 'suite-15-4-bed-2-bath-cute-condo' && statsByNormName.get(normalizeName('145XRW'))) ||
      (p.slug === 'monthly-stays-pine-ln-extended-stay' && statsByNormName.get(normalizeName('Monthly Stays @ Pine Ln')));
    if (match) {
      p.rating = match.rating;
      p.reviewCount = match.reviewCount;
      if (match.maxGuests) p.maxGuests = match.maxGuests;
      if (match.totalBeds) p.totalBeds = match.totalBeds;
      p.checkin = match.checkin;
      p.checkout = match.checkout;
      p.houseRules = match.houseRules;
      p.roomDetails = match.roomDetails;
    }
  }

  // Portfolio-wide real rating summary
  siteData.brand.reviewSummary = {
    averageRating: totalRatedCount > 0 ? Number((totalRatingSum / totalRatedCount).toFixed(2)) : 4.9,
    totalReviews: totalRatedCount,
  };

  glowing.sort((a, b) => scoreReview(b) - scoreReview(a) || (b.date || '').localeCompare(a.date || ''));
  const selected = glowing.slice(0, MAX_REVIEWS);
  if (selected.length > 0) {
    siteData.reviews = selected;
  }

  fs.writeFileSync(siteJsonPath, JSON.stringify(siteData, null, 2));

  const counts = selected.reduce((acc, r) => ((acc[r.source] = (acc[r.source] || 0) + 1), acc), {});
  console.log(`Portfolio: ${siteData.brand.reviewSummary.averageRating} avg across ${totalRatedCount} total reviews.`);
  console.log(`Saved ${selected.length} glowing reviews:`, counts);

  execFileSync(process.execPath, [path.join(root, 'build.mjs')], { stdio: 'inherit' });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
