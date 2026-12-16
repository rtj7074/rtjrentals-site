import test from 'node:test';
import assert from 'node:assert/strict';
import { collapseRanges, isRangeFree } from './sync-availability.mjs';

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
  // Stay starting on previous booking checkout date (Jan 3 -> Jan 5) is FREE
  assert.equal(isRangeFree(blocked, '2027-01-03', '2027-01-05'), true);
  // Stay ending on next booking start date (Dec 30 -> Jan 1) is FREE
  assert.equal(isRangeFree(blocked, '2026-12-30', '2027-01-01'), true);
  // Stay overlapping Jan 2 night (Jan 2 -> Jan 4) is BOOKED
  assert.equal(isRangeFree(blocked, '2027-01-02', '2027-01-04'), false);
  // Stay spanning across blocked range (Jan 4 -> Jan 6) is BOOKED
  assert.equal(isRangeFree(blocked, '2027-01-04', '2027-01-06'), false);
});
