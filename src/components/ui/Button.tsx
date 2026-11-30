import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export type ButtonVariant = 'primary' | 'tinted' | 'neutral' | 'destructive' | 'plain';

interface Props {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon: Icon,
  loading,
  disabled,
  compact,
  style,
  testID,
}: Props) {
  const { colors } = useTheme();
  const { background, foreground } = {
    primary: { background: colors.accentFill, foreground: colors.onAccent },
    tinted: { background: colors.accentSoft, foreground: colors.accent },
    neutral: { background: colors.surface, foreground: colors.text },
    destructive: { background: colors.dangerSoft, foreground: colors.danger },
    plain: { background: 'transparent', foreground: colors.accent },
  }[variant];
  const inactive = disabled || loading;

  return (
    <PressableScale
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={[
        styles.button,
        compact && styles.compact,
        { backgroundColor: background },
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {Icon ? <Icon size={19} color={foreground} strokeWidth={2.4} /> : null}
          <AppText
            variant={compact ? 'subheadline' : 'headline'}
            weight="600"
            style={{ color: foreground }}
            numberOfLines={1}
          >
            {label}
          </AppText>
        </>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 15,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  compact: { minHeight: 44, borderRadius: radius.md, paddingHorizontal: spacing.md },
  disabled: { opacity: 0.45 },
});
