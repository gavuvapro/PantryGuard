import { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';
import type { MonthlyPoint } from '@/types/dashboard';
import { formatMoneyCompact } from '@/utils/money';

interface MonthlyBarsProps {
  data: MonthlyPoint[];
  height?: number;
}

const PAD_LEFT = 8;
const PAD_BOTTOM = 22;
const PAD_TOP = 14;

/** Grouped bar chart of money saved vs wasted per month. */
function MonthlyBarsInner({ data, height = 190 }: MonthlyBarsProps) {
  const theme = useTheme();
  const [layoutWidth, setLayoutWidth] = useState(0);

  const chartHeight = height - PAD_BOTTOM - PAD_TOP;
  const maxValue = useMemo(
    () => Math.max(1, ...data.map((d) => Math.max(d.saved, d.wasted))),
    [data],
  );

  const groupWidth = data.length > 0 ? (layoutWidth - PAD_LEFT * 2) / data.length : 0;
  const barWidth = Math.min(14, (groupWidth - 8) / 2 - 2);

  const yFor = (value: number) => PAD_TOP + chartHeight - (value / maxValue) * chartHeight;
  const gridFractions = [0.25, 0.5, 0.75, 1];

  return (
    <View
      onLayout={(e) => setLayoutWidth(e.nativeEvent.layout.width)}
      style={{ height }}
      accessibilityLabel={`Monthly chart. Saved and wasted values for the last ${data.length} months.`}
    >
      {layoutWidth > 0 ? (
        <Svg width={layoutWidth} height={height}>
          {gridFractions.map((fraction) => {
            const y = PAD_TOP + chartHeight * (1 - fraction);
            return (
              <G key={fraction}>
                <Line x1={PAD_LEFT} x2={layoutWidth - PAD_LEFT} y1={y} y2={y} stroke={theme.colors.border} strokeWidth={1} />
                <SvgText x={layoutWidth - PAD_LEFT} y={y - 3} fontSize={9} fill={theme.colors.textMuted} textAnchor="end">
                  {formatMoneyCompact(maxValue * fraction)}
                </SvgText>
              </G>
            );
          })}
          {data.map((d, i) => {
            const groupX = PAD_LEFT + groupWidth * i + (groupWidth - barWidth * 2 - 4) / 2;
            const savedH = PAD_TOP + chartHeight - yFor(d.saved);
            const wastedH = PAD_TOP + chartHeight - yFor(d.wasted);
            return (
              <G key={d.month}>
                <Rect
                  x={groupX}
                  y={yFor(d.saved)}
                  width={barWidth}
                  height={Math.max(0, savedH)}
                  rx={3}
                  fill={theme.colors.success}
                />
                <Rect
                  x={groupX + barWidth + 4}
                  y={yFor(d.wasted)}
                  width={barWidth}
                  height={Math.max(0, wastedH)}
                  rx={3}
                  fill={theme.colors.danger}
                />
                <SvgText
                  x={groupX + barWidth + 2}
                  y={height - 6}
                  fontSize={10}
                  fill={theme.colors.textSecondary}
                  textAnchor="middle"
                >
                  {d.label}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      ) : null}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: theme.colors.success }]} />
          <Text style={[styles.legendLabel, { color: theme.colors.textSecondary }]}>Money saved</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: theme.colors.danger }]} />
          <Text style={[styles.legendLabel, { color: theme.colors.textSecondary }]}>Money wasted</Text>
        </View>
      </View>
    </View>
  );
}

export const MonthlyBars = memo(MonthlyBarsInner);

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', gap: 16, justifyContent: 'center', marginTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 12, fontWeight: '600' },
});
