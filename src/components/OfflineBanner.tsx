import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '@/theme/ThemeProvider';

/** Shown on scan-related screens when the device is offline. */
function OfflineBannerInner() {
  const theme = useTheme();
  return (
    <View
      style={[styles.banner, { backgroundColor: theme.colors.warningSoft, borderColor: theme.colors.warning }]}
      accessibilityLiveRegion="polite"
    >
      <Ionicons name="cloud-offline-outline" size={18} color={theme.colors.warning} />
      <View style={styles.textWrap}>
        <Text style={[styles.title, { color: theme.colors.text }]}>You’re offline</Text>
        <Text style={[styles.message, { color: theme.colors.textSecondary }]}>
          You can still manage your pantry. Barcode product lookup will be available when you’re back online.
        </Text>
      </View>
    </View>
  );
}

export const OfflineBanner = memo(OfflineBannerInner);

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  textWrap: { flex: 1 },
  title: { fontSize: 14, fontWeight: '800' },
  message: { fontSize: 12, lineHeight: 17, marginTop: 2 },
});
