import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import type { ISODate, Subscription } from '@/types';
import { isInTrial } from '@/utils/analytics';
import { STATUS_LABELS } from '@/utils/labels';

/** Status is always written out, so colour is never the only signal. */
export function StatusBadge({ subscription, today }: { subscription: Subscription; today: ISODate }) {
  const { colors } = useTheme();
  const trial = subscription.status === 'active' && isInTrial(subscription, today);
  const { background, foreground } = trial
    ? { background: colors.accentSoft, foreground: colors.accent }
    : {
        active: { background: colors.successSoft, foreground: colors.success },
        paused: { background: colors.warningSoft, foreground: colors.warning },
        cancelled: { background: colors.fill, foreground: colors.textSecondary },
      }[subscription.status];

  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <View style={[styles.dot, { backgroundColor: foreground }]} />
      <AppText variant="caption" weight="600" style={{ color: foreground }}>
        {trial ? 'Free trial' : STATUS_LABELS[subscription.status]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
