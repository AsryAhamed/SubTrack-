/** Recurring spend, one line of figures per currency, never converted or mixed. */
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useCardStyle } from '@/components/ui/Card';
import { CURRENCIES } from '@/constants/currencies';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import type { CurrencyTotal } from '@/utils/analytics';
import { formatMoney } from '@/utils/money';

interface Stat {
  label: string;
  value: number;
}

export function SpendSummary({ totals, stats }: { totals: CurrencyTotal[]; stats: Stat[] }) {
  const card = useCardStyle();
  const { colors } = useTheme();
  const [main, ...others] = totals;
  const trials = totals.filter((total) => total.trialCount > 0);
  const hairline = { backgroundColor: colors.separator };

  return (
    <View style={[card, styles.card]}>
      {main ? (
        <View
          testID="summary-primary"
          accessible
          accessibilityLabel={`${formatMoney(main.monthly, main.currency)} per month, ${formatMoney(main.yearly, main.currency)} per year in ${CURRENCIES[main.currency].name}`}
        >
          <AppText variant="subheadline" tone="secondary">
            Monthly spend
          </AppText>
          <AppText
            testID="summary-monthly"
            variant="display"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatMoney(main.monthly, main.currency)}
          </AppText>
          <AppText variant="callout" tone="secondary">
            <AppText testID="summary-yearly" variant="callout" weight="700">
              {formatMoney(main.yearly, main.currency)}
            </AppText>{' '}
            per year
          </AppText>
        </View>
      ) : (
        <AppText tone="secondary">No active subscriptions, so nothing is recurring right now.</AppText>
      )}

      {others.length > 0 ? (
        <View style={styles.others}>
          {others.map((total) => (
            <View
              key={total.currency}
              testID={`summary-${total.currency}`}
              style={styles.otherRow}
              accessible
              accessibilityLabel={`${formatMoney(total.monthly, total.currency)} per month, ${formatMoney(total.yearly, total.currency)} per year in ${CURRENCIES[total.currency].name}`}
            >
              <AppText variant="headline" tabular style={styles.grow}>
                {formatMoney(total.monthly, total.currency)}
                <AppText variant="footnote" tone="secondary">
                  {' '}
                  / mo
                </AppText>
              </AppText>
              <AppText variant="subheadline" tone="secondary" tabular>
                {formatMoney(total.yearly, total.currency)} / yr
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      {trials.length > 0 ? (
        <AppText variant="footnote" tone="accent" weight="600">
          After free trials end:{' '}
          {trials
            .map((total) => `+${formatMoney(total.trialMonthly, total.currency)} / mo`)
            .join(', ')}
        </AppText>
      ) : null}

      <View style={[styles.rule, hairline]} />
      <View style={styles.stats}>
        {stats.map((stat) => (
          <View
            key={stat.label}
            style={styles.stat}
            accessible
            accessibilityLabel={`${stat.value} ${stat.label}`}
          >
            <AppText variant="title2" tabular testID={`stat-${stat.label}`}>
              {stat.value}
            </AppText>
            <AppText variant="footnote" tone="secondary" numberOfLines={2}>
              {stat.label}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.md },
  grow: { flex: 1 },
  others: { gap: spacing.xs },
  otherRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  rule: { height: StyleSheet.hairlineWidth },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1 },
});
