import { currenciesWithPrimaryFirst } from '@/constants/currencies';
import type { CurrencyCode, ISODate, Subscription } from '@/types';

import { upcomingDates } from './billing';
import { addDays, compareDates, endOfMonth, startOfMonth, weekdayOf } from './date';

export interface Payment {
  /** Stable list key: subscription id and date. */
  key: string;
  subscription: Subscription;
  date: ISODate;
  amount: number;
  currency: CurrencyCode;
  paid: boolean;
}

const byDateThenName = (a: Payment, b: Payment) =>
  compareDates(a.date, b.date) || a.subscription.name.localeCompare(b.subscription.name);

/** Every renewal of every active subscription with `from <= date <= to`. */
export function upcomingPayments(
  subscriptions: readonly Subscription[],
  from: ISODate,
  to: ISODate,
): Payment[] {
  return subscriptions
    .filter((sub) => sub.status === 'active')
    .flatMap((sub) =>
      upcomingDates(sub, from, to).map((date) => ({
        key: `${sub.id}:${date}`,
        subscription: sub,
        date,
        amount: sub.price,
        currency: sub.currency,
        paid: false,
      })),
    )
    .sort(byDateThenName);
}

/** Logged payments before today plus scheduled ones from today, for a calendar month. */
export function paymentsInMonth(
  subscriptions: readonly Subscription[],
  month: ISODate,
  today: ISODate,
): Payment[] {
  const from = startOfMonth(month);
  const to = endOfMonth(month);

  const past: Payment[] = subscriptions.flatMap((sub) =>
    sub.history
      .filter(
        (record) =>
          compareDates(record.date, from) >= 0 &&
          compareDates(record.date, to) <= 0 &&
          compareDates(record.date, today) <= 0,
      )
      .map((record) => ({
        key: `${sub.id}:${record.date}`,
        subscription: sub,
        date: record.date,
        amount: record.amount,
        currency: record.currency,
        paid: true,
      })),
  );

  const logged = new Set(past.map((payment) => payment.key));
  const start = compareDates(from, today) > 0 ? from : today;
  const scheduled = upcomingPayments(subscriptions, start, to).filter(
    (payment) => !logged.has(payment.key),
  );

  return [...past, ...scheduled].sort(byDateThenName);
}

export interface Sum {
  currency: CurrencyCode;
  amount: number;
}

export function sumByCurrency(payments: readonly Payment[], primary: CurrencyCode): Sum[] {
  return currenciesWithPrimaryFirst(primary)
    .map((currency) => ({
      currency,
      amount: payments
        .filter((payment) => payment.currency === currency)
        .reduce((sum, payment) => sum + payment.amount, 0),
    }))
    .filter((sum) => sum.amount > 0);
}

export function groupByDate(payments: readonly Payment[]): { date: ISODate; items: Payment[] }[] {
  const groups: { date: ISODate; items: Payment[] }[] = [];
  for (const payment of payments) {
    const last = groups[groups.length - 1];
    if (last && last.date === payment.date) last.items.push(payment);
    else groups.push({ date: payment.date, items: [payment] });
  }
  return groups;
}

/** Weeks (Monday first) covering a month; `null` pads days outside it. */
export function monthGrid(month: ISODate): (ISODate | null)[][] {
  const first = startOfMonth(month);
  const lastDay = Number(endOfMonth(month).slice(8, 10));
  const lead = (weekdayOf(first) + 6) % 7;
  const cells: (ISODate | null)[] = Array.from({ length: lead }, () => null);
  for (let i = 0; i < lastDay; i += 1) cells.push(addDays(first, i));
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (ISODate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
