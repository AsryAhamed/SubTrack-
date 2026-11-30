import { useTheme } from '@/theme/ThemeProvider';

/**
 * Header styling shared by every stack. No header background is set, so iOS keeps
 * its own translucent bar material.
 */
export function useStackScreenOptions() {
  const { colors } = useTheme();
  return {
    headerShadowVisible: false,
    headerTintColor: colors.accent,
    headerTitleStyle: { color: colors.text },
    headerLargeTitleStyle: { color: colors.text },
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: colors.background },
  } as const;
}
