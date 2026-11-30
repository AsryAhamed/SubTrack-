/**
 * Two kinds of validation live here:
 *  - `validateDraft`: what the user typed in the form, with messages per field.
 *  - `validateRecord`: data coming off disk or out of a backup file.
 */
import { DEFAULT_SETTINGS, LIMITS } from '@/constants/defaults';
import { CATEGORY_DEFAULT_GLYPHS, DEFAULT_ICON } from '@/constants/services';
import {
  BILLING_CYCLES,
  CATEGORIES,
  CURRENCY_CODES,
  INTERVAL_UNITS,
  REMINDER_OPTIONS,
  SUBSCRIPTION_STATUSES,
  THEME_PREFERENCES,
  type AppSettings,
  type BillingCycle,
  type Category,
  type CurrencyCode,
  type CustomInterval,
  type ISODate,
  type IntervalUnit,
  type PaymentRecord,
  type ReminderDays,
  type ServiceIconSpec,
  type Subscription,
  type SubscriptionValues,
} from '@/types';

import { intervalFor, resolveAnchor, isOnSchedule } from './billing';
import { compareDates, isISODate } from './date';
import { MAX_PRICE, parsePrice } from './money';

/* ───────────────────────────── Duplicates ───────────────────────────── */

export const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * A duplicate is another subscription that is still live (active or paused) under
 * the same name. Cancelled ones do not block re-subscribing.
 */
export function findDuplicate(
  name: string,
  subscriptions: readonly Subscription[],
  excludeId?: string,
): Subscription | undefined {
  const target = normalizeName(name);
  return subscriptions.find(
    (sub) =>
      sub.id !== excludeId && sub.status !== 'cancelled' && normalizeName(sub.name) === target,
  );
}

export const duplicateMessage = (name: string) =>
  `You already track “${name}”. Edit that one, or use a different name such as “${name} (Work)”.`;

/* ─────────────────────────────── Form ───────────────────────────────── */

export interface SubscriptionDraft {
  name: string;
  category: Category;
  icon: ServiceIconSpec;
  price: string;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  customCount: string;
  customUnit: IntervalUnit;
  startDate: ISODate;
  nextBillingDate: ISODate;
  hasTrial: boolean;
  trialEndDate: ISODate;
  reminderEnabled: boolean;
  reminderDaysBefore: ReminderDays;
  notes: string;
}

export type DraftField =
  | 'name'
  | 'price'
  | 'customCount'
  | 'startDate'
  | 'trialEndDate'
  | 'nextBillingDate'
  | 'notes';

export type DraftErrors = Partial<Record<DraftField, string>>;

export function parseCustomCount(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const count = Number(text);
  return count >= 1 && count <= LIMITS.customCount ? count : null;
}

export function validateDraft(
  draft: SubscriptionDraft,
  context: {
    today: ISODate;
    subscriptions: readonly Subscription[];
    /** The subscription being edited, if any. */
    existing?: Subscription;
  },
): { ok: true; values: SubscriptionValues } | { ok: false; errors: DraftErrors } {
  const { today, subscriptions, existing } = context;
  const errors: DraftErrors = {};
  const name = draft.name.trim().replace(/\s+/g, ' ');

  if (!name) {
    errors.name = 'Enter a name for this subscription.';
  } else if (name.length > LIMITS.nameLength) {
    errors.name = `Keep the name under ${LIMITS.nameLength} characters.`;
  } else if (
    existing?.status !== 'cancelled' &&
    findDuplicate(name, subscriptions, existing?.id)
  ) {
    errors.name = duplicateMessage(name);
  }

  const price = parsePrice(draft.price);
  if (!draft.price.trim()) {
    errors.price = 'Enter the price you pay each billing cycle.';
  } else if (price === null) {
    errors.price = 'Use numbers with up to two decimals, like 12.99.';
  } else if (price <= 0) {
    errors.price = 'The price must be more than zero.';
  } else if (price > MAX_PRICE) {
    errors.price = 'That price is too large.';
  }

  let customInterval: CustomInterval | null = null;
  if (draft.billingCycle === 'custom') {
    const count = parseCustomCount(draft.customCount);
    if (count === null) {
      errors.customCount = `Enter a whole number from 1 to ${LIMITS.customCount}.`;
    } else {
      customInterval = { count, unit: draft.customUnit };
    }
  }

  if (!isISODate(draft.startDate)) errors.startDate = 'Choose a start date.';

  const trialEndDate = draft.hasTrial ? draft.trialEndDate : null;
  if (draft.hasTrial) {
    if (!isISODate(draft.trialEndDate)) {
      errors.trialEndDate = 'Choose the day the trial ends.';
    } else if (compareDates(draft.trialEndDate, draft.startDate) < 0) {
      errors.trialEndDate = 'The trial can’t end before the start date.';
    }
  }

  const mustBeUpcoming = !existing || existing.status === 'active';
  if (!isISODate(draft.nextBillingDate)) {
    errors.nextBillingDate = 'Choose the next renewal date.';
  } else if (compareDates(draft.nextBillingDate, draft.startDate) < 0) {
    errors.nextBillingDate = 'The next renewal can’t be before the start date.';
  } else if (mustBeUpcoming && compareDates(draft.nextBillingDate, today) < 0) {
    errors.nextBillingDate = 'The next renewal can’t be in the past.';
  } else if (trialEndDate && compareDates(draft.nextBillingDate, trialEndDate) < 0) {
    errors.nextBillingDate = 'Nothing is charged before the trial ends.';
  }

  if (draft.notes.length > LIMITS.notesLength) {
    errors.notes = `Keep notes under ${LIMITS.notesLength} characters.`;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    values: {
      name,
      category: draft.category,
      icon: draft.icon,
      price: price as number,
      currency: draft.currency,
      billingCycle: draft.billingCycle,
      customInterval,
      startDate: draft.startDate,
      nextBillingDate: draft.nextBillingDate,
      trialEndDate,
      reminderEnabled: draft.reminderEnabled,
      reminderDaysBefore: draft.reminderDaysBefore,
      notes: draft.notes.trim(),
    },
  };
}

/* ───────────────────────────── Stored data ──────────────────────────── */

type Unknown = Record<string, unknown>;

const isObject = (value: unknown): value is Unknown =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function oneOf<T extends string | number>(options: readonly T[], value: unknown): value is T {
  return (options as readonly unknown[]).includes(value);
}

const isValidAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_PRICE;

const isTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

function readCustomInterval(value: unknown): CustomInterval | null {
  if (!isObject(value)) return null;
  const { count, unit } = value;
  if (
    typeof count !== 'number' ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > LIMITS.customCount ||
    !oneOf(INTERVAL_UNITS, unit)
  ) {
    return null;
  }
  return { count, unit };
}

function readIcon(value: unknown, category: Category): ServiceIconSpec {
  if (
    isObject(value) &&
    typeof value.glyph === 'string' &&
    typeof value.color === 'string' &&
    /^#[0-9a-f]{6}$/i.test(value.color)
  ) {
    return { glyph: value.glyph, color: value.color };
  }
  return { glyph: CATEGORY_DEFAULT_GLYPHS[category], color: DEFAULT_ICON.color };
}

function readHistory(value: unknown): PaymentRecord[] {
  if (!Array.isArray(value)) return [];
  const byDate = new Map<ISODate, PaymentRecord>();
  for (const item of value) {
    if (
      isObject(item) &&
      isISODate(item.date) &&
      isValidAmount(item.amount) &&
      oneOf(CURRENCY_CODES, item.currency)
    ) {
      byDate.set(item.date, {
        date: item.date,
        amount: item.amount,
        currency: item.currency,
        estimated: item.estimated === true,
      });
    }
  }
  return [...byDate.values()].sort((a, b) => compareDates(a.date, b.date));
}

/**
 * Accepts a record from disk or a backup. Essential fields must be correct;
 * optional ones fall back to safe defaults.
 */
export function validateRecord(
  input: unknown,
  now: string = new Date().toISOString(),
): { ok: true; value: Subscription } | { ok: false; reason: string } {
  const fail = (reason: string) => ({ ok: false as const, reason });
  if (!isObject(input)) return fail('Not an object');

  const { id, name, price, currency, billingCycle, startDate, nextBillingDate } = input;
  if (typeof id !== 'string' || !id.trim()) return fail('Missing id');
  if (typeof name !== 'string' || !name.trim() || name.trim().length > LIMITS.nameLength) {
    return fail('Missing or invalid name');
  }
  if (!isValidAmount(price)) return fail('Invalid price');
  if (!oneOf(CURRENCY_CODES, currency)) return fail('Unsupported currency');
  if (!oneOf(BILLING_CYCLES, billingCycle)) return fail('Unknown billing cycle');
  if (!isISODate(startDate)) return fail('Invalid start date');
  if (!isISODate(nextBillingDate)) return fail('Invalid next billing date');
  if (compareDates(nextBillingDate, startDate) < 0) {
    return fail('Next billing date is before the start date');
  }

  const customInterval =
    billingCycle === 'custom' ? readCustomInterval(input.customInterval) : null;
  if (billingCycle === 'custom' && !customInterval) return fail('Invalid custom interval');

  const category: Category = oneOf(CATEGORIES, input.category) ? input.category : 'Other';
  const status = input.status === undefined ? 'active' : input.status;
  if (!oneOf(SUBSCRIPTION_STATUSES, status)) return fail('Unknown status');

  const trialEndDate = isISODate(input.trialEndDate) ? input.trialEndDate : null;
  const interval = intervalFor({ billingCycle, customInterval });
  const storedAnchor = input.billingAnchorDate;
  const billingAnchorDate =
    isISODate(storedAnchor) && isOnSchedule(storedAnchor, interval, nextBillingDate)
      ? storedAnchor
      : resolveAnchor(trialEndDate ?? startDate, nextBillingDate, interval);

  return {
    ok: true,
    value: {
      id: id.trim(),
      name: name.trim(),
      category,
      icon: readIcon(input.icon, category),
      price,
      currency,
      billingCycle,
      customInterval,
      startDate,
      nextBillingDate,
      billingAnchorDate,
      trialEndDate,
      status,
      statusChangedDate: isISODate(input.statusChangedDate) ? input.statusChangedDate : null,
      reminderEnabled: input.reminderEnabled === true,
      reminderDaysBefore: oneOf(REMINDER_OPTIONS, input.reminderDaysBefore)
        ? input.reminderDaysBefore
        : DEFAULT_SETTINGS.defaultReminderDays,
      notes: typeof input.notes === 'string' ? input.notes.slice(0, LIMITS.notesLength) : '',
      history: readHistory(input.history),
      isDemo: input.isDemo === true,
      createdAt: isTimestamp(input.createdAt) ? input.createdAt : now,
      updatedAt: isTimestamp(input.updatedAt) ? input.updatedAt : now,
    },
  };
}

/**
 * Validates a list, dropping records that are broken or that duplicate an id or a
 * live name already seen.
 */
export function validateRecords(input: readonly unknown[]): {
  valid: Subscription[];
  rejected: { index: number; reason: string }[];
} {
  const valid: Subscription[] = [];
  const rejected: { index: number; reason: string }[] = [];
  const ids = new Set<string>();

  input.forEach((item, index) => {
    const result = validateRecord(item);
    if (!result.ok) {
      rejected.push({ index, reason: result.reason });
    } else if (ids.has(result.value.id)) {
      rejected.push({ index, reason: 'Duplicate id' });
    } else if (result.value.status !== 'cancelled' && findDuplicate(result.value.name, valid)) {
      rejected.push({ index, reason: `Duplicate subscription “${result.value.name}”` });
    } else {
      ids.add(result.value.id);
      valid.push(result.value);
    }
  });

  return { valid, rejected };
}

/** Settings are never fatal: any invalid field falls back to its default. */
export function sanitizeSettings(input: unknown): AppSettings {
  const source = isObject(input) ? input : {};
  const time = isObject(source.reminderTime) ? source.reminderTime : {};
  const inRange = (value: unknown, max: number): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;

  return {
    primaryCurrency: oneOf(CURRENCY_CODES, source.primaryCurrency)
      ? source.primaryCurrency
      : DEFAULT_SETTINGS.primaryCurrency,
    theme: oneOf(THEME_PREFERENCES, source.theme) ? source.theme : DEFAULT_SETTINGS.theme,
    notificationsEnabled:
      typeof source.notificationsEnabled === 'boolean'
        ? source.notificationsEnabled
        : DEFAULT_SETTINGS.notificationsEnabled,
    reminderTime:
      inRange(time.hour, 23) && inRange(time.minute, 59)
        ? { hour: time.hour, minute: time.minute }
        : DEFAULT_SETTINGS.reminderTime,
    defaultReminderDays: oneOf(REMINDER_OPTIONS, source.defaultReminderDays)
      ? source.defaultReminderDays
      : DEFAULT_SETTINGS.defaultReminderDays,
  };
}
