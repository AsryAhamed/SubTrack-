import { SplashScreen } from 'expo-router';

import { RootNavigator } from '@/navigation/RootNavigator';
import { AppDataProvider, useAppData } from '@/providers/AppDataProvider';
import { configureNotifications } from '@/services/notifications';
import { ThemeProvider } from '@/theme/ThemeProvider';

export { AppErrorBoundary as ErrorBoundary } from '@/components/AppStatus';

export const unstable_settings = { anchor: '(tabs)' };

// Keep the splash up until saved data has loaded.
SplashScreen.preventAutoHideAsync();
configureNotifications();

function ThemedApp() {
  const { settings } = useAppData();
  return (
    <ThemeProvider preference={settings.theme}>
      <RootNavigator />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AppDataProvider>
      <ThemedApp />
    </AppDataProvider>
  );
}
