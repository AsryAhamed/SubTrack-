/**
 * The system tab bar. Its icons are Lucide glyphs rendered to template images,
 * so they match the rest of the app and take the system's tinting.
 */
import { NativeTabs } from 'expo-router/native-tabs';
import type { ImageSourcePropType } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

const TABS: { name: string; label: string; icon: ImageSourcePropType }[] = [
  { name: '(home)', label: 'Home', icon: require('@/assets/images/tabs/home.png') },
  {
    name: 'subscriptions',
    label: 'Subscriptions',
    icon: require('@/assets/images/tabs/subscriptions.png'),
  },
  { name: 'upcoming', label: 'Upcoming', icon: require('@/assets/images/tabs/upcoming.png') },
  { name: 'analytics', label: 'Analytics', icon: require('@/assets/images/tabs/analytics.png') },
  { name: 'settings', label: 'Settings', icon: require('@/assets/images/tabs/settings.png') },
];

export function AppTabs() {
  const { colors } = useTheme();
  return (
    <NativeTabs tintColor={colors.accent}>
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{tab.label}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={tab.icon} renderingMode="template" />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
