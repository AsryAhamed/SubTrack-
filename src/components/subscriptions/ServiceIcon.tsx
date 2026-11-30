import { Repeat } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { ServiceIconSpec } from '@/types';

import { GLYPHS } from './iconRegistry';

export function ServiceIcon({
  icon,
  name,
  size = 44,
}: {
  icon: ServiceIconSpec;
  name: string;
  size?: number;
}) {
  const { isDark } = useTheme();
  const Glyph = GLYPHS[icon.glyph] ?? Repeat;
  const initial = Array.from(name.trim())[0]?.toUpperCase();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.27,
          backgroundColor: icon.color,
          // Near-black tiles need an edge against dark surfaces.
          borderWidth: isDark ? StyleSheet.hairlineWidth * 2 : 0,
        },
      ]}
    >
      {icon.glyph === 'monogram' && initial ? (
        <Text
          allowFontScaling={false}
          style={[styles.monogram, { fontSize: size * 0.48, lineHeight: size * 0.62 }]}
        >
          {initial}
        </Text>
      ) : (
        <Glyph size={size * 0.5} color="#FFFFFF" strokeWidth={2.2} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  monogram: { color: '#FFFFFF', fontWeight: '800' },
});
