import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';
import type { ProductStatus } from '@/types/product';
import { STATUS_ICONS, STATUS_LABELS } from '@/utils/status';

/** Status is conveyed via icon + text label — never color alone. */
function StatusBadgeInner({ status, compact = false }: { status: ProductStatus; compact?: boolean }) {
  const theme = useTheme();
  const palette: Record<ProductStatus, { fg: string; bg: string }> = {
    fresh: { fg: theme.colors.success, bg: theme.colors.successSoft },
    'expiring-soon': { fg: theme.colors.warning, bg: theme.colors.warningSoft },
    expired: { fg: theme.colors.danger, bg: theme.colors.dangerSoft },
    consumed: { fg: theme.colors.info, bg: theme.colors.infoSoft },
    wasted: { fg: theme.colors.textSecondary, bg: theme.colors.neutralSoft },
  };
  const { fg, bg } = palette[status];
  return (
    <View
      style={[styles.badge, compact ? styles.compact : null, { backgroundColor: bg }]}
      accessibilityLabel={`Status: ${STATUS_LABELS[status]}`}
    >
      <Ionicons name={STATUS_ICONS[status] as never} size={compact ? 12 : 14} color={fg} />
      <Text style={[styles.label, compact ? styles.labelCompact : null, { color: fg }]}>
        {STATUS_LABELS[status]}
      </Text>
    </View>
  );
}

export const StatusBadge = memo(StatusBadgeInner);

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  compact: { paddingHorizontal: 8, paddingVertical: 3 },
  label: { fontSize: 12, fontWeight: '700' },
  labelCompact: { fontSize: 11 },
});
