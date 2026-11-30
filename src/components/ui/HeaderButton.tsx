import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { AppText } from './AppText';

/** A navigation-bar button: an icon, or a text label such as "Save". */
export function HeaderButton({
  label,
  icon: Icon,
  onPress,
  emphasized,
  disabled,
  testID,
}: {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  emphasized?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => [styles.button, { opacity: disabled ? 0.4 : pressed ? 0.5 : 1 }]}
    >
      {Icon ? (
        <Icon size={24} color={colors.accent} strokeWidth={2.4} />
      ) : (
        <AppText
          tone="accent"
          weight={emphasized ? '700' : '400'}
          maxFontSizeMultiplier={1.3}
          numberOfLines={1}
        >
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 36,
    minHeight: 36,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
