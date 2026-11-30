/** Cash paid and scheduled per month. Tap a column to inspect that month. */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { G, Line, Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/ui/AppText';
import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import type { CurrencyCode } from '@/types';
import type { MonthSpend } from '@/utils/analytics';
import { formatCompact, formatMoney } from '@/utils/money';

import { columnPath, niceCeiling } from './scale';

const PLOT_HEIGHT = 172;
const PLOT_TOP = 10;
const PLOT_BOTTOM = 168;
const LABEL_HEIGHT = 24;
const AXIS_WIDTH = 38;
const SEGMENT_GAP = 2;
const GRID_FRACTIONS = [0, 0.5, 1];

export function TrendChart({
  months,
  currency,
  selected,
  onSelect,
}: {
  months: MonthSpend[];
  currency: CurrencyCode;
  selected: number;
  onSelect: (index: number) => void;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  const ceiling = niceCeiling(Math.max(...months.map((month) => month.total), 0));
  const plotHeight = PLOT_BOTTOM - PLOT_TOP;
  const plotWidth = Math.max(0, width - AXIS_WIDTH);
  const slot = plotWidth / months.length;
  const barWidth = Math.max(4, Math.min(18, slot * 0.58));
  const yFor = (amount: number) => PLOT_BOTTOM - (amount / ceiling) * plotHeight;

  return (
    <View style={styles.container}>
      <View style={styles.legend}>
        <LegendKey color={colors.chartPaid} label="Paid" />
        <LegendKey color={colors.chartScheduled} label="Scheduled" />
      </View>
      <View style={styles.chart} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <>
            <Svg width={width} height={PLOT_HEIGHT}>
              {GRID_FRACTIONS.map((fraction) => {
                const y = yFor(ceiling * fraction);
                return (
                  <Line
                    key={fraction}
                    x1={AXIS_WIDTH}
                    x2={width}
                    y1={y}
                    y2={y}
                    stroke={colors.chartGrid}
                    strokeWidth={1}
                  />
                );
              })}
              {months.map((month, index) => {
                const left = AXIS_WIDTH + slot * index;
                const x = left + (slot - barWidth) / 2;
                const paidHeight = (month.paid / ceiling) * plotHeight;
                const scheduledHeight = (month.scheduled / ceiling) * plotHeight;
                const stacked = paidHeight > 0 && scheduledHeight > 0;
                return (
                  <G key={month.monthKey}>
                    {index === selected ? (
                      <Rect
                        x={left + 1}
                        y={0}
                        width={slot - 2}
                        height={PLOT_HEIGHT}
                        rx={7}
                        fill={colors.fill}
                        opacity={0.75}
                      />
                    ) : null}
                    {paidHeight > 0 ? (
                      <Path
                        d={columnPath(x, PLOT_BOTTOM - paidHeight, barWidth, paidHeight, !stacked)}
                        fill={colors.chartPaid}
                      />
                    ) : null}
                    {scheduledHeight > 0 ? (
                      <Path
                        d={columnPath(
                          x,
                          PLOT_BOTTOM - paidHeight - scheduledHeight,
                          barWidth,
                          Math.max(1, scheduledHeight - (stacked ? SEGMENT_GAP : 0)),
                          true,
                        )}
                        fill={colors.chartScheduled}
                      />
                    ) : null}
                  </G>
                );
              })}
            </Svg>

            {/* Labels are native text, so they use the system font. */}
            {GRID_FRACTIONS.map((fraction) => (
              <AppText
                key={fraction}
                variant="caption"
                tone="secondary"
                tabular
                maxFontSizeMultiplier={1.2}
                style={[styles.axisLabel, { top: yFor(ceiling * fraction) - 8 }]}
              >
                {formatCompact(ceiling * fraction)}
              </AppText>
            ))}
            <View style={styles.monthLabels}>
              {months.map((month, index) => {
                const strong = index === selected || month.isCurrent;
                return (
                  <AppText
                    key={month.monthKey}
                    variant="caption"
                    tone={strong ? 'primary' : 'secondary'}
                    weight={strong ? '700' : '400'}
                    align="center"
                    numberOfLines={1}
                    maxFontSizeMultiplier={1}
                    style={styles.monthLabel}
                  >
                    {/* Initials on narrow screens, where names would be cut off. */}
                    {slot < 22 ? month.shortLabel.charAt(0) : month.shortLabel}
                  </AppText>
                );
              })}
            </View>

            {/* Full-height touch targets, much larger than the columns. */}
            <View style={styles.targets}>
              {months.map((month, index) => (
                <Pressable
                  key={month.monthKey}
                  testID={`trend-month-${month.monthKey}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${month.longLabel}: ${formatMoney(month.total, currency)}`}
                  accessibilityState={{ selected: index === selected }}
                  onPress={() => {
                    haptics.selection();
                    onSelect(index);
                  }}
                  style={styles.target}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

function LegendKey({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.key}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <AppText variant="footnote" tone="secondary">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  legend: { flexDirection: 'row', gap: spacing.md },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  chart: { height: PLOT_HEIGHT + LABEL_HEIGHT },
  axisLabel: { position: 'absolute', left: 0, fontSize: 11, lineHeight: 16 },
  monthLabels: { flexDirection: 'row', marginLeft: AXIS_WIDTH, paddingTop: 6 },
  monthLabel: { flex: 1, fontSize: 10.5, lineHeight: 14 },
  targets: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: AXIS_WIDTH,
    right: 0,
    flexDirection: 'row',
  },
  target: { flex: 1 },
});
