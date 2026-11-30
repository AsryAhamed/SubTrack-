import { createContext, use, useEffect, useMemo, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import type { ThemePreference } from '@/types';

import { palettes, type Palette } from './tokens';

export interface Theme {
  colors: Palette;
  isDark: boolean;
}

const ThemeContext = createContext<Theme>({ colors: palettes.light, isDark: false });

export function ThemeProvider({
  preference,
  children,
}: {
  preference: ThemePreference;
  children: ReactNode;
}) {
  const system = useColorScheme();

  // Also override the native layer, so alerts, pickers and bars match.
  useEffect(() => {
    Appearance.setColorScheme?.(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  const isDark = preference === 'system' ? system === 'dark' : preference === 'dark';
  const theme = useMemo(
    () => ({ colors: isDark ? palettes.dark : palettes.light, isDark }),
    [isDark],
  );

  return <ThemeContext value={theme}>{children}</ThemeContext>;
}

export const useTheme = () => use(ThemeContext);
