/** Date and time rows backed by the system pickers. */
import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET, spacing } from '@/theme/tokens';
import type { ISODate, TimeOfDay } from '@/types';
import { formatDate, formatTime, isoToLocalDate, todayISO } from '@/utils/date';

import { AppText } from './AppText';

interface PickerRowProps {
  label: string;
  caption?: string;
  mode: 'date' | 'time';
  value: Date;
  valueText: string;
  minimumDate?: Date;
  disabled?: boolean;
  onPick: (date: Date) => void;
  testID?: string;
}

function PickerRow({
  label,
  caption,
  mode,
  value,
  valueText,
  minimumDate,
  disabled,
  onPick,
  testID,
}: PickerRowProps) {
  const { colors, isDark } = useTheme();
  // Android presents the picker as a dialog that has to be opened.
  const [open, setOpen] = useState(false);
  const inline = Platform.OS === 'ios';

  const picker = (
    <DateTimePicker
      testID={testID}
      mode={mode}
      display={inline ? 'compact' : 'default'}
      value={value}
      minimumDate={minimumDate}
      accentColor={colors.accent}
      themeVariant={isDark ? 'dark' : 'light'}
      accessibilityLabel={label}
      onValueChange={(_event, date) => {
        setOpen(false);
        onPick(date);
      }}
      onDismiss={() => setOpen(false)}
    />
  );

  return (
    <View style={styles.row}>
      <View style={styles.titles}>
        <AppText>{label}</AppText>
        {caption ? (
          <AppText variant="footnote" tone="secondary">
            {caption}
          </AppText>
        ) : null}
      </View>
      {disabled ? (
        <AppText tone="secondary" tabular>
          {valueText}
        </AppText>
      ) : inline ? (
        picker
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setOpen(true)} hitSlop={10}>
          <AppText tone="accent" tabular>
            {valueText}
          </AppText>
          {open ? picker : null}
        </Pressable>
      )}
    </View>
  );
}

export function DateField({
  value,
  onChange,
  minimum,
  ...props
}: {
  label: string;
  caption?: string;
  value: ISODate;
  onChange: (date: ISODate) => void;
  minimum?: ISODate;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <PickerRow
      {...props}
      mode="date"
      value={isoToLocalDate(value)}
      valueText={formatDate(value)}
      minimumDate={minimum ? isoToLocalDate(minimum, { hour: 0, minute: 0 }) : undefined}
      onPick={(date) => onChange(todayISO(date))}
    />
  );
}

export function TimeField({
  value,
  onChange,
  ...props
}: {
  label: string;
  caption?: string;
  value: TimeOfDay;
  onChange: (time: TimeOfDay) => void;
  disabled?: boolean;
  testID?: string;
}) {
  const date = new Date();
  date.setHours(value.hour, value.minute, 0, 0);
  return (
    <PickerRow
      {...props}
      mode="time"
      value={date}
      valueText={formatTime(value)}
      onPick={(picked) => onChange({ hour: picked.getHours(), minute: picked.getMinutes() })}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH_TARGET + 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  titles: { flexGrow: 1, flexShrink: 1, gap: 2 },
});
