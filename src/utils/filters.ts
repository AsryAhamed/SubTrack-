import { currenciesWithPrimaryFirst } from '@/constants/currencies';
import type { Category, CurrencyCode, Subscription, SubscriptionStatus } from '@/types';

import { monthlyCost } from './analytics';
import { compareDates } from './date';

export const SORT_OPTIONS = {
  nextDate: 'Next payment',
  priceHigh: 'Price: high to low',
  priceLow: 'Price: low to high',
  name: 'Name',
  recent: 'Recently added',
} as const;
export type SortKey = keyof typeof SORT_OPTIONS;

export interface ListQuery {
  search: string;
  status: SubscriptionStatus | 'all';
  category: Category | 'all';
  sort: SortKey;
}

export const DEFAULT_QUERY: ListQuery = {
  search: '',
  status: 'all',
  category: 'all',
  sort: 'nextDate',
};

const STATUS_ORDER: Record<SubscriptionStatus, number> = { active: 0, paused: 1, cancelled: 2 };

export function filterAndSort(
  subscriptions: readonly Subscription[],
  query: ListQuery,
  primary: CurrencyCode,
): Subscription[] {
  const words = query.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const currencyRank = currenciesWithPrimaryFirst(primary);
  const byName = (a: Subscription, b: Subscription) => a.name.localeCompare(b.name);

  // Amounts in different currencies aren't comparable, so price sorts group by
  // currency (primary first) and rank within each by monthly cost.
  const byPrice = (direction: 1 | -1) => (a: Subscription, b: Subscription) =>
    currencyRank.indexOf(a.currency) - currencyRank.indexOf(b.currency) ||
    direction * (monthlyCost(a) - monthlyCost(b)) ||
    byName(a, b);

  const comparators: Record<SortKey, (a: Subscription, b: Subscription) => number> = {
    nextDate: (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      compareDates(a.nextBillingDate, b.nextBillingDate) ||
      byName(a, b),
    priceHigh: byPrice(-1),
    priceLow: byPrice(1),
    name: byName,
    recent: (a, b) => b.createdAt.localeCompare(a.createdAt) || byName(a, b),
  };

  return subscriptions
    .filter((sub) => query.status === 'all' || sub.status === query.status)
    .filter((sub) => query.category === 'all' || sub.category === query.category)
    .filter((sub) => {
      if (words.length === 0) return true;
      const haystack = `${sub.name} ${sub.category} ${sub.notes}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .sort(comparators[query.sort]);
}
