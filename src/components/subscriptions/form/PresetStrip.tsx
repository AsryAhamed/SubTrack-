import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { SERVICE_PRESETS, type ServicePreset } from '@/constants/services';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { ServiceIcon } from '../ServiceIcon';

/** One tap fills in the name, category and icon of a popular service. */
export function PresetStrip({
  selectedName,
  onSelect,
}: {
  selectedName: string;
  onSelect: (preset: ServicePreset) => void;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.bleed}
      contentContainerStyle={styles.content}
    >
      {SERVICE_PRESETS.map((preset) => {
        const selected = preset.name === selectedName;
        return (
          <Pressable
            key={preset.id}
            testID={`preset-${preset.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Use ${preset.name}`}
            accessibilityState={{ selected }}
            onPress={() => {
              haptics.selection();
              onSelect(preset);
            }}
            style={({ pressed }) => [
              styles.item,
              selected && { backgroundColor: colors.accentSoft },
              pressed && styles.pressed,
            ]}
          >
            <ServiceIcon icon={preset.icon} name={preset.name} size={52} />
            <AppText
              variant="caption"
              align="center"
              numberOfLines={2}
              maxFontSizeMultiplier={1.3}
            >
              {preset.name}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -spacing.md, flexGrow: 0 },
  content: { paddingHorizontal: spacing.sm, gap: 2 },
  item: {
    width: 78,
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xxs,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
  },
  pressed: { opacity: 0.6 },
});
