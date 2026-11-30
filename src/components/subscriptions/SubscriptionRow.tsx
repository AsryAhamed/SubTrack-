import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useCardStyle } from '@/components/ui/Card';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import type { ISODate, Subscription } from '@/types';
import { isInTrial } from '@/utils/analytics';
import { diffDays, formatDateFriendly, formatDayMonth, relativeDayLabel } from '@/utils/date';
import { cycleLabel, STATUS_LABELS } from '@/utils/labels';
import { formatMoney } from '@/utils/money';

import { ServiceIcon } from './ServiceIcon';
import { StatusBadge } from './StatusBadge';

/** "Renews in 4 days", "Renews Sat, 12 Dec", or when an inactive plan stopped. */
function scheduleText(sub: Subscription, today: ISODate): string {
  if (sub.status !== 'active') {
    return sub.statusChangedDate
      ? `Since ${formatDayMonth(sub.statusChangedDate)}`
      : 'Not scheduled';
  }
  const verb = isInTrial(sub, today) ? 'First charge' : 'Renews';
  return diffDays(today, sub.nextBillingDate) <= 7
    ? `${verb} ${relativeDayLabel(sub.nextBillingDate, today).toLowerCase()}`
    : `${verb} ${formatDateFriendly(sub.nextBillingDate, today)}`;
}

export function SubscriptionRow({
  subscription,
  today,
  onPress,
}: {
  subscription: Subscription;
  today: ISODate;
  onPress: () => void;
}) {
  const card = useCardStyle();
  const { colors } = useTheme();
  const price = formatMoney(subscription.price, subscription.currency);
  const frequency = cycleLabel(subscription);
  const schedule = scheduleText(subscription, today);

  return (
    <Pressable
      testID={`subscription-row-${subscription.name}`}
      accessibilityRole="button"
      accessibilityLabel={[
        subscription.name,
        subscription.category,
        `${price}, ${frequency}`,
        STATUS_LABELS[subscription.status],
        schedule,
      ].join(', ')}
      onPress={() => {
        onPress();
      }}
      style={({ pressed }) => [card, styles.row, pressed && { backgroundColor: colors.fill }]}
    >
      <View style={subscription.status !== 'active' && styles.inactive}>
        <ServiceIcon icon={subscription.icon} name={subscription.name} />
      </View>
      <View style={styles.body}>
        <View style={styles.line}>
          <AppText variant="headline" numberOfLines={1} style={styles.grow}>
            {subscription.name}
          </AppText>
          <AppText variant="headline" tabular>
            {price}
          </AppText>
        </View>
        <AppText variant="footnote" tone="secondary" numberOfLines={1}>
          {subscription.category} · {frequency}
        </AppText>
        <View style={styles.footer}>
          <StatusBadge subscription={subscription} today={today} />
          <AppText
            variant="footnote"
            tone="secondary"
            tabular
            numberOfLines={1}
            style={styles.schedule}
          >
            {schedule}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  inactive: { opacity: 0.5 },
  body: { flex: 1, gap: 2 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  grow: { flex: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 6 },
  schedule: { flex: 1, textAlign: 'right' },
});
