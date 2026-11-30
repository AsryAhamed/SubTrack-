import type { LucideIcon } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { AppText } from './AppText';

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

interface Props<T extends string | number> {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Scroll sideways in one line instead of wrapping. */
  scroll?: boolean;
  /** Chips sit on a card rather than on the screen background. */
  onSurface?: boolean;
  accessibilityLabel: string;
  testID?: string;
}

/** Single-choice pills, for sets too large for a segmented control. */
export function ChipGroup<T extends string | number>({
  options,
  value,
  onChange,
  scroll,
  onSurface,
  accessibilityLabel,
  testID,
}: Props<T>) {
  const { colors } = useTheme();

  const chips = options.map((option) => {
    const selected = option.value === value;
    const foreground = selected ? colors.onAccent : colors.text;
    const Icon = option.icon;
    return (
      <Pressable
        key={option.value}
        testID={testID ? `${testID}-${option.value}` : undefined}
        accessibilityRole="radio"
        accessibilityLabel={option.label}
        accessibilityState={{ checked: selected }}
        hitSlop={{ top: 4, bottom: 4 }}
        onPress={() => {
          if (selected) return;
          haptics.selection();
          onChange(option.value);
        }}
        style={({ pressed }) => [
          styles.chip,
          {
            backgroundColor: selected
              ? colors.accentFill
              : onSurface
                ? colors.fill
                : colors.surface,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        {Icon ? <Icon size={16} color={foreground} /> : null}
        <AppText variant="subheadline" weight="600" style={{ color: foreground }}>
          {option.label}
        </AppText>
      </Pressable>
    );
  });

  if (scroll) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        style={styles.bleed}
        contentContainerStyle={styles.scrollContent}
      >
        {chips}
      </ScrollView>
    );
  }
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={styles.wrap}
    >
      {chips}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  // Let a scrolling row run to the screen edges while aligning its first chip.
  bleed: { marginHorizontal: -spacing.md, flexGrow: 0 },
  scrollContent: { gap: spacing.xs, paddingHorizontal: spacing.md },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
});
