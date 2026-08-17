import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';
import type { ProductStatus } from '@/types/product';
import { STATUS_ICONS, STATUS_LABELS, statusHeadline } from '@/utils/status';

interface ExpiryIndicatorProps {
  status: ProductStatus;
  days: number | null;
  large?: boolean;
}

/** Big status display for the product details screen (icon + label + days). */
function ExpiryIndicatorInner({ status, days, large = false }: ExpiryIndicatorProps) {
  const theme = useTheme();
  const colorMap: Record<ProductStatus, { fg: string; bg: string }> = {
    fresh: { fg: theme.colors.success, bg: theme.colors.successSoft },
    'expiring-soon': { fg: theme.colors.warning, bg: theme.colors.warningSoft },
    expired: { fg: theme.colors.danger, bg: theme.colors.dangerSoft },
    consumed: { fg: theme.colors.info, bg: theme.colors.infoSoft },
    wasted: { fg: theme.colors.textSecondary, bg: theme.colors.neutralSoft },
  };
  const { fg, bg } = colorMap[status];
  return (
    <View
      style={[styles.container, { backgroundColor: bg }]}
      accessibilityLabel={`${STATUS_LABELS[status]}. ${statusHeadline(status, days)}`}
    >
      <Ionicons name={STATUS_ICONS[status] as never} size={large ? 30 : 22} color={fg} />
      <View>
        <Text style={[large ? styles.labelLarge : styles.label, { color: fg }]}>{STATUS_LABELS[status]}</Text>
        <Text style={[styles.headline, { color: fg }]}>{statusHeadline(status, days)}</Text>
      </View>
    </View>
  );
}

export const ExpiryIndicator = memo(ExpiryIndicatorInner);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 16,
  },
  label: { fontSize: 14, fontWeight: '800' },
  labelLarge: { fontSize: 18, fontWeight: '800' },
  headline: { fontSize: 13, fontWeight: '600', marginTop: 2 },
});
