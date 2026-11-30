/**
 * Renewal schedules.
 *
 * A schedule is an anchor date plus an interval. Occurrence `n` is always
 * computed from the anchor (never from the previous occurrence), so a
 * subscription billed on the 31st returns to the 31st after a short month.
 */
import type { BillingCycle, CustomInterval, ISODate, Subscription } from '@/types';

import { addDays, addMonths, compareDates, diffDays } from './date';

export interface Interval {
  unit: 'day' | 'month';
  count: number;
}

type Cycle = Pick<Subscription, 'billingCycle' | 'customInterval'>;

const FIXED_INTERVALS: Record<Exclude<BillingCycle, 'custom'>, Interval> = {
  weekly: { unit: 'day', count: 7 },
  monthly: { unit: 'month', count: 1 },
  quarterly: { unit: 'month', count: 3 },
  semiannual: { unit: 'month', count: 6 },
  yearly: { unit: 'month', count: 12 },
};

export function intervalFor({ billingCycle, customInterval }: Cycle): Interval {
  if (billingCycle !== 'custom') return FIXED_INTERVALS[billingCycle];
  if (!customInterval || !Number.isInteger(customInterval.count) || customInterval.count < 1) {
    throw new RangeError('Custom billing cycle requires a positive whole interval');
  }
  const { count, unit } = customInterval;
  switch (unit) {
    case 'day':
      return { unit: 'day', count };
    case 'week':
      return { unit: 'day', count: count * 7 };
    case 'month':
      return { unit: 'month', count };
    case 'year':
      return { unit: 'month', count: count * 12 };
  }
}

/** The `n`th renewal counted from the anchor. `n` may be negative. */
export function occurrenceAt(anchor: ISODate, interval: Interval, n: number): ISODate {
  return interval.unit === 'day'
    ? addDays(anchor, interval.count * n)
    : addMonths(anchor, interval.count * n);
}

/** Smallest `n` (possibly negative) whose occurrence is on or after `date`. */
export function indexOnOrAfter(anchor: ISODate, interval: Interval, date: ISODate): number {
  let n: number;
  if (interval.unit === 'day') {
    n = Math.ceil(diffDays(anchor, date) / interval.count);
  } else {
    const months =
      (Number(date.slice(0, 4)) - Number(anchor.slice(0, 4))) * 12 +
      (Number(date.slice(5, 7)) - Number(anchor.slice(5, 7)));
    n = Math.floor(months / interval.count);
  }
  // The estimate is within one step; settle it exactly.
  while (compareDates(occurrenceAt(anchor, interval, n), date) < 0) n += 1;
  while (compareDates(occurrenceAt(anchor, interval, n - 1), date) >= 0) n -= 1;
  return n;
}

/** First renewal on or after `date`, never earlier than the anchor itself. */
export function nextOccurrenceOnOrAfter(
  anchor: ISODate,
  interval: Interval,
  date: ISODate,
): ISODate {
  return occurrenceAt(anchor, interval, Math.max(0, indexOnOrAfter(anchor, interval, date)));
}

export function isOnSchedule(anchor: ISODate, interval: Interval, date: ISODate): boolean {
  return occurrenceAt(anchor, interval, indexOnOrAfter(anchor, interval, date)) === date;
}

/** Renewals with `from <= date <= to`, starting no earlier than occurrence `minIndex`. */
export function occurrencesBetween(
  anchor: ISODate,
  interval: Interval,
  from: ISODate,
  to: ISODate,
  { minIndex = 0, limit = 1000 }: { minIndex?: number; limit?: number } = {},
): ISODate[] {
  const dates: ISODate[] = [];
  let n = Math.max(minIndex, indexOnOrAfter(anchor, interval, from));
  while (dates.length < limit) {
    const date = occurrenceAt(anchor, interval, n);
    if (compareDates(date, to) > 0) break;
    dates.push(date);
    n += 1;
  }
  return dates;
}

/**
 * Renewals an active subscription will charge between two dates. Nothing is ever
 * charged before `nextBillingDate`.
 */
export function upcomingDates(
  subscription: Pick<
    Subscription,
    'billingCycle' | 'customInterval' | 'billingAnchorDate' | 'nextBillingDate'
  >,
  from: ISODate,
  to: ISODate,
  limit?: number,
): ISODate[] {
  const { billingAnchorDate: anchor, nextBillingDate: next } = subscription;
  const start = compareDates(from, next) > 0 ? from : next;
  // `next` can sit before the anchor only if data was hand-edited; allow any index.
  return occurrencesBetween(anchor, intervalFor(subscription), start, to, {
    minIndex: Number.MIN_SAFE_INTEGER,
    limit,
  });
}

/**
 * Chooses the anchor for a schedule. If the next renewal falls naturally on the
 * schedule that begins at `baseDate` (start date, or trial end), keep that base
 * so month-end days are preserved. Otherwise the user picked their own date and
 * it becomes the anchor.
 */
export function resolveAnchor(
  baseDate: ISODate,
  nextBillingDate: ISODate,
  interval: Interval,
): ISODate {
  return compareDates(nextBillingDate, baseDate) >= 0 &&
    isOnSchedule(baseDate, interval, nextBillingDate)
    ? baseDate
    : nextBillingDate;
}

/** The next renewal date the app suggests before the user overrides it. */
export function suggestNextBillingDate(
  startDate: ISODate,
  trialEndDate: ISODate | null,
  cycle: Cycle,
  today: ISODate,
): ISODate {
  const interval = intervalFor(cycle);
  if (trialEndDate) {
    // The first charge happens the day the trial ends.
    return nextOccurrenceOnOrAfter(trialEndDate, interval, today);
  }
  const order = compareDates(startDate, today);
  if (order > 0) return startDate; // First charge is when it starts.
  if (order === 0) return occurrenceAt(startDate, interval, 1); // Today's charge is done.
  return nextOccurrenceOnOrAfter(startDate, interval, today);
}

export function occurrencesPerYear(cycle: Cycle): number {
  switch (cycle.billingCycle) {
    case 'weekly':
      return 52;
    case 'monthly':
      return 12;
    case 'quarterly':
      return 4;
    case 'semiannual':
      return 2;
    case 'yearly':
      return 1;
    case 'custom': {
      const { count, unit } = cycle.customInterval as CustomInterval;
      const perYear = { day: 365, week: 52, month: 12, year: 1 }[unit];
      return perYear / count;
    }
  }
}
