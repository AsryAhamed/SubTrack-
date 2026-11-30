import {
  applyEdit,
  cancelSubscription,
  pauseSubscription,
  resumeSubscription,
  rollForward,
} from '@/utils/subscriptionOps';

import { NOW, TODAY, subscription, values } from './helpers/factory';

const dates = (sub: { history: { date: string }[] }) => sub.history.map((record) => record.date);
const at = (today: string) => ({ today, now: NOW });

describe('creating', () => {
  it('logs today’s charge for a plan that starts today', () => {
    expect(dates(subscription())).toEqual(['2026-11-30']);
  });

  it('estimates earlier payments from the start date', () => {
    const sub = subscription({ startDate: '2026-08-15', nextBillingDate: '2026-12-15' });
    expect(dates(sub)).toEqual(['2026-08-15', '2026-09-15', '2026-10-15', '2026-11-15']);
    expect(sub.history.every((record) => record.estimated)).toBe(true);
  });

  it('records no payments during a free trial or before the start', () => {
    const trial = subscription({
      startDate: '2026-11-25',
      trialEndDate: '2026-12-09',
      nextBillingDate: '2026-12-09',
    });
    const future = subscription({ startDate: '2026-12-10', nextBillingDate: '2026-12-10' });
    expect(trial.history).toEqual([]);
    expect(future.history).toEqual([]);
  });
});

describe('rolling renewals forward', () => {
  const sub = subscription({ startDate: '2027-01-31', nextBillingDate: '2027-02-28' }, {}, '2027-02-01');

  it('leaves a renewal that is due today as upcoming', () => {
    expect(rollForward(sub, '2027-02-28')).toBe(sub);
  });

  it('logs each passed renewal and keeps month-end billing days', () => {
    const rolled = rollForward(sub, '2027-05-02');
    expect(rolled.nextBillingDate).toBe('2027-05-31');
    expect(dates(rolled)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
    expect(rolled.history.at(-1)?.estimated).toBe(false);
  });

  it('is safe to run twice', () => {
    const once = rollForward(sub, '2027-05-02');
    expect(rollForward(once, '2027-05-02')).toBe(once);
  });

  it('turns a finished trial into regular billing', () => {
    const trial = subscription({
      startDate: '2026-11-25',
      trialEndDate: '2026-12-09',
      nextBillingDate: '2026-12-09',
    });
    const rolled = rollForward(trial, '2026-12-10');
    expect(dates(rolled)).toEqual(['2026-12-09']);
    expect(rolled.nextBillingDate).toBe('2027-01-09');
  });

  it('does nothing to paused or cancelled subscriptions', () => {
    const paused = pauseSubscription(subscription(), at(TODAY));
    expect(rollForward(paused, '2028-01-01')).toBe(paused);
  });
});

describe('status changes', () => {
  it('pauses after logging what had already been charged', () => {
    const paused = pauseSubscription(subscription(), at('2027-01-05'));
    expect(paused.status).toBe('paused');
    expect(paused.statusChangedDate).toBe('2027-01-05');
    expect(dates(paused)).toEqual(['2026-11-30', '2026-12-30']);
  });

  it('resumes on schedule without charging the paused months', () => {
    const paused = pauseSubscription(subscription(), at('2026-12-01'));
    const resumed = resumeSubscription(paused, at('2027-04-02'));
    expect(resumed.status).toBe('active');
    expect(resumed.nextBillingDate).toBe('2027-04-30');
    expect(dates(resumed)).toEqual(['2026-11-30']);
  });

  it('does not schedule a second charge when paused and resumed on a payment day', () => {
    const paused = pauseSubscription(subscription(), at(TODAY));
    const resumed = resumeSubscription(paused, at(TODAY));
    expect(dates(resumed)).toEqual(['2026-11-30']);
    expect(resumed.nextBillingDate).toBe('2026-12-30');
  });

  it('cancels and can be reactivated', () => {
    const cancelled = cancelSubscription(subscription(), at('2026-12-01'));
    expect(cancelled.status).toBe('cancelled');
    expect(resumeSubscription(cancelled, at('2026-12-02')).status).toBe('active');
  });

  it('ignores actions that do not apply', () => {
    const active = subscription();
    expect(resumeSubscription(active, at(TODAY))).toBe(active);
    const cancelled = cancelSubscription(active, at(TODAY));
    expect(pauseSubscription(cancelled, at(TODAY))).toBe(cancelled);
    expect(cancelSubscription(cancelled, at(TODAY))).toBe(cancelled);
  });
});

describe('editing', () => {
  it('keeps the month-end anchor when only the price changes', () => {
    const sub = subscription(
      { startDate: '2027-01-31', nextBillingDate: '2027-02-28' },
      {},
      '2027-02-01',
    );
    const edited = applyEdit(
      sub,
      values({ startDate: '2027-01-31', nextBillingDate: '2027-02-28', price: 20 }),
      at('2027-02-01'),
    );
    expect(edited.billingAnchorDate).toBe('2027-01-31');
    expect(edited.history).toEqual(sub.history);
    expect(rollForward(edited, '2027-03-01').nextBillingDate).toBe('2027-03-31');
  });

  it('rebuilds estimated history when the schedule is corrected', () => {
    const edited = applyEdit(
      subscription(),
      values({ startDate: '2026-09-30', nextBillingDate: '2026-12-30' }),
      at(TODAY),
    );
    expect(dates(edited)).toEqual(['2026-09-30', '2026-10-30', '2026-11-30']);
  });

  it('preserves recorded payments when the schedule changes', () => {
    const rolled = rollForward(subscription(), '2027-01-02');
    const edited = applyEdit(
      rolled,
      values({ billingCycle: 'yearly', nextBillingDate: '2027-06-01' }),
      at('2027-01-02'),
    );
    expect(dates(edited)).toEqual(['2026-11-30', '2026-12-30']);
    expect(edited.billingAnchorDate).toBe('2027-06-01');
  });

  it('makes edited sample data the user’s own', () => {
    const demo = subscription({}, { isDemo: true });
    expect(applyEdit(demo, values({ price: 1 }), at(TODAY)).isDemo).toBe(false);
  });
});
