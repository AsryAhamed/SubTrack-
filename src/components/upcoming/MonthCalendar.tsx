import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { useCardStyle } from '@/components/ui/Card';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET, spacing } from '@/theme/tokens';
import type { ISODate } from '@/types';
import { formatDateLong, formatMonthYear } from '@/utils/date';
import { plural } from '@/utils/labels';
import { monthGrid, type Payment } from '@/utils/upcoming';

const WEEKDAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function MonthCalendar({
  month,
  payments,
  today,
  selected,
  onSelect,
  onStep,
}: {
  /** Any date within the month shown. */
  month: ISODate;
  payments: Payment[];
  today: ISODate;
  selected: ISODate | null;
  onSelect: (date: ISODate) => void;
  onStep: (months: -1 | 1) => void;
}) {
  const card = useCardStyle();
  const { colors } = useTheme();
  const byDate = new Map<ISODate, Payment[]>();
  for (const payment of payments) {
    byDate.set(payment.date, [...(byDate.get(payment.date) ?? []), payment]);
  }

  const arrow = (direction: -1 | 1) => {
    const Icon = direction < 0 ? ChevronLeft : ChevronRight;
    return (
      <Pressable
        testID={direction < 0 ? 'calendar-previous' : 'calendar-next'}
        accessibilityRole="button"
        accessibilityLabel={direction < 0 ? 'Previous month' : 'Next month'}
        onPress={() => {
          haptics.selection();
          onStep(direction);
        }}
        style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
      >
        <Icon size={24} color={colors.accent} />
      </Pressable>
    );
  };

  return (
    <View style={[card, styles.calendar]}>
      <View style={styles.header}>
        {arrow(-1)}
        <AppText variant="headline" accessibilityRole="header" testID="calendar-month">
          {formatMonthYear(month)}
        </AppText>
        {arrow(1)}
      </View>
      <View style={styles.week} accessibilityElementsHidden>
        {WEEKDAY_INITIALS.map((initial, index) => (
          <AppText
            key={index}
            variant="caption"
            tone="secondary"
            align="center"
            maxFontSizeMultiplier={1.3}
            style={styles.cell}
          >
            {initial}
          </AppText>
        ))}
      </View>
      {monthGrid(month).map((week, weekIndex) => (
        <View key={weekIndex} style={styles.week}>
          {week.map((date, dayIndex) => {
            if (!date) return <View key={dayIndex} style={styles.cell} />;
            const items = byDate.get(date) ?? [];
            const isSelected = date === selected;
            const isToday = date === today;
            return (
              <Pressable
                key={date}
                testID={`calendar-day-${date}`}
                accessibilityRole="button"
                accessibilityLabel={`${formatDateLong(date)}${isToday ? ', today' : ''}, ${plural(items.length, 'payment')}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  haptics.selection();
                  onSelect(date);
                }}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.day,
                    isSelected && { backgroundColor: colors.accentFill },
                    !isSelected && isToday && { backgroundColor: colors.accentSoft },
                  ]}
                >
                  <AppText
                    variant="callout"
                    tabular
                    maxFontSizeMultiplier={1.3}
                    weight={isToday || items.length > 0 ? '700' : '400'}
                    style={{
                      color: isSelected
                        ? colors.onAccent
                        : isToday
                          ? colors.accent
                          : colors.text,
                    }}
                  >
                    {Number(date.slice(8, 10))}
                  </AppText>
                </View>
                <View style={styles.dots}>
                  {items.slice(0, 3).map((payment) => (
                    <View
                      key={payment.key}
                      style={[
                        styles.dot,
                        {
                          backgroundColor: payment.paid ? colors.textSecondary : colors.accent,
                        },
                      ]}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { padding: spacing.xs, gap: 2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.4 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', minHeight: 20 },
  day: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', gap: 3, height: 9, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
});
