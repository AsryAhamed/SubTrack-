import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { applyDraftChange, emptyDraft } from '@/utils/formModel';
import { formatMoney, parsePrice } from '@/utils/money';
import {
  findDuplicate,
  sanitizeSettings,
  validateDraft,
  validateRecord,
  validateRecords,
  type SubscriptionDraft,
} from '@/utils/validation';

import { TODAY, subscription } from './helpers/factory';

const draft = (patch: Partial<SubscriptionDraft> = {}): SubscriptionDraft => ({
  ...emptyDraft(TODAY, DEFAULT_SETTINGS),
  name: 'Netflix',
  price: '15.99',
  ...patch,
});

const errorsFor = (patch: Partial<SubscriptionDraft>, existing = [subscription({ name: 'Hulu' })]) => {
  const result = validateDraft(draft(patch), { today: TODAY, subscriptions: existing });
  return result.ok ? {} : result.errors;
};

describe('money', () => {
  it('parses common ways of typing a price', () => {
    expect(parsePrice('15.99')).toBe(15.99);
    expect(parsePrice('15,99')).toBe(15.99);
    expect(parsePrice('1,500')).toBe(1500);
    expect(parsePrice('1,50,000.50')).toBe(150000.5);
    expect(parsePrice(' 7 ')).toBe(7);
    expect(parsePrice('12.999')).toBeNull();
    expect(parsePrice('-4')).toBeNull();
    expect(parsePrice('abc')).toBeNull();
    expect(parsePrice('')).toBeNull();
  });

  it('formats each currency consistently', () => {
    expect(formatMoney(1234.5, 'USD')).toBe('$1,234.50');
    expect(formatMoney(1500, 'LKR')).toBe('Rs 1,500.00');
    expect(formatMoney(1234567.8, 'INR')).toBe('₹12,34,567.80');
    expect(formatMoney(1.005, 'EUR')).toBe('€1.01');
    expect(formatMoney(0, 'AED')).toBe('AED 0.00');
  });
});

describe('form validation', () => {
  it('accepts a sensible draft and trims it', () => {
    const result = validateDraft(draft({ name: '  Netflix   Family ', notes: ' hi ' }), {
      today: TODAY,
      subscriptions: [],
    });
    expect(result).toMatchObject({
      ok: true,
      values: { name: 'Netflix Family', price: 15.99, notes: 'hi', trialEndDate: null },
    });
  });

  it('explains what is missing or wrong', () => {
    expect(errorsFor({ name: '  ' }).name).toMatch(/Enter a name/);
    expect(errorsFor({ price: '' }).price).toMatch(/Enter the price/);
    expect(errorsFor({ price: '0' }).price).toMatch(/more than zero/);
    expect(errorsFor({ price: '1.234' }).price).toMatch(/two decimals/);
    expect(errorsFor({ billingCycle: 'custom', customCount: '0' }).customCount).toBeDefined();
    expect(errorsFor({ billingCycle: 'custom', customCount: '1.5' }).customCount).toBeDefined();
    expect(errorsFor({ nextBillingDate: '2026-11-01' }).nextBillingDate).toBeDefined();
    expect(
      errorsFor({ startDate: '2026-10-01', nextBillingDate: '2026-11-01' }).nextBillingDate,
    ).toMatch(/in the past/);
    expect(errorsFor({ hasTrial: true, trialEndDate: '2026-11-01' }).trialEndDate).toBeDefined();
    expect(
      errorsFor({ hasTrial: true, trialEndDate: '2027-02-01' }).nextBillingDate,
    ).toMatch(/before the trial ends/);
  });

  it('blocks a second live subscription with the same name', () => {
    const live = [subscription({ name: 'netflix' })];
    expect(errorsFor({ name: ' NetFlix ' }, live).name).toMatch(/already track/);
  });

  it('allows re-subscribing after cancelling', () => {
    const cancelled = [subscription({}, { status: 'cancelled' })];
    expect(errorsFor({}, cancelled)).toEqual({});
    expect(findDuplicate('Netflix', cancelled)).toBeUndefined();
  });

  it('does not treat the edited subscription as its own duplicate', () => {
    const existing = subscription();
    const result = validateDraft(draft(), {
      today: TODAY,
      subscriptions: [existing],
      existing,
    });
    expect(result.ok).toBe(true);
  });
});

describe('form behaviour', () => {
  const change = (from: SubscriptionDraft, patch: Partial<SubscriptionDraft>, manual = false) =>
    applyDraftChange(from, patch, { today: TODAY, nextIsManual: manual });

  it('recalculates the next renewal as the schedule changes', () => {
    expect(change(draft(), { billingCycle: 'yearly' }).nextBillingDate).toBe('2027-11-30');
    expect(change(draft(), { startDate: '2026-11-10' }).nextBillingDate).toBe('2026-12-10');
  });

  it('respects a renewal date the user chose', () => {
    const chosen = draft({ nextBillingDate: '2026-12-05' });
    expect(change(chosen, { billingCycle: 'yearly' }, true).nextBillingDate).toBe('2026-12-05');
  });

  it('charges on the day a trial ends, even after a manual date', () => {
    const next = change(draft(), { hasTrial: true }, true);
    expect(next.nextBillingDate).toBe(next.trialEndDate);
  });

  it('never leaves a trial ending before the start', () => {
    const next = change(draft({ hasTrial: true }), { startDate: '2027-03-01' });
    expect(next.trialEndDate).toBe('2027-03-15');
    expect(next.nextBillingDate).toBe('2027-03-15');
  });
});

describe('stored data', () => {
  const spec = {
    id: 'unique-id',
    name: 'Netflix',
    category: 'Entertainment',
    price: 15.99,
    currency: 'USD',
    billingCycle: 'monthly',
    startDate: '2026-11-30',
    nextBillingDate: '2026-12-30',
    status: 'active',
    reminderEnabled: true,
    reminderDaysBefore: 3,
    notes: '',
  };

  it('accepts the documented record shape and fills in the rest', () => {
    const result = validateRecord(spec);
    expect(result).toMatchObject({
      ok: true,
      value: { billingAnchorDate: '2026-11-30', history: [], trialEndDate: null, isDemo: false },
    });
  });

  it.each([
    { price: -1 },
    { price: '15.99' },
    { currency: 'JPY' },
    { billingCycle: 'daily' },
    { billingCycle: 'custom' },
    { startDate: '2026-02-30' },
    { nextBillingDate: '2026-01-01' },
    { status: 'deleted' },
    { name: '' },
    { id: '' },
  ])('rejects %o', (patch) => {
    expect(validateRecord({ ...spec, ...patch }).ok).toBe(false);
  });

  it('drops repeated ids and repeated live names', () => {
    const { valid, rejected } = validateRecords([
      spec,
      spec,
      { ...spec, id: 'other' },
      { ...spec, id: 'old', status: 'cancelled' },
    ]);
    expect(valid.map((sub) => sub.id)).toEqual(['unique-id', 'old']);
    expect(rejected).toHaveLength(2);
  });

  it('repairs invalid settings field by field', () => {
    expect(
      sanitizeSettings({ primaryCurrency: 'LKR', theme: 'neon', reminderTime: { hour: 30 } }),
    ).toEqual({ ...DEFAULT_SETTINGS, primaryCurrency: 'LKR' });
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
});
