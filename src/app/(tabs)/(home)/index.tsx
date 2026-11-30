import { router, Stack } from 'expo-router';
import { FlaskConical, Plus, TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { CategoryBars } from '@/components/charts/CategoryBars';
import { SpendSummary } from '@/components/dashboard/SpendSummary';
import { Welcome } from '@/components/dashboard/Welcome';
import { PAYMENT_ROW_INSET, PaymentRow } from '@/components/subscriptions/PaymentRow';
import { ServiceIcon } from '@/components/subscriptions/ServiceIcon';
import { AppText } from '@/components/ui/AppText';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card, Section } from '@/components/ui/Card';
import { HeaderButton } from '@/components/ui/HeaderButton';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Screen } from '@/components/ui/Screen';
import { useDemoData } from '@/hooks/useDemoData';
import { useAppData } from '@/providers/AppDataProvider';
import { spacing } from '@/theme/tokens';
import { categoryBreakdown, isInTrial, totalsByCurrency } from '@/utils/analytics';
import {
  addDays,
  formatDateFriendly,
  formatDateLong,
  greetingFor,
  todayISO,
} from '@/utils/date';
import { plural } from '@/utils/labels';
import { formatMoney } from '@/utils/money';
import { upcomingPayments } from '@/utils/upcoming';

const UPCOMING_SHOWN = 4;

export default function Dashboard() {
  const { subscriptions, settings, today, now, skippedRecords, dismissSkippedNotice } =
    useAppData();
  const demo = useDemoData();
  const add = () => router.push('/subscription/new');

  const header = (
    <Stack.Screen
      options={{
        title: greetingFor(now),
        headerRight: () => (
          <HeaderButton testID="home-add" label="Add subscription" icon={Plus} onPress={add} />
        ),
      }}
    />
  );

  const notice =
    skippedRecords > 0 ? (
      <Banner
        icon={TriangleAlert}
        tone="warning"
        message={`${plural(skippedRecords, 'record')} couldn’t be read and ${skippedRecords === 1 ? 'was' : 'were'} set aside.`}
        actionLabel="OK"
        onAction={dismissSkippedNotice}
      />
    ) : null;

  if (subscriptions.length === 0) {
    return (
      <>
        {header}
        <Screen>
          {notice}
          <Welcome onAdd={add} onLoadDemo={demo.load} loadingDemo={demo.busy} />
        </Screen>
      </>
    );
  }

  const totals = totalsByCurrency(subscriptions, today, settings.primaryCurrency);
  const active = subscriptions.filter((sub) => sub.status === 'active');
  const thisWeek = upcomingPayments(subscriptions, today, addDays(today, 7));
  const upcoming = upcomingPayments(subscriptions, today, addDays(today, 30));
  const breakdownCurrency = totals.find((total) => total.count > 0)?.currency;
  const breakdown = breakdownCurrency
    ? categoryBreakdown(subscriptions, breakdownCurrency, today)
    : [];
  const recent = [...subscriptions]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);

  return (
    <>
      {header}
      <Screen>
        <View style={styles.top}>
          <AppText variant="subheadline" tone="secondary" style={styles.date}>
            {formatDateLong(today)}
          </AppText>
          {notice}
          {demo.demoCount > 0 ? (
            <Banner
              icon={FlaskConical}
              message="You’re viewing sample data."
              actionLabel="Remove"
              onAction={demo.remove}
            />
          ) : null}
          <SpendSummary
            totals={totals}
            stats={[
              { label: 'Active', value: active.length },
              { label: 'Due in 7 days', value: thisWeek.length },
              {
                label: 'Free trials',
                value: active.filter((sub) => isInTrial(sub, today)).length,
              },
            ]}
          />
          <Button testID="home-add-button" label="Add Subscription" icon={Plus} onPress={add} />
        </View>

        <Section
          title="Upcoming payments"
          actionLabel="See all"
          onAction={() => router.push('/upcoming')}
        >
          {upcoming.length > 0 ? (
            <ListGroup separatorInset={PAYMENT_ROW_INSET}>
              {upcoming.slice(0, UPCOMING_SHOWN).map((payment) => (
                <PaymentRow key={payment.key} payment={payment} today={today} showDate />
              ))}
            </ListGroup>
          ) : (
            <Card>
              <AppText tone="secondary">Nothing is due in the next 30 days.</AppText>
            </Card>
          )}
        </Section>

        {breakdownCurrency ? (
          <Section
            title="Spending by category"
            actionLabel="Analytics"
            onAction={() => router.push('/analytics')}
            footer={`Monthly cost in ${breakdownCurrency}.${totals.length > 1 ? ' Other currencies are in Analytics.' : ''}`}
          >
            <Card>
              <CategoryBars data={breakdown.slice(0, 4)} currency={breakdownCurrency} />
            </Card>
          </Section>
        ) : null}

        <Section
          title="Recently added"
          actionLabel="All subscriptions"
          onAction={() => router.push('/subscriptions')}
        >
          <ListGroup separatorInset={PAYMENT_ROW_INSET}>
            {recent.map((sub) => (
              <ListRow
                key={sub.id}
                testID={`recent-${sub.name}`}
                leading={<ServiceIcon icon={sub.icon} name={sub.name} size={38} />}
                title={sub.name}
                subtitle={`Added ${formatDateFriendly(todayISO(new Date(sub.createdAt)), today)}`}
                value={formatMoney(sub.price, sub.currency)}
                onPress={() =>
                  router.push({ pathname: '/subscription/[id]', params: { id: sub.id } })
                }
              />
            ))}
          </ListGroup>
        </Section>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  top: { gap: spacing.md },
  date: { paddingHorizontal: spacing.xxs, marginBottom: -spacing.xxs },
});
