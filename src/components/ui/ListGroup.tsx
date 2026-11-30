/** iOS-style inset grouped list: a rounded container with hairline-separated rows. */
import { Check, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET, spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { useCardStyle } from './Card';

export function ListGroup({
  children,
  separatorInset = spacing.md,
}: {
  children: ReactNode;
  separatorInset?: number;
}) {
  const card = useCardStyle();
  const { colors } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View style={card}>
      <View style={styles.clip}>
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 ? (
              <View
                style={[
                  styles.separator,
                  { backgroundColor: colors.separator, marginLeft: separatorInset },
                ]}
              />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** Trailing text. */
  value?: string;
  icon?: LucideIcon;
  /** Custom leading content, e.g. a service icon. */
  leading?: ReactNode;
  /** Custom trailing content, e.g. a switch. */
  accessory?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  checked?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  testID?: string;
}

export function ListRow({
  title,
  subtitle,
  value,
  icon: Icon,
  leading,
  accessory,
  onPress,
  chevron,
  checked,
  destructive,
  disabled,
  testID,
}: ListRowProps) {
  const { colors } = useTheme();
  const tint = destructive ? colors.danger : colors.accent;

  const content = (
    <>
      {leading}
      {Icon ? <Icon size={21} color={tint} strokeWidth={2} /> : null}
      <View style={styles.titles}>
        <AppText tone={destructive ? 'danger' : 'primary'}>{title}</AppText>
        {subtitle ? (
          <AppText variant="footnote" tone="secondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText tone="secondary" tabular align="right" style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {accessory}
      {checked ? <Check size={20} color={colors.accent} strokeWidth={2.6} /> : null}
      {chevron ? <ChevronRight size={18} color={colors.textSecondary} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View testID={testID} style={styles.row}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected: checked }}
      disabled={disabled}
      onPress={() => {
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.fill },
        disabled && styles.disabled,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  clip: { borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth },
  row: {
    minHeight: TOUCH_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  titles: { flex: 1, gap: 2 },
  value: { flexShrink: 1 },
  disabled: { opacity: 0.45 },
});
