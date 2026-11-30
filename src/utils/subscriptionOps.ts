/**
 * Pure state transitions for a subscription. Nothing here touches storage, so
 * every rule about renewals, history and status can be unit tested.
 */
import type { ISODate, PaymentRecord, Subscription, SubscriptionValues } from '@/types';

import {
  intervalFor,
  nextOccurrenceOnOrAfter,
  occurrenceAt,
  indexOnOrAfter,
  resolveAnchor,
  upcomingDates,
} from './billing';
import { addDays, compareDates } from './date';

export const MAX_ESTIMATED_HISTORY = 36;
export const MAX_HISTORY = 500;

interface Clock {
  today: ISODate;
  /** ISO timestamp used for `createdAt` / `updatedAt`. */
  now: string;
}

/** Date of the first charge: the trial end if there was one, else the start. */
function firstChargeDate(sub: Pick<Subscription, 'startDate' | 'trialEndDate'>): ISODate {
  return sub.trialEndDate ?? sub.startDate;
}

/**
 * Payments that must already have happened for a subscription being added now,
 * walking back from the next renewal to the first charge. Marked `estimated`
 * because they assume today's price applied throughout.
 */
export function estimateHistory(
  sub: Pick<
    Subscription,
    | 'billingCycle'
    | 'customInterval'
    | 'billingAnchorDate'
    | 'nextBillingDate'
    | 'startDate'
    | 'trialEndDate'
    | 'price'
    | 'currency'
  >,
  today: ISODate,
): PaymentRecord[] {
  const interval = intervalFor(sub);
  const first = firstChargeDate(sub);
  const records: PaymentRecord[] = [];
  let n = indexOnOrAfter(sub.billingAnchorDate, interval, sub.nextBillingDate) - 1;

  while (records.length < MAX_ESTIMATED_HISTORY) {
    const date = occurrenceAt(sub.billingAnchorDate, interval, n);
    if (compareDates(date, first) < 0) break;
    if (compareDates(date, today) <= 0) {
      records.push({ date, amount: sub.price, currency: sub.currency, estimated: true });
    }
    n -= 1;
  }
  return records.reverse();
}

export function createSubscription(
  values: SubscriptionValues,
  { id, today, now, isDemo = false }: Clock & { id: string; isDemo?: boolean },
): Subscription {
  const customInterval = values.billingCycle === 'custom' ? values.customInterval : null;
  const interval = intervalFor({ ...values, customInterval });
  const sub: Subscription = {
    ...values,
    customInterval,
    id,
    billingAnchorDate: resolveAnchor(
      values.trialEndDate ?? values.startDate,
      values.nextBillingDate,
      interval,
    ),
    status: 'active',
    statusChangedDate: null,
    history: [],
    isDemo,
    createdAt: now,
    updatedAt: now,
  };
  return { ...sub, history: estimateHistory(sub, today) };
}

function scheduleChanged(a: Subscription, b: SubscriptionValues): boolean {
  return (
    a.billingCycle !== b.billingCycle ||
    a.startDate !== b.startDate ||
    a.nextBillingDate !== b.nextBillingDate ||
    a.trialEndDate !== b.trialEndDate ||
    (b.billingCycle === 'custom' &&
      (a.customInterval?.count !== b.customInterval?.count ||
        a.customInterval?.unit !== b.customInterval?.unit))
  );
}

export function applyEdit(
  existing: Subscription,
  values: SubscriptionValues,
  { today, now }: Clock,
): Subscription {
  const customInterval = values.billingCycle === 'custom' ? values.customInterval : null;
  const updated: Subscription = {
    ...existing,
    ...values,
    customInterval,
    // Once the user edits sample data it is theirs, so "remove demo data" keeps it.
    isDemo: false,
    updatedAt: now,
  };
  if (!scheduleChanged(existing, values)) return updated;

  updated.billingAnchorDate = resolveAnchor(
    values.trialEndDate ?? values.startDate,
    values.nextBillingDate,
    intervalFor(updated),
  );

  const untracked =
    existing.status === 'active' &&
    existing.statusChangedDate === null &&
    existing.history.every((record) => record.estimated);

  updated.history = untracked
    ? // Nothing observed yet: rebuild the estimate for the corrected schedule.
      estimateHistory(updated, today)
    : // Keep what we know; drop guesses that now clash with the next renewal.
      existing.history.filter(
        (record) => !record.estimated || compareDates(record.date, updated.nextBillingDate) < 0,
      );
  return updated;
}

/**
 * Moves an active subscription's renewal date forward once it has passed,
 * logging each payment. A renewal due today stays "upcoming" until tomorrow.
 * Returns the same object when nothing changed.
 */
export function rollForward(sub: Subscription, today: ISODate): Subscription {
  if (sub.status !== 'active' || compareDates(sub.nextBillingDate, today) >= 0) return sub;

  // The high limit covers a daily plan left unopened for decades.
  const passed = upcomingDates(sub, sub.nextBillingDate, addDays(today, -1), 100_000);
  const known = new Set(sub.history.map((record) => record.date));
  const added: PaymentRecord[] = passed
    .filter((date) => !known.has(date))
    .map((date) => ({ date, amount: sub.price, currency: sub.currency, estimated: false }));

  const interval = intervalFor(sub);
  const next = occurrenceAt(
    sub.billingAnchorDate,
    interval,
    indexOnOrAfter(sub.billingAnchorDate, interval, today),
  );

  return {
    ...sub,
    nextBillingDate: next,
    history: [...sub.history, ...added]
      .sort((a, b) => compareDates(a.date, b.date))
      .slice(-MAX_HISTORY),
  };
}

export function pauseSubscription(sub: Subscription, { today, now }: Clock): Subscription {
  if (sub.status !== 'active') return sub;
  return {
    ...rollForward(sub, today),
    status: 'paused',
    statusChangedDate: today,
    updatedAt: now,
  };
}

export function cancelSubscription(sub: Subscription, { today, now }: Clock): Subscription {
  if (sub.status === 'cancelled') return sub;
  return {
    ...rollForward(sub, today),
    status: 'cancelled',
    statusChangedDate: today,
    updatedAt: now,
  };
}

/** First renewal from `today` that hasn't already been paid. */
function nextUnpaidDate(sub: Subscription, today: ISODate): ISODate {
  const interval = intervalFor(sub);
  const paid = new Set(sub.history.map((record) => record.date));
  let next = nextOccurrenceOnOrAfter(sub.billingAnchorDate, interval, today);
  while (paid.has(next)) {
    next = nextOccurrenceOnOrAfter(sub.billingAnchorDate, interval, addDays(next, 1));
  }
  return next;
}

/** Resumes a paused or cancelled subscription. Skipped periods are not charged. */
export function resumeSubscription(sub: Subscription, { today, now }: Clock): Subscription {
  if (sub.status === 'active') return sub;
  return {
    ...sub,
    status: 'active',
    statusChangedDate: today,
    nextBillingDate: nextUnpaidDate(sub, today),
    updatedAt: now,
  };
}
