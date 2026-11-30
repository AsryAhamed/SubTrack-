import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Button } from './Button';

interface Action {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  testID?: string;
}

export function EmptyState({
  icon: Icon,
  artwork,
  title,
  message,
  action,
  secondaryAction,
}: {
  icon?: LucideIcon;
  /** Replaces the icon with a custom illustration. */
  artwork?: ReactNode;
  title: string;
  message: string;
  action?: Action;
  secondaryAction?: Action;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      {artwork ??
        (Icon ? (
          <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
            <Icon size={30} color={colors.accent} strokeWidth={1.8} />
          </View>
        ) : null)}
      <View style={styles.text}>
        <AppText variant="title2" align="center" accessibilityRole="header">
          {title}
        </AppText>
        <AppText variant="callout" tone="secondary" align="center">
          {message}
        </AppText>
      </View>
      {action || secondaryAction ? (
        <View style={styles.actions}>
          {action ? <Button {...action} /> : null}
          {secondaryAction ? <Button variant="plain" {...secondaryAction} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xxl,
  },
  badge: {
    width: 68,
    height: 68,
    borderRadius: 22,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: spacing.xs, maxWidth: 340 },
  actions: { alignSelf: 'stretch', gap: spacing.xs, maxWidth: 360, width: '100%', margin: 'auto' },
});
