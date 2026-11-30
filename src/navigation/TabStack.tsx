/** The large-title navigation stack inside each tab. */
import { Stack } from 'expo-router';

import { useStackScreenOptions } from './screenOptions';

export function TabStack({ title }: { title: string }) {
  const options = useStackScreenOptions();
  return (
    <Stack
      screenOptions={{
        ...options,
        headerLargeTitleEnabled: true,
        headerLargeTitleShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
