import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { OfflineBanner } from '@/components/OfflineBanner';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useTheme } from '@/theme/ThemeProvider';
import { isValidBarcode, normalizeBarcode } from '@/services/barcode/validate';

export default function ScanHubScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { online } = useNetworkStatus();
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);

  const submitManual = () => {
    const code = normalizeBarcode(manualCode);
    if (!isValidBarcode(code)) {
      setManualError('That doesn’t look like a valid EAN/UPC/Code 128 barcode. Check the digits and try again.');
      return;
    }
    setManualError(null);
    setManualCode('');
    router.push(`/product/lookup?barcode=${encodeURIComponent(code)}` as Href);
  };

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {!online ? <OfflineBanner /> : null}

      <ScanOption
        icon="barcode-outline"
        title="Scan barcode"
        description="Point your camera at a product barcode. We'll look it up on Open Food Facts."
        accent={theme.colors.primary}
        soft={theme.colors.primarySoft}
        onPress={() => router.push('/scanner/barcode')}
      />
      <ScanOption
        icon="receipt-outline"
        title="Scan receipt"
        description="Capture a store receipt and add multiple items at once. You always review before saving."
        accent={theme.colors.info}
        soft={theme.colors.infoSoft}
        onPress={() => router.push('/scanner/receipt')}
      />

      <View style={[styles.manualCard, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <View style={styles.manualHeader}>
          <View style={[styles.manualIcon, { backgroundColor: theme.colors.warningSoft }]}>
            <Ionicons name="keypad-outline" size={22} color={theme.colors.warning} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.manualTitle, { color: theme.colors.text }]}>Enter barcode manually</Text>
            <Text style={[styles.manualDesc, { color: theme.colors.textSecondary }]}>
              Type the numbers printed under the barcode.
            </Text>
          </View>
        </View>
        <AppInput
          value={manualCode}
          onChangeText={(text) => {
            setManualCode(text);
            setManualError(null);
          }}
          placeholder="e.g. 5449000000996"
          keyboardType="number-pad"
          autoCapitalize="none"
          error={manualError}
          accessibilityLabel="Manual barcode entry"
        />
        <AppButton
          title="Look up barcode"
          icon="search"
          variant="secondary"
          onPress={submitManual}
          disabled={manualCode.trim().length === 0}
        />
      </View>

      <Text style={[styles.footnote, { color: theme.colors.textMuted }]}>
        Product data by Open Food Facts. Everything except product lookup works fully offline.
      </Text>
    </ScrollView>
  );
}

function ScanOption({
  icon,
  title,
  description,
  accent,
  soft,
  onPress,
}: {
  icon: string;
  title: string;
  description: string;
  accent: string;
  soft: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: theme.colors.surface, opacity: pressed ? 0.9 : 1 },
        theme.cardShadow,
      ]}
    >
      <View style={[styles.optionIcon, { backgroundColor: soft }]}>
        <Ionicons name={icon as never} size={26} color={accent} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.optionTitle, { color: theme.colors.text }]}>{title}</Text>
        <Text style={[styles.optionDesc, { color: theme.colors.textSecondary }]}>{description}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
  },
  optionIcon: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  optionTitle: { fontSize: 16, fontWeight: '800' },
  optionDesc: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  manualCard: { borderRadius: 18, padding: 16, marginTop: 6 },
  manualHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  manualIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  manualTitle: { fontSize: 16, fontWeight: '800' },
  manualDesc: { fontSize: 13, marginTop: 2 },
  footnote: { fontSize: 12, textAlign: 'center', marginTop: 20, lineHeight: 17 },
});
