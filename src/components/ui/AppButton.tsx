import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: string;
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

function AppButtonInner({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  compact = false,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled || loading;

  const background: Record<Variant, string> = {
    primary: theme.colors.primary,
    secondary: theme.colors.primarySoft,
    outline: 'transparent',
    danger: theme.colors.danger,
    ghost: 'transparent',
  };
  const foreground: Record<Variant, string> = {
    primary: theme.colors.onPrimary,
    secondary: theme.colors.primary,
    outline: theme.colors.primary,
    danger: '#FFFFFF',
    ghost: theme.colors.textSecondary,
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : null,
        {
          backgroundColor: background[variant],
          borderColor: variant === 'outline' ? theme.colors.primary : 'transparent',
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground[variant]} />
      ) : (
        <>
          {icon ? <Ionicons name={icon as never} size={compact ? 16 : 18} color={foreground[variant]} /> : null}
          <Text style={[styles.label, compact ? styles.labelCompact : null, { color: foreground[variant] }]}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export const AppButton = memo(AppButtonInner);

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  compact: { minHeight: 38, paddingHorizontal: 12, borderRadius: 10 },
  label: { fontSize: 16, fontWeight: '700' },
  labelCompact: { fontSize: 14 },
});
