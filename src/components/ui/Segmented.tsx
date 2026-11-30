import NativeSegmentedControl, {
  type SegmentedControlProps,
} from '@react-native-segmented-control/segmented-control';
import type { ComponentType } from 'react';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';

// The package still types itself as a legacy class, which React Native's current
// type definitions reject as a JSX element.
const SegmentedControl = NativeSegmentedControl as unknown as ComponentType<SegmentedControlProps>;

interface Props<T extends string | number> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}

/** The native segmented control, typed by value rather than index. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  testID,
}: Props<T>) {
  const { isDark } = useTheme();
  return (
    <SegmentedControl
      testID={testID}
      appearance={isDark ? 'dark' : 'light'}
      values={options.map((option) => option.label)}
      selectedIndex={options.findIndex((option) => option.value === value)}
      onChange={(event) => {
        const option = options[event.nativeEvent.selectedSegmentIndex];
        if (!option || option.value === value) return;
        haptics.selection();
        onChange(option.value);
      }}
      style={{ height: 36 }}
    />
  );
}
