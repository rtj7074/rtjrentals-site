import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isGlowingReview,
  scoreReview,
  normalizeReview,
  OWNER_NAME_PATTERN,
  NEGATIVE_PATTERN,
} from './sync-reviews.mjs';

const longPraise =
  'This place was spotless, comfortable, and peaceful for our three-week work assignment. Fast Wi-Fi, great kitchen, and we would definitely stay again!';

test('isGlowingReview accepts 5-star Airbnb reviews with strong praise and rejects <5 stars', () => {
  const good = { id: 'r1', platform: 'airbnb', public: { rating: 5, review: longPraise } };
  const fourStar = { id: 'r2', platform: 'airbnb', public: { rating: 4, review: longPraise } };
  assert.equal(isGlowingReview(good), true);
  assert.equal(isGlowingReview(fourStar), false);
});

test('isGlowingReview supports Booking.com 9.0+ scale', () => {
  const booking9 = { id: 'b1', platform: 'booking.com', public: { rating: 4.5, rating_platform_original: 9.2, review: longPraise } };
  const booking8 = { id: 'b2', platform: 'booking.com', public: { rating: 4.0, rating_platform_original: 8.4, review: longPraise } };
  assert.equal(isGlowingReview(booking9), true);
  assert.equal(isGlowingReview(booking8), false);
});

test('isGlowingReview rejects short reviews, negative keywords, owner names, and blocklisted IDs', () => {
  const tooShort = { id: 's1', platform: 'airbnb', public: { rating: 5, review: 'Great stay!' } };
  const withNegative = { id: 'n1', platform: 'airbnb', public: { rating: 5, review: `${longPraise} However, the street was a bit noisy.` } };
  const withOwnerTanya = { id: 'o1', platform: 'airbnb', public: { rating: 5, review: `Tanya was an amazing host! ${longPraise}` } };
  const withOwnerRod = { id: 'o2', platform: 'airbnb', public: { rating: 5, review: `Rod made check-in effortless. ${longPraise}` } };
  const blocklisted = { id: 'blk-42', platform: 'airbnb', public: { rating: 5, review: longPraise } };

  assert.equal(isGlowingReview(tooShort), false);
  assert.equal(isGlowingReview(withNegative), false);
  assert.equal(isGlowingReview(withOwnerTanya), false);
  assert.equal(isGlowingReview(withOwnerRod), false);
  assert.equal(isGlowingReview(blocklisted, new Set(['blk-42'])), false);
  assert.equal(OWNER_NAME_PATTERN.test('Hosted by Rodlyn'), true);
  assert.equal(NEGATIVE_PATTERN.test('Everything was clean and peaceful'), false);
});

test('normalizeReview maps platforms, dates, and guest names cleanly', () => {
  const out = normalizeReview(
    {
      id: 'rv-1',
      platform: 'homeaway',
      reviewed_at: '2026-11-05T14:22:00Z',
      guest: { first_name: 'Marcus' },
      public: { rating: 5, review: `  ${longPraise}\n\n` },
    },
    'Cartersville Retreat'
  );
  assert.equal(out.source, 'Vrbo');
  assert.equal(out.date, '2026-11-05');
  assert.equal(out.user, 'Marcus');
  assert.equal(out.property, 'Cartersville Retreat');
  assert.equal(out.text.startsWith('This place'), true);
});

test('scoreReview ranks recent, high-praise reviews higher', () => {
  const newer = { text: 'Amazing, spotless, comfortable, peaceful, felt like home, definitely recommend!', date: '2026-10-01' };
  const older = { text: 'Nice place to stay near the airport for a few weeks during our work trip here.', date: '2022-03-01' };
  assert.ok(scoreReview(newer) > scoreReview(older));
});
