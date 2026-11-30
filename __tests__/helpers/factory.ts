import type { Subscription, SubscriptionValues } from '@/types';
import { createSubscription } from '@/utils/subscriptionOps';

export const TODAY = '2026-11-30';
export const NOW = '2026-11-30T08:00:00.000Z';

export function values(patch: Partial<SubscriptionValues> = {}): SubscriptionValues {
  return {
    name: 'Netflix',
    category: 'Entertainment',
    icon: { glyph: 'monogram', color: '#C40812' },
    price: 15.99,
    currency: 'USD',
    billingCycle: 'monthly',
    customInterval: null,
    startDate: '2026-11-30',
    nextBillingDate: '2026-12-30',
    trialEndDate: null,
    reminderEnabled: true,
    reminderDaysBefore: 3,
    notes: '',
    ...patch,
  };
}

let counter = 0;

export function subscription(
  patch: Partial<SubscriptionValues> = {},
  overrides: Partial<Subscription> = {},
  today = TODAY,
): Subscription {
  counter += 1;
  return {
    ...createSubscription(values(patch), { id: `sub-${counter}`, today, now: NOW }),
    ...overrides,
  };
}
