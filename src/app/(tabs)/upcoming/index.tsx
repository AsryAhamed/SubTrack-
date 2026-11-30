import { router } from 'expo-router';
import { CalendarCheck, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PAYMENT_ROW_INSET, PaymentRow } from '@/components/subscriptions/PaymentRow';
import { AppText } from '@/components/ui/AppText';
import { Card, Section } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListGroup } from '@/components/ui/ListGroup';
import { Screen } from '@/components/ui/Screen';
import { Segmented } from '@/components/ui/Segmented';
import { MonthCalendar } from '@/components/upcoming/MonthCalendar';
import { useAppData } from '@/providers/AppDataProvider';
import { spacing } from '@/theme/tokens';
import type { ISODate } from '@/types';
import {
  addDays,
  addMonths,
  formatDateFriendly,
  formatDateLong,
  formatMonthYear,
  monthKeyOf,
  startOfMonth,
} from '@/utils/date';
import { plural } from '@/utils/labels';
import { formatMoney } from '@/utils/money';
import {
  groupByDate,
  paymentsInMonth,
  sumByCurrency,
  upcomingPayments,
  type Payment,
} from '@/utils/upcoming';

type Range = 'today' | 'week' | 'month' | 'calendar';

const RANGES: { value: Range; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: '7 days' },
  { value: 'month', label: '30 days' },
  { value: 'calendar', label: 'Calendar' },
];

const WINDOWS = {
  today: { days: 0, title: 'Due today', empty: 'Nothing is due today.' },
  week: { days: 7, title: 'Next 7 days', empty: 'Nothing is due in the next 7 days.' },
  month: { days: 30, title: 'Next 30 days', empty: 'Nothing is due in the next 30 days.' },
};

export default function Upcoming() {
  const { subscriptions } = useAppData();
  const [range, setRange] = useState<Range>('week');

  return (
    <Screen contentContainerStyle={styles.content}>
      <Segmented testID="upcoming-range" options={RANGES} value={range} onChange={setRange} />
      {subscriptions.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No renewals to show"
          message="Add a subscription and its payment dates appear here."
          action={{
            label: 'Add Subscription',
            icon: Plus,
            onPress: () => router.push('/subscription/new'),
          }}
        />
      ) : range === 'calendar' ? (
        <CalendarView />
      ) : (
        <ListView range={range} />
      )}
    </Screen>
  );
}

function Totals({ title, payments }: { title: string; payments: Payment[] }) {
  const { settings } = useAppData();
  const sums = sumByCurrency(payments, settings.primaryCurrency);

  return (
    <Card style={styles.totals}>
      <AppText variant="subheadline" tone="secondary">
        {title} · {plural(payments.length, 'payment')}
      </AppText>
      {sums.map((sum) => (
        <AppText
          key={sum.currency}
          testID={`total-${sum.currency}`}
          variant="title1"
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatMoney(sum.amount, sum.currency)}
        </AppText>
      ))}
    </Card>
  );
}

function ListView({ range }: { range: Exclude<Range, 'calendar'> }) {
  const { subscriptions, today } = useAppData();
  const { days, title, empty } = WINDOWS[range];
  const payments = upcomingPayments(subscriptions, today, addDays(today, days));

  if (payments.length === 0) {
    const next = upcomingPayments(subscriptions, today, addDays(today, 800))[0];
    return (
      <EmptyState
        icon={CalendarCheck}
        title={empty}
        message={
          next
            ? `Next up: ${next.subscription.name}, ${formatDateFriendly(next.date, today)}.`
            : 'No active subscription has a payment scheduled.'
        }
      />
    );
  }

  return (
    <>
      <Totals title={title} payments={payments} />
      {groupByDate(payments).map((group) => {
        const label =
          group.date === today
            ? 'Today'
            : group.date === addDays(today, 1)
              ? 'Tomorrow'
              : formatDateFriendly(group.date, today);
        return (
          <Section key={group.date} title={label}>
            <ListGroup separatorInset={PAYMENT_ROW_INSET}>
              {group.items.map((payment) => (
                <PaymentRow key={payment.key} payment={payment} today={today} />
              ))}
            </ListGroup>
          </Section>
        );
      })}
    </>
  );
}

function CalendarView() {
  const { subscriptions, today } = useAppData();
  const [month, setMonth] = useState<ISODate>(() => startOfMonth(today));
  const [selected, setSelected] = useState<ISODate | null>(today);
  const payments = paymentsInMonth(subscriptions, month, today);
  const dayPayments = payments.filter((payment) => payment.date === selected);
  const viewingThisMonth = monthKeyOf(month) === monthKeyOf(today);

  const step = (months: -1 | 1) => {
    const next = addMonths(month, months);
    setMonth(next);
    setSelected(monthKeyOf(next) === monthKeyOf(today) ? today : null);
  };

  return (
    <>
      <MonthCalendar
        month={month}
        payments={payments}
        today={today}
        selected={selected}
        onSelect={setSelected}
        onStep={step}
      />
      <Section
        title={selected ? formatDateLong(selected) : 'Choose a day'}
        actionLabel={viewingThisMonth && selected === today ? undefined : 'Today'}
        onAction={() => {
          setMonth(startOfMonth(today));
          setSelected(today);
        }}
      >
        {dayPayments.length > 0 ? (
          <ListGroup separatorInset={PAYMENT_ROW_INSET}>
            {dayPayments.map((payment) => (
              <PaymentRow key={payment.key} payment={payment} today={today} />
            ))}
          </ListGroup>
        ) : (
          <Card>
            <AppText tone="secondary">
              {selected ? 'No payments on this day.' : 'Tap a day to see its payments.'}
            </AppText>
          </Card>
        )}
      </Section>
      <View>
        {payments.length > 0 ? (
          <Totals title={`All of ${formatMonthYear(month)}`} payments={payments} />
        ) : (
          <AppText variant="footnote" tone="secondary" align="center">
            No payments in {formatMonthYear(month)}.
          </AppText>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  totals: { gap: spacing.xxs },
});
