import { Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { typography, type TextVariant } from '@/theme/tokens';

const DYNAMIC_TYPE: Record<TextVariant, NonNullable<TextProps['dynamicTypeRamp']>> = {
  display: 'largeTitle',
  largeTitle: 'largeTitle',
  title1: 'title1',
  title2: 'title2',
  title3: 'title3',
  headline: 'headline',
  body: 'body',
  callout: 'callout',
  subheadline: 'subheadline',
  footnote: 'footnote',
  caption: 'caption1',
};

export type TextTone =
  'primary' | 'secondary' | 'accent' | 'onAccent' | 'success' | 'warning' | 'danger';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
  weight?: TextStyle['fontWeight'];
  /** Equal-width digits, for amounts that line up in columns. */
  tabular?: boolean;
  align?: TextStyle['textAlign'];
}

export function AppText({
  variant = 'body',
  tone = 'primary',
  weight,
  tabular,
  align,
  style,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  const color = {
    primary: colors.text,
    secondary: colors.textSecondary,
    accent: colors.accent,
    onAccent: colors.onAccent,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
  }[tone];

  return (
    <Text
      dynamicTypeRamp={DYNAMIC_TYPE[variant]}
      // Honour large text sizes while keeping dense rows usable.
      maxFontSizeMultiplier={variant === 'display' ? 1.4 : 1.8}
      style={[
        typography[variant],
        { color, textAlign: align },
        weight ? { fontWeight: weight } : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
      {...rest}
    />
  );
}
