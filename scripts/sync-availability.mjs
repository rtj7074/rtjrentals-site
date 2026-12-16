/**
 * Pulls REAL blocked date ranges (next 180 days) for all active properties
 * from the Hospitable Public API v2 Calendar endpoint and writes
 * redesign/data/availability.json (end date exclusive).
 *
 * Reads HOSPITABLE_API_TOKEN from process.env or redesign/.env.local (gitignored).
 * Usage:
 *   node redesign/scripts/sync-availability.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const siteJsonPath = path.join(root, 'data', 'site.json');
const availPath = path.join(root, 'data', 'availability.json');
const envLocalPath = path.join(root, '.env.local');

if (!process.env.HOSPITABLE_API_TOKEN && fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*HOSPITABLE_API_TOKEN\s*=\s*(.+?)\s*$/);
    if (m) process.env.HOSPITABLE_API_TOKEN = m[1].replace(/^["']|["']$/g, '');
  }
}

const token = process.env.HOSPITABLE_API_TOKEN?.trim();
if (!token) {
  console.error('Missing HOSPITABLE_API_TOKEN.');
  process.exit(1);
}

const API_BASE = 'https://public.api.hospitable.com/v2';
const HEADERS = { Authorization: `Bearer ${token}`, Accept: 'application/json' };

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

const norm = (s = '') => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const fmtDate = (d) => d.toISOString().slice(0, 10);
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return fmtDate(d);
};

// Collapse consecutive unavailable YYYY-MM-DD dates into [[start, endExclusive], ...]
function collapseRanges(blockedDates) {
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

async function main() {
  const siteData = JSON.parse(fs.readFileSync(siteJsonPath, 'utf8'));
  const startDate = fmtDate(new Date());
  const endDate = addDays(startDate, 180);

  const propsJson = await apiGet('/properties?per_page=50&page=1');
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
      (p.slug === 'monthly-stays-pine-ln-extended-stay' && byName.get(norm('Monthly Stays @ Pine Ln')));

    let ranges = [];
    if (match) {
      try {
        const cal = await apiGet(`/properties/${match.id}/calendar?start_date=${startDate}&end_date=${endDate}`);
        const days = cal.data?.days || cal.data || [];
        const unavail = days
          .filter((d) => d.status && d.status.available === false)
          .map((d) => d.date);
        ranges = collapseRanges(unavail);
      } catch (err) {
        console.warn(`Calendar fetch failed for ${p.slug}: ${err.message}`);
      }
    }

    const c = (p.city || '').toLowerCase();
    const loc = c.includes('douglasville') ? 'douglasville' : (c.includes('rock hill') || p.marketKey === 'sc' ? 'rock-hill' : 'college-park');

    blocked[p.slug] = ranges;
    units.push({
      slug: p.slug,
      title: p.title,
      city: loc,
      beds: Number(p.beds) || 2,
      maxGuests: Number(p.maxGuests) || (Number(p.beds) || 2) * 2,
      photo: (p.photos && p.photos[0]) || '',
    });
    console.log(`${p.slug.padEnd(46)} | ${loc.padEnd(13)} | max=${units[units.length - 1].maxGuests} | ${ranges.length} blocked ranges`);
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

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
