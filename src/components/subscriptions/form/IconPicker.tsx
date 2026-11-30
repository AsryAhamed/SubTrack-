import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ICON_COLORS } from '@/constants/services';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import type { ServiceIconSpec } from '@/types';

import { GLYPHS } from '../iconRegistry';

export function IconPicker({
  value,
  name,
  onChange,
}: {
  value: ServiceIconSpec;
  name: string;
  onChange: (icon: ServiceIconSpec) => void;
}) {
  const { colors } = useTheme();
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? 'A';
  // A preset may carry a brand colour outside the standard swatches.
  const swatches = (ICON_COLORS as readonly string[]).includes(value.color)
    ? [...ICON_COLORS]
    : [value.color, ...ICON_COLORS];

  const choose = (patch: Partial<ServiceIconSpec>) => {
    haptics.selection();
    onChange({ ...value, ...patch });
  };

  const option = (glyph: string) => {
    const selected = value.glyph === glyph;
    const Glyph = GLYPHS[glyph];
    const tint = selected ? colors.onAccent : colors.text;
    return (
      <Pressable
        key={glyph}
        testID={`icon-${glyph}`}
        accessibilityRole="radio"
        accessibilityLabel={glyph === 'monogram' ? 'First letter' : `${glyph} icon`}
        accessibilityState={{ checked: selected }}
        onPress={() => choose({ glyph })}
        style={[styles.glyph, { backgroundColor: selected ? value.color : colors.fill }]}
      >
        {Glyph ? (
          <Glyph size={21} color={selected ? '#FFFFFF' : tint} />
        ) : (
          <AppText
            variant="headline"
            weight="800"
            maxFontSizeMultiplier={1}
            style={{ color: selected ? '#FFFFFF' : tint }}
          >
            {initial}
          </AppText>
        )}
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Icon colour">
        {swatches.map((color) => (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={`Colour ${color}`}
            accessibilityState={{ checked: color === value.color }}
            onPress={() => choose({ color })}
            style={styles.swatchTarget}
          >
            <View style={[styles.swatch, { backgroundColor: color }]}>
              {color === value.color ? <Check size={16} color="#FFFFFF" strokeWidth={3} /> : null}
            </View>
          </Pressable>
        ))}
      </View>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Icon symbol">
        {['monogram', ...Object.keys(GLYPHS)].map(option)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  swatchTarget: {
    width: TOUCH_TARGET - 6,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  glyph: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
