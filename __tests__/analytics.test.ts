import { buildDemoSubscriptions } from '@/constants/demo';
import { niceCeiling } from '@/components/charts/scale';
import { categoryBreakdown, monthlyTrend, mostExpensive, totalsByCurrency } from '@/utils/analytics';
import { DEFAULT_QUERY, filterAndSort } from '@/utils/filters';
import { monthGrid, paymentsInMonth, sumByCurrency, upcomingPayments } from '@/utils/upcoming';

import { TODAY, subscription } from './helpers/factory';

const netflix = subscription({ name: 'Netflix', price: 10 });
const office = subscription({
  name: 'Office',
  category: 'Productivity',
  price: 120,
  billingCycle: 'yearly',
  nextBillingDate: '2027-11-30',
});
const gym = subscription({
  name: 'Gym',
  category: 'Health & Fitness',
  price: 1000,
  currency: 'LKR',
  billingCycle: 'weekly',
  nextBillingDate: '2026-12-07',
});
const paused = subscription({ name: 'Paused', price: 50 }, { status: 'paused' });
const trial = subscription({
  name: 'Trial',
  price: 8,
  trialEndDate: '2026-12-09',
  nextBillingDate: '2026-12-09',
});
const all = [netflix, office, gym, paused, trial];

describe('totals', () => {
  it('totals each currency separately, primary first', () => {
    const [usd, lkr] = totalsByCurrency(all, TODAY, 'USD');
    expect(usd).toMatchObject({ currency: 'USD', count: 2, trialCount: 1, trialMonthly: 8 });
    expect(usd.monthly).toBeCloseTo(20);
    expect(usd.yearly).toBeCloseTo(240);
    expect(lkr.currency).toBe('LKR');
    expect(lkr.yearly).toBeCloseTo(52_000);
    expect(totalsByCurrency(all, TODAY, 'LKR')[0].currency).toBe('LKR');
  });

  it('counts a trial once it has ended', () => {
    expect(totalsByCurrency(all, '2026-12-09', 'USD')[0].monthly).toBeCloseTo(28);
  });

  it('is empty without subscriptions', () => {
    expect(totalsByCurrency([], TODAY, 'USD')).toEqual([]);
  });

  it('breaks spending down by category with shares', () => {
    const result = categoryBreakdown(all, 'USD', TODAY);
    expect(result.map((item) => item.category)).toEqual(['Entertainment', 'Productivity']);
    expect(result[0].share + result[1].share).toBeCloseTo(1);
  });

  it('ranks the most expensive by yearly cost', () => {
    expect(mostExpensive(all, 'USD', TODAY).map((sub) => sub.name)).toEqual(['Netflix', 'Office']);
  });
});

describe('monthly trend', () => {
  it('splits paid history from scheduled renewals', () => {
    const trend = monthlyTrend(all, 'USD', TODAY);
    expect(trend).toHaveLength(12);
    const current = trend[6];
    expect(current).toMatchObject({ monthKey: '2026-11', isCurrent: true, scheduled: 0 });
    // Netflix, Office and the paused plan were charged on their start date.
    expect(current.paid).toBe(180);
    // December: Netflix renews and the trial converts; paused plans do not.
    expect(trend[7].scheduled).toBe(18);
    expect(trend[0].total).toBe(0);
  });

  it('includes a yearly charge only in its renewal month', () => {
    const trend = monthlyTrend([office], 'USD', TODAY, { past: 0, future: 12 });
    expect(trend.filter((month) => month.scheduled > 0).map((month) => month.monthKey)).toEqual([
      '2027-11',
    ]);
  });

  it('chooses clean axis maximums', () => {
    expect(niceCeiling(0)).toBe(10);
    expect(niceCeiling(37)).toBe(40);
    expect(niceCeiling(180)).toBe(200);
    expect(niceCeiling(801)).toBe(1000);
  });
});

describe('upcoming payments', () => {
  it('repeats short cycles and skips inactive plans', () => {
    const payments = upcomingPayments(all, TODAY, '2026-12-30');
    expect(payments.filter((p) => p.subscription.name === 'Gym')).toHaveLength(4);
    expect(payments.some((p) => p.subscription.name === 'Paused')).toBe(false);
    expect(sumByCurrency(payments, 'USD')).toEqual([
      { currency: 'USD', amount: 18 },
      { currency: 'LKR', amount: 4000 },
    ]);
  });

  it('shows paid and scheduled payments in a month without double counting', () => {
    const november = paymentsInMonth([netflix], '2026-11-01', TODAY);
    expect(november).toHaveLength(1);
    expect(november[0].paid).toBe(true);
    expect(paymentsInMonth([netflix], '2026-12-01', TODAY)).toMatchObject([
      { date: '2026-12-30', paid: false },
    ]);
  });

  it('builds a Monday-first month grid', () => {
    const grid = monthGrid('2026-11-15');
    expect(grid[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(grid[0][6]).toBe('2026-11-01');
    expect(grid.flat().filter(Boolean)).toHaveLength(30);
    expect(grid.every((week) => week.length === 7)).toBe(true);
  });
});

describe('search, filter and sort', () => {
  const names = (patch: Partial<typeof DEFAULT_QUERY>) =>
    filterAndSort(all, { ...DEFAULT_QUERY, ...patch }, 'USD').map((sub) => sub.name);

  it('searches names, categories and notes', () => {
    expect(names({ search: 'net' })).toEqual(['Netflix']);
    expect(names({ search: 'fitness' })).toEqual(['Gym']);
    expect(names({ search: 'zzz' })).toEqual([]);
  });

  it('filters by status and category', () => {
    expect(names({ status: 'paused' })).toEqual(['Paused']);
    expect(names({ category: 'Productivity' })).toEqual(['Office']);
  });

  it('sorts by next payment with inactive plans last', () => {
    expect(names({})).toEqual(['Gym', 'Trial', 'Netflix', 'Office', 'Paused']);
  });

  it('compares prices within a currency, never across', () => {
    expect(names({ sort: 'priceHigh' })).toEqual(['Paused', 'Netflix', 'Office', 'Trial', 'Gym']);
    expect(names({ sort: 'name' })).toEqual(['Gym', 'Netflix', 'Office', 'Paused', 'Trial']);
  });
});

describe('sample data', () => {
  let id = 0;
  const demo = buildDemoSubscriptions(TODAY, new Date('2026-11-30T08:00:00Z'), () => `d${id++}`);

  it('contains the eight requested services, flagged as samples', () => {
    expect(demo.map((sub) => sub.name)).toEqual([
      'Netflix',
      'Spotify',
      'YouTube Premium',
      'iCloud',
      'ChatGPT',
      'Microsoft 365',
      'Google One',
      'Disney+',
    ]);
    expect(demo.every((sub) => sub.isDemo)).toBe(true);
  });

  it('is internally consistent on any date, including month ends', () => {
    for (const today of ['2026-11-30', '2027-02-28', '2027-03-31', '2028-02-29']) {
      for (const sub of buildDemoSubscriptions(today, new Date(), () => `d${id++}`)) {
        expect(sub.nextBillingDate >= today).toBe(true);
        expect(sub.startDate <= sub.nextBillingDate).toBe(true);
        expect(sub.history.every((record) => record.date <= today)).toBe(true);
      }
    }
  });
});
