import { DEFAULT_SETTINGS } from '@/constants/defaults';
import { MAX_PENDING_REMINDERS, planReminders, remindersFor } from '@/utils/reminders';
import { todayISO } from '@/utils/date';

import { subscription } from './helpers/factory';

const NOW = new Date(2026, 10, 30, 8, 0);
const time = { hour: 9, minute: 0 };

describe('reminder planning', () => {
  it('fires the chosen number of days before each renewal, at the chosen time', () => {
    const [first, second] = remindersFor(subscription(), time, NOW);
    expect(first.renewalDate).toBe('2026-12-30');
    expect(todayISO(first.fireAt)).toBe('2026-12-27');
    expect([first.fireAt.getHours(), first.fireAt.getMinutes()]).toEqual([9, 0]);
    expect(first.title).toBe('Netflix renews in 3 days');
    expect(first.body).toContain('$15.99');
    expect(second.renewalDate).toBe('2027-01-30');
  });

  it.each([
    [0, '2026-12-30', 'renews today'],
    [1, '2026-12-29', 'renews tomorrow'],
    [7, '2026-12-23', 'renews in 7 days'],
  ] as const)('supports %i days before', (reminderDaysBefore, date, wording) => {
    const [first] = remindersFor(subscription({ reminderDaysBefore }), time, NOW);
    expect(todayISO(first.fireAt)).toBe(date);
    expect(first.title).toContain(wording);
  });

  it('skips reminder times that have already passed', () => {
    const dueSoon = subscription({
      startDate: '2026-11-01',
      nextBillingDate: '2026-12-01',
    });
    expect(remindersFor(dueSoon, time, NOW)[0].renewalDate).toBe('2027-01-01');
  });

  it('words the end of a free trial differently', () => {
    const trial = subscription({ trialEndDate: '2026-12-09', nextBillingDate: '2026-12-09' });
    const [first, second] = remindersFor(trial, time, NOW);
    expect(first.title).toBe('Netflix free trial ends in 3 days');
    expect(second.title).toBe('Netflix renews in 3 days');
  });

  it('schedules nothing for paused, cancelled or muted subscriptions', () => {
    const plan = planReminders(
      [
        subscription({}, { status: 'paused' }),
        subscription({}, { status: 'cancelled' }),
        subscription({ reminderEnabled: false }),
      ],
      DEFAULT_SETTINGS,
      NOW,
    );
    expect(plan).toEqual([]);
  });

  it('respects the global switch', () => {
    expect(
      planReminders([subscription()], { ...DEFAULT_SETTINGS, notificationsEnabled: false }, NOW),
    ).toEqual([]);
  });

  it('keeps the soonest reminders within the iOS limit', () => {
    const many = Array.from({ length: 20 }, (_, index) =>
      subscription({ name: `Plan ${index}`, billingCycle: 'weekly', nextBillingDate: '2026-12-07' }),
    );
    const plan = planReminders(many, DEFAULT_SETTINGS, NOW);
    expect(plan).toHaveLength(MAX_PENDING_REMINDERS);
    expect(new Set(plan.map((item) => item.identifier)).size).toBe(plan.length);
    expect(plan.every((item, i) => i === 0 || plan[i - 1].fireAt <= item.fireAt)).toBe(true);
  });
});
