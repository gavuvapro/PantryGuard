/**
 * Pure notification schedule calculation — fully unit-testable.
 * OS scheduling happens in notificationService.ts.
 */

import { NOTIFICATION_HOUR } from '@/constants/config';
import { addDays, atLocalTime, isValidDateString } from '@/utils/dates';

export interface NotificationPlanInput {
  productName: string;
  expiryDate: string | null; // 'YYYY-MM-DD'
  reminderDays: number[]; // e.g. [3, 1, 0]; 0 = on expiry day
  notificationsEnabled: boolean;
  now?: Date;
  hour?: number;
}

export interface NotificationPlanItem {
  type: 'reminder' | 'expiry-day';
  offsetDays: number;
  triggerAt: Date;
  title: string;
  body: string;
}

function label(productName: string, offsetDays: number): { title: string; body: string } {
  if (offsetDays === 0) {
    return {
      title: `${productName} expires today`,
      body: `Don't forget to use your ${productName} — it expires today.`,
    };
  }
  const days = `${offsetDays} ${offsetDays === 1 ? 'day' : 'days'}`;
  return {
    title: `${productName} expires in ${days}`,
    body: `Don't forget to use your ${productName} before it expires.`,
  };
}

/**
 * Computes the reminder schedule for one product.
 * Rules:
 *  - disabled reminders or missing/invalid expiry → empty plan
 *  - offsets are de-duplicated and sorted furthest-out first
 *  - only future trigger times are kept (missed ones are dropped)
 *  - identical trigger times are de-duplicated
 */
export function computeNotificationPlan(input: NotificationPlanInput): NotificationPlanItem[] {
  if (!input.notificationsEnabled) return [];
  if (!input.expiryDate || !isValidDateString(input.expiryDate)) return [];

  const now = input.now ?? new Date();
  const hour = input.hour ?? NOTIFICATION_HOUR;
  const offsets = [...new Set(input.reminderDays.filter((d) => Number.isInteger(d) && d >= 0))].sort(
    (a, b) => b - a,
  );

  const seen = new Set<number>();
  const plan: NotificationPlanItem[] = [];
  for (const offset of offsets) {
    const triggerDate = addDays(input.expiryDate, -offset);
    const triggerAt = atLocalTime(triggerDate, hour);
    if (triggerAt.getTime() <= now.getTime()) continue;
    if (seen.has(triggerAt.getTime())) continue;
    seen.add(triggerAt.getTime());
    const { title, body } = label(input.productName, offset);
    plan.push({ type: offset === 0 ? 'expiry-day' : 'reminder', offsetDays: offset, triggerAt, title, body });
  }
  return plan;
}
