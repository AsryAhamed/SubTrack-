/**
 * Design tokens. Neutrals follow iOS grouped-background conventions; a single
 * iris accent marks everything interactive.
 */
import type { TextStyle } from 'react-native';

export interface Palette {
  /** Screen background behind grouped content. */
  background: string;
  /** Cards, rows and sheets. */
  surface: string;
  /** Inputs, chips and other recessed fills. */
  fill: string;
  text: string;
  textSecondary: string;
  separator: string;
  accent: string;
  /** Solid button background; always paired with `onAccent`. */
  accentFill: string;
  accentSoft: string;
  onAccent: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  /** Chart marks: money already paid, and money still scheduled. */
  chartPaid: string;
  chartScheduled: string;
  chartGrid: string;
}

export const palettes: Record<'light' | 'dark', Palette> = {
  light: {
    background: '#F4F4F6',
    surface: '#FFFFFF',
    fill: '#EAEAEE',
    text: '#17171B',
    textSecondary: '#5E5E66',
    separator: '#D8D8DE',
    accent: '#4A41C9',
    accentFill: '#4A41C9',
    accentSoft: '#ECEBFA',
    onAccent: '#FFFFFF',
    success: '#126C34',
    successSoft: '#E1F2E7',
    warning: '#8A4B00',
    warningSoft: '#FBEDD8',
    danger: '#BE1E1B',
    dangerSoft: '#FBE7E6',
    chartPaid: '#4A41C9',
    chartScheduled: '#A29DE8',
    chartGrid: '#E7E7EC',
  },
  dark: {
    background: '#000000',
    surface: '#1C1C1F',
    fill: '#2B2B30',
    text: '#F5F5F7',
    textSecondary: '#A9A9B2',
    separator: '#3A3A40',
    accent: '#A29CFF',
    accentFill: '#5C53DB',
    accentSoft: '#29264D',
    onAccent: '#FFFFFF',
    success: '#52D283',
    successSoft: '#13301F',
    warning: '#FFB547',
    warningSoft: '#38290F',
    danger: '#FF7A72',
    dangerSoft: '#3B1A18',
    chartPaid: '#8F88FA',
    chartScheduled: '#56509F',
    chartGrid: '#303035',
  },
};

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 40,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

/** Minimum touch target from the iOS Human Interface Guidelines. */
export const TOUCH_TARGET = 44;

/** Keeps content readable on large iPhones and in landscape. */
export const CONTENT_MAX_WIDTH = 640;

/** The iOS text styles, so Dynamic Type scales each at the right rate. */
export const typography = {
  display: { fontSize: 40, lineHeight: 46, fontWeight: '700', letterSpacing: -0.8 },
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400' },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typography;
