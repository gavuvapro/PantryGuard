import { computeNotificationPlan } from '@/services/notifications/schedule';
import { toDateString } from '@/utils/dates';

// Fixed "now": Aug 15, 2026, 08:00 local.
const NOW = new Date(2026, 7, 15, 8, 0, 0);

const BASE = {
  productName: 'Milk',
  notificationsEnabled: true,
  now: NOW,
  hour: 9,
};

describe('computeNotificationPlan', () => {
  it('schedules one notification per configured reminder day', () => {
    const plan = computeNotificationPlan({ ...BASE, expiryDate: '2026-08-20', reminderDays: [3, 1, 0] });
    expect(plan).toHaveLength(3);
    expect(plan.map((p) => toDateString(p.triggerAt))).toEqual(['2026-08-17', '2026-08-19', '2026-08-20']);
    expect(plan.map((p) => p.type)).toEqual(['reminder', 'reminder', 'expiry-day']);
    expect(plan.every((p) => p.triggerAt.getHours() === 9)).toBe(true);
  });

  it('drops reminder times that are already in the past', () => {
    // Expiry tomorrow at 09:00, now = 08:00 today: the 3-day reminder dropped,
    // the 1-day reminder (today 09:00, still future) and expiry-day are kept.
    const plan = computeNotificationPlan({ ...BASE, expiryDate: '2026-08-16', reminderDays: [3, 1, 0] });
    expect(plan).toHaveLength(2);
    expect(plan.map((p) => p.type)).toEqual(['reminder', 'expiry-day']);
    expect(toDateString(plan[1].triggerAt)).toBe('2026-08-16');

    // Same expiry, but now already past today's 09:00 → only the expiry-day trigger remains.
    const laterNow = new Date(2026, 7, 15, 10, 0, 0);
    const laterPlan = computeNotificationPlan({ ...BASE, now: laterNow, expiryDate: '2026-08-16', reminderDays: [3, 1, 0] });
    expect(laterPlan).toHaveLength(1);
    expect(laterPlan[0].type).toBe('expiry-day');
  });

  it('returns an empty plan when notifications are disabled', () => {
    expect(
      computeNotificationPlan({ ...BASE, expiryDate: '2026-08-20', reminderDays: [3, 1, 0], notificationsEnabled: false }),
    ).toEqual([]);
  });

  it('returns an empty plan without a valid expiry date', () => {
    expect(computeNotificationPlan({ ...BASE, expiryDate: null, reminderDays: [3] })).toEqual([]);
    expect(computeNotificationPlan({ ...BASE, expiryDate: 'nope', reminderDays: [3] })).toEqual([]);
  });

  it('dedupes duplicate reminder days and identical triggers', () => {
    const plan = computeNotificationPlan({ ...BASE, expiryDate: '2026-08-18', reminderDays: [3, 3, 1, 1] });
    expect(plan).toHaveLength(2);
  });

  it('produces human-readable, product-specific copy', () => {
    const plan = computeNotificationPlan({ ...BASE, expiryDate: '2026-08-16', reminderDays: [1, 0] });
    const today = plan.find((p) => p.offsetDays === 1); // fires today 09:00 (future relative to 08:00)
    expect(today?.title).toBe('Milk expires in 1 day');
    const onDay = plan.find((p) => p.offsetDays === 0);
    expect(onDay?.title).toBe('Milk expires today');
    expect(onDay?.body).toContain('Milk');
  });

  it('only schedules future triggers (clock-change safe)', () => {
    // Expiry already passed → nothing scheduled.
    const plan = computeNotificationPlan({ ...BASE, expiryDate: '2026-08-14', reminderDays: [3, 1, 0] });
    expect(plan).toEqual([]);
  });
});
