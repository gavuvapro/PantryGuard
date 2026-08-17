import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AppButton } from '@/components/ui/AppButton';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { CURRENCIES, LOCATIONS, REMINDER_DAY_OPTIONS } from '@/constants/taxonomy';
import { useDb } from '@/database/dbContext';
import { clearAllData } from '@/database/repositories/productRepository';
import { useSettings } from '@/hooks/settingsContext';
import { useToast } from '@/hooks/useToast';
import { exportData, pickAndValidateImport } from '@/services/export/exportService';
import { cancelAll, ensurePermissions, scheduleForProduct } from '@/services/notifications/notificationService';
import { seedDemoData } from '@/database/devSeed';
import { useTheme } from '@/theme/ThemeProvider';
import type { AppSettings } from '@/types/settings';

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useDb();
  const { settings, update } = useSettings();
  const { showToast } = useToast();

  const [exporting, setExporting] = useState(false);
  const [clearStep, setClearStep] = useState<0 | 1 | 2>(0);
  const [clearing, setClearing] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [preview, setPreview] = useState<null | { summary: string; apply: () => Promise<void> }>(null);

  const rescheduleAllReminders = async (effective: AppSettings) => {
    const products = await db.getAllAsync<{ id: number; name: string; expiryDate: string | null }>(
      "SELECT id, name, expiryDate FROM products WHERE status = 'active' AND expiryDate IS NOT NULL",
    );
    for (const product of products) {
      await scheduleForProduct(db, product, effective);
    }
  };

  const toggleNotifications = async (enabled: boolean) => {
    if (enabled) {
      const permission = await ensurePermissions();
      if (permission === 'blocked') {
        showToast('Notifications are blocked. Enable them in system settings.', { type: 'error', actionLabel: 'Open Settings', onAction: () => void Linking.openSettings() });
        return;
      }
      if (permission === 'denied') {
        showToast('Notification permission was not granted.', { type: 'error' });
        return;
      }
    }
    await update({ notificationsEnabled: enabled });
    await rescheduleAllReminders({ ...settings, notificationsEnabled: enabled });
    showToast(enabled ? 'Expiry reminders enabled' : 'Expiry reminders disabled', { type: 'info' });
  };

  const toggleReminderDay = async (day: number) => {
    const has = settings.reminderDays.includes(day);
    const next = has ? settings.reminderDays.filter((d) => d !== day) : [...settings.reminderDays, day];
    if (next.length === 0) {
      showToast('Keep at least one reminder time.', { type: 'error' });
      return;
    }
    await update({ reminderDays: next });
    await rescheduleAllReminders({ ...settings, reminderDays: next });
  };

  const runExport = async (format: 'json' | 'csv') => {
    setExporting(true);
    const outcome = await exportData(db, format, APP_VERSION);
    setExporting(false);
    if (outcome.kind === 'exported') {
      showToast(outcome.shared ? `Exported ${outcome.fileName}` : `Saved ${outcome.fileName} (sharing unavailable)`);
    } else {
      showToast(outcome.message, { type: 'error' });
    }
  };

  const runImport = async () => {
    const outcome = await pickAndValidateImport(db);
    if (outcome.kind === 'cancelled') return;
    if (outcome.kind === 'invalid') {
      showToast(outcome.errors[0] ?? 'Invalid import file.', { type: 'error' });
      return;
    }
    if (outcome.kind === 'error') {
      showToast(outcome.message, { type: 'error' });
      return;
    }
    const { summary } = outcome;
    setPreview({
      summary: `${summary.products} products · ${summary.consumption} consumption records · ${summary.waste} waste records · ${summary.tags} tags`,
      apply: async () => {
        const result = await outcome.apply();
        showToast(`Imported ${result.importedProducts} products (${result.skippedProducts} duplicates skipped).`);
      },
    });
  };

  const runClear = async () => {
    setClearing(true);
    try {
      await cancelAll(db);
      await clearAllData(db, true);
      showToast('All pantry data deleted. Settings were kept.', { type: 'info' });
      setClearStep(0);
    } catch {
      showToast('Something went wrong. Your pantry data is still safe.', { type: 'error' });
    } finally {
      setClearing(false);
    }
  };

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <SectionHeader title="Notifications" />
        <View style={styles.settingRow}>
          <View style={styles.flex}>
            <Text style={[styles.settingTitle, { color: theme.colors.text }]}>Enable expiry reminders</Text>
            <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
              Local notifications before products expire.
            </Text>
          </View>
          <Switch
            value={settings.notificationsEnabled}
            onValueChange={(v) => void toggleNotifications(v)}
            trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
            accessibilityLabel="Enable expiry reminders"
          />
        </View>
        <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Remind me</Text>
        <View style={styles.chips}>
          {REMINDER_DAY_OPTIONS.map((day) => (
            <Chip
              key={day}
              label={day === 0 ? 'On expiry day' : `${day} day${day === 1 ? '' : 's'} before`}
              selected={settings.reminderDays.includes(day)}
              onPress={() => void toggleReminderDay(day)}
            />
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <SectionHeader title="Appearance" />
        <View style={styles.chips}>
          {(['system', 'light', 'dark'] as const).map((mode) => (
            <Chip
              key={mode}
              label={mode === 'system' ? 'System' : mode === 'light' ? 'Light' : 'Dark'}
              icon={mode === 'system' ? 'phone-portrait-outline' : mode === 'light' ? 'sunny-outline' : 'moon-outline'}
              selected={settings.themeMode === mode}
              onPress={() => void update({ themeMode: mode })}
            />
          ))}
        </View>

        <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Currency</Text>
        <View style={styles.chips}>
          {CURRENCIES.map((c) => (
            <Chip key={c} label={c} selected={settings.currency === c} onPress={() => void update({ currency: c })} />
          ))}
        </View>

        <Text style={[styles.groupLabel, { color: theme.colors.textSecondary }]}>Default location</Text>
        <View style={styles.chips}>
          {LOCATIONS.map((loc) => (
            <Chip
              key={loc}
              label={loc}
              selected={settings.defaultLocation === loc}
              onPress={() => void update({ defaultLocation: loc })}
            />
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <SectionHeader title="Data" />
        <View style={styles.dataButtons}>
          <AppButton title="Export JSON" icon="download-outline" variant="secondary" onPress={() => void runExport('json')} loading={exporting} style={styles.flex} />
          <AppButton title="Export CSV" icon="grid-outline" variant="secondary" onPress={() => void runExport('csv')} loading={exporting} style={styles.flex} />
        </View>
        <View style={[styles.dataButtons, styles.dataButtonsSpaced]}>
          <AppButton title="Import data" icon="cloud-upload-outline" variant="outline" onPress={() => void runImport()} style={styles.flex} />
          <AppButton title="Clear all data" icon="trash-outline" variant="danger" onPress={() => setClearStep(1)} style={styles.flex} />
        </View>
        <Text style={[styles.settingDesc, { color: theme.colors.textMuted, marginTop: 10 }]}>
          Exports include products, tags, consumption and waste history. Import merges and skips duplicates.
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
        <SectionHeader title="About" />
        <Pressable
          onPress={() => router.push('/settings/about')}
          accessibilityRole="button"
          accessibilityLabel="About PantryGuard"
          style={styles.aboutRow}
        >
          <Ionicons name="information-circle-outline" size={20} color={theme.colors.primary} />
          <Text style={[styles.aboutText, { color: theme.colors.text }]}>PantryGuard · Version {APP_VERSION}</Text>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
        </Pressable>
        <Pressable
          onPress={() => router.push({ pathname: '/settings/about', params: { section: 'privacy' } })}
          accessibilityRole="button"
          accessibilityLabel="Privacy information"
          style={styles.aboutRow}
        >
          <Ionicons name="shield-checkmark-outline" size={20} color={theme.colors.primary} />
          <Text style={[styles.aboutText, { color: theme.colors.text }]}>Privacy information</Text>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
        </Pressable>
      </View>

      {__DEV__ ? (
        <View style={[styles.card, { backgroundColor: theme.colors.surface }, theme.cardShadow]}>
          <SectionHeader title="Developer" />
          <Text style={[styles.settingDesc, { color: theme.colors.textSecondary }]}>
            Development-only demo data (never shipped to production builds).
          </Text>
          <AppButton
            title="Seed demo data"
            variant="secondary"
            icon="flask-outline"
            loading={seeding}
            onPress={async () => {
              setSeeding(true);
              try {
                await seedDemoData(db);
                showToast('Demo data seeded (dev only).', { type: 'info' });
              } finally {
                setSeeding(false);
              }
            }}
            style={styles.seedButton}
          />
        </View>
      ) : null}

      <ConfirmDialog
        visible={clearStep === 1}
        title="Delete all pantry data?"
        message={'This removes every product, consumption record, waste record and scheduled reminder.\n\nThis action cannot be undone.'}
        confirmLabel="Continue"
        destructive
        onCancel={() => setClearStep(0)}
        onConfirm={() => setClearStep(2)}
      />
      <ConfirmDialog
        visible={clearStep === 2}
        title="Are you absolutely sure?"
        message="Tap Delete everything to permanently erase your pantry. Settings will be kept."
        confirmLabel="Delete everything"
        destructive
        loading={clearing}
        onCancel={() => setClearStep(0)}
        onConfirm={() => void runClear()}
      />
      <ConfirmDialog
        visible={preview !== null}
        title="Import pantry data?"
        message={preview ? `${preview.summary}\n\nExisting duplicates are skipped. Continue?` : ''}
        confirmLabel="Import"
        onCancel={() => setPreview(null)}
        onConfirm={() => {
          const apply = preview?.apply;
          setPreview(null);
          if (apply) void apply();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  card: { borderRadius: 16, padding: 16, marginBottom: 14 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  settingTitle: { fontSize: 15, fontWeight: '700' },
  settingDesc: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  groupLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dataButtons: { flexDirection: 'row', gap: 10 },
  dataButtonsSpaced: { marginTop: 10 },
  aboutRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  aboutText: { flex: 1, fontSize: 14, fontWeight: '600' },
  seedButton: { marginTop: 10 },
});
