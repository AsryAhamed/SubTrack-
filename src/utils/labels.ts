import type { BillingCycle, ReminderDays, Subscription, SubscriptionStatus } from '@/types';

type Cycle = Pick<Subscription, 'billingCycle' | 'customInterval'>;

export const CYCLE_NAMES: Record<BillingCycle, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Every 3 months',
  semiannual: 'Every 6 months',
  yearly: 'Yearly',
  custom: 'Custom',
};

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** "Monthly", "Every 10 days" */
export function cycleLabel({ billingCycle, customInterval }: Cycle): string {
  if (billingCycle !== 'custom' || !customInterval) return CYCLE_NAMES[billingCycle];
  const { count, unit } = customInterval;
  return count === 1 ? `Every ${unit}` : `Every ${plural(count, unit)}`;
}

/** Suffix after a price: "/ mo", "/ 10 days" */
export function cycleSuffix({ billingCycle, customInterval }: Cycle): string {
  switch (billingCycle) {
    case 'weekly':
      return '/ wk';
    case 'monthly':
      return '/ mo';
    case 'quarterly':
      return '/ 3 mo';
    case 'semiannual':
      return '/ 6 mo';
    case 'yearly':
      return '/ yr';
    case 'custom': {
      if (!customInterval) return '';
      const { count, unit } = customInterval;
      const short = { day: 'day', week: 'wk', month: 'mo', year: 'yr' }[unit];
      if (count === 1) return `/ ${short}`;
      return `/ ${count} ${unit === 'day' ? 'days' : short}`;
    }
  }
}

export const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  cancelled: 'Cancelled',
};

export const REMINDER_LABELS: Record<ReminderDays, string> = {
  0: 'On renewal day',
  1: '1 day before',
  3: '3 days before',
  7: '7 days before',
};

export const REMINDER_SHORT_LABELS: Record<ReminderDays, string> = {
  0: 'Same day',
  1: '1 day',
  3: '3 days',
  7: '7 days',
};
