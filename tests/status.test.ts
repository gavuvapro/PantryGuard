import { computeStatus, daysUntilExpiry, statusHeadline } from '@/utils/status';

const TODAY = '2026-08-15';

describe('computeStatus', () => {
  it('marks stored terminal states regardless of expiry', () => {
    expect(computeStatus('consumed', '2030-01-01', TODAY)).toBe('consumed');
    expect(computeStatus('wasted', '2020-01-01', TODAY)).toBe('wasted');
  });

  it('treats missing or invalid expiry as fresh', () => {
    expect(computeStatus('active', null, TODAY)).toBe('fresh');
    expect(computeStatus('active', 'not-a-date', TODAY)).toBe('fresh');
  });

  it('fresh when expiry is more than 7 days away', () => {
    expect(computeStatus('active', '2026-08-23', TODAY)).toBe('fresh');
    expect(computeStatus('active', '2027-01-01', TODAY)).toBe('fresh');
  });

  it('expiring-soon within the 7 day window (inclusive boundaries)', () => {
    expect(computeStatus('active', '2026-08-15', TODAY)).toBe('expiring-soon'); // expires today
    expect(computeStatus('active', '2026-08-16', TODAY)).toBe('expiring-soon');
    expect(computeStatus('active', '2026-08-22', TODAY)).toBe('expiring-soon'); // exactly 7 days
  });

  it('expired when the expiry date has passed', () => {
    expect(computeStatus('active', '2026-08-14', TODAY)).toBe('expired');
    expect(computeStatus('active', '2020-12-31', TODAY)).toBe('expired');
  });
});

describe('daysUntilExpiry', () => {
  it('computes calendar day deltas', () => {
    expect(daysUntilExpiry('2026-08-18', TODAY)).toBe(3);
    expect(daysUntilExpiry('2026-08-15', TODAY)).toBe(0);
    expect(daysUntilExpiry('2026-08-10', TODAY)).toBe(-5);
  });

  it('returns null for missing/invalid dates', () => {
    expect(daysUntilExpiry(null, TODAY)).toBeNull();
    expect(daysUntilExpiry('junk', TODAY)).toBeNull();
  });
});

describe('statusHeadline', () => {
  it('produces accessible text for every status (never color-only)', () => {
    expect(statusHeadline('fresh', 12)).toBe('12 days remaining');
    expect(statusHeadline('expiring-soon', 3)).toBe('3 days remaining');
    expect(statusHeadline('expiring-soon', 1)).toBe('Expires tomorrow');
    expect(statusHeadline('expiring-soon', 0)).toBe('Expires today');
    expect(statusHeadline('expired', -2)).toBe('Expired 2 days ago');
    expect(statusHeadline('expired', -1)).toBe('Expired yesterday');
    expect(statusHeadline('consumed', null)).toBe('Consumed');
    expect(statusHeadline('wasted', null)).toBe('Wasted');
    expect(statusHeadline('fresh', null)).toBe('No expiry date');
  });
});
