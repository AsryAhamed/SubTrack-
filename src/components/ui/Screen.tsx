import type { ReactNode, Ref } from 'react';
import {
  ScrollView,
  StyleSheet,
  type ScrollViewInstance,
  type ScrollViewProps,
} from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { CONTENT_MAX_WIDTH, spacing } from '@/theme/tokens';

type Props = ScrollViewProps & { children: ReactNode; ref?: Ref<ScrollViewInstance> };

/**
 * The standard scrolling screen. Automatic content insets keep content clear of
 * the large-title header, tab bar and home indicator.
 */
export function Screen({ children, contentContainerStyle, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
});
