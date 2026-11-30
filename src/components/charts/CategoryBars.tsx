/** Ranked horizontal bars: one hue, every value written out beside its bar. */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import type { CurrencyCode } from '@/types';
import type { CategorySpend } from '@/utils/analytics';
import { plural } from '@/utils/labels';
import { formatMoney } from '@/utils/money';

function Bar({ fraction }: { fraction: number }) {
  const { colors } = useTheme();
  const width = useSharedValue(0);

  useEffect(() => {
    width.set(withTiming(fraction, { duration: 500 }));
  }, [fraction, width]);

  const animated = useAnimatedStyle(() => ({ width: `${width.get() * 100}%` }));

  return (
    <View style={[styles.track, { backgroundColor: colors.fill }]}>
      <Animated.View style={[styles.fill, { backgroundColor: colors.chartPaid }, animated]} />
    </View>
  );
}

export function CategoryBars({
  data,
  currency,
}: {
  data: CategorySpend[];
  currency: CurrencyCode;
}) {
  // Scale to the largest category so differences stay visible.
  const largest = data[0]?.share || 1;

  return (
    <View style={styles.list}>
      {data.map((item) => {
        const percent = Math.round(item.share * 100);
        const shareText = percent < 1 ? '<1%' : `${percent}%`;
        return (
          <View
            key={item.category}
            style={styles.item}
            accessible
            accessibilityLabel={`${item.category}: ${formatMoney(item.monthly, currency)} per month, ${shareText}, ${plural(item.count, 'subscription')}`}
          >
            <View style={styles.line}>
              <AppText variant="subheadline" weight="600" numberOfLines={1} style={styles.grow}>
                {item.category}
              </AppText>
              <AppText variant="subheadline" tone="secondary" tabular>
                {shareText}
              </AppText>
              <AppText variant="subheadline" weight="600" tabular>
                {formatMoney(item.monthly, currency)}
              </AppText>
            </View>
            <Bar fraction={item.share / largest} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  item: { gap: 6 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  grow: { flex: 1 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  // Square at the baseline, rounded at the data end.
  fill: { height: 8, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
});
