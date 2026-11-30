import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { AppText } from './AppText';

export function useCardStyle(): ViewStyle {
  const { colors, isDark } = useTheme();
  return {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    // Shadows read as smudges on black, so depth in dark mode is tonal only.
    boxShadow: isDark
      ? undefined
      : '0px 1px 2px rgba(23, 22, 48, 0.04), 0px 6px 18px rgba(23, 22, 48, 0.05)',
  };
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const card = useCardStyle();
  return <View style={[card, styles.card, style]}>{children}</View>;
}

/** A titled block of content, with an optional text action beside the title. */
export function Section({
  title,
  actionLabel,
  onAction,
  footer,
  children,
}: {
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  footer?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      {title ? (
        <View style={styles.header}>
          <AppText variant="title3" accessibilityRole="header" style={styles.title}>
            {title}
          </AppText>
          {actionLabel && onAction ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onAction();
              }}
              hitSlop={12}
              style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            >
              <AppText variant="subheadline" tone="accent" weight="600">
                {actionLabel}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
      {footer ? (
        <AppText variant="footnote" tone="secondary" style={styles.footer}>
          {footer}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg },
  section: { gap: spacing.sm },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.xxs,
  },
  title: { flexShrink: 1 },
  footer: { paddingHorizontal: spacing.xxs },
});
