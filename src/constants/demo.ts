/**
 * Optional sample data. Only ever added when the user asks for it. Prices are
 * illustrative and dates are generated relative to today so every screen has
 * something meaningful to show.
 */
import type { BillingCycle, CurrencyCode, ISODate, ReminderDays, Subscription } from '@/types';
import { intervalFor, occurrenceAt } from '@/utils/billing';
import { addDays } from '@/utils/date';
import { createSubscription } from '@/utils/subscriptionOps';

import { SERVICE_PRESETS } from './services';

interface DemoSpec {
  preset: string;
  price: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  nextInDays: number;
  /** How many renewals have already happened. */
  paidCycles: number;
  trial?: boolean;
  reminder: ReminderDays;
  notes?: string;
  /** Days ago the entry was "added", for the recently-added list. */
  addedDaysAgo: number;
}

const DEMO_SPECS: DemoSpec[] = [
  {
    preset: 'netflix',
    price: 15.49,
    currency: 'USD',
    billingCycle: 'monthly',
    nextInDays: 4,
    paidCycles: 8,
    reminder: 3,
    notes: 'Standard plan, shared at home.',
    addedDaysAgo: 40,
  },
  {
    preset: 'spotify',
    price: 11.99,
    currency: 'USD',
    billingCycle: 'monthly',
    nextInDays: 0,
    paidCycles: 7,
    reminder: 1,
    addedDaysAgo: 34,
  },
  {
    preset: 'youtube',
    price: 13.99,
    currency: 'USD',
    billingCycle: 'monthly',
    nextInDays: 12,
    paidCycles: 5,
    reminder: 3,
    addedDaysAgo: 28,
  },
  {
    preset: 'icloud',
    price: 2.99,
    currency: 'USD',
    billingCycle: 'monthly',
    nextInDays: 2,
    paidCycles: 10,
    reminder: 1,
    notes: '200 GB storage.',
    addedDaysAgo: 22,
  },
  {
    preset: 'chatgpt',
    price: 20,
    currency: 'USD',
    billingCycle: 'monthly',
    nextInDays: 18,
    paidCycles: 4,
    reminder: 3,
    addedDaysAgo: 15,
  },
  {
    preset: 'microsoft365',
    price: 99.99,
    currency: 'USD',
    billingCycle: 'yearly',
    nextInDays: 46,
    paidCycles: 1,
    reminder: 7,
    notes: 'Family plan, renews yearly.',
    addedDaysAgo: 9,
  },
  {
    preset: 'googleone',
    price: 1.99,
    currency: 'EUR',
    billingCycle: 'monthly',
    nextInDays: 25,
    paidCycles: 6,
    reminder: 1,
    addedDaysAgo: 5,
  },
  {
    preset: 'disney',
    price: 13.99,
    currency: 'USD',
    billingCycle: 'monthly',
    nextInDays: 6,
    paidCycles: 0,
    trial: true,
    reminder: 3,
    notes: 'Decide before the trial ends.',
    addedDaysAgo: 1,
  },
];

export function buildDemoSubscriptions(
  today: ISODate,
  now: Date,
  createId: () => string,
): Subscription[] {
  return DEMO_SPECS.map((spec) => {
    const preset = SERVICE_PRESETS.find((item) => item.id === spec.preset)!;
    const cycle = { billingCycle: spec.billingCycle, customInterval: null };
    const nextBillingDate = addDays(today, spec.nextInDays);
    const trialEndDate = spec.trial ? nextBillingDate : null;
    const startDate = spec.trial
      ? addDays(today, -1)
      : occurrenceAt(nextBillingDate, intervalFor(cycle), -spec.paidCycles);
    const createdAt = new Date(now.getTime() - spec.addedDaysAgo * 86_400_000).toISOString();

    return createSubscription(
      {
        name: preset.name,
        category: preset.category,
        icon: preset.icon,
        price: spec.price,
        currency: spec.currency,
        ...cycle,
        startDate,
        nextBillingDate,
        trialEndDate,
        reminderEnabled: true,
        reminderDaysBefore: spec.reminder,
        notes: spec.notes ?? '',
      },
      { id: createId(), today, now: createdAt, isDemo: true },
    );
  });
}
