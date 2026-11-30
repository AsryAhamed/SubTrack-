/** The root stack: tabs underneath, detail pages pushed, forms as sheets. */
import {
  DarkTheme,
  DefaultTheme,
  router,
  SplashScreen,
  Stack,
  ThemeProvider as NavigationThemeProvider,
} from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect } from 'react';

import { AppStatusOverlay } from '@/components/AppStatus';
import { useAppData } from '@/providers/AppDataProvider';
import { useReminderTaps } from '@/services/notifications';
import { useTheme } from '@/theme/ThemeProvider';

import { useStackScreenOptions } from './screenOptions';

export function RootNavigator() {
  const { load } = useAppData();
  const { colors, isDark } = useTheme();
  const options = useStackScreenOptions();

  useEffect(() => {
    if (load.phase !== 'loading') SplashScreen.hideAsync();
  }, [load.phase]);

  useReminderTaps(
    load.phase === 'ready',
    useCallback((id: string) => {
      router.push({ pathname: '/subscription/[id]', params: { id } });
    }, []),
  );

  const base = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.separator,
    },
  };

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={options}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
        <Stack.Screen name="subscription/[id]" options={{ title: '' }} />
        <Stack.Screen
          name="subscription/new"
          options={{ presentation: 'modal', title: 'New Subscription' }}
        />
        <Stack.Screen
          name="subscription/edit/[id]"
          options={{ presentation: 'modal', title: 'Edit Subscription' }}
        />
        <Stack.Screen name="currency" options={{ title: 'Default Currency' }} />
        <Stack.Screen name="about" options={{ title: 'About' }} />
      </Stack>
      <AppStatusOverlay />
    </NavigationThemeProvider>
  );
}
