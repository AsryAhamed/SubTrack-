/**
 * Decides which local notifications should be pending. Pure, so the schedule can
 * be tested without a device.
 */
import type { AppSettings, ISODate, Subscription, TimeOfDay } from '@/types';

import { upcomingDates } from './billing';
import { addDays, formatDateFriendly, isoToLocalDate, todayISO } from './date';
import { formatMoney } from './money';

/** iOS keeps at most 64 pending local notifications per app; leave headroom. */
export const MAX_PENDING_REMINDERS = 60;
const MAX_PER_SUBSCRIPTION = 24;
/** Far enough to cover long custom cycles. */
const LOOKAHEAD_DAYS = 3660;

export interface PlannedReminder {
  identifier: string;
  subscriptionId: string;
  renewalDate: ISODate;
  fireAt: Date;
  title: string;
  body: string;
}

type Remindable = Pick<
  Subscription,
  | 'id'
  | 'name'
  | 'price'
  | 'currency'
  | 'billingCycle'
  | 'customInterval'
  | 'billingAnchorDate'
  | 'nextBillingDate'
  | 'trialEndDate'
  | 'status'
  | 'reminderEnabled'
  | 'reminderDaysBefore'
>;

function timing(daysBefore: number): string {
  if (daysBefore === 0) return 'today';
  if (daysBefore === 1) return 'tomorrow';
  return `in ${daysBefore} days`;
}

export function remindersFor(
  sub: Remindable,
  reminderTime: TimeOfDay,
  now: Date,
  limit = MAX_PER_SUBSCRIPTION,
): PlannedReminder[] {
  if (sub.status !== 'active' || !sub.reminderEnabled) return [];

  const today = todayISO(now);
  const planned: PlannedReminder[] = [];
  const dates = upcomingDates(sub, today, addDays(today, LOOKAHEAD_DAYS), limit + 8);

  for (const renewalDate of dates) {
    const fireAt = isoToLocalDate(addDays(renewalDate, -sub.reminderDaysBefore), reminderTime);
    if (fireAt.getTime() <= now.getTime()) continue;

    const isTrialEnd = renewalDate === sub.trialEndDate;
    const amount = formatMoney(sub.price, sub.currency);
    const when = timing(sub.reminderDaysBefore);
    const dateText = formatDateFriendly(renewalDate, today);

    planned.push({
      identifier: `subtrack:${sub.id}:${renewalDate}`,
      subscriptionId: sub.id,
      renewalDate,
      fireAt,
      title: isTrialEnd ? `${sub.name} free trial ends ${when}` : `${sub.name} renews ${when}`,
      body: isTrialEnd
        ? `First charge of ${amount} on ${dateText}.`
        : `${amount} is due on ${dateText}.`,
    });
    if (planned.length === limit) break;
  }
  return planned;
}

/** The soonest reminders across all subscriptions, within the system limit. */
export function planReminders(
  subscriptions: readonly Subscription[],
  settings: Pick<AppSettings, 'notificationsEnabled' | 'reminderTime'>,
  now: Date,
): PlannedReminder[] {
  if (!settings.notificationsEnabled) return [];
  return subscriptions
    .flatMap((sub) => remindersFor(sub, settings.reminderTime, now))
    .sort(
      (a, b) => a.fireAt.getTime() - b.fireAt.getTime() || a.identifier.localeCompare(b.identifier),
    )
    .slice(0, MAX_PENDING_REMINDERS);
}
