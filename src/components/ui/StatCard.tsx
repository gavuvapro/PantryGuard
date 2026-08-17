import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';

interface StatCardProps {
  label: string;
  value: string;
  icon: string;
  accent?: 'primary' | 'warning' | 'danger' | 'success' | 'info';
  subtitle?: string;
}

function StatCardInner({ label, value, icon, accent = 'primary', subtitle }: StatCardProps) {
  const theme = useTheme();
  const accentColor = {
    primary: theme.colors.primary,
    warning: theme.colors.warning,
    danger: theme.colors.danger,
    success: theme.colors.success,
    info: theme.colors.info,
  }[accent];
  const softColor = {
    primary: theme.colors.primarySoft,
    warning: theme.colors.warningSoft,
    danger: theme.colors.dangerSoft,
    success: theme.colors.successSoft,
    info: theme.colors.infoSoft,
  }[accent];

  return (
    <View
      style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}
      accessibilityLabel={`${label}: ${value}`}
    >
      <View style={[styles.iconWrap, { backgroundColor: softColor }]}>
        <Ionicons name={icon as never} size={18} color={accentColor} />
      </View>
      <Text style={[styles.value, { color: theme.colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.label, { color: theme.colors.textSecondary }]} numberOfLines={1}>
        {label}
      </Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: theme.colors.textMuted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export const StatCard = memo(StatCardInner);

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, padding: 14, minHeight: 104 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  value: { fontSize: 22, fontWeight: '800' },
  label: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  subtitle: { fontSize: 11, marginTop: 2 },
});
