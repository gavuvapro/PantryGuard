import { memo, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';
import { formatDisplayDate, parseDate, toDateString } from '@/utils/dates';

interface DateFieldProps {
  label: string;
  value: string | null; // 'YYYY-MM-DD'
  onChange: (value: string | null) => void;
  placeholder?: string;
  optional?: boolean;
}

/** Calendar-date picker row using YYYY-MM-DD strings (timezone-safe). */
function DateFieldInner({ label, value, onChange, placeholder = 'Select date', optional = false }: DateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const current = value ? (parseDate(value) ?? new Date()) : new Date();

  const picker = open ? (
    Platform.OS === 'android' ? (
      <DateTimePicker
        value={current}
        mode="date"
        display="default"
        onChange={(event, date) => {
          setOpen(false);
          if (event.type === 'set' && date) onChange(toDateString(date));
        }}
      />
    ) : (
      <Modal transparent animationType="fade" visible onRequestClose={() => setOpen(false)}>
        <View style={[styles.iosBackdrop, { backgroundColor: theme.colors.overlay }]}>
          <View style={[styles.iosCard, { backgroundColor: theme.colors.surface }]}>
            <DateTimePicker
              value={current}
              mode="date"
              display="spinner"
              onChange={(_event, date) => {
                if (date) onChange(toDateString(date));
              }}
              style={{ alignSelf: 'stretch' }}
              themeVariant={theme.mode}
            />
            <Pressable onPress={() => setOpen(false)} style={styles.iosDone} accessibilityRole="button" accessibilityLabel="Done">
              <Text style={{ color: theme.colors.primary, fontWeight: '800', fontSize: 16 }}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    )
  ) : null;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: theme.colors.textSecondary }]}>{label}</Text>
      <View style={styles.row}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`${label}. ${value ? formatDisplayDate(value) : placeholder}`}
          style={[styles.field, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
        >
          <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} />
          <Text style={[styles.value, { color: value ? theme.colors.text : theme.colors.textMuted }]}>
            {value ? formatDisplayDate(value) : placeholder}
          </Text>
        </Pressable>
        {optional && value ? (
          <Pressable
            onPress={() => onChange(null)}
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            hitSlop={10}
            style={styles.clear}
          >
            <Ionicons name="close-circle" size={22} color={theme.colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {picker}
    </View>
  );
}

export const DateField = memo(DateFieldInner);

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  value: { fontSize: 16 },
  clear: { padding: 4 },
  iosBackdrop: { flex: 1, justifyContent: 'flex-end' },
  iosCard: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  iosDone: { alignSelf: 'flex-end', padding: 12 },
});
