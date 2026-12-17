import test from 'node:test';
import assert from 'node:assert/strict';
import { collapseRanges, isRangeFree, matchLocationUnit, filterBookableProperties, cityKey, modeMinStay } from './sync-availability.mjs';

test('collapseRanges splits non-adjacent nights with exclusive end dates', () => {
  const ranges = collapseRanges(['2027-01-01', '2027-01-02', '2027-01-04']);
  assert.deepEqual(ranges, [
    ['2027-01-01', '2027-01-03'],
    ['2027-01-04', '2027-01-05'],
  ]);
});

test('collapseRanges deduplicates and sorts unsorted dates', () => {
  const ranges = collapseRanges(['2027-02-05', '2027-02-03', '2027-02-04', '2027-02-04']);
  assert.deepEqual(ranges, [['2027-02-03', '2027-02-06']]);
});

test('isRangeFree treats checkout/turnover day as free and overlapping nights as booked', () => {
  const blocked = [['2027-01-01', '2027-01-03'], ['2027-01-05', '2027-01-08']];
  assert.equal(isRangeFree(blocked, '2027-01-03', '2027-01-05'), true);
  assert.equal(isRangeFree(blocked, '2026-12-30', '2027-01-01'), true);
  assert.equal(isRangeFree(blocked, '2027-01-02', '2027-01-04'), false);
  assert.equal(isRangeFree(blocked, '2027-01-04', '2027-01-06'), false);
});

test('matchLocationUnit skips 30-night minimum unit for a 5-night stay and accepts it for a 30-night stay', () => {
  const units = [
    { slug: 'pine-ln', city: 'douglasville', beds: 3, maxGuests: 8, minStay: 30 },
  ];
  const blocked = { 'pine-ln': [] };

  // 5-night stay fails minStay=30
  const shortStay = matchLocationUnit(units, blocked, 'douglasville', '2027-01-20', '2027-01-25', 4);
  assert.equal(shortStay.unit, null);
  assert.equal(shortStay.reason, 'min_stay');
  assert.equal(shortStay.minStayRequired, 30);

  // 30-night stay passes minStay=30
  const longStay = matchLocationUnit(units, blocked, 'douglasville', '2027-01-20', '2027-02-19', 4);
  assert.equal(longStay.reason, 'available');
  assert.equal(longStay.unit?.slug, 'pine-ln');
});

test('matchLocationUnit skips a smaller unit whose minStay is too long and picks a free unit that fits', () => {
  const units = [
    { slug: 'unit-45', city: 'rock-hill', beds: 2, maxGuests: 6, minStay: 14 },
    { slug: 'unit-53', city: 'rock-hill', beds: 2, maxGuests: 6, minStay: 4 },
    { slug: 'suite-14', city: 'rock-hill', beds: 4, maxGuests: 12, minStay: 28 },
  ];
  const blocked = { 'unit-45': [], 'unit-53': [], 'suite-14': [] };

  // 5-night stay for 2 guests should skip unit-45 (14n) and pick unit-53 (4n)
  const res = matchLocationUnit(units, blocked, 'rock-hill', '2027-01-20', '2027-01-25', 2);
  assert.equal(res.reason, 'available');
  assert.equal(res.unit?.slug, 'unit-53');
});

test('inquiry-only (bookable: false) properties are skipped by sync and never returned by matchLocationUnit', () => {
  const properties = [
    { slug: 'pine-ln', city: 'Douglasville', bookable: true },
    { slug: 'cartersville-cassville-rd', city: 'Cartersville', bookable: false },
  ];
  const syncable = filterBookableProperties(properties);
  assert.deepEqual(syncable.map((p) => p.slug), ['pine-ln']);

  const units = [
    { slug: 'cartersville-cassville-rd', city: 'cartersville', beds: 2, maxGuests: 6, minStay: 1, bookable: false },
  ];
  const blocked = { 'cartersville-cassville-rd': [] };
  const res = matchLocationUnit(units, blocked, 'cartersville', '2027-01-20', '2027-01-25', 2);
  assert.equal(res.unit, null);
});

test('cityKey maps all four markets accurately including Cartersville', () => {
  assert.equal(cityKey({ city: 'Cartersville' }), 'cartersville');
  assert.equal(cityKey({ city: 'Douglasville' }), 'douglasville');
  assert.equal(cityKey({ city: 'Rock Hill', marketKey: 'sc' }), 'rock-hill');
  assert.equal(cityKey({ city: 'College Park' }), 'college-park');
});

test('modeMinStay returns modal minimum stay with lowest tie-breaker', () => {
  assert.equal(modeMinStay([{ min_stay: 3 }, { min_stay: 3 }, { min_stay: 7 }]), 3);
  assert.equal(modeMinStay([{ min_stay: 7 }, { min_stay: 3 }]), 3);
  assert.equal(modeMinStay([]), 1);
});
