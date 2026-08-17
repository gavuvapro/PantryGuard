import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/ui/AppButton';
import { useTheme } from '@/theme/ThemeProvider';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

function ErrorStateInner({ title = 'Something went wrong', message, onRetry }: ErrorStateProps) {
  const theme = useTheme();
  return (
    <View style={styles.container} accessibilityLiveRegion="assertive">
      <View style={[styles.iconWrap, { backgroundColor: theme.colors.dangerSoft }]}>
        <Ionicons name="warning-outline" size={32} color={theme.colors.danger} />
      </View>
      <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
      <Text style={[styles.message, { color: theme.colors.textSecondary }]}>{message}</Text>
      {onRetry ? <AppButton title="Try again" variant="secondary" onPress={onRetry} icon="refresh" /> : null}
    </View>
  );
}

export const ErrorState = memo(ErrorStateInner);

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  message: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: 8 },
});
