import { router } from 'expo-router';
import { ChartColumn, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CategoryBars } from '@/components/charts/CategoryBars';
import { TrendChart } from '@/components/charts/TrendChart';
import { PAYMENT_ROW_INSET } from '@/components/subscriptions/PaymentRow';
import { ServiceIcon } from '@/components/subscriptions/ServiceIcon';
import { AppText } from '@/components/ui/AppText';
import { Card, Section } from '@/components/ui/Card';
import { ChipGroup } from '@/components/ui/ChipGroup';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Screen } from '@/components/ui/Screen';
import { useAppData } from '@/providers/AppDataProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import type { CurrencyCode } from '@/types';
import {
  categoryBreakdown,
  monthlyCost,
  monthlyTrend,
  mostExpensive,
  totalsByCurrency,
  yearlyCost,
} from '@/utils/analytics';
import { formatDayMonth } from '@/utils/date';
import { cycleLabel, plural } from '@/utils/labels';
import { formatMoney } from '@/utils/money';

const PAST_MONTHS = 6;
const FUTURE_MONTHS = 5;

export default function Analytics() {
  const { subscriptions, settings, today } = useAppData();
  const { colors } = useTheme();
  const [chosen, setChosen] = useState<CurrencyCode | null>(null);
  const [monthIndex, setMonthIndex] = useState(PAST_MONTHS);

  // Every currency with something to show, primary first.
  const totals = totalsByCurrency(subscriptions, today, settings.primaryCurrency);
  const withHistory = subscriptions.flatMap((sub) => sub.history.map((r) => r.currency));
  const currencies = [...new Set([...totals.map((t) => t.currency), ...withHistory])];

  if (currencies.length === 0) {
    return (
      <Screen>
        <EmptyState
          icon={ChartColumn}
          title="Nothing to chart yet"
          message="Spending, trends and your costliest subscriptions appear once you add some."
          action={{
            label: 'Add Subscription',
            icon: Plus,
            onPress: () => router.push('/subscription/new'),
          }}
        />
      </Screen>
    );
  }

  const currency = chosen && currencies.includes(chosen) ? chosen : currencies[0];
  const total = totals.find((item) => item.currency === currency);
  const trend = monthlyTrend(subscriptions, currency, today, {
    past: PAST_MONTHS,
    future: FUTURE_MONTHS,
  });
  const month = trend[monthIndex];
  const categories = categoryBreakdown(subscriptions, currency, today);
  const expensive = mostExpensive(subscriptions, currency, today);
  const hasEstimates = subscriptions.some((sub) =>
    sub.history.some((record) => record.estimated && record.currency === currency),
  );

  return (
    <Screen>
      <View style={styles.top}>
        {currencies.length > 1 ? (
          <ChipGroup
            testID="analytics-currency"
            accessibilityLabel="Currency"
            scroll
            options={currencies.map((value) => ({ value, label: value }))}
            value={currency}
            onChange={setChosen}
          />
        ) : null}
        <View style={styles.figures}>
          <Card style={styles.figure}>
            <AppText variant="subheadline" tone="secondary">
              Per month
            </AppText>
            <AppText
              testID="analytics-monthly"
              variant="title1"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatMoney(total?.monthly ?? 0, currency)}
            </AppText>
          </Card>
          <Card style={styles.figure}>
            <AppText variant="subheadline" tone="secondary">
              Per year
            </AppText>
            <AppText
              testID="analytics-yearly"
              variant="title1"
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatMoney(total?.yearly ?? 0, currency)}
            </AppText>
          </Card>
        </View>
        <AppText variant="footnote" tone="secondary" style={styles.note}>
          Averaged cost of {plural(total?.count ?? 0, 'active subscription')} in {currency}, free
          trials excluded. Currencies are never converted or added together.
        </AppText>
      </View>

      <Section
        title="Monthly spending"
        footer={`Paid months come from payment history${hasEstimates ? ', partly estimated from start dates' : ''}. Scheduled amounts assume today’s prices.`}
      >
        <Card style={styles.chartCard}>
          <TrendChart
            months={trend}
            currency={currency}
            selected={monthIndex}
            onSelect={setMonthIndex}
          />
          <View style={[styles.detail, { borderTopColor: colors.separator }]}>
            <View style={styles.detailHeader}>
              <AppText variant="headline" testID="trend-selected-month" style={styles.grow}>
                {month.longLabel}
              </AppText>
              <AppText variant="headline" tabular testID="trend-selected-total">
                {formatMoney(month.total, currency)}
              </AppText>
            </View>
            {month.payments.length === 0 ? (
              <AppText variant="subheadline" tone="secondary">
                No payments this month.
              </AppText>
            ) : (
              month.payments.map((payment) => (
                <View key={`${payment.subscriptionId}:${payment.date}`} style={styles.paymentLine}>
                  <AppText variant="subheadline" tone="secondary" tabular style={styles.day}>
                    {formatDayMonth(payment.date)}
                  </AppText>
                  <AppText variant="subheadline" numberOfLines={1} style={styles.grow}>
                    {payment.name}
                  </AppText>
                  {payment.kind === 'scheduled' ? (
                    <AppText variant="caption" tone="secondary">
                      Scheduled
                    </AppText>
                  ) : null}
                  <AppText variant="subheadline" tabular>
                    {formatMoney(payment.amount, currency)}
                  </AppText>
                </View>
              ))
            )}
          </View>
        </Card>
      </Section>

      {categories.length > 0 ? (
        <Section title="By category" footer="Average monthly cost and share of the total.">
          <Card>
            <CategoryBars data={categories} currency={currency} />
          </Card>
        </Section>
      ) : null}

      {expensive.length > 0 ? (
        <Section title="Most expensive" footer="Ranked by yearly cost.">
          <ListGroup separatorInset={PAYMENT_ROW_INSET}>
            {expensive.map((sub) => (
              <ListRow
                key={sub.id}
                testID={`expensive-${sub.name}`}
                leading={<ServiceIcon icon={sub.icon} name={sub.name} size={38} />}
                title={sub.name}
                subtitle={`${formatMoney(sub.price, sub.currency)} · ${cycleLabel(sub)}`}
                accessory={
                  <View style={styles.cost}>
                    <AppText variant="headline" tabular>
                      {formatMoney(yearlyCost(sub), currency)}
                    </AppText>
                    <AppText variant="footnote" tone="secondary" tabular>
                      {formatMoney(monthlyCost(sub), currency)} / mo
                    </AppText>
                  </View>
                }
                onPress={() =>
                  router.push({ pathname: '/subscription/[id]', params: { id: sub.id } })
                }
              />
            ))}
          </ListGroup>
        </Section>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: spacing.sm },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  figure: { flexGrow: 1, flexBasis: 150, padding: spacing.md, gap: spacing.xxs },
  note: { paddingHorizontal: spacing.xxs },
  chartCard: { padding: spacing.md, gap: spacing.md },
  detail: { gap: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
  detailHeader: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  paymentLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  day: { minWidth: 54 },
  grow: { flex: 1 },
  cost: { alignItems: 'flex-end' },
});
