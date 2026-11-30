import type { BillingCycle } from '@/types';
import {
  intervalFor,
  nextOccurrenceOnOrAfter,
  occurrencesBetween,
  occurrencesPerYear,
  resolveAnchor,
  suggestNextBillingDate,
} from '@/utils/billing';
import {
  addDays,
  addMonths,
  diffDays,
  greetingFor,
  isISODate,
  relativeDayLabel,
  todayISO,
} from '@/utils/date';

const cycle = (billingCycle: BillingCycle) => ({ billingCycle, customInterval: null });
const monthly = intervalFor(cycle('monthly'));

describe('calendar dates', () => {
  it('rejects dates that do not exist', () => {
    expect(isISODate('2028-02-29')).toBe(true);
    expect(isISODate('2026-02-29')).toBe(false);
    expect(isISODate('2026-13-01')).toBe(false);
    expect(isISODate('2026-1-01')).toBe(false);
    expect(isISODate(20261130)).toBe(false);
  });

  it('clamps month arithmetic to the end of shorter months', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
    expect(addMonths('2027-01-15', -2)).toBe('2026-11-15');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
  });

  it('counts whole days across years and daylight-saving changes', () => {
    expect(diffDays('2026-12-31', '2027-01-01')).toBe(1);
    expect(diffDays('2027-03-01', '2027-04-01')).toBe(31);
    expect(diffDays('2027-10-25', '2027-11-02')).toBe(8);
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('uses the local calendar day for "today"', () => {
    expect(todayISO(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30');
    expect(todayISO(new Date(2026, 11, 1, 0, 1))).toBe('2026-12-01');
  });

  it('describes days relative to today', () => {
    expect(relativeDayLabel('2026-11-30', '2026-11-30')).toBe('Today');
    expect(relativeDayLabel('2026-12-01', '2026-11-30')).toBe('Tomorrow');
    expect(relativeDayLabel('2026-12-05', '2026-11-30')).toBe('In 5 days');
    expect(relativeDayLabel('2026-11-27', '2026-11-30')).toBe('3 days ago');
  });

  it('greets by time of day', () => {
    expect(greetingFor(new Date(2026, 0, 1, 8))).toBe('Good morning');
    expect(greetingFor(new Date(2026, 0, 1, 13))).toBe('Good afternoon');
    expect(greetingFor(new Date(2026, 0, 1, 19))).toBe('Good evening');
    expect(greetingFor(new Date(2026, 0, 1, 2))).toBe('Good evening');
  });
});

describe('renewal schedules', () => {
  it('returns to the 31st after a short month instead of drifting', () => {
    expect(occurrencesBetween('2027-01-31', monthly, '2027-01-31', '2027-05-31')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
      '2027-05-31',
    ]);
  });

  it.each([
    ['weekly', '2026-12-07'],
    ['monthly', '2026-12-30'],
    ['quarterly', '2027-02-28'],
    ['semiannual', '2027-05-30'],
    ['yearly', '2027-11-30'],
  ] as const)('advances a %s plan to %s', (billingCycle, expected) => {
    expect(
      nextOccurrenceOnOrAfter('2026-11-30', intervalFor(cycle(billingCycle)), '2026-12-01'),
    ).toBe(expected);
  });

  it.each([
    [{ count: 10, unit: 'day' }, '2026-12-10', 36.5],
    [{ count: 2, unit: 'week' }, '2026-12-14', 26],
    [{ count: 2, unit: 'month' }, '2027-01-30', 6],
    [{ count: 2, unit: 'year' }, '2028-11-30', 0.5],
  ] as const)('handles a custom interval of %o', (customInterval, expected, perYear) => {
    const custom = { billingCycle: 'custom' as const, customInterval };
    expect(nextOccurrenceOnOrAfter('2026-11-30', intervalFor(custom), '2026-12-01')).toBe(expected);
    expect(occurrencesPerYear(custom)).toBeCloseTo(perYear);
  });

  it('refuses a custom cycle with no interval', () => {
    expect(() => intervalFor({ billingCycle: 'custom', customInterval: null })).toThrow();
  });

  it('jumps a long-dormant plan straight to the next date', () => {
    expect(nextOccurrenceOnOrAfter('2000-01-31', monthly, '2026-11-01')).toBe('2026-11-30');
    expect(
      nextOccurrenceOnOrAfter('2000-01-01', intervalFor(cycle('weekly')), '2026-11-30'),
    ).toBe('2026-12-05');
  });

  it('keeps the start date as anchor only when the chosen date is on its schedule', () => {
    expect(resolveAnchor('2027-01-31', '2027-02-28', monthly)).toBe('2027-01-31');
    expect(resolveAnchor('2027-01-31', '2027-02-15', monthly)).toBe('2027-02-15');
  });

  it('suggests the next renewal from the start date', () => {
    const suggest = (start: string, trial: string | null = null) =>
      suggestNextBillingDate(start, trial, cycle('monthly'), '2026-11-30');

    expect(suggest('2026-11-30')).toBe('2026-12-30'); // paid today
    expect(suggest('2026-12-10')).toBe('2026-12-10'); // not started yet
    expect(suggest('2026-10-30')).toBe('2026-11-30'); // due today
    expect(suggest('2026-01-15')).toBe('2026-12-15');
    expect(suggest('2026-11-20', '2026-12-04')).toBe('2026-12-04'); // trial running
    expect(suggest('2026-09-01', '2026-09-15')).toBe('2026-12-15'); // trial over
  });
});
