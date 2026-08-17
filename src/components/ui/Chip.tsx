import { memo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';

interface ChipProps {
  label: string;
  icon?: string;
  selected: boolean;
  onPress: () => void;
  onRemove?: () => void;
}

/** Base selectable chip used for categories, locations, tags and filters. */
function ChipInner({ label, icon, selected, onPress, onRemove }: ChipProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? theme.colors.primarySoft : theme.colors.surface,
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon as never}
          size={14}
          color={selected ? theme.colors.primary : theme.colors.textSecondary}
        />
      ) : null}
      <Text
        style={[
          styles.label,
          { color: selected ? theme.colors.primary : theme.colors.textSecondary },
        ]}
      >
        {label}
      </Text>
      {onRemove ? (
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
          hitSlop={8}
        >
          <Ionicons name="close" size={14} color={selected ? theme.colors.primary : theme.colors.textMuted} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

export const Chip = memo(ChipInner);

export const CategoryChip = memo(function CategoryChip(props: Omit<ChipProps, 'icon'> & { icon?: string }) {
  return <Chip {...props} icon={props.icon ?? 'pricetag-outline'} />;
});

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  label: { fontSize: 13, fontWeight: '600' },
});
