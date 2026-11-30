/**
 * Every figure here is derived from stored subscriptions, and never mixes
 * currencies: callers pick one currency, or receive one total per currency.
 */
import { currenciesWithPrimaryFirst } from '@/constants/currencies';
import type { Category, CurrencyCode, ISODate, Subscription } from '@/types';

import { occurrencesPerYear, upcomingDates } from './billing';
import { MONTH_NAMES, addMonths, compareDates, endOfMonth, monthKeyOf, startOfMonth } from './date';

export function yearlyCost(sub: Subscription): number {
  return sub.price * occurrencesPerYear(sub);
}

export function monthlyCost(sub: Subscription): number {
  return yearlyCost(sub) / 12;
}

/** True while the first charge is still ahead of a free trial. */
export function isInTrial(sub: Subscription, today: ISODate): boolean {
  return sub.trialEndDate !== null && compareDates(sub.trialEndDate, today) > 0;
}

/** Subscriptions that cost money right now. */
export function isBillable(sub: Subscription, today: ISODate): boolean {
  return sub.status === 'active' && !isInTrial(sub, today);
}

export interface CurrencyTotal {
  currency: CurrencyCode;
  monthly: number;
  yearly: number;
  /** Billable subscriptions in this currency. */
  count: number;
  /** Extra monthly cost that begins when current free trials end. */
  trialMonthly: number;
  trialCount: number;
}

/** One total per currency that has active subscriptions; primary first. */
export function totalsByCurrency(
  subscriptions: readonly Subscription[],
  today: ISODate,
  primary: CurrencyCode,
): CurrencyTotal[] {
  return currenciesWithPrimaryFirst(primary)
    .map((currency) => {
      const total: CurrencyTotal = {
        currency,
        monthly: 0,
        yearly: 0,
        count: 0,
        trialMonthly: 0,
        trialCount: 0,
      };
      for (const sub of subscriptions) {
        if (sub.currency !== currency || sub.status !== 'active') continue;
        if (isInTrial(sub, today)) {
          total.trialCount += 1;
          total.trialMonthly += monthlyCost(sub);
        } else {
          total.count += 1;
          total.yearly += yearlyCost(sub);
        }
      }
      total.monthly = total.yearly / 12;
      return total;
    })
    .filter((total) => total.count + total.trialCount > 0);
}

export interface CategorySpend {
  category: Category;
  monthly: number;
  yearly: number;
  count: number;
  /** 0–1 share of this currency's total. */
  share: number;
}

export function categoryBreakdown(
  subscriptions: readonly Subscription[],
  currency: CurrencyCode,
  today: ISODate,
): CategorySpend[] {
  const byCategory = new Map<Category, { yearly: number; count: number }>();
  let total = 0;
  for (const sub of subscriptions) {
    if (sub.currency !== currency || !isBillable(sub, today)) continue;
    const entry = byCategory.get(sub.category) ?? { yearly: 0, count: 0 };
    const yearly = yearlyCost(sub);
    entry.yearly += yearly;
    entry.count += 1;
    total += yearly;
    byCategory.set(sub.category, entry);
  }
  return [...byCategory]
    .map(([category, { yearly, count }]) => ({
      category,
      yearly,
      monthly: yearly / 12,
      count,
      share: total > 0 ? yearly / total : 0,
    }))
    .sort((a, b) => b.yearly - a.yearly || a.category.localeCompare(b.category));
}

export function mostExpensive(
  subscriptions: readonly Subscription[],
  currency: CurrencyCode,
  today: ISODate,
  limit = 5,
): Subscription[] {
  return subscriptions
    .filter((sub) => sub.currency === currency && isBillable(sub, today))
    .sort((a, b) => yearlyCost(b) - yearlyCost(a) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export interface TrendPayment {
  subscriptionId: string;
  name: string;
  date: ISODate;
  amount: number;
  /** `paid` from history; `scheduled` is a renewal still to come. */
  kind: 'paid' | 'scheduled';
}

export interface MonthSpend {
  monthKey: string;
  /** "Dec" */
  shortLabel: string;
  /** "December 2026" */
  longLabel: string;
  paid: number;
  scheduled: number;
  total: number;
  isCurrent: boolean;
  payments: TrendPayment[];
}

/**
 * Actual cash out per calendar month: logged payments for the past, scheduled
 * renewals of active subscriptions for the future, both for the current month.
 */
export function monthlyTrend(
  subscriptions: readonly Subscription[],
  currency: CurrencyCode,
  today: ISODate,
  { past = 6, future = 5 }: { past?: number; future?: number } = {},
): MonthSpend[] {
  const thisMonth = startOfMonth(today);
  const months: MonthSpend[] = [];
  const index = new Map<string, MonthSpend>();

  for (let offset = -past; offset <= future; offset += 1) {
    const first = addMonths(thisMonth, offset);
    const monthNumber = Number(first.slice(5, 7));
    const month: MonthSpend = {
      monthKey: monthKeyOf(first),
      shortLabel: MONTH_NAMES[monthNumber - 1].slice(0, 3),
      longLabel: `${MONTH_NAMES[monthNumber - 1]} ${first.slice(0, 4)}`,
      paid: 0,
      scheduled: 0,
      total: 0,
      isCurrent: offset === 0,
      payments: [],
    };
    months.push(month);
    index.set(month.monthKey, month);
  }

  const add = (payment: TrendPayment) => {
    const month = index.get(monthKeyOf(payment.date));
    if (!month) return;
    month[payment.kind] += payment.amount;
    month.total += payment.amount;
    month.payments.push(payment);
  };

  const horizon = endOfMonth(addMonths(thisMonth, future));
  for (const sub of subscriptions) {
    const base = { subscriptionId: sub.id, name: sub.name };
    for (const record of sub.history) {
      if (record.currency === currency) {
        add({ ...base, date: record.date, amount: record.amount, kind: 'paid' });
      }
    }
    if (sub.currency === currency && sub.status === 'active') {
      const logged = new Set(sub.history.map((record) => record.date));
      for (const date of upcomingDates(sub, today, horizon)) {
        if (!logged.has(date)) add({ ...base, date, amount: sub.price, kind: 'scheduled' });
      }
    }
  }

  for (const month of months) {
    month.payments.sort((a, b) => compareDates(a.date, b.date) || a.name.localeCompare(b.name));
  }
  return months;
}
