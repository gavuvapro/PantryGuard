import { memo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

function LoadingStateInner({ message = 'Loading…' }: { message?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.container} accessibilityLiveRegion="polite" accessibilityLabel={message}>
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text style={[styles.message, { color: theme.colors.textSecondary }]}>{message}</Text>
    </View>
  );
}

export const LoadingState = memo(LoadingStateInner);

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 12 },
  message: { fontSize: 14, fontWeight: '500' },
});
