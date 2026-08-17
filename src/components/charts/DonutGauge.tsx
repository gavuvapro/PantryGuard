import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

interface DonutGaugeProps {
  /** 0..1 — share displayed in the positive (success) color. */
  fraction: number;
  centerLabel: string;
  centerValue: string;
  size?: number;
  positiveLabel: string;
  negativeLabel: string;
}

/** Donut for expiry performance (consumed before expiry vs expired unused). */
function DonutGaugeInner({
  fraction,
  centerLabel,
  centerValue,
  size = 130,
  positiveLabel,
  negativeLabel,
}: DonutGaugeProps) {
  const theme = useTheme();
  const strokeWidth = 14;
  const radiusValue = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radiusValue;
  const clamped = Math.min(1, Math.max(0, fraction));

  return (
    <View style={styles.wrapper} accessibilityLabel={`${centerLabel}: ${centerValue}`}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radiusValue}
            stroke={theme.colors.danger}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radiusValue}
            stroke={theme.colors.success}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${circumference * clamped} ${circumference * (1 - clamped)}`}
            strokeLinecap="round"
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        </Svg>
        <Text style={[styles.value, { color: theme.colors.text }]}>{centerValue}</Text>
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>{centerLabel}</Text>
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: theme.colors.success }]} />
          <Text style={[styles.legendLabel, { color: theme.colors.textSecondary }]}>{positiveLabel}</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: theme.colors.danger }]} />
          <Text style={[styles.legendLabel, { color: theme.colors.textSecondary }]}>{negativeLabel}</Text>
        </View>
      </View>
    </View>
  );
}

export const DonutGauge = memo(DonutGaugeInner);

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: 12 },
  value: { fontSize: 24, fontWeight: '800' },
  label: { fontSize: 11, fontWeight: '600' },
  legend: { flexDirection: 'row', gap: 16, flexWrap: 'wrap', justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 12, fontWeight: '600' },
});
