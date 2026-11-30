/** How the add/edit form's fields react to each other. */
import { DEFAULT_ICON } from '@/constants/services';
import type { AppSettings, ISODate, Subscription } from '@/types';

import { suggestNextBillingDate } from './billing';
import { addDays, compareDates, isISODate } from './date';
import { parseCustomCount, type SubscriptionDraft } from './validation';

export const DEFAULT_TRIAL_DAYS = 14;

export function emptyDraft(today: ISODate, settings: AppSettings): SubscriptionDraft {
  return {
    name: '',
    category: 'Entertainment',
    icon: DEFAULT_ICON,
    price: '',
    currency: settings.primaryCurrency,
    billingCycle: 'monthly',
    customCount: '2',
    customUnit: 'month',
    startDate: today,
    nextBillingDate: suggestNextBillingDate(
      today,
      null,
      { billingCycle: 'monthly', customInterval: null },
      today,
    ),
    hasTrial: false,
    trialEndDate: addDays(today, DEFAULT_TRIAL_DAYS),
    reminderEnabled: true,
    reminderDaysBefore: settings.defaultReminderDays,
    notes: '',
  };
}

export function draftFromSubscription(sub: Subscription): SubscriptionDraft {
  return {
    name: sub.name,
    category: sub.category,
    icon: sub.icon,
    price: String(sub.price),
    currency: sub.currency,
    billingCycle: sub.billingCycle,
    customCount: String(sub.customInterval?.count ?? 2),
    customUnit: sub.customInterval?.unit ?? 'month',
    startDate: sub.startDate,
    nextBillingDate: sub.nextBillingDate,
    hasTrial: sub.trialEndDate !== null,
    trialEndDate: sub.trialEndDate ?? addDays(sub.startDate, DEFAULT_TRIAL_DAYS),
    reminderEnabled: sub.reminderEnabled,
    reminderDaysBefore: sub.reminderDaysBefore,
    notes: sub.notes,
  };
}

/** True while the first charge is dictated by a trial that hasn't ended. */
export function trialFixesNextDate(draft: SubscriptionDraft, today: ISODate): boolean {
  return draft.hasTrial && compareDates(draft.trialEndDate, today) >= 0;
}

export function suggestedNextDate(draft: SubscriptionDraft, today: ISODate): ISODate | null {
  const count = parseCustomCount(draft.customCount);
  if (draft.billingCycle === 'custom' && count === null) return null;
  if (!isISODate(draft.startDate)) return null;
  return suggestNextBillingDate(
    draft.startDate,
    draft.hasTrial ? draft.trialEndDate : null,
    {
      billingCycle: draft.billingCycle,
      customInterval:
        draft.billingCycle === 'custom'
          ? { count: count as number, unit: draft.customUnit }
          : null,
    },
    today,
  );
}

const SCHEDULE_FIELDS: (keyof SubscriptionDraft)[] = [
  'billingCycle',
  'customCount',
  'customUnit',
  'startDate',
  'hasTrial',
  'trialEndDate',
];

/**
 * Applies a field change. The next renewal follows the schedule automatically
 * until the user picks their own date.
 */
export function applyDraftChange(
  draft: SubscriptionDraft,
  patch: Partial<SubscriptionDraft>,
  { today, nextIsManual }: { today: ISODate; nextIsManual: boolean },
): SubscriptionDraft {
  const next = { ...draft, ...patch };

  const touchesSchedule = SCHEDULE_FIELDS.some(
    (field) => field in patch && patch[field] !== draft[field],
  );
  if (!touchesSchedule) return next;

  // A trial can't end before it starts.
  if (next.hasTrial && compareDates(next.trialEndDate, next.startDate) < 0) {
    next.trialEndDate = addDays(next.startDate, DEFAULT_TRIAL_DAYS);
  }

  if (!nextIsManual || trialFixesNextDate(next, today)) {
    next.nextBillingDate = suggestedNextDate(next, today) ?? next.nextBillingDate;
  }
  return next;
}
