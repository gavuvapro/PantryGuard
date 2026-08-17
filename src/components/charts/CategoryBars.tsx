import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { CategoryWastePoint } from '@/types/dashboard';
import { formatMoney } from '@/utils/money';

interface CategoryBarsProps {
  data: CategoryWastePoint[];
  currency: string;
}

/** Horizontal bar list for waste by category. */
function CategoryBarsInner({ data, currency }: CategoryBarsProps) {
  const theme = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={styles.container}>
      {data.map((d) => (
        <View key={d.category} style={styles.row} accessibilityLabel={`${d.category}: ${formatMoney(d.value, currency)} wasted`}>
          <Text style={[styles.label, { color: theme.colors.text }]} numberOfLines={1}>
            {d.category}
          </Text>
          <View style={[styles.track, { backgroundColor: theme.colors.surfaceAlt }]}>
            <View
              style={[
                styles.fill,
                { backgroundColor: theme.colors.danger, width: `${Math.max(2, (d.value / max) * 100)}%` },
              ]}
            />
          </View>
          <Text style={[styles.value, { color: theme.colors.textSecondary }]}>
            {formatMoney(d.value, currency)}
          </Text>
        </View>
      ))}
    </View>
  );
}

export const CategoryBars = memo(CategoryBarsInner);

const styles = StyleSheet.create({
  container: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { width: 86, fontSize: 13, fontWeight: '600' },
  track: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
  value: { width: 78, fontSize: 12, fontWeight: '700', textAlign: 'right' },
});
