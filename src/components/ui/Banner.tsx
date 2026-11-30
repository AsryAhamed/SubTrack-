import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

import { AppText } from './AppText';

export function Banner({
  icon: Icon,
  message,
  tone = 'accent',
  actionLabel,
  onAction,
}: {
  icon: LucideIcon;
  message: string;
  tone?: 'accent' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  const background = tone === 'warning' ? colors.warningSoft : colors.accentSoft;
  const foreground = tone === 'warning' ? colors.warning : colors.accent;

  return (
    <View style={[styles.banner, { backgroundColor: background }]}>
      <Icon size={20} color={foreground} />
      <AppText variant="footnote" style={styles.message}>
        {message}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onAction();
          }}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <AppText variant="subheadline" weight="700" tone={tone}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    minHeight: TOUCH_TARGET + 8,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  message: { flex: 1, paddingVertical: spacing.sm },
  action: { minHeight: TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: spacing.xs },
  pressed: { opacity: 0.5 },
});
