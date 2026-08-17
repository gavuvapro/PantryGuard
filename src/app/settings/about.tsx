import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/ui/AppButton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { OPEN_FOOD_FACTS_BASE_URL } from '@/constants/config';
import { useTheme } from '@/theme/ThemeProvider';

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

export default function AboutScreen() {
  const theme = useTheme();
  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: theme.colors.primarySoft }]}>
          <Ionicons name="leaf" size={40} color={theme.colors.primary} />
        </View>
        <Text style={[styles.appName, { color: theme.colors.text }]}>PantryGuard</Text>
        <Text style={[styles.version, { color: theme.colors.textSecondary }]}>Version {APP_VERSION}</Text>
        <Text style={[styles.tagline, { color: theme.colors.textSecondary }]}>
          Smart pantry & expiry manager. Track what you have, use it before it expires, and waste less.
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <SectionHeader title="Data & Credits" />
        <Text style={[styles.body, { color: theme.colors.textSecondary }]}>
          Product information is provided by Open Food Facts, a free, open database of food products from around the
          world. Barcode lookups and product images come from their public API.
        </Text>
        <AppButton
          title="Visit Open Food Facts"
          variant="secondary"
          icon="open-outline"
          onPress={() => void WebBrowser.openBrowserAsync(OPEN_FOOD_FACTS_BASE_URL)}
          style={styles.linkButton}
        />
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <SectionHeader title="Privacy information" />
        <PrivacyPoint
          icon="phone-portrait-outline"
          text="Your pantry, consumption, waste history and settings are stored only on this device in a local database. There is no account and no sync server."
          theme={theme}
        />
        <PrivacyPoint
          icon="camera-outline"
          text="Camera access is used solely to scan barcodes and photograph receipts. Images never leave your device."
          theme={theme}
        />
        <PrivacyPoint
          icon="notifications-outline"
          text="Expiry reminders are local notifications scheduled on your device. No data is sent anywhere."
          theme={theme}
        />
        <PrivacyPoint
          icon="cloud-outline"
          text="The only network requests are product lookups to the Open Food Facts API when you scan a barcode online. Everything else works fully offline."
          theme={theme}
        />
        <PrivacyPoint
          icon="download-outline"
          text="You can export or permanently delete all of your data at any time from Settings → Data."
          theme={theme}
        />
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <SectionHeader title="How money saved is calculated" />
        <Text style={[styles.body, { color: theme.colors.textSecondary }]}>
          Money saved = the estimated value of products you consumed, based on the purchase price you recorded.
          Money wasted = the estimated value of products marked as wasted. These figures are estimates to help you
          understand your habits — not exact financial statements.
        </Text>
      </View>
    </ScrollView>
  );
}

type Theme = ReturnType<typeof useTheme>;

function PrivacyPoint({ icon, text, theme }: { icon: string; text: string; theme: Theme }) {
  return (
    <View style={styles.privacyRow}>
      <Ionicons name={icon as never} size={18} color={theme.colors.primary} />
      <Text style={[styles.privacyText, { color: theme.colors.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  hero: { alignItems: 'center', paddingVertical: 20 },
  heroIcon: { width: 84, height: 84, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  appName: { fontSize: 24, fontWeight: '800' },
  version: { fontSize: 13, marginTop: 2 },
  tagline: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10, maxWidth: 320 },
  card: { borderRadius: 16, padding: 16, marginBottom: 14 },
  body: { fontSize: 14, lineHeight: 21 },
  linkButton: { marginTop: 12 },
  privacyRow: { flexDirection: 'row', gap: 10, marginBottom: 12, alignItems: 'flex-start' },
  privacyText: { flex: 1, fontSize: 13, lineHeight: 19 },
});
