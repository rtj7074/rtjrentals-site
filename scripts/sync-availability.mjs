/**
 * Pulls REAL blocked date ranges (next 180 days) for all active properties
 * from the Hospitable Public API v2 Calendar endpoint and writes
 * redesign/data/availability.json (end date exclusive).
 *
 * Fails loudly if any property fails to match or any calendar request fails
 * (so a broken sync never marks a home as "free forever").
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const siteJsonPath = path.join(root, 'data', 'site.json');
const availPath = path.join(root, 'data', 'availability.json');
const envLocalPath = path.join(root, '.env.local');

const norm = (s = '') => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const fmtDate = (d) => d.toISOString().slice(0, 10);
export const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return fmtDate(d);
};

// Collapse consecutive unavailable YYYY-MM-DD dates into [[start, endExclusive], ...]
export function collapseRanges(blockedDates) {
  const sorted = Array.from(new Set(blockedDates)).sort();
  if (!sorted.length) return [];
  const ranges = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === addDays(prev, 1)) {
      prev = sorted[i];
    } else {
      ranges.push([start, addDays(prev, 1)]);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  ranges.push([start, addDays(prev, 1)]);
  return ranges;
}

// Pure half-open [start, end) availability check (mirrors main.js)
export function isRangeFree(ranges, checkin, checkout) {
  return !(ranges || []).some(([bStart, bEnd]) => checkin < bEnd && checkout > bStart);
}

export function nightsBetween(checkin, checkout) {
  const ms = new Date(`${checkout}T00:00:00Z`) - new Date(`${checkin}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

// Pure unit matcher (mirrors main.js): smallest free home that fits group & minimum stay
export function matchLocationUnit(units, blocked, city, checkin, checkout, guests) {
  const nights = nightsBetween(checkin, checkout);
  const cityUnits = (units || []).filter((u) => u.city === city);
  const fitsGroup = cityUnits
    .filter((u) => u.maxGuests >= guests)
    .sort((a, b) => a.maxGuests - b.maxGuests || a.beds - b.beds);
  if (!fitsGroup.length) return { unit: null, reason: 'capacity' };

  const freeForDates = fitsGroup.filter((u) => isRangeFree(blocked?.[u.slug], checkin, checkout));
  if (!freeForDates.length) return { unit: null, reason: 'booked' };

  const meetsMinStay = freeForDates.find((u) => nights >= (u.minStay || 1));
  if (!meetsMinStay) {
    const shortestMin = Math.min(...freeForDates.map((u) => u.minStay || 1));
    return { unit: null, reason: 'min_stay', minStayRequired: shortestMin };
  }
  return { unit: meetsMinStay, reason: 'available' };
}

function modeMinStay(days) {
  const counts = new Map();
  for (const d of days) {
    const v = Number(d.min_stay || 0);
    if (v > 0) counts.set(v, (counts.get(v) || 0) + 1);
  }
  if (!counts.size) return Number(days[0]?.min_stay || 1) || 1;
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
}

async function apiGet(endpoint, headers, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(`https://public.api.hospitable.com/v2${endpoint}`, { headers });
    if (res.ok) return res.json();
    if (res.status >= 500 && attempt < retries) {
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      continue;
    }
    const body = await res.text().catch(() => '');
    throw new Error(`Hospitable API ${res.status} on ${endpoint}: ${body.slice(0, 200)}`);
  }
}

async function main() {
  if (!process.env.HOSPITABLE_API_TOKEN && fs.existsSync(envLocalPath)) {
    for (const line of fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*HOSPITABLE_API_TOKEN\s*=\s*(.+?)\s*$/);
      if (m) process.env.HOSPITABLE_API_TOKEN = m[1].replace(/^["']|["']$/g, '');
    }
  }

  const token = process.env.HOSPITABLE_API_TOKEN?.trim();
  if (!token) throw new Error('Missing HOSPITABLE_API_TOKEN.');

  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
  const siteData = JSON.parse(fs.readFileSync(siteJsonPath, 'utf8'));
  const startDate = fmtDate(new Date());
  const endDate = addDays(startDate, 180);

  const propsJson = await apiGet('/properties?per_page=50&page=1', headers);
  const apiProps = propsJson.data || [];
  const byName = new Map();
  for (const ap of apiProps) {
    if (ap.public_name) byName.set(norm(ap.public_name), ap);
    if (ap.name) byName.set(norm(ap.name), ap);
  }

  const blocked = {};
  const units = [];

  for (const p of siteData.properties) {
    const match =
      byName.get(norm(p.title)) ||
      (p.slug === 'extended-stay-furnished-condo-rock-hill-sc-45' && byName.get(norm('1445RV'))) ||
      (p.slug === 'cute-condo-in-rock-hill-49' && byName.get(norm('1449RV'))) ||
      (p.slug === 'cute-condo-in-rock-hill-53' && byName.get(norm('1453RW'))) ||
      (p.slug === 'cute-condo-in-rock-hill-57' && byName.get(norm('1457RW'))) ||
      (p.slug === 'adams-apts-5-mins-to-atl-unit-3a' && byName.get(norm('3553A'))) ||
      (p.slug === 'mins-to-airport-extended-stay-3b' && byName.get(norm('3553B'))) ||
      (p.slug === 'mins-to-airport-extended-stay-9a' && byName.get(norm('3559A'))) ||
      (p.slug === 'extended-stay-furnished-apt-atl-airport-9b' && byName.get(norm('3559B'))) ||
      (p.slug === '4-bedrooms-near-the-atlanta-airport' && byName.get(norm('3553x'))) ||
      (p.slug === 'suite-14-4-bed-2-bath-condo-suite' && byName.get(norm('144XRV'))) ||
      (p.slug === 'suite-15-4-bed-2-bath-cute-condo' && byName.get(norm('145XRW'))) ||
      (p.slug === 'monthly-stays-pine-ln-extended-stay' && byName.get(norm('Monthly Stays @ Pine Ln')));

    if (!match) {
      throw new Error(`Could not match property "${p.title}" (${p.slug}) in Hospitable API — aborting sync so no unit is falsely marked free.`);
    }

    const cal = await apiGet(`/properties/${match.id}/calendar?start_date=${startDate}&end_date=${endDate}`, headers);
    const days = cal.data?.days || cal.data;
    if (!Array.isArray(days) || days.length === 0) {
      throw new Error(`Empty calendar response for "${p.slug}" — aborting sync.`);
    }

    const unavail = days
      .filter((d) => d.status && d.status.available === false)
      .map((d) => d.date);
    const ranges = collapseRanges(unavail);

    const c = (p.city || '').toLowerCase();
    const loc = c.includes('douglasville') ? 'douglasville' : (c.includes('rock hill') || p.marketKey === 'sc' ? 'rock-hill' : 'college-park');
    const minStay = loc === 'college-park' ? 3 : modeMinStay(days);

    blocked[p.slug] = ranges;
    units.push({
      slug: p.slug,
      title: p.title,
      city: loc,
      beds: Number(p.beds) || 2,
      maxGuests: Number(p.maxGuests) || (Number(p.beds) || 2) * 2,
      minStay,
      photo: (p.photos && p.photos[0]) || '',
    });
    console.log(`${p.slug.padEnd(46)} | ${loc.padEnd(13)} | max=${units[units.length - 1].maxGuests} | minStay=${minStay} | ${days.length} days checked | ${ranges.length} blocked ranges`);
  }

  const out = {
    updatedAt: new Date().toISOString(),
    window: [startDate, endDate],
    units,
    blocked,
  };
  fs.writeFileSync(availPath, JSON.stringify(out, null, 2));
  console.log(`Wrote real Hospitable availability -> ${availPath}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
